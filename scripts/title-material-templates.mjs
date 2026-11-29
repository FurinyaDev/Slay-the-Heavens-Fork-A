import {toLua} from './build-lua-data.mjs';

export const titleBindingModule='abyss_title_material_binding';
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
export const titleBindingSource=groups=>'-- Candidate-local title scenery batches.\nreturn '+toLua({groups:groups??false})+'\n';
