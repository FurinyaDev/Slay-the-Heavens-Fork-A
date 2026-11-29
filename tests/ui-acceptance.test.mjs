import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { artFeatureReceipt } from '../scripts/art-features.mjs';
import { payloadDigest, sourceInputs } from '../scripts/build-native-candidate.mjs';
import { fileRecord, sha256 } from '../scripts/evidence-files.mjs';
import { loadUiReferences, reusedReference } from '../scripts/check-ui-references.mjs';
import { approvedDesignDigest, criticalUiChecks, reviewUiAcceptance, uiCandidateTargetVersion, verifyUiCandidateInputs } from '../scripts/verify-ui-acceptance.mjs';

function hostedUiFixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'abyss-hosted-ui-'));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  const root = join(directory, 'source');
  const toolRoot = join(directory, 'mcp');
  mkdirSync(join(root, 'scripts'), {recursive: true});
  mkdirSync(join(toolRoot, 'src'), {recursive: true});
  const sourcePath = join(toolRoot, 'src/scene-save.mjs');
  const helperPath = join(root, 'scripts/native-client-check.mjs');
  const candidateFile = join(directory, 'candidate.gil');
  writeFileSync(join(root, 'package.json'), '{"version":"2.2.0"}');
  writeFileSync(sourcePath, 'encoder');
  writeFileSync(helperPath, 'helper');
  writeFileSync(candidateFile, 'downloaded candidate');
  const source = fileRecord(sourcePath);
  const helper = fileRecord(helperPath);
  const toolchainIdentity = {sourcePath, helperPath, sourceSha256: source.sha256, sourceBytes: source.bytes,
    helperSha256: helper.sha256, helperBytes: helper.bytes};
  const artFeatures = artFeatureReceipt({});
  const inputs = sourceInputs(root, {artFeatures: artFeatures.flags, toolchainIdentity});
  const encoderPayloadPaths = ['D:/actions/mcp/src/scene-save.mjs', 'D:/actions/source/scripts/native-client-check.mjs'];
  const [encoder, check] = inputs.slice(-2);
  const receipt = {
    receiptSchema: 'github-actions-gil-v1', candidate: {path: 'candidate.gil', sha256: fileRecord(candidateFile).sha256},
    buildId: 'fixture-build', release: {version: 'v2.2.0'}, artFeatures, encoderPayloadPaths,
    toolchainIdentity: {...toolchainIdentity, sourcePath: 'src/scene-save.mjs', helperPath: 'scripts/native-client-check.mjs'},
    payloadDigest: payloadDigest([...inputs.slice(0, -2), {...encoder, path: encoderPayloadPaths[0]},
      {...check, path: encoderPayloadPaths[1]}]),
  };
  return {directory, root, toolRoot, sourcePath, candidateFile, receipt, inputs};
}

test('UI acceptance verifies hosted candidate bytes using local encoder files and the original payload labels', t => {
  const {root, toolRoot, sourcePath, candidateFile, receipt, inputs} = hostedUiFixture(t);
  const originalToolRoot = process.env.MILIASTRA_MCP_ROOT;
  process.env.MILIASTRA_MCP_ROOT = toolRoot;
  t.after(() => {
    if (originalToolRoot === undefined) delete process.env.MILIASTRA_MCP_ROOT;
    else process.env.MILIASTRA_MCP_ROOT = originalToolRoot;
  });
  const verify = () => verifyUiCandidateInputs(receipt, candidateFile, {root});
  assert.notEqual(receipt.payloadDigest, payloadDigest(inputs));
  assert.doesNotThrow(verify);
  writeFileSync(sourcePath, 'changed encoder');
  assert.throws(verify, /Native UI encoder input changed: source/);
  writeFileSync(sourcePath, 'encoder');
  writeFileSync(candidateFile, 'different candidate');
  assert.throws(verify, /Candidate receipt\/payload is stale/);
});

