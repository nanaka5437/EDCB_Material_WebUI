-- Run from the repository root: lua tests/settings-preset.lua
local function read(path)
 local f=assert(io.open(path,'rb'));local s=f:read('*a');f:close();return s
end
local function cut(s,a,b)
 local first=assert(s:find(a,1,true));return s:sub(first,assert(s:find(b,first,true))-1)
end

local util,settings=read('HttpPublic/api/util.lua'),read('HttpPublic/api/Settings')
local function setup(post)
 local e=setmetatable({post=post,srvIni='EpgTimerSrv.ini',store={},writes=0},{__index=_G})
 e.mg={get_var=function(q,k,i) if (i or 0)==0 then return q[k] end end}
 e.BinarySearch=function(l,k) for _,v in ipairs(l) do if v.id==k.id then return v end end end
 e.CompareFields=function() end
 e.edcb={EnumRecPresetInfo=function() return {{id=0,name='default',recSetting={recFolderList={},partialRecFolder={},tuijyuuFlag=true,pittariFlag=false}}} end,
  GetPrivateProfile=function(s,k,d) local v=e.store[s..'/'..k];return tostring(v==nil and d or v) end,
  WritePrivateProfile=function(s,k,v) e.writes=e.writes+1;e.store[s..'/'..k]=v end}
 assert(load(cut(util,'function GetVarInt(','function GetVarTime('),'GetVarInt','t',e))()
 assert(load(cut(util,'function GetRecSetting(','--検索条件を取得'),'GetRecSetting','t',e))()
 assert(load(cut(settings,'function SavePreset()','function ParseSettingArrays('),'SavePreset','t',e))()
 return e
end
local function form(t)
 local p={presetID='0',addchg='1',recEnabled='1',recMode='1',priority='2',suspendMode='0',useDefMarginFlag='1',tunerID='0',batFilePath='',batFileTag=''}
 for k,v in pairs(t or {}) do p[k]=v or nil end
 return p
end
-- 未指定のフラグはキーの削除(nil)ではなく明示的にオフとして書き込む
local e=setup(form());e.SavePreset()
for _,k in ipairs({'TuijyuuFlag','PittariFlag','RebootFlag','ContinueRec'}) do assert(e.store['REC_DEF/'..k]==false,k) end
assert(not e.message)
e=setup(form({tuijyuuFlag='1',pittariFlag='0'}));e.SavePreset()
assert(e.store['REC_DEF/TuijyuuFlag']==true and e.store['REC_DEF/PittariFlag']==false)
print('PASS: disabled preset flags are written explicitly')
-- 保存できなかったことを画面に伝える
for _,t in ipairs({{priority='9'},{add='1',presetName=''}}) do
 e=setup(form(t));e.SavePreset();assert(e.message and e.writes==0)
end
print('PASS: rejected presets report an error and write nothing')
-- 個別マージンが無効でも、保存されている値は消さない
local function presets()
 local l={}
 for i=0,2 do l[#l+1]={id=i,name='p'..i,recSetting={recFolderList={},partialRecFolder={}}} end
 return l
end
local function margins(t)
 local e=setup(form(t));e.edcb.EnumRecPresetInfo=presets
 for i,n in ipairs({'','1','2'}) do e.store['REC_DEF'..n..'/StartMargine']=i*10;e.store['REC_DEF'..n..'/EndMargine']=i end
 e.SavePreset();assert(not e.message)
 return function(n,s,t) assert(tostring(e.store['REC_DEF'..n..'/StartMargine'])==s and tostring(e.store['REC_DEF'..n..'/EndMargine'])==t,n) end
end
local is=margins();is('','10','1');is('1','20','2');is('2','30','3')
-- 有効にしたときは入力した値になる
is=margins({presetID='1',useDefMarginFlag=false,startMargin='7',endMargin='8'});is('','10','1');is('1','7','8');is('2','30','3')
-- 追加したものは元にしたプリセットの値になる
is=margins({presetID='1',add='1',presetName='new'});is('1','20','2');is('2','30','3');is('3','20','2')
-- 削除で番号が詰まっても値がずれない
is=margins({presetID='1',addchg=false,del='1'});is('','10','1');is('1','30','3')
print('PASS: unused margins are kept')
