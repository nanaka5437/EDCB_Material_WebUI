-- Run from the repository root: lua tests/settings-bondriver.lua
local function read(path)
 local f=assert(io.open(path,'rb'));local s=f:read('*a');f:close();return s
end
local function cut(s,a,b)
 local first=assert(s:find(a,1,true));return s:sub(first,assert(s:find(b,first,true))-1)
end

local e=setmetatable({srvIni='EpgTimerSrv.ini',store={}},{__index=_G})
e.mg={get_var=function(q,k,i) return q[k] and q[k][(i or 0)+1] end}
e.edcb={WritePrivateProfile=function(s,k,v) e.store[s]=e.store[s] or {};e.store[s][k]=v end}
assert(load(cut(read('HttpPublic/api/Settings'),'function SaveBon()','function GetEpg()'),'SaveBon','t',e))()
e.post={bon={'BonDriver_PT-T.dll-4-2','BonDriver PX W3-S(1).dll-2-100','BonDriver_Plain.dll-1-0','broken','bad]name.dll-1-1','a\nb.dll-1-1'}}
e.SaveBon()
local a,b,c=e.store['BonDriver_PT-T.dll'],e.store['BonDriver PX W3-S(1).dll'],e.store['BonDriver_Plain.dll']
assert(a and a.Count==4 and a.GetEpg==true and a.EPGCount==2 and a.Priority==0)
assert(b and b.Count==2 and b.GetEpg==true and b.EPGCount==0 and b.Priority==1)
assert(c and c.Count==1 and c.GetEpg==false and c.Priority==2)
local n=0;for _ in pairs(e.store) do n=n+1 end
assert(n==3)
print('PASS: BonDriver names with hyphens or spaces keep their own section; malformed rows are ignored')
