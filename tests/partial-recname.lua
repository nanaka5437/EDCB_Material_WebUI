-- Run from the repository root: lua tests/partial-recname.lua
local function read(path)
 local f=assert(io.open(path,'rb'));local s=f:read('*a');f:close();return s
end
local function cut(s,a,b)
 local first=assert(s:find(a,1,true));return s:sub(first,assert(s:find(b,first,true))-1)
end

local e=setmetatable({},{__index=_G})
e.mg={get_var=function(q,k,i) local v=q[k];if type(v)=='table' then return v[(i or 0)+1] end;if (i or 0)==0 then return v end end}
local util=read('HttpPublic/api/util.lua')
assert(load(cut(util,'function GetVarInt(','function GetVarTime('),'GetVarInt','t',e))()
assert(load(cut(util,'function GetRecSetting(','--検索条件を取得'),'GetRecSetting','t',e))()
local p={recEnabled='1',recMode='1',priority='2',suspendMode='0',useDefMarginFlag='1',tunerID='0',batFilePath='',batFileTag=''}
for _,prefix in ipairs({'','partial'}) do
 p[prefix..'recFolder']={'','',''};p[prefix..'writePlugIn']={'','',''}
 p[prefix..'recNamePlugIn']={'','A.dll','A.dll'};p[prefix..'recName']={'$Title$','$Title$',''}
end
local rs=e.GetRecSetting(p)
for _,list in ipairs({rs.recFolderList,rs.partialRecFolder}) do
 assert(#list==3 and list[1].recNamePlugIn=='' and list[2].recNamePlugIn=='A.dll?$Title$' and list[3].recNamePlugIn=='A.dll')
end
print('PASS: a macro without a selected plug-in is not stored for normal or partial recording')
