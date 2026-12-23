-- Run from the repository root: lua tests/api-xml.lua
local function read(path)
 local f=assert(io.open(path,'rb'));local s=f:read('*a');f:close();return s
end
local function cut(s,a,b)
 local first=assert(s:find(a,1,true));return s:sub(first,assert(s:find(b,first,true))-1)
end

local util=read('HttpPublic/api/util.lua')
local function setup(name,query)
 local e=setmetatable({out=''},{__index=_G})
 e.dofile=function() end;e.Response=function() return '' end;e.XmlRecSetting=function() return '' end
 e.CreateContentBuilder=function() local s='';return {len=0,Append=function(_,v) s=s..v end,Finish=function() end,Pop=function() return s end} end
 e.mg={script_name='HttpPublic/api/'..name,request_info={query_string=query},write=function(s) e.out=e.out..s end,
  get_var=function(q,k) return q and q[k] end}
 assert(load(cut(util,'function GetVarInt(','function GetVarTime('),'GetVarInt','t',e))()
 assert(load(cut(util,'function TimeWithZone(','--Windowsかどうか'),'TimeWithZone','t',e))()
 e.run=function() assert(load(read('HttpPublic/api/'..name),name,'t',e))() end
 return e
end

local e=setup('SetReserve',{})
local function reserve(id,sid,hour) return {reserveID=id,title='r'..id,onid=1,tsid=2,sid=sid,eid=65535,durationSecond=1800,stationName='',comment='',overlapMode=0,recSetting={},startTime={year=2026,month=12,day=24,hour=hour,min=0,sec=0,wday=5}} end
local list={reserve(1,3,9),reserve(2,3,10),reserve(3,4,10)}
e.AssertPost=function() return {add='1',startdate='2026-12-24',starttime='10:00',endtime='10:30',service='1-2-3',title='new'} end
e.GetVarServiceID=function() return 1,2,3 end;e.GetServiceName=function() return '' end;e.GetRecSetting=function() return {} end
e.edcb={AddReserveData=function() list[#list+1]=reserve(9,3,10);return true end,
 GetReserveData=function(id) if not id then return list end;for _,v in ipairs(list) do if v.reserveID==id then return v end end end}
e.run()
assert(e.out:find('<success>',1,true) and e.out:find('<reserveinfo><ID>9</ID>',1,true),e.out)
print('PASS: adding a program reservation answers with the reservation just created')

e=setup('EnumEventInfo',{tab='0'})
e.GetVarEventID=function() return 0,0,0,0 end;e.NetworkType=function() return {} end;e.GetVarTimeRange=function() end
e.SelectChDataList=function(a) return a end;e.GetServiceName=function(v) return 'S'..v.sid end
e.edcb={GetChDataList=function() return {} end,EnumEventInfo=function() return {{onid=1,tsid=2,sid=3,eid=1},{onid=1,tsid=2,sid=4,eid=1},{onid=1,tsid=2,sid=3,eid=2}} end}
e.run()
local names={};for v in e.out:gmatch('<service_name>(.-)</service_name>') do names[#names+1]=v end
assert(table.concat(names,',')=='S3,S4,S3',table.concat(names,','))
print('PASS: each event carries the name of its own service')
