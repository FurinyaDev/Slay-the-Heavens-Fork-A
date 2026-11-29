// Replay the pre-quality card writer only for the exact candidate bytes. The
// inverse rows address source lines from the end so subsequent offsets stay valid.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const hash=text=>createHash('sha256').update(text).digest('hex');
const inverse=[
 [479, 0, ["    referencePortrait(state,definition,tint)\n"]],
 [472, 6, ["    referenceKind(state,definition,look.templateKind,look.templateMaterials)\n"]],
 [456, 1, ["    local profiles=Theme.officialAssets.stsCardReference.geometry.frameProfiles\n"]],
 [155, 1, ["    for _,part in ipairs(banner:GetChildren())do collectReferenceLeaves(part,state.banner[part.name=='front'and'front'or'fold'])end\n"]],
 [147, 6, ["    for _,part in ipairs(back:GetChild('body'):GetChildren())do\n", "        local key=bodyKinds[part.name];state.bodyMaterials[key]=state.bodyMaterials[key]or{};collectReferenceLeaves(part,state.bodyMaterials[key])\n"]],
 [145, 1, ["    local plaque=root:GetChild('plaqueFace');state.materials.plaque={plaque}\n"]],
 [137, 7, ["    local back=parts and parts.AbyssDeckBrowserBack or box:GetChild('stsReferenceBack')\n", "    discoverReferencePortraits(state,back:GetChild('portraits'))\n"]],
 [131, 1, ["    state={root=root,groups={},materials={},wells={},banner={front={},fold={}},bodyMaterials={},frameParts={}}\n"]],
 [123, 2, ["            state.frameParts[i]=part;state.materials.frame[i]=part\n"]],
 [116, 1, ["    local capacity=#Theme.officialAssets.stsCardReference.geometry.frameProfiles.power\n"]],
 [87, 6, ["    return referenceRoot(box)and Theme.officialAssets.stsCardReference.geometry or nil\n"]],
 [75, 11, []],
 [70, 1, ["        local ok,value=pcall(box.GetChild,box,'stsReferenceChrome')\n"]],
 [2, 1, []],
];
export function beforeCardQuality(path,source){
 if(path!=='src/lua/abyss_card_skin.lua'||typeof source!=='string')return source;
 const current=source.replaceAll('\r\n','\n');
 if(hash(current)!=='77400cb7ac4ed2685addfa9e3cbe3a534077e81e53e28957e57a72dbe782749d')return source;
 const lines=current.match(/[^\n]*\n|[^\n]+$/g);
 for(const [start,removed,prior]of inverse)lines.splice(start,removed,...prior);
 const previous=lines.join('');
 assert.equal(hash(previous),'6ed79b9a09a85782f448f0a20db9c38002ff6d83cd405f80e987e56753fbbf1a','pre-quality card skin source');
 return source.includes('\r\n')?previous.replaceAll('\n','\r\n'):previous;
}
