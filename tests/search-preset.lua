-- Run from the repository root: lua tests/search-preset.lua
local function read(path)
 local f=assert(io.open(path,'rb'));local s=f:read('*a');f:close();return s
end
local function cut(s,a,b)
 local first=assert(s:find(a,1,true));return s:sub(first,assert(s:find(b,first,true))-1)
end
local function presets(list)
 local e=setmetatable({WIN32=false,INI='HttpPublic.ini',XCODE_OPTIONS={},NVRAM_ZIP='',NVRAM_REGION=0},{__index=_G})
 e.edcb={GetPrivateProfile=function(s,k,d) return s=='search' and list or type(d)=='boolean' and (d and '1' or '0') or tostring(d or '') end,
  GetChDataList=function() return {} end,GetReserveData=function() return {recSetting={serviceMode=1,startMargin=0,endMargin=0}} end}
 e.CsrfToken=function() return '' end;e.SelectChDataList=function(v) return v end;e.PathToRoot=function() return '' end
 e.ConvertJson=function(v) if type(v)=='table' and v.searchPresetList then e.list=v.searchPresetList end;return '' end
 assert(load(cut(read('HttpPublic/api/util.lua'),'function Split(','\nend\n')..'\nend','Split','t',e))()
 assert(load(cut(read('HttpPublic/E3/util.lua'),'function GetAppConfig()','\nnavList='),'GetAppConfig','t',e))()
 e.GetAppConfig();return assert(e.list)
end
assert(#presets('')==0)
local a=presets('A,B');assert(#a==2 and a[1]=='A' and a[2]=='B')
print('PASS: an unset preset list yields no menu entries')
