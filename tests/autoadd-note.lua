-- Run from the repository root: lua tests/autoadd-note.lua
local function read(path)
 local f=assert(io.open(path,'rb'));local s=f:read('*a');f:close();return s
end
local function cut(s,a,b)
 local first=assert(s:find(a,1,true));return s:sub(first,assert(s:find(b,first,true))-1)
end

local e=setmetatable({EdcbHtmlEscape=function(s) return s end},{__index=_G})
e.mg={get_var=function(q,k,i) if (i or 0)==0 then return q and q[k] end end}
local util=read('HttpPublic/api/util.lua')
assert(load(cut(util,'function GetVarInt(','function GetVarTime('),'GetVarInt','t',e))()
assert(load(cut(util,'function GetSearchKey(','--検索条件(キーワードのみ)を取得'),'GetSearchKey','t',e))()
assert(load(cut(util,'function ParseNotKey(','function GetServiceName('),'ParseNotKey','t',e))()
-- 保存と読み取りの往復で変わらない
for _,note in ipairs({'memo','a b','a　b','C:\\share\\music','\\s','\\\\m','末尾\\'}) do
 for _,notKey in ipairs({'','再放送','foo　bar baz','foo bar　baz'}) do
  local r=e.ParseNotKey(e.GetSearchKey({note=note,notKey=notKey}).notKey)
  assert(r.note==note and r.notKey==notKey,'['..note..']['..notKey..'] -> ['..r.note..']['..r.notKey..']')
 end
end
local r=e.ParseNotKey('foo　bar');assert(r.note=='' and r.notKey=='foo　bar')
-- EpgTimerが全角空白で区切って保存したもの
r=e.ParseNotKey(':note:memo　foo bar');assert(r.note=='memo' and r.notKey=='foo bar')
print('PASS: notes and exclusion keywords survive a round trip with full-width spaces and backslashes')
