import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {beforeBossMapScroll} from './helpers/boss-map-scroll-source.mjs';
import {beforeReleaseClosureFixture} from './helpers/release-closure-fixture-source.mjs';

const mapPath='src/lua/abyss_map_ui.lua';
const bossPath='src/lua/abyss_map_boss_visuals.lua';
const read=path=>readFileSync(path,'utf8').replaceAll('\r\n','\n');
const hash=source=>createHash('sha256').update(source).digest('hex');
const crlf=source=>source.replaceAll('\n','\r\n');

test('live map viewport and Boss owner compose with the original Boss scroll inverse',()=>{
 const map=read(mapPath),boss=read(bossPath);
 const predecessor='b69bea854d53da119afd9ea0e8f28fca7d7b984600e3e4b0cedabaab046cb8e8';
 for(const convert of [source=>source,crlf,source=>Buffer.from(source)]){
  const input=convert(map);
  const reads=[];
  const prior=beforeBossMapScroll(mapPath,input,{readSource:path=>{
   reads.push(path);
   assert.equal(path,bossPath);
   return convert(boss);
  }});
  assert.deepEqual(reads,[bossPath]);
  assert.equal(Buffer.isBuffer(prior),Buffer.isBuffer(input));
  assert.equal(hash(prior.toString().replaceAll('\r\n','\n')),predecessor);
  assert.equal(prior.toString().includes('\r\n'),input.toString().includes('\r\n'));
 }
 assert.equal(hash(beforeReleaseClosureFixture(mapPath,map)),
  '645764d987cb57f2cf57db066eeb3e99de967d248b9efabbd3cf65269e7dd379');
});

test('live map successor rejects missing, stale or nonuniform Boss owner bytes on every read',()=>{
 const map=read(mapPath),boss=read(bossPath);
 let owner=boss;
 const check=input=>beforeBossMapScroll(mapPath,input,{
  readSource:path=>{
   assert.equal(path,bossPath);
   if(owner===null)throw Error('missing');
   return owner;
  },
 });
 assert.notEqual(check(map),map);
 for(const drift of [boss+'\n',boss.replace('\n','\r\n'),Buffer.concat([Buffer.from(boss),Buffer.of(255)]),null]){
  owner=drift;
  assert.throws(()=>check(map),/map Boss viewport owner/);
 }
 owner=boss;
 assert.notEqual(check(map),map);
 const noRead={readSource:()=>assert.fail('foreign map input must stay opaque')};
 for(const drift of [map+'\n',map.replace('\n','\r\n'),Buffer.concat([Buffer.from(map),Buffer.of(255)])])
  assert.equal(beforeBossMapScroll(mapPath,drift,noRead),drift);
});
