import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, realpathSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, extname, isAbsolute, join, relative, resolve, sep} from 'node:path';
import {pathToFileURL} from 'node:url';

const [toolPath, outputPath, inputPath, ...extra] = process.argv.slice(2);
assert(toolPath && outputPath && inputPath && !extra.length,
  'Usage: node entry-query.mjs <built-MCP-root> <new-output-directory> <binding.json>');

const input = JSON.parse(readFileSync(inputPath, 'utf8'));
assert(input && typeof input === 'object' && !Array.isArray(input), 'Expected a binding object');
assert.deepEqual(Object.keys(input).sort(), ['key', 'levelIdentity', 'mapPath', 'serial', 'sourceSha256']);
const {key, serial, levelIdentity, sourceSha256} = input;
assert(typeof input.mapPath === 'string' && extname(input.mapPath).toLowerCase() === '.gil', 'Expected a source GIL path');
assert(typeof sourceSha256 === 'string' && /^[0-9a-f]{64}$/.test(sourceSha256), 'Expected a lowercase source SHA-256');
assert(typeof levelIdentity === 'string' && /^[1-9][0-9]*$/.test(levelIdentity), 'Expected an embedded level identity');
assert(typeof key === 'string' && key.length <= 100 && /^\S+$/u.test(key), 'Expected a nonempty business key without spaces');
assert(Number.isInteger(serial) && serial >= 2 && serial <= 0x7fffffff, 'Expected an ordinary achievement serial');
const sourcePath = realpathSync(resolve(dirname(resolve(inputPath)), input.mapPath));
const source = readFileSync(sourcePath);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(sha256(source), sourceSha256, 'Source GIL SHA-256 differs from the binding');

// The stdio client, pinned compiler and isolated save-copy guard come from
// the same MCP installation as the APIs that edit and inspect the copy.
const toolRoot = resolve(toolPath);
const dependency = createRequire(join(toolRoot, 'package.json'));
const compilerVersion = dependency('genshin-ts/package.json').version;
assert.equal(compilerVersion, '0.2.2');
const {Client} = await import(pathToFileURL(dependency.resolve('@modelcontextprotocol/sdk/client/index.js')));
const {StdioClientTransport} = await import(pathToFileURL(dependency.resolve('@modelcontextprotocol/sdk/client/stdio.js')));
const {assertIsolatedSaveWorkspace} = await import(pathToFileURL(join(toolRoot, 'src/scene/save-copy.mjs')));
const output = resolve(outputPath);
assertIsolatedSaveWorkspace(dirname(output));
mkdirSync(output);
const workspace = assertIsolatedSaveWorkspace(output);
const original = join(workspace, 'registered-base-copy.gil');
writeFileSync(original, source, {flag: 'wx'});
const client = new Client({name: 'sth-achievement-entry-probe', version: '1.0.0'});
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [join(toolRoot, 'src/server.mjs')],
  env: {...process.env, MILIASTRA_WORKSPACE: workspace, MILIASTRA_ALLOW_LIVE_WRITE: '0', MILIASTRA_SAVE_ROOTS: '[]'},
});

async function call(name, args = {}) {
  const response = await client.callTool({name, arguments: args}, undefined, {timeout: 90_000});
  const payload = response.structuredContent ?? JSON.parse(response.content.find(item => item.type === 'text').text);
  if (response.isError || payload.error || payload.failed) throw new Error(`${name}: ${JSON.stringify(payload)}`);
  return payload;
}

function identifyCopy(mapPath) {
  const file = realpathSync(mapPath);
  const local = relative(workspace, file);
  assert(local && !isAbsolute(local) && local !== '..' && !local.startsWith(`..${sep}`),
    'MCP returned a GIL outside the isolated output directory');
  return {mapPath: file, sourceSha256: sha256(readFileSync(file)), levelIdentity};
}

