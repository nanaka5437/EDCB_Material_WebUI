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
