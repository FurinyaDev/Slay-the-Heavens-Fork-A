import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const entry = fileURLToPath(new URL('./entry-query.mjs', import.meta.url));
const sourceSha256 = 'c33a11a52a8cdc3878cf4ad89edfdfb6b1f2fd4a0ac502fda83308df9f3359b7';
const levelIdentity = '1073742706';
const key = 'sth.exp.first-registered';

function run(t, overrides = {}) {
  const root = process.env.STH_ACHIEVEMENT_ENTRY_MCP_ROOT;
  assert(root, 'Set STH_ACHIEVEMENT_ENTRY_MCP_ROOT to the pinned, built MCP checkout');
  const toolRoot = resolve(root);
  const scratch = mkdtempSync(join(tmpdir(), 'sth-achievement-entry-test-'));
  t.after(() => rmSync(scratch, {recursive: true, force: true}));
  const output = join(scratch, 'output');
  const mapPath = join(toolRoot, 'tests', 'fixtures', 'editor-2026-11-18-terrain-sample.gil');
  const config = join(scratch, 'binding.json');
  writeFileSync(config, JSON.stringify({mapPath, sourceSha256, levelIdentity, key, serial: 2, ...overrides}));
  const result = spawnSync(process.execPath, [entry, toolRoot, output, config], {encoding: 'utf8', timeout: 120_000});
  assert.ifError(result.error);
  return {result, output};
}

test('compiles exactly one bound ordinary query into a player graph and reads the candidate back', t => {
  const {result, output} = run(t);
  assert.equal(result.status, 0, result.stderr);
  const receipt = JSON.parse(readFileSync(join(output, 'entry-query-receipt.json'), 'utf8'));
  assert.deepEqual(receipt.source, {sourceSha256, levelIdentity});
  assert.deepEqual(receipt.registration, {key, serial: 2});
  assert.equal(receipt.graph.nodeCount > 0, true);
  assert.equal(receipt.graph.playerAttached, true);
  assert.equal(receipt.graph.query.nodeId, 644);
  assert.equal(receipt.graph.query.serial, 2);
  assert.equal(receipt.achievementDomain.status, 'byte-identical');
  assert.equal(receipt.officialImport, 'not_run');
  assert.equal(receipt.runtime, 'not_run');
  assert(existsSync(receipt.output.mapPath));
});

for (const [label, overrides, expected] of [
  ['stale SHA-256', {sourceSha256: '0'.repeat(64)}, /Source GIL SHA-256 differs/u],
  ['stale level identity', {levelIdentity: '1073742707'}, /Source GIL level identity differs/u],
  ['unregistered ordinary serial', {serial: 999}, /Ordinary achievement serial 999 is not registered/u],
]) {
  test(`rejects ${label} before writing any graph`, t => {
    const {result, output} = run(t, overrides);
    assert.equal(result.status, 1);
    assert.match(result.stderr, expected);
    assert.equal(existsSync(join(output, 'entry-query-receipt.json')), false);
    assert.equal(existsSync(join(output, 'scenes')), false);
  });
}