test('UI CLI accepts raw startup evidence from the frozen source and rejects other candidates, builds and runs', t => {
  const {directory, root, toolRoot, candidateFile, receipt} = hostedUiFixture(t);
  const manifest = join(directory, 'review.json');
  const startupFile = join(directory, 'startup-evidence.json');
  const runId = 'current-run';
  const runDir = join(directory, runId);
  const log = join(runDir, 'log.gia');
  const prints = [{clientScript: true, text: 'ABYSS_BUILD fixture-build'}, {clientScript: true, text: 'ABYSS_UI ready'}];
  mkdirSync(runDir);
  writeFileSync(log, JSON.stringify(prints));
  writeFileSync(join(directory, 'candidate.json'), JSON.stringify(receipt));
  writeFileSync(manifest, '{}');
  writeFileSync(join(toolRoot, 'src/debug-log.mjs'), `
    import { createHash } from 'node:crypto';
    export const inspectDebugLog = bytes => ({
      prints: JSON.parse(bytes), nextOffset: null, sourceHash: createHash('sha256').update(bytes).digest('hex'),
    });
  `);
  const expected = {runId, runDir, mapPath: candidateFile, buildId: receipt.buildId,
    candidateHash: receipt.candidate.sha256, startedAt: 0};
  const statusSnapshot = {state: 'succeeded', runId, runDir,
    steps: [{step: 'log-subscribed', clientScripts: true}], log: {file: log, prints}};
  const verify = (changes = {}) => {
    const context = {...expected, ...changes};
    writeFileSync(join(runDir, 'request.json'), JSON.stringify({runDir, mapPath: context.mapPath, clientScriptLog: true}));
    writeFileSync(startupFile, JSON.stringify({runId, buildId: receipt.buildId,
      candidateHash: receipt.candidate.sha256, expected: context, statusSnapshot}));
    return spawnSync(process.execPath, ['scripts/verify-ui-acceptance.mjs', '--source-root', root, manifest, candidateFile],
      {encoding: 'utf8', env: {...process.env, MILIASTRA_MCP_ROOT: toolRoot}});
  };
  assert.match(verify().stderr, /UI acceptance incomplete/, 'valid startup reaches screenshot acceptance');
  const anotherMap = join(directory, 'another.gil');
  writeFileSync(anotherMap, readFileSync(candidateFile));
  for (const changes of [{mapPath: anotherMap}, {candidateHash: 'f'.repeat(64)}, {buildId: 'other-build'}, {runId: 'other-run'}]) {
    assert.match(verify(changes).stderr, /Startup evidence belongs to another candidate\/build\/run/);
  }
});