const graphName = '_GSTS_STH_AchievementEntry';
const configVersion = 'sth.achievement-entry-probe.v1';
try {
  await client.connect(transport);
  const resources = [];
  for (const uri of ['miliastra://workflow', 'miliastra://platform-rules']) {
    const {contents} = await client.readResource({uri});
    const body = contents[0]?.text;
    assert(typeof body === 'string' && body.length > 300, `Missing MCP resource ${uri}`);
    resources.push({uri, sha256: sha256(body)});
  }
  const capabilities = await call('get_capabilities');
  assert.equal(capabilities.liveWriteEnabled, false);
  assert.deepEqual(capabilities.saveRoots, []);

  const registered = await call('scene_inspect_achievements', {mapPath: original});
  assert.equal(registered.sourceSha256, sourceSha256, 'Source GIL SHA-256 differs from the binding');
  assert.equal(registered.levelIdentity, levelIdentity, 'Source GIL level identity differs from the binding');
  assert.equal(registered.editorVersion, 'CNRELWin7.2.0', 'This binding requires a CNRELWin7.2.0 GIL');
  assert(registered.configuration?.ordinary.some(record => record.serial === serial),
    `Ordinary achievement serial ${serial} is not registered in the source GIL`);

  const added = await call('scene_add_graph', {
    mapPath: original, name: graphName, kind: 'server', attachToPrefab: 'player', outputName: 'achievement-entry-slot',
  });
  const {graphId} = added;
  assert(Number.isSafeInteger(graphId) && graphId > 0, 'MCP did not allocate the graph ID');
  assert.equal(added.name, graphName);
  assert.equal(added.attachedToPrefab, 'player');
  const staged = identifyCopy(added.mapPath);
  const marker = `STH_ACH_ENTRY ${key} ${serial}`;
  const code = `import {g} from 'genshin-ts/runtime/core'

g.server({id:${graphId}, name:${JSON.stringify(graphName)}})
  .on('whenEntityIsCreated', (event, f) => {
    if (f.queryIfAchievementIsCompleted(event.eventSourceEntity, achievementSerial(${JSON.stringify(key)}))) {
      f.printString(${JSON.stringify(marker + ' COMPLETE')});
    } else {
      f.printString(${JSON.stringify(marker + ' INCOMPLETE')});
    }
  });
`;
  writeFileSync(join(workspace, 'entry-query.ts'), code, {flag: 'wx'});
  const mapping = {sourceSha256: staged.sourceSha256, levelIdentity, configVersion, serials: [{key, serial}]};
  const built = await call('write_graphs', {
    mapPath: staged.mapPath, graphs: [{graphId, code}], achievementBindings: mapping,
  });
  const result = identifyCopy(built.mapPath);
  assert.deepEqual(built.written.map(value => value.graphId), [graphId]);
  assert.deepEqual(built.achievementBindings, {...mapping, sourceSha256: result.sourceSha256});
  const bindingVerification = built.achievementBindingVerification;
  assert.equal(bindingVerification.status, 'static-readback-verified');
  assert.equal(bindingVerification.outputSha256, result.sourceSha256);
  const [proof] = bindingVerification.graphs;
  assert.equal(bindingVerification.graphs.length, 1);
  assert.equal(proof.graphId, graphId);
  const [query] = proof.nodes;
  assert.equal(proof.nodes.length, 1);
  assert.equal(query.nodeId, 644, 'Only the observed native achievement query node is allowed');
  assert.equal(query.serial, serial);

  const map = await call('inspect_map', {mapPath: result.mapPath});
  const matching = map.graphs.filter(graph => graph.id === graphId);
  assert.equal(matching.length, 1);
  const [graph] = matching;
  assert.equal(graph.name, graphName);
  assert(graph.nodeCount > 0, 'The saved graph is empty');
  const player = await call('scene_list_components', {mapPath: result.mapPath, prefab: 'player'});
  assert(player.found.some(item => item.graphs.includes(graphId)), 'The written graph is not mounted on the player');

  const comparison = await call('scene_compare_achievement_roundtrip', {
    candidate: {mapPath: original, sourceSha256, levelIdentity}, readback: result,
  });
  assert.equal(comparison.status, 'byte-identical', 'The written GIL changed the achievement domain');
  assert.equal(comparison.levelIdentityChanged, false);
  assert.equal(sha256(readFileSync(sourcePath)), sourceSha256, 'The source GIL changed during assembly');

  const receipt = {
    source: {sourceSha256, levelIdentity}, registration: {key, serial}, resources, compilerVersion,
    output: result, graph: {id: graphId, name: graphName, nodeCount: graph.nodeCount, playerAttached: true, query},
    graphSourceSha256: sha256(code), achievementDomain: {status: comparison.status, sha256: comparison.readback.domainSha256},
    officialImport: 'not_run', runtime: 'not_run',
  };
  writeFileSync(join(workspace, 'entry-query-receipt.json'), JSON.stringify(receipt, null, 2) + '\n', {flag: 'wx'});
  console.log(`Achievement entry query compiled and read back: ${result.mapPath}`);
} finally {
  await client.close();
}
