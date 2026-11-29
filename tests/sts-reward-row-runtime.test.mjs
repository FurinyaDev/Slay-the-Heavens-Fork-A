import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {gameLayout} from '../scripts/game-ui-layout.mjs';
import {nativeTheme} from '../scripts/native-ui-theme.mjs';
import {officialAssetsTheme} from '../scripts/official-assets-layout.mjs';
import {applyStsRewardRows} from '../scripts/sts-reward-row-layout.mjs';
import {buildUiTheme} from '../scripts/build-ui-theme.mjs';
import {luaString,toLua} from '../scripts/build-lua-data.mjs';
import {runLua} from '../scripts/test-lua.mjs';
import {applyV25RewardLayout} from '../scripts/v25-node-layout.mjs';
import {attachLowCostArt} from '../scripts/lowcost-art.mjs';
const all=n=>[n,...(n.children??n.controls??[]).flatMap(all)];
test('real reward button writer retains measured state colours, resolves changing rewards and caches idle icons',t=>{
 const temp=resolve('.artifacts/test-tmp');mkdirSync(temp,{recursive:true});const dir=mkdtempSync(join(temp,'reward-row-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const theme=officialAssetsTheme(nativeTheme),tree=gameLayout();applyV25RewardLayout(tree,theme);applyStsRewardRows(tree,theme);attachLowCostArt(tree);
 const names=['goldReward','stolenGold','cardReward','claimPotion','relicReward1','relicReward2','emeraldKeyReward','continue','rewardList','potionReward'];
 const faces=names.map(name=>all(tree).find(n=>n.name===name));
 writeFileSync(join(dir,'theme.json'),JSON.stringify(theme));buildUiTheme(join(dir,'theme.json'),'data',join(dir,'abyss_theme.lua'));
 const script=`package.path=${luaString(dir.replaceAll('\\','/')+'/?.lua;src/lua/?.lua;')}..package.path
local imageWrites=0
local function control(spec,parent)
 local c={name=spec.name,parent=parent,children={},order={},visible=spec.visible~=false,
  imageId=spec.image,text=spec.text and spec.text.content or''}
 function c:GetChild(name)return assert(self.children[name],self.name..'/'..name)end
 function c:GetChildren()return self.order end
 function c:SetImage(source,id)assert(source=='StaticReference');self.imageId=id;imageWrites=imageWrites+1 end
 function c:SetAnchoredPosition(x,y)self.position={x,y}end
 function c:SetSizeDelta(w,h)self.size={w,h}end
 function c:SetLocalScale(x,y,z)self.scale={x,y,z}end
 function c:SetLocalRotation(x,y,z)self.rotation={x,y,z}end
 function c:SetVisible(v)self.visible=v end
 for _,s in ipairs(spec.children or{})do local n=control(s,c);c.children[n.name]=n;c.order[#c.order+1]=n end
 return c
end
local boxes={};for _,s in ipairs(${toLua(faces)})do boxes[s.name]=control(s)end
local Theme=require('abyss_theme')
local run={phase='reward',rewards={gold=12,goldClaimed=false,potion={id='fire_potion',resolved=false},relics={{sourceId='tiny_chest',claimed=false}}}}
local owner={run=run}
local api={imageSource='StaticReference',color=function(r,g,b,a)return {r=r,g=g,b=b,a=a}end}
local writer=require('abyss_battle_details').install(owner,{}, {platform=api}, {
 child=function(name)return boxes[name]end,
 tint=function(c,tone)c.imageColor=tone end,ink=function(c,tone)c.fontColor=tone end,
})
local function same(a,b)return a and b and a.r==b.r and a.g==b.g and a.b==b.b end
local token=Theme.officialAssets.rewardRows
for _,name in ipairs({'goldReward','cardReward','claimPotion','relicReward1','continue'})do writer.button(name,true,false,'完整奖励文字')end
for _,name in ipairs({'goldReward','cardReward','claimPotion','relicReward1'})do
 for _,state in ipairs({'normal','hover','pressed','disabled'})do
  local part=boxes[name]:GetChild(state)
  assert(same(part:GetChild('stsRewardFace'):GetChild('vertical').imageColor,token[state]),name..' state fill was overwritten by generic button writer')
  assert(part:GetChild('label').text=='完整奖励文字')
 end
end
for _,name in ipairs({'goldReward','stolenGold'})do
 local previous=imageWrites
 writer.button(name,true,false,'金币')
 for _,state in ipairs({'normal','hover','pressed','disabled'})do
  local icon=boxes[name]:GetChild(state):GetChild('rewardIcon')
  assert(icon:GetChild('mark') and icon.imageId==nil,'static gold bag must never receive SetImage')
 end
 assert(imageWrites==previous,'redrawing gold must not bind an atlas image')
end
assert(boxes.cardReward:GetChild('normal'):GetChild('rewardIcon').imageId==Theme.icon.deck.id)
assert(boxes.claimPotion:GetChild('normal'):GetChild('rewardIcon').imageId==Theme.icon.potion.fire_potion)
assert(boxes.relicReward1:GetChild('normal'):GetChild('rewardIcon').imageId==105078)
local previous=imageWrites
writer.button('claimPotion',true,false,'药水');writer.button('relicReward1',true,false,'小箱子')
assert(imageWrites==previous,'idle redraw must not bind identical icon IDs again')
run.rewards.potion.id='block_potion';run.rewards.relics[1].sourceId='anchor'
writer.button('claimPotion',true,false,'格挡药水');writer.button('relicReward1',true,false,'石锚')
assert(boxes.claimPotion:GetChild('normal'):GetChild('rewardIcon').imageId==Theme.icon.potion.block_potion)
assert(boxes.relicReward1:GetChild('normal'):GetChild('rewardIcon').imageId==105065)
assert(same(boxes.continue:GetChild('normal'):GetChild('label').fontColor,token.ink),'Proceed flag cannot inherit generic primary dark ink')
assert(run.rewards.gold==12 and not run.rewards.goldClaimed and not run.rewards.potion.resolved and not run.rewards.relics[1].claimed)
local states={'normal','hover','pressed','disabled'}
local relicRow=boxes.relicReward1
local normalSetImage={}
for _,state in ipairs(states)do
 local shape=relicRow:GetChild(state):GetChild('rewardIconArt'):GetChild('shape0')
 normalSetImage[state]=shape.SetImage
 shape.SetImage=function()return false end
end
run.rewards.relics[1].sourceId='Blue Candle'
writer.button('relicReward1',true,false,'蓝蜡烛')
for _,state in ipairs(states)do
 local part=relicRow:GetChild(state)
 assert(part:GetChild('label').text=='蓝蜡烛')
 assert(not part:GetChild('rewardIconArt').visible and not part:GetChild('rewardIcon').visible,
  'missing candle art must not show the treasure image in '..state)
end
assert(not run.rewards.relics[1].claimed,'visual fallback must not claim the reward')
local normalIcon=relicRow:GetChild('normal'):GetChild('rewardIcon')
normalIcon:SetVisible(true) -- Owned slots set their occupied icon visible before repainting it.
require('abyss_relic_view_ui').paint(normalIcon,'blue_candle',token.iconSize,api,run)
assert(not normalIcon.visible,'a cached failure must still hide the unrelated atlas icon')
run.rewards.relics[1].sourceId='anchor'
writer.button('relicReward1',true,false,'石锚')
for _,state in ipairs(states)do
 local part=relicRow:GetChild(state)
 local icon=part:GetChild('rewardIcon')
 assert(icon.visible and icon.imageId==105065,'the next relic restores its own atlas fallback')
 part:GetChild('rewardIconArt'):GetChild('shape0').SetImage=normalSetImage[state]
end
run.rewards.relics[1].sourceId='blue_candle'
writer.button('relicReward1',true,false,'蓝蜡烛')
for _,state in ipairs(states)do
 local part=relicRow:GetChild(state)
 local art=part:GetChild('rewardIconArt')
 assert(art.visible and not part:GetChild('rewardIcon').visible)
 for i,id in ipairs({100002,100001,100001,100001,100001,100003,100002})do
  local shape=art:GetChild('shape'..(i-1))
  assert(shape.visible and shape.imageId==id,'the approved candle must return when the art is available')
 end
end
local layout=require('abyss_battle_reward_layout')
local frame={listing=true,run=run,pendingPotion=true,manual=true}
run.rewards.relics[2]={sourceId='tiny_chest',claimed=false};run.rewards.emeraldKey={claimed=false}
layout.render(frame,function(name)return boxes[name]end,{})
assert(frame.rewardRows==6,'independent relics, key, potion and card entries stay separate')
local panel=boxes.rewardList:GetChild('stsRewardPanel')
assert(panel.position[2]+Theme.layout.battleRewards.expanded.stage[2]==token.panelPosition[2],'expanded host cannot move the reference panel')
assert(panel.scale[2]>1,'six independent rows expand the existing native panel instead of overflowing it')
run.rewards.relics={};run.rewards.emeraldKey=nil;frame.pendingPotion=false
layout.render(frame,function(name)return boxes[name]end,{})
assert(frame.rewardRows==2 and panel.scale[2]==1,'returning to the ordinary list restores measured panel size')
Theme.presentationProfile='functional'
writer.button('goldReward',true,false,'旧配置')
assert(same(boxes.goldReward:GetChild('normal'):GetChild('plate').imageColor,Theme.color.panelRaised),'legacy writer remains intact')
print('STS_REWARD_ROW_RUNTIME_PASS')
`;
 const file=join(dir,'runtime.lua');writeFileSync(file,script);const result=runLua(file,{timeout:15000});assert.equal(result.status,0,result.stderr+'\n'+result.stdout);assert.match(result.stdout,/STS_REWARD_ROW_RUNTIME_PASS/);
});
