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
}
export function pageMaterialNames(templates){
  return [...titleMaterialNames(templates),...templates.filter(t=>t.name===rewardBagTemplate).map(t=>t.name)];
}
export function bindPageMaterials(indices,occupied,templates){
  const template=templates.find(t=>t.name===rewardBagTemplate),templateIndex=indices[rewardBagTemplate];
  if(!template||!Number.isSafeInteger(templateIndex)||templateIndex<=0||templateIndex>0xffffffff||
    occupied.filter(id=>id===templateIndex).length!==1)throw Error('Invalid native reward bag binding');
  return {groups:bindTitleMaterials(indices,occupied,templates),rewardBag:{name:rewardBagTemplate,templateIndex,nodes:count(template)}};
}
export const pageMaterialBindingSource=materials=>'-- Candidate-local passive page materials.\nreturn '+toLua(materials??{groups:false})+'\n';
