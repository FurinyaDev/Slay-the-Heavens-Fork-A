// Exact current fixture additions for the live refined Host bootstrap.
import assert from 'node:assert/strict';
import {restoreExactFixtureHunks} from './exact-fixture-hunks.mjs';
import {exactSourceMatches} from './source-fingerprint.mjs';

const fixtures={
 "tests/enemy-status-hand-clearance.test.mjs": {
  "path": "tests/enemy-status-hand-clearance.test.mjs",
  "before": {
   "sha256": "53a67174dfde3ba1193fbc079936a1d96618ccef63d76ea5e5f11aec01763f2c",
   "gitBlob": "73459fda5be317f3bf28a8db81901a69161cc88f"
  },
  "after": {
   "sha256": "dd0a6fd59d752cf5e213aaf31accd32bdd5929a2efe71898be8984ec122e1d9a",
   "gitBlob": "27f5dda8d43217952188af6ded34a985859e380a"
  },
  "hunks": [
   {
    "at": 8,
    "before": "import {buildLuaData,luaString} from '../scripts/build-lua-data.mjs';\nconst require=createRequire(import.meta.url);",
    "after": "import {buildLuaData,luaString} from '../scripts/build-lua-data.mjs';\nimport {bindRefinedCardQuality,withRefinedCardQuality} from './helpers/refined-card-quality-host.mjs';\nconst require=createRequire(import.meta.url);"
   },
   {
    "at": 16,
    "before": " buildUI(out,undefined,{officialAssets:true,refinedReleaseMonsterArt:true,nativePageLifecycle:true,experimentalCharacters:false});\n const lua=require.resolve('fengari-node-cli/src/lua-cli.js');",
    "after": " buildUI(out,undefined,{officialAssets:true,refinedReleaseMonsterArt:true,nativePageLifecycle:true,experimentalCharacters:false});\n bindRefinedCardQuality(out);\n const lua=require.resolve('fengari-node-cli/src/lua-cli.js');"
   },
   {
    "at": 24,
    "before": " ]){\n  const result=spawnSync(process.execPath,[lua,'-e',`dofile('tests/lua/support/${fixture}.lua')`],{env,encoding:'utf8',timeout:60_000});\n  assert.ifError(result.error);",
    "after": " ]){\n  const execute=`dofile('tests/lua/support/${fixture}.lua')`;\n  const run=fixture==='release_guardian_clearance'?withRefinedCardQuality(execute):execute;\n  const result=spawnSync(process.execPath,[lua,'-e',run],{env,encoding:'utf8',timeout:60_000});\n  assert.ifError(result.error);"
   }
  ]
 },
 "tests/sts-page-reveal.test.mjs": {
  "path": "tests/sts-page-reveal.test.mjs",
  "before": {
   "sha256": "4cd76af76108e48ad43896b5af86f42a5c9bb544bbbbee265e9fef0a36d5d097",
   "gitBlob": "e377fb6b06751146e7195796c21140649fd5161f"
  },
  "after": {
   "sha256": "8cf523b6715445d130c4b9c801be6d493d8a1a53409b36e47525332839289ac9",
   "gitBlob": "159e438dd3f261f909f20dabde1332e560c55ccf"
  },
  "hunks": [
   {
    "at": 7,
    "before": "import {buildUI} from '../scripts/build-ui.mjs';\nconst require=createRequire(import.meta.url);",
    "after": "import {buildUI} from '../scripts/build-ui.mjs';\nimport {bindRefinedCardQuality,withRefinedCardQuality} from './helpers/refined-card-quality-host.mjs';\nconst require=createRequire(import.meta.url);"
   },
   {
    "at": 300,
    "before": " buildUI(out,undefined,{officialAssets:true,refinedReleaseMonsterArt:true,nativePageLifecycle:true});\n const source=`package.path=${luaString(out.replaceAll('\\\\','/')+'/?.lua;src/lua/?.lua;')}..package.path`;\n lua(`${source}\ndofile('tests/lua/support/map_room_reveal.lua')\nprint('PAGE_REVEAL_PASS')`);",
    "after": " buildUI(out,undefined,{officialAssets:true,refinedReleaseMonsterArt:true,nativePageLifecycle:true});\n bindRefinedCardQuality(out);\n const source=`package.path=${luaString(out.replaceAll('\\\\','/')+'/?.lua;src/lua/?.lua;')}..package.path`;\n lua(`${source}\n${withRefinedCardQuality(\"dofile('tests/lua/support/map_room_reveal.lua')\")}\nprint('PAGE_REVEAL_PASS')`);"
   }
  ]
 },
 "tests/run-hud-inventory.test.mjs": {
  "path": "tests/run-hud-inventory.test.mjs",
  "before": {
   "sha256": "318dfd770cc621d220be1cbfa9a010fde3fcd9742a6ee4608bf668aa20d08fd3",
   "gitBlob": "f6ed6fdac662ade5426108a286a25da3fc0bfb2c"
  },
  "after": {
   "sha256": "b4b581fabd997c619972d4c4e156ac085e1f9dcd19b6d1e015adf08d6f1c5a97",
   "gitBlob": "fcb00cecb9f931a0697cdb3363e3af07e97730dc"
  },
  "hunks": [
   {
    "at": 8,
    "before": "import {buildLuaData,luaString,toLua} from '../scripts/build-lua-data.mjs';\nconst require=createRequire(import.meta.url);\nlet dir;\ntest.before(()=>{dir=mkdtempSync(join(tmpdir(),'run-hud-'));buildLuaData('data',join(dir,'abyss_data.lua'));buildUI(dir,undefined,{officialAssets:true,nativePageLifecycle:true,refinedReleaseMonsterArt:true});});\ntest.after(()=>rmSync(dir,{recursive:true,force:true}));",
    "after": "import {buildLuaData,luaString,toLua} from '../scripts/build-lua-data.mjs';\nimport {bindRefinedCardQuality,withRefinedCardQuality} from './helpers/refined-card-quality-host.mjs';\nconst require=createRequire(import.meta.url);\nlet dir;\ntest.before(()=>{dir=mkdtempSync(join(tmpdir(),'run-hud-'));buildLuaData('data',join(dir,'abyss_data.lua'));buildUI(dir,undefined,{officialAssets:true,nativePageLifecycle:true,refinedReleaseMonsterArt:true});bindRefinedCardQuality(dir);});\ntest.after(()=>rmSync(dir,{recursive:true,force:true}));"
   },
   {
    "at": 16,
    "before": " const suite=mode.startsWith('numbers-')?'run_hud_numbers':mode.endsWith('-layout')?'release_run_layout':mode==='mobile'||mode==='events'?'mobile_run_hud_geometry':'run_hud_inventory';\n const prelude=`package.path=${luaString(dir+'/?.lua;src/lua/?.lua')}\\nfor _,n in ipairs(${toLua(modules)})do package.preload[n]=assert(loadfile(${luaString(dir+'/')}..n..'.lua'))end\\nlocal Game=require('abyss_game_ui');local create=Game.new;local F\\nGame.new=function(root,data,presentation,event,platform)\\n platform.nativePageLifecycle=true;platform.campaign=${mode==='lifecycle'};if platform.campaign then platform.campaignProfile='full-source';platform.readNeowHistory=function()return {bossCount=0}end end\\n for _,n in ipairs({'nodePanel','choicePanel'})do local p=root:GetChild(n);local prior=getmetatable(p);local active=true;setmetatable(p,{__index=function(c,k)if k=='active'then return active end;return prior.__index(c,k)end,__newindex=function(c,k,v)assert(k~='active');return prior.__newindex(c,k,v)end});p.SetActive=function(c,v)active=v;F.setEngineActive(c,v)end end\\n return create(root,data,presentation,event,platform)end\\nF=dofile('tests/lua/support/game_ui_fixture.lua')\\nassert(loadfile(${luaString('tests/lua/support/'+suite+'.lua')}))(${luaString(mode)})`;\n const executable=process.env.ABYSS_HUD_LUA;",
    "after": " const suite=mode.startsWith('numbers-')?'run_hud_numbers':mode.endsWith('-layout')?'release_run_layout':mode==='mobile'||mode==='events'?'mobile_run_hud_geometry':'run_hud_inventory';\n const execute=`assert(loadfile(${luaString('tests/lua/support/'+suite+'.lua')}))(${luaString(mode)})`;\n const prelude=`package.path=${luaString(dir+'/?.lua;src/lua/?.lua')}\\nfor _,n in ipairs(${toLua(modules)})do package.preload[n]=assert(loadfile(${luaString(dir+'/')}..n..'.lua'))end\\nlocal Game=require('abyss_game_ui');local create=Game.new;local F\\nGame.new=function(root,data,presentation,event,platform)\\n platform.nativePageLifecycle=true;platform.campaign=${mode==='lifecycle'};if platform.campaign then platform.campaignProfile='full-source';platform.readNeowHistory=function()return {bossCount=0}end end\\n for _,n in ipairs({'nodePanel','choicePanel'})do local p=root:GetChild(n);local prior=getmetatable(p);local active=true;setmetatable(p,{__index=function(c,k)if k=='active'then return active end;return prior.__index(c,k)end,__newindex=function(c,k,v)assert(k~='active');return prior.__newindex(c,k,v)end});p.SetActive=function(c,v)active=v;F.setEngineActive(c,v)end end\\n return create(root,data,presentation,event,platform)end\\nF=dofile('tests/lua/support/game_ui_fixture.lua')\\n${withRefinedCardQuality(execute)}`;\n const executable=process.env.ABYSS_HUD_LUA;"
   }
  ]
 },
 // The integration reader is itself a frozen input to older CI evidence.
 "tests/helpers/integrated-ci-source.mjs": {
  "path": "tests/helpers/integrated-ci-source.mjs",
  "before": {
   "sha256": "2f7542fdeebd2b7fa58080883efa3d40f52bfc59199bc5a6f6711c86a6df76b0",
   "gitBlob": "88a42e54559e7fe5c900d0f00439755a9cd57d64"
  },
  "after": {
   "sha256": "44c306ec8379f9f7586538375266b131da8b526823d2c66c617fa0cc93a0667a",
   "gitBlob": "12c2f14422517a88d90dc446313c99ce54afa130"
  },
  "hunks": [
   {
    "at": 11,
    "before": "import {beforeBattlePeriphery} from './battle-periphery-source.mjs';\nconst hash=s=>createHash('sha256').update(s).digest('hex'),norm=s=>s.replaceAll('\\r\\n','\\n');",
    "after": "import {beforeBattlePeriphery} from './battle-periphery-source.mjs';\nimport {beforeRefinedCardQualityFixture} from './refined-card-quality-fixture-source.mjs';\nconst hash=s=>createHash('sha256').update(s).digest('hex'),norm=s=>s.replaceAll('\\r\\n','\\n');"
   },
   {
    "at": 141,
    "before": "function matchesIntegratedEvidence(path,source,binding){\n if(!exactSourceMatches(source,binding))return false;",
    "after": "function matchesIntegratedEvidence(path,source,binding){\n source=beforeRefinedCardQualityFixture(path,source);\n if(!exactSourceMatches(source,binding))return false;"
   },
   {
    "at": 148,
    "before": "function beforeIntegrationEvidence(path,source){\n const binding=Object.hasOwn(integratedEvidenceSuccessors,path)?integratedEvidenceSuccessors[path]",
    "after": "function beforeIntegrationEvidence(path,source){\n source=beforeRefinedCardQualityFixture(path,source);\n const binding=Object.hasOwn(integratedEvidenceSuccessors,path)?integratedEvidenceSuccessors[path]"
   },
   {
    "at": 229,
    "before": "  const source=read(path,'utf8');\n  if(Object.hasOwn(jsInventorySuccessors,path)&&exactSourceMatches(source,jsInventorySuccessors[path]))continue;\n  const preflight=beforePreflightSource(path,source);",
    "after": "  const source=read(path,'utf8');\n  if(Object.hasOwn(jsInventorySuccessors,path)&&matchesIntegratedEvidence(path,source,jsInventorySuccessors[path]))continue;\n  const preflight=beforePreflightSource(path,source);"
   }
  ]
 }
};

export function beforeRefinedCardQualityFixture(path,raw){
 const fixture=Object.hasOwn(fixtures,path)&&fixtures[path];
 if(!fixture)return raw;
 const binary=Buffer.isBuffer(raw),source=binary?raw.toString('utf8'):raw;
 if(typeof source!=='string'||binary&&!Buffer.from(source).equals(raw))return raw;
 const lf=source.replaceAll('\r\n','\n');
 if(lf.includes('\r')||(source!==lf&&source!==lf.replaceAll('\n','\r\n'))||!exactSourceMatches(lf,fixture.after))return raw;
 const inverse={path,beforeSha256:fixture.before.sha256,afterSha256:fixture.after.sha256,hunks:fixture.hunks};
 const prior=restoreExactFixtureHunks(inverse,path,lf);
 assert(exactSourceMatches(prior,fixture.before),'exact pre-quality fixture: '+path);
 const formatted=source===lf?prior:prior.replaceAll('\n','\r\n');
 return binary?Buffer.from(formatted):formatted;
}
