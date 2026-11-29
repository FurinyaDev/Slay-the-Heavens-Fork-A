import test from 'node:test';
import assert from 'node:assert/strict';
import {gameLayout} from '../scripts/game-ui-layout.mjs';
import {battleLayout} from '../scripts/ui-layout.mjs';
import {nativeTheme} from '../scripts/native-ui-theme.mjs';
import {applyOfficialAssets,officialAssetsTheme} from '../scripts/official-assets-layout.mjs';

const child=(node,name)=>(node?.children??node?.controls??[]).find(n=>n.name===name);
const count=node=>1+(node.children??node.controls??[]).reduce((sum,part)=>sum+count(part),0);
function layout(){
 const tree=gameLayout(),theme=officialAssetsTheme(nativeTheme);
 applyOfficialAssets([tree],theme);return tree;
}
const material=node=>{
 const copy=structuredClone(node);delete copy.name;
 if(copy.text)delete copy.text.content;
 return copy;
};

test('every run page mounts the complete battle resource component, preserving writer handles',()=>{
 const tree=layout(),battle=child(tree,'battlePanel');
 for(const pageName of ['mapPanel','nodePanel']){
  const page=child(tree,pageName),resources=child(page,'resources')??page;
  for(const [name,source]of [['hpIcon','hpIcon'],['hp','player'],['goldIcon','goldIcon'],['gold','piles']]){
   assert.deepEqual(material(child(resources,name)),material(child(battle,source)),pageName+'/'+name);
  }
 }
});

test('selection, run balance, battle rewards and treasure share the money bag',()=>{
 const tree=layout(),battle=child(tree,'battlePanel');
 const selection=child(child(child(tree,'characterPanel'),'details'),'v25GoldIcon');
 const hud=child(battle,'goldIcon'),bag=child(hud,'bag');
 assert.equal(hud.kind,'container');
 assert.equal(hud.image,undefined);
 assert.deepEqual(child(bag,'mark'),child(selection,'mark'));
 assert.deepEqual(child(bag,'tie'),child(selection,'tie'));
 const compactMaterial=icon=>{
  const copy=material(icon);
  delete copy.position;delete copy.scale;delete copy.visible;
  return copy;
 };
 for(const name of ['goldReward','stolenGold'])for(const state of child(battle,name).children){
  assert.deepEqual(compactMaterial(child(state,'rewardIcon')),compactMaterial(bag),name+'/'+state.name);
 }
 const treasure=child(child(tree,'nodePanel'),'treasureView');
 const rows=treasure.children.filter(node=>/^reward(?:Item\d+)?$/.test(node.name));
 assert(rows.length>1);
 for(const row of rows){
  const icon=child(row,'goldBag');
  assert.equal(icon.visible,false);
  assert.deepEqual(compactMaterial(icon),compactMaterial(bag),row.name);
 }
});

test('blessing, map and reward potion slots mount the same final battle faces in all states',()=>{
 const tree=layout(),battle=child(tree,'battlePanel');
 const management=child(child(child(tree,'potionEntry'),'open'),'hit');
 for(const state of ['normal','hover','pressed','disabled']){
  const host=child(management,state);
  assert.deepEqual(host.scale,[1,1],'management state cannot scale slots a second time');
  for(let i=1;i<=5;i++){
   const button=child(battle,'potion'+i)??child(child(battle,'potionHelp'),'potion'+i);
   const reference=child(button,state),slot=child(host,'slot'+i);
   assert.deepEqual(slot.scale,reference.scale,state+'/'+i+' final scale');
   for(const name of ['emptyShell','filledShell','fireShell','selectedShell','bottle']){
    assert.deepEqual(child(slot,name),child(reference,name),state+'/'+i+'/'+name);
   }
  }
 }
});

test('battle and noncombat potion popups share compact panel and action tokens',()=>{
 const tree=layout(),battle=child(tree,'battlePanel'),theme=officialAssetsTheme(nativeTheme);
 const popup=child(child(battle,'potionHelp'),'potionPopup');
 assert.deepEqual(child(tree,'potionPanel'),{...popup,name:'potionPanel'});
 assert.equal(popup.isolateNavigation,undefined);
 assert.equal(child(popup,'plate').image,theme.image.rect);
 assert.equal(child(popup,'plate').colour,theme.color.panel);
 assert.equal(child(popup,'border').colour,theme.color.goldDim);
 const use=child(popup,'use'),discard=child(popup,'discard');
 assert.deepEqual(use.size,discard.size);
 assert.ok(discard.position[0]-use.position[0]>use.size[0]);
 const colours=(button,state)=>child(child(button,state),'roundedButton').children.map(layer=>child(layer,'horizontal').colour);
 const palette=theme.officialAssets.actionButton;
 for(const state of ['normal','hover','pressed'])assert.deepEqual(colours(use,state),palette.primary[state]);
 assert.deepEqual(colours(use,'disabled'),palette.disabled);
 const destructive=child(child(child(tree,'exitPanel'),'confirm'),'hit');
 for(const state of ['normal','hover','pressed','disabled'])assert.deepEqual(colours(discard,state),colours(destructive,state));
});