test('UI proof accepts complete decoded fixture and rejects missing fields, changed images and invalid reviews',()=>{
  const dir=mkdtempSync(join(tmpdir(),'abyss-ui-proof-'));
  try {
    const image=join(dir,'actual.png');
    const result=spawnSync(process.env.ABYSS_PYTHON||'python',['-c','from PIL import Image; import sys; Image.new("RGB",(2,2)).save(sys.argv[1])',image],{encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
    const hash='a'.repeat(64),imageHash=sha256(readFileSync(image));
    const expected={candidateHash:hash,buildId:'fixture',runId:'fixture-run',payloadDigest:'b'.repeat(64),baselineRevision:'c'.repeat(64)};
    const manifest={schemaVersion:1,buildId:expected.buildId,runId:expected.runId,payloadDigest:expected.payloadDigest,baselineRevision:expected.baselineRevision,
      screens:Object.fromEntries(Object.entries(criticalUiChecks).map(([screen,fields])=>[screen,{
        status:'pass',candidateHash:hash,buildId:'fixture',runId:'fixture-run',baseline:'actual.png',baselineHash:imageHash,
        captureSource:'official-client',deviceClass:'phone',inputMethod:'touch',deviceModel:'synthetic validator fixture only',
        screenshot:'actual.png',screenshotHash:imageHash,reviewer:'fixture only',reviewedAt:'2026-10-01T00:00:00Z',
        reviewScope:'validator fixture, not real game acceptance',operations:['fixture click'],unresolved:[],sharedScreenshotReason:'synthetic shared fixture for validator only',
        checks:Object.fromEntries(fields.map(field=>[field,true])),
      }]))};
    const options={evidenceRoot:dir,baselineRoot:dir},check=m=>reviewUiAcceptance(m,expected,options);
    assert.deepEqual(check(manifest),[]);
    const oldMenu=structuredClone(manifest);
    delete oldMenu.screens.menu.checks.title;
    delete oldMenu.screens.menu.checks.quit;
    oldMenu.screens.menu.checks.instructions=true;
    for(const field of ['title','quit'])assert(check(oldMenu).includes(`menu: ${field} not verified in game`));
    const selection = {targetVersion:'v2.0.0', status:'APPROVED', acceptanceScreen:'menu', reference:{sha256:imageHash}};
    assert.deepEqual(reviewUiAcceptance(manifest,expected,{...options,references:[selection]}),[]);
    const stale = {...selection, status:'SUPERSEDED'};
    assert(reviewUiAcceptance(manifest,expected,{...options,references:[stale]}).some(e=>e.includes('retired design reference')));
    const mismatched = {...selection, reference:{sha256:'f'.repeat(64)}};
    assert(reviewUiAcceptance(manifest,expected,{...options,references:[mismatched]}).some(e=>e.startsWith('menu:')&&e.includes('approved screen reference required')));
    for(const [field,value,match] of [['reviewedAt','bad date',/reviewed/],['reviewedAt','2026-02-31T00:00:00Z',/reviewed/],['reviewer','',/reviewed/],['screenshot','missing.png',/screenshot/],['screenshotHash','f'.repeat(64),/hash mismatch/],['runId','other',/another build/]]) {
      const bad=structuredClone(manifest);bad.screens.battle[field]=value;assert(check(bad).some(e=>match.test(e)),field);
    }
    for (const screen of ['character','potions','exit','battleHud','battleMobileAim']) {
      assert.ok(criticalUiChecks[screen]?.length, screen);
      const absent = structuredClone(manifest); delete absent.screens[screen];
      assert(check(absent).some(error => error.startsWith(`${screen}:`)), screen);
      for (const field of criticalUiChecks[screen]) {
        const incomplete = structuredClone(manifest); delete incomplete.screens[screen].checks[field];
        assert(check(incomplete).some(error => error.includes(`${screen}: ${field} not verified in game`)), `${screen}/${field}`);
      }
    }
    const missing=structuredClone(manifest);delete missing.screens.battle.checks.actorHpAndMaxHp;
    assert(check(missing).some(e=>e.includes('actorHpAndMaxHp')));
    for(const [field,value,match]of [['captureSource','simulator',/official client capture/],['deviceClass','pc',/actual phone/],['inputMethod','mouse',/actual phone/],['deviceModel','',/actual phone/]]){
      const bad=structuredClone(manifest);bad.screens.battleMobileAim[field]=value;
      assert(check(bad).some(e=>match.test(e)),field);
    }
    for(const field of ['gold','hpAndMaxHp']) {
      assert(criticalUiChecks.map.includes(field));
      const absent=structuredClone(manifest);delete absent.screens.map.checks[field];
      assert(check(absent).some(e=>e.includes(field)));
    }
    mkdirSync(join(dir,'directory.png'));writeFileSync(join(dir,'empty.png'),'');
    for(const screenshot of ['directory.png','empty.png']) {
      const invalid=structuredClone(manifest);invalid.screens.battle.screenshot=screenshot;
      assert(check(invalid).some(e=>e.includes('screenshot missing or invalid')));
    }
    const shared=structuredClone(manifest);delete shared.screens.battle.sharedScreenshotReason;
    assert(check(shared).some(e=>e.includes('shared screenshot')));
    writeFileSync(image,'fake png');
    for(const row of Object.values(manifest.screens))row.baselineHash=row.screenshotHash=sha256(readFileSync(image));
    assert(check(manifest).some(error=>error.includes('Image decode failed')));
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('published menu approval accepts its recorded reference image and rejects another real image', () => {
  const references = loadUiReferences();
  const image = 'docs/evidence/sts1-main-menu-20261121/original-sts1-reference.jpg';
  const imageHash = '07ba0a65572376c22c687436afba469993376184a58126578aca52ab00fcd39e';
  const expected = {
    buildId: 'fixture', runId: 'fixture-run', payloadDigest: 'b'.repeat(64),
    candidateHash: 'a'.repeat(64), baselineRevision: 'c'.repeat(64), targetVersion: 'v2.0.0',
  };
  const otherImage = 'docs/evidence/sts1-main-menu-20261121/runtime-menu-normal.png';
  const otherHash = sha256(readFileSync(otherImage));
  const manifest = {
    schemaVersion: 1, buildId: expected.buildId, runId: expected.runId, payloadDigest: expected.payloadDigest,
    baselineRevision: expected.baselineRevision,
    screens: {menu: {
      status: 'pass', candidateHash: expected.candidateHash, buildId: expected.buildId, runId: expected.runId,
      baseline: image, baselineHash: imageHash, screenshot: otherImage, screenshotHash: otherHash,
      captureSource: 'official-client', reviewer: 'validator fixture', reviewedAt: '2026-10-01T00:00:00Z',
      reviewScope: 'asset identity fixture only', operations: ['test start'], unresolved: [],
      checks: Object.fromEntries(criticalUiChecks.menu.map(field => [field, true])),
    }},
  };
  const errors = (targetVersion = expected.targetVersion, rows = references) =>
    reviewUiAcceptance(manifest, {...expected, targetVersion}, {references: rows}).filter(error => error.startsWith('menu:'));
  assert.deepEqual(errors(), []);
  assert.deepEqual(errors('v2.2.0'), []);
  const menu = references.find(row => row.acceptanceScreen === 'menu');
  const changedMenu = {...menu, targetVersion: 'v2.2.0', acceptanceScreen: undefined, acceptanceImage: undefined};
  assert(errors('v2.2.0', [...references, changedMenu]).includes('menu: current approved screen reference required'));
  manifest.screens.menu.baseline = otherImage;
  manifest.screens.menu.baselineHash = otherHash;
  assert(errors().some(error => error.includes('approved screen reference required')));
});

test('new links and hash references may not reuse a retired approval image', () => {
  const approved = loadUiReferences().find(row => row.acceptanceScreen === 'menu');
  const retired = {...approved, acceptanceScreen: undefined, status: 'SUPERSEDED'};
  const source = 'docs/design/UI_DESIGN.md';
  const image = approved.acceptanceImage;
  const pathMatch = reusedReference('[旧图](../evidence/sts1-main-menu-20261121/original-sts1-reference.jpg)', source, [retired]);
  const shaMatch = reusedReference(image.sha256, 'PR description', [retired]);
  assert.deepEqual(pathMatch?.reference, image);
  assert.deepEqual(shaMatch?.reference, image);
  assert.deepEqual(reusedReference(approved.reference.path, source, [retired])?.reference, approved.reference);
});

test('v2.2 uses its registered design and checks the approved selection contents', () => {
  const references = loadUiReferences();
  assert.notEqual(approvedDesignDigest(undefined, references, 'v2.2.0'), approvedDesignDigest(undefined, references, 'v2.0.0'));
  assert.throws(() => approvedDesignDigest(undefined, references, 'v2.3.0'), /No approved UI design for v2\.3\.0/);
  const checks = Object.fromEntries(criticalUiChecks.character.filter(field => field !== 'initialDeck').map(field => [field, true]));
  checks.initialRelic = true;
  const manifest = {screens: {character: {status: 'pass', checks}}};
  const getErrors = targetVersion => reviewUiAcceptance(manifest, {targetVersion}, {references});
  assert(getErrors('v2.0.0').includes('character: initialDeck not verified in game'));
  assert(!getErrors('v2.2.0').includes('character: initialDeck not verified in game'));
  delete checks.initialRelic;
  assert(getErrors('v2.2.0').includes('character: initialRelic not verified in game'));
  delete checks.confirm;
  assert(getErrors('v2.2.0').includes('character: confirm not verified in game'));
});

test('receipt cannot substitute a different engineering version for the verified package', () => {
  const root = mkdtempSync(join(tmpdir(), 'abyss-ui-version-'));
  try {
    writeFileSync(join(root, 'package.json'), JSON.stringify({version: '2.2.0'}));
    assert.equal(uiCandidateTargetVersion({release: {version: 'v2.2.0'}}, root), 'v2.2.0');
    assert.equal(uiCandidateTargetVersion({}, root), 'v2.2.0');
    assert.throws(() => uiCandidateTargetVersion({release: {version: 'v2.0.0'}}, root), /release version differs/);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});


test('approved baseline binds only active approvals for the candidate version', () => {
  const root = mkdtempSync(join(tmpdir(), 'abyss-current-ui-baseline-'));
  try {
    const design = join(root,'docs','design');
    for (const name of ['prototype', 'screens', 'ui-canvas']) mkdirSync(join(design,name),{recursive:true});
    const codePath = 'scripts/menu-layout.mjs', state = 'menuPanel';
    mkdirSync(join(root,'scripts')); writeFileSync(join(root,codePath),'export {};');
    const create = (revision,status,path,text) => {
      writeFileSync(join(root,path),text);
      return {codePath,state,targetVersion:'v2.0.0',revision,status,backlogTask:'TASK-103',
        reference:{path,sha256:sha256(text)},supersedes:[]};
    };
    const path = 'docs/design/approved.png', archive = 'docs/design/ui-canvas/PatchNotes.dc.html';
    const active = create('current','APPROVED',path,'approved menu');
    const old = create('historical','SUPERSEDED',archive,'retired canvas');
    function writeIndex(references) {
      writeFileSync(join(design,'ui-references.json'),JSON.stringify({references}));
    }
    writeIndex([active,old]);
    const before = approvedDesignDigest(design);
    writeFileSync(join(design,'prototype','menu.html'),'old HTML');
    writeFileSync(join(design,'screens','menu.png'),'old image');
    writeIndex([active,create('historical','SUPERSEDED',archive,'retired update')]);
    assert.equal(approvedDesignDigest(design),before);
    writeFileSync(join(root,path),'changed');
    assert.throws(()=>approvedDesignDigest(design),/SHA-256 mismatch/);
    writeIndex([create('next','APPROVED',path,'changed'),old]);
    writeFileSync(join(root,archive),'retired canvas');
    assert.notEqual(approvedDesignDigest(design),before);
    for (const checks of Object.values(criticalUiChecks)) {
      for (const check of ['native1280x720','pcSafeArea','mobileSafeArea','fontAndLayers','input','capacityAndPerformance']) assert.ok(checks.includes(check));
    }
  } finally { rmSync(root,{recursive:true,force:true}); }
});
