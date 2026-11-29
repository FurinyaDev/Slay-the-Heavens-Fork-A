// Replay the pre-quality card writer only for the exact candidate bytes. The
// inverse rows address source lines from the end so subsequent offsets stay valid.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const hash=text=>createHash('sha256').update(text).digest('hex');
const inverse=[
 [501, 1, []],
 [496, 0, ["    referencePortrait(state,definition,tint)\n"]],
 [489, 6, ["    referenceKind(state,definition,look.templateKind,look.templateMaterials)\n"]],
 [473, 1, ["    local profiles=Theme.officialAssets.stsCardReference.geometry.frameProfiles\n"]],
 [274, 1, []],
 [232, 1, []],
 [209, 1, []],
 [169, 1, ["    for _,part in ipairs(banner:GetChildren())do collectReferenceLeaves(part,state.banner[part.name=='front'and'front'or'fold'])end\n"]],
 [161, 6, ["    for _,part in ipairs(back:GetChild('body'):GetChildren())do\n", "        local key=bodyKinds[part.name];state.bodyMaterials[key]=state.bodyMaterials[key]or{};collectReferenceLeaves(part,state.bodyMaterials[key])\n"]],
 [159, 1, ["    local plaque=root:GetChild('plaqueFace');state.materials.plaque={plaque}\n"]],
 [151, 7, ["    local back=parts and parts.AbyssDeckBrowserBack or box:GetChild('stsReferenceBack')\n", "    discoverReferencePortraits(state,back:GetChild('portraits'))\n"]],
 [144, 2, ["    if state then return state end\n", "    state={root=root,groups={},materials={},wells={},banner={front={},fold={}},bodyMaterials={},frameParts={}}\n"]],
 [142, 1, []],
 [136, 2, ["            state.frameParts[i]=part;state.materials.frame[i]=part\n"]],
 [129, 1, ["    local capacity=#Theme.officialAssets.stsCardReference.geometry.frameProfiles.power\n"]],
 [89, 17, ["    return referenceRoot(box)and Theme.officialAssets.stsCardReference.geometry or nil\n"]],
 [77, 11, []],
 [71, 2, ["    if root==nil then\n", "        local ok,value=pcall(box.GetChild,box,'stsReferenceChrome')\n"]],
 [69, 1, []],
 [63, 1, []],
 [2, 1, []],
];
export function beforeCardQuality(path,source){
 if(path!=='src/lua/abyss_card_skin.lua'||typeof source!=='string')return source;
 const current=source.replaceAll('\r\n','\n');
 if(hash(current)!=='ed10fea14b769967086a2680856e7f3dd6654619e5dbc64c5d3e7027c8176429')return source;
 const lines=current.match(/[^\n]*\n|[^\n]+$/g);
 for(const [start,removed,prior]of inverse)lines.splice(start,removed,...prior);
 const previous=lines.join('');
 assert.equal(hash(previous),'6ed79b9a09a85782f448f0a20db9c38002ff6d83cd405f80e987e56753fbbf1a','pre-quality card skin source');
 return source.includes('\r\n')?previous.replaceAll('\n','\r\n'):previous;
}
