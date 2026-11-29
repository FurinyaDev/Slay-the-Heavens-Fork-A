import {nodeRoomSceneryNames} from './node-ui-layout.mjs';
import {toLua} from './build-lua-data.mjs';

export const pageMaterialBindingModule='abyss_page_material_binding';
const groups=[
  {prefix:'AbyssTitleBackground',path:['menuPanel','menuRuinsScene','menuRedBackground']},
  {prefix:'AbyssTitleLogo',path:['menuPanel','v25MainMenu','sts1TitleLogo']},
];
const count=node=>1+(node.children??[]).reduce((sum,child)=>sum+count(child),0);
const child=(node,name)=>(node.children??node.controls).find(item=>item.name===name);
function checkVisual(node){
  if(!['image','container'].includes(node.kind))throw Error('Title scenery must be passive: '+node.name);
  (node.children??[]).forEach(checkVisual);
}
export function prepareTitleMaterials(layout,templates){
  for(const {prefix,path} of groups){
    const mount=path.reduce(child,child(layout,'stage'));
    if(!mount?.children?.length)throw Error('Missing title scene batches: '+path.join('/'));
    for(const [i,batch] of mount.children.entries()){
      if(batch.name!=='batch'+i||batch.kind!=='container'||count(batch)>73)throw Error('Invalid title paint batch '+i);
      checkVisual(batch);
      templates.push({...batch,name:prefix+i});
    }
    mount.children=[];
  }
}
export function titleMaterialNames(templates){
  return templates.map(t=>t.name).filter(name=>groups.some(g=>name.startsWith(g.prefix)));
}
export function bindTitleMaterials(indices,occupied,templates){
  return groups.map(({prefix,path})=>{
    const batches=templates.filter(t=>t.name.startsWith(prefix)).sort((a,b)=>Number(a.name.slice(prefix.length))-Number(b.name.slice(prefix.length)));
    if(!batches.length)throw Error('Missing title batch set '+prefix);
    const parts=batches.map((template,i)=>{
      const name=template.name,templateIndex=indices[name],nodes=count(template);
      if(name!==prefix+i||nodes<=1||nodes>73||!Number.isSafeInteger(templateIndex)||templateIndex<=0||templateIndex>0xffffffff||
        occupied.filter(id=>id===templateIndex).length!==1)throw Error('Invalid title batch binding '+name);
      return {name,templateIndex,nodes};
    });
    return {path,parts};
  });
}
export const powerTipTemplate='AbyssBattlePowerTip';
export const rewardBagTemplate='AbyssRewardGoldBag';
export const rewardStates=['normal','hover','pressed','disabled'];
export function prepareRewardMaterials(layout,templates){
  const battle=child(child(layout,'stage'),'battlePanel');
  let material;
  for(const name of ['goldReward','stolenGold']){
    for(const state of rewardStates){
      const icon=child(child(child(battle,name),state),'rewardIcon');
      checkVisual(icon);
      const authored={name:rewardBagTemplate,kind:'container',size:icon.size,children:icon.children};
      if(!material)material=structuredClone(authored);
      if(!authored.children?.length||JSON.stringify(authored)!==JSON.stringify(material))throw Error('Gold bag states differ');
      icon.children=[];
    }
  }
  templates.push(material);
  const layer=child(child(battle,'statusInfo'),'powerTips');
  const tips=layer.children.map((tip,i)=>{
    if(tip.name!=='tip'+(i+1))throw Error('Unexpected battle power tip order');
    return {...tip,name:powerTipTemplate};
  });
  if(tips.length!==48||tips.some(tip=>JSON.stringify(tip)!==JSON.stringify(tips[0])))throw Error('Nonuniform authored power tips');
  templates.push(tips[0]);
  layer.children=[];

}
export function pageMaterialNames(templates){
  return [...titleMaterialNames(templates),...templates.filter(t=>[rewardBagTemplate,powerTipTemplate,...nodeRoomSceneryNames].includes(t.name)).map(t=>t.name)];
}
export function bindPageMaterials(indices,occupied,templates){
  function part(name){
    const template=templates.find(t=>t.name===name),templateIndex=indices[name];
    if(!template||!Number.isSafeInteger(templateIndex)||templateIndex<=0||templateIndex>0xffffffff||
      occupied.filter(id=>id===templateIndex).length!==1)throw Error('Invalid native page material binding '+name);
    return {name,templateIndex,nodes:count(template)};
  }
  return {groups:bindTitleMaterials(indices,occupied,templates),rewardBag:part(rewardBagTemplate),powerTip:part(powerTipTemplate),
    roomScenery:Object.fromEntries(nodeRoomSceneryNames.map(name=>[name,part(name)]))};
}
export const pageMaterialBindingSource=materials=>'-- Candidate-local passive page materials.\nreturn '+toLua(materials??{groups:false})+'\n';
