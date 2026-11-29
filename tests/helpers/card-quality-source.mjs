// Replay the pre-quality card writer only for the exact candidate bytes. The
// inverse rows address source lines from the end so subsequent offsets stay valid.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const hash=text=>createHash('sha256').update(text).digest('hex');
const inverse=[
 [490, 1, []],
 [485, 0, ["    referencePortrait(state,definition,tint)\n"]],
 [478, 6, ["    referenceKind(state,definition,look.templateKind,look.templateMaterials)\n"]],
 [462, 1, ["    local profiles=Theme.officialAssets.stsCardReference.geometry.frameProfiles\n"]],
 [263, 1, []],
 [221, 1, []],
 [198, 1, []],
 [158, 1, ["    for _,part in ipairs(banner:GetChildren())do collectReferenceLeaves(part,state.banner[part.name=='front'and'front'or'fold'])end\n"]],
 [150, 6, ["    for _,part in ipairs(back:GetChild('body'):GetChildren())do\n", "        local key=bodyKinds[part.name];state.bodyMaterials[key]=state.bodyMaterials[key]or{};collectReferenceLeaves(part,state.bodyMaterials[key])\n"]],
 [148, 1, ["    local plaque=root:GetChild('plaqueFace');state.materials.plaque={plaque}\n"]],
 [140, 7, ["    local back=parts and parts.AbyssDeckBrowserBack or box:GetChild('stsReferenceBack')\n", "    discoverReferencePortraits(state,back:GetChild('portraits'))\n"]],
 [133, 2, ["    if state then return state end\n", "    state={root=root,groups={},materials={},wells={},banner={front={},fold={}},bodyMaterials={},frameParts={}}\n"]],
 [131, 1, []],
 [125, 2, ["            state.frameParts[i]=part;state.materials.frame[i]=part\n"]],
 [118, 1, ["    local capacity=#Theme.officialAssets.stsCardReference.geometry.frameProfiles.power\n"]],
 [88, 7, ["    return referenceRoot(box)and Theme.officialAssets.stsCardReference.geometry or nil\n"]],
 [76, 11, []],
 [70, 2, ["    if root==nil then\n", "        local ok,value=pcall(box.GetChild,box,'stsReferenceChrome')\n"]],
 [68, 1, []],
 [2, 1, []],
];
export function beforeCardQuality(path,source){
 if(path!=='src/lua/abyss_card_skin.lua'||typeof source!=='string')return source;
 const current=source.replaceAll('\r\n','\n');
 if(hash(current)!=='b6f3b578174f9cedebcc1cea332598c73995dd8287e47e5e8a3f940fab4f55e3')return source;
 const lines=current.match(/[^\n]*\n|[^\n]+$/g);
 for(const [start,removed,prior]of inverse)lines.splice(start,removed,...prior);
 const previous=lines.join('');
 assert.equal(hash(previous),'6ed79b9a09a85782f448f0a20db9c38002ff6d83cd405f80e987e56753fbbf1a','pre-quality card skin source');
 return source.includes('\r\n')?previous.replaceAll('\n','\r\n'):previous;
}
