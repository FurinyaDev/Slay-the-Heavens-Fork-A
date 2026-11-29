// Test-only exact inverse; production always uses the current source.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {restoreExactFixtureHunks} from './exact-fixture-hunks.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const bytes=readFileSync(new URL('../fixtures/event-487-source-inverse.json',import.meta.url),'utf8').replaceAll('\r\n','\n');
assert.equal(hash(bytes),'d26cd94526b156d432f7f3479356a0a4a7323f6ac8064170360e435d36da628c','complete event inverse proof identity');
const proof=JSON.parse(bytes);
// #1080 (92eff90c) adds previews to the exact prior Release owner (95b003d4).
// Unwind only those reviewed bytes before applying the immutable #487 inverse.
const matches=(text,sha256,gitBlob)=>hash(text)===sha256&&
 createHash('sha1').update(`blob ${Buffer.byteLength(text)}\0`).update(text).digest('hex')===gitBlob;
const repeatedReward={
 path:proof.path,
 beforeSha256:'50634aeecabdab8ae5c384c0294cf727a2e9d20ce72ccee2b120856f4e2fdda3',
 afterSha256:'6e01ce94b31a125b0b4600d58d0a90657032512f95b2271eb62e31729c52ecab',
 hunks:[
  {at:11,before:`local function row(choice,title,description,relic)
 return {choice=choice,title=title,description=description,enabled=true,relicId=relic,previewRelicId=relic and 'nloths_gift'}`,
   after:`local function row(choice,title,description,relic,preview)
 return {choice=choice,title=title,description=description,enabled=true,relicId=relic,previewRelicId=preview}`},
  {at:26,before:` for i,id in ipairs(event.relicChoices)do
  local d=definition(run,id)
  local description=repeated and '已经持有礼物：获得圆环，不失去所示遗物。'or'交出所示遗物，获得恩洛斯的礼物。'
  rows[i]=row('trade_'..i,'选择'..(d and d.name or id),description,id)`,
   after:` local circlet=repeated and definition(run,'Circlet')
 local preview=repeated and 'circlet' or 'nloths_gift'
 local description=repeated and ('已经持有礼物：获得'..(circlet and circlet.name or '头环')..'，不失去所示遗物。')
  or '交出所示遗物，获得恩洛斯的礼物。'
 for i,id in ipairs(event.relicChoices)do
  local d=definition(run,id)
  rows[i]=row('trade_'..i,'选择'..(d and d.name or id),description,id,preview)`},
 ],
};
export function beforeNlothRepeatedReward(path,source){
 if(path!==proof.path||typeof source!=='string')return source;
 const normalized=source.replaceAll('\r\n','\n');
 if(normalized.includes('\r')||source!==normalized&&source!==normalized.replaceAll('\n','\r\n'))return source;
 if(!matches(normalized,repeatedReward.afterSha256,'d8e9a2af928b5f657ad5b96fd05b277849e7603e'))return source;
 const prior=restoreExactFixtureHunks(repeatedReward,path,normalized);
 assert(matches(prior,repeatedReward.beforeSha256,'8881ccf2a077bfd4cb3cb4f911cc07ed82c15933'),
  'exact N’loth repeated reward predecessor');
 return source===normalized?prior:prior.replaceAll('\n','\r\n');
}
function beforeRelicPreview(text){
 if(!matches(text,'50634aeecabdab8ae5c384c0294cf727a2e9d20ce72ccee2b120856f4e2fdda3',
  '8881ccf2a077bfd4cb3cb4f911cc07ed82c15933'))return text;
 const preview=",previewRelicId=relic and 'nloths_gift'";
 assert.equal(text.split(preview).length,2,'exact N’loth preview change');
 const prior=text.replace(preview,'');
 assert(matches(prior,'89395ef63c0876b09097b051941e0560e5788ba9b8f863066e02ac146c790605',
  '0a145f7277b12dc7c9b068b4fd1126a78033708d'),'exact N’loth preview predecessor');
 return prior;
}
export function preEvent487Source(path,source){
 if(path!==proof.path||typeof source!=='string')return source;
 const normalized=source.replaceAll('\r\n','\n');
 if(normalized.includes('\r')||source!==normalized&&source!==normalized.replaceAll('\n','\r\n'))return source;
 const text=beforeRelicPreview(beforeNlothRepeatedReward(path,normalized));
 if(hash(text)!==proof.afterSha256)return source;
 const lines=text.split('\n');assert.equal(lines.length,proof.afterLines);
 for(const h of [...proof.hunks].reverse()){assert.deepEqual(lines.slice(h.at,h.at+h.after.length),h.after,'exact event inverse hunk');lines.splice(h.at,h.after.length,...h.before);}
 const prior=lines.join('\n');assert.equal(lines.length,proof.beforeLines);assert.equal(hash(prior),proof.beforeSha256,'complete historical event source identity');
 const forward=[...lines];for(const h of [...proof.hunks].reverse()){assert.deepEqual(forward.slice(h.beforeAt,h.beforeAt+h.before.length),h.before);forward.splice(h.beforeAt,h.before.length,...h.after);}
 assert.equal(forward.join('\n'),text,'exact event forward identity');return prior;
}
