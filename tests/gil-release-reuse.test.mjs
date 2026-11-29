import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

test('GIL builds triggered by push are limited to explicit diagnostic branches', () => {
  const workflow = readFileSync(new URL('../.github/workflows/gil-build.yml', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const branches = workflow.match(/^  push:\n    branches: \[([^\n]+)\]/m)?.[1].split(', ');
  assert.deepEqual(branches, ["'test/gil-build/**'", "'ci/full/gil-build/**'"]);
});
