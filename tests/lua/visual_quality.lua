local Q=require('abyss_visual_quality')
local devices={KeyboardAndMouse={},Mobile={},Controller={},MobileController={}}
local function reader(key)return function()return devices[key]end end
local function device(key)return Q.device(reader(key),devices) end
assert(device('KeyboardAndMouse')=='pc' and device('Mobile')=='mobile' and device('MobileController')=='mobile')
assert(device('Controller')==nil and Q.device(nil,devices)==nil and Q.device(error,devices)==nil)
local function factory()
 local f={events={},key=nil,usable=true,handles={},sizes={A=5,B=3,C=1}}
 local function record(name)
  f.events[#f.events+1]=name
  if f.failure==name then f.failure=nil;return false end
  return true
 end
 f.stop=function()f.usable=false;return record('stop')end
 f.release=function()
  if not record('release')then return false end
  f.handles={};f.key=nil;return true
 end
 f.create=function(key)
  assert(not f.usable and #f.handles==0,'overlapping owners')
  for i=1,f.sizes[key] or 0 do
   f.handles[i]={}
   if i==1 and not record('allocate') then error('partial')end
  end
  f.key=key;return record('create')
 end
 f.readback=function(key)return record('readback') and f.key==key and #f.handles==(f.sizes[key] or 0)end
 f.resume=function()if not record('resume')then return false end;f.usable=true;return true end
 return f
end
for _,record in ipairs({{'pc','A','B'},{'mobile','B','C'}}) do
 local f=factory();local q=Q.new(record[1],f)
 assert(q.preference=='balanced' and q.current==nil)
 assert(q:apply(true));assert(q.current==record[2] and f.usable)
 local calls=#f.events
 assert(q:select('performance') and q.current==record[2])
 assert(not q:apply(false));assert(#f.events==calls)
 assert(q:apply(true));assert(q.current==record[3] and #f.handles==f.sizes[record[3]])
 assert(not q:select('bogus'))
 for _,failure in ipairs({'stop','release','allocate','readback','resume'})do
  assert(q:select('balanced'));f.failure=failure
  assert(not q:apply(true));assert(q.current==record[3] and f.usable and f.key==record[3],failure)
  local count=#f.events;assert(not q:apply(true));assert(#f.events==count,'retries every refresh')
 end
end
local unknown=Q.new(nil,factory());assert(not unknown:apply(true) and unknown.current==nil)
local noFactory=Q.new('pc');assert(noFactory:select('performance'));assert(not noFactory:apply(true) and noFactory.current==nil)
print('VISUAL_QUALITY_PASS')