test('official combat potion buttons and every reused slot stay inside the authored budget',()=>{
 const tree=layout(),battle=child(tree,'battlePanel');
 const entry=child(child(child(tree,'potionEntry'),'open'),'hit');
 for(let i=1;i<=5;i++){
  const button=child(battle,'potion'+i)??child(child(battle,'potionHelp'),'potion'+i);
  assert.deepEqual(button.size,[44,44]);
  assert.equal(count(button),65,button.name);
  for(const state of button.children){
   const slot=child(child(entry,state.name),'slot'+i);
   assert.deepEqual(slot.children,state.children,'shared '+state.name+'/'+i);
   for(const name of ['filledShell','fireShell'])assert(child(child(state,name),'rim'));
   assert(child(child(child(state,'emptyShell'),'dashes'),'bottleShadow'));
   assert(child(child(state,'selectedShell'),'glow'));
   assert(child(state,'bottle'));
  }
 }
});

test('official battle and run headers use bounded decoration and keep the route target',()=>{
 const game=gameLayout(),solo=battleLayout(),theme=officialAssetsTheme(nativeTheme);
 applyOfficialAssets([game,solo],theme);
 for(const battle of [child(game,'battlePanel'),child(solo,'stage')]){
  const bar=child(battle,'topBar'),route=child(bar,'battleRoute');
  assert.equal(count(bar),18);
  assert.deepEqual(bar.position,[0,338.5]);
  assert.deepEqual(bar.size,[1280,43]);
  assert.deepEqual(child(route,'hit').size,[56,44]);
  assert.deepEqual(child(route,'hit').position,[0,-0.5]);
  assert.equal(child(battle,'title').text.content,'');
 }
 for(const kind of ['mapPanel','nodePanel'])assert.equal(count(child(child(game,kind),'officialRunBar')),15);
});

test('official end turn keeps four native states and the release hexagonal material',()=>{
 const button=child(child(layout(),'battlePanel'),'endTurn');
 assert.ok(count(button)<=73,`endTurn uses ${count(button)} native nodes`);
 assert.deepEqual(button.position,[454.5,-220]);
 assert.deepEqual(button.size,[143,56]);
 assert.deepEqual(button.states,{normal:'normal',hover:'hover',pressed:'pressed',disabled:'disabled'});
 for(const [state,rim,face] of [['normal','#41484A','#243942'],['hover','#515A5D','#2D4753'],
  ['pressed','#30383C','#192D36'],['disabled','#373E40','#222D32']]){
  const variant=child(button,state),chrome=child(variant,'v25Chrome');
  assert.equal(child(chrome,'rim').colour,rim);
  assert.equal(child(chrome,'face').colour,face);
  assert.equal(child(chrome,'rimLeft').rotation,90);
  assert.equal(child(chrome,'rimRight').rotation,-90);
  assert.deepEqual(variant.scale,state==='pressed'?[0.96,0.96]:[1,1]);
  assert.equal(child(variant,'label').text.content,'结束回合');
 }
});

test('official card pile faces shed unused controls while their stack, mark and counts stay live',()=>{
 const battle=child(layout(),'battlePanel');
 for(const [name,x,rotation,mark] of [['draw',-585.5,-16,'▯'],['discard',585.5,13,'↶']]){
  const pile=child(battle,name+'Icon'),hit=child(pile,'hit'),front=child(pile,'front');
  assert.equal(count(pile),42);
  assert.deepEqual(pile.position,[x,-311.5]);
  assert.deepEqual(hit.position,[0,0]);
  assert.deepEqual(hit.size,[65,67]);
  assert.equal(hit.kind,'cursorArea');
  assert.deepEqual(['back2','back1','front'].map(card=>child(pile,card).rotation),[rotation,rotation,rotation]);
  assert.equal(front.children.filter(node=>node.kind==='image').length,24,'all four original rounded layers');
  assert.equal(child(pile,'nativePileMark').text.content,mark);
  assert.equal(child(battle,name).kind,'text');
  assert.equal(child(battle,name+'Badge').image,100002);
 }
});
