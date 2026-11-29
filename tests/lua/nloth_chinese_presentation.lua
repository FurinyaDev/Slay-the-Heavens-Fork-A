package.path='src/lua/?.lua;build/lua/?.lua;'..package.path
local H=dofile('tests/helpers/act2_choice_events.lua')
local UI=dofile('tests/helpers/act2_event_ui.lua')
local Names=require('abyss_relic_names')
local r,m=H.fixture('nloth',function(s)assert(H.Run.obtainRelic(s,'anchor'))end)
local _,get,shown,tap=UI.setup(r,m)
local function read(path)local text=get('eventView/'..path).text;print(path..'='..text);return text end
local function optionCopy(getControl,isShown,option)
 local path='eventView/option'..option
 local description=path..'/description'
 return getControl(isShown(description) and description or path..'/title').text
end
local title,body,option=read('name'),read('body'),optionCopy(get,shown,1)
assert(title=='恩洛斯','[NLOTH_COPY] Chinese event title')
assert(body=='恩洛斯指着你随身的两件遗物，提出交换。','[NLOTH_COPY] Chinese intro')
assert(option:find('交出所示遗物，获得恩洛斯的礼物。',1,true),'[NLOTH_COPY] Chinese gift option')
assert(tap('eventView/option1',1))
local result=read('body')
assert(result=='恩洛斯转过身去，交易结束了。\n获得遗物：恩洛斯的礼物。','[NLOTH_COPY] Chinese result and actual reward')
assert(Names.get(r.data,r.nodeFlow.event.obtainedRelicId)=='恩洛斯的礼物')

local function repeatedTrade()
 return H.fixture('nloth',function(run)
  assert(H.Run.obtainRelic(run,'anchor'))
  assert(H.Run.obtainRelic(run,"Nloth's Gift"))
 end)
end
local repeated,map=repeatedTrade()
local _,repeatGet,repeatShown,repeatTap=UI.setup(repeated,map)
local staged=H.snapshot(repeated)
local descriptions,previews={},{}
for i=1,2 do
 descriptions[i]=optionCopy(repeatGet,repeatShown,i)
 local hit=repeatGet('eventView/option'..i..'/hit')
 hit:emit('enter',i)
 assert(repeatShown('eventView/previewRelic'))
 previews[i]=repeatGet('eventView/previewRelic/name').text
 hit:emit('exit',i)
 assert(not repeatShown('eventView/previewRelic'))
 print('repeat option '..i..'='..descriptions[i]..' | preview='..previews[i])
end
H.same(repeated,staged)
assert(repeatTap('eventView/option2',2))
local reward=repeated.nodeFlow.event.obtainedRelicId
H.eq(reward,'circlet')
H.eq(repeated.nodeFlow.event.removedRelicId,nil)
local expectedRelics=staged.relics
expectedRelics[#expectedRelics+1]=reward
H.same(repeated.relics,expectedRelics)
H.same(H.R.snapshot(repeated.miscRng),H.R.snapshot(staged.miscRng))
local rewardName=Names.get(repeated.data,reward)
H.eq(rewardName,'头环')
local repeatResult=repeatGet('eventView/body').text
print('repeat result='..repeatResult)
assert(repeatResult:find('获得遗物：'..rewardName..'。',1,true))

local declined,declineMap=repeatedTrade()
local _,declineGet,_,declineTap=UI.setup(declined,declineMap)
local beforeDecline=H.snapshot(declined)
assert(declineTap('eventView/option3',3))
H.eq(declineGet('eventView/body').text,'恩洛斯转过身去，交易结束了。')
H.eq(declined.nodeFlow.event.obtainedRelicId,nil)
H.eq(declined.nodeFlow.event.removedRelicId,nil)
H.same(declined.relics,beforeDecline.relics)
H.same(H.R.snapshot(declined.miscRng),H.R.snapshot(beforeDecline.miscRng))

for i=1,2 do
 local expected='已经持有礼物：获得'..rewardName..'，不失去所示遗物。'
 assert(descriptions[i]:find(expected,1,true),'[NLOTH_COPY] repeated option '..i..': '..descriptions[i])
 H.eq(previews[i],rewardName)
end
print('LUA_NLOTH_CHINESE_PRESENTATION_PASS')
