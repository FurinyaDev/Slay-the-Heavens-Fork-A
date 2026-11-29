import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { addBranchAge, branchInventory, needsBranchAge } from '../scripts/branch-hygiene-inventory.mjs';

const main = 'FurinyaWorks/Slay-the-Heavens';
const forkA = 'FurinyaDev/Slay-the-Heavens-Fork-A';
const forkB = 'v5g95m7t8m-max/Slay-the-Heavens-Fork-B';
const sha = 'a'.repeat(40);
const next = 'b'.repeat(40);
const branch = (name, head = sha, protect = false) => ({ name, commit: { sha: head }, protected: protect });
const ref = (repo, name, head = sha) => ({ ref: name, repo: { full_name: repo }, sha: head });
const pr = (number, head, base, extra = {}) => ({ number, head, base, state: 'open', ...extra });
const snapshot = (repo, branches, prs = [], defaultBranch = 'develop') => ({ repo, branches, prs, defaultBranch });

test('cross-repository PR heads and bases stay protected even if one moves or has a namesake', () => {
  const snapshots = [
    snapshot(main, [branch('develop'), branch('fix/native-base'), branch('fix/source')], [
      pr(1, ref(forkA, 'fix/source'), ref(main, 'fix/native-base')),
      pr(2, ref(forkB, 'fix/from-b'), ref(main, 'develop')),
      pr(3, ref(forkA, 'fix/source', next), ref(main, 'develop'))
    ]),
    snapshot(forkA, [branch('primary'), branch('fix/source', next)], [], 'primary'),
    snapshot(forkB, [branch('fix/from-b'), branch('fix/ruleset', sha, true)])
  ];
  const { rows } = branchInventory(snapshots, main);
  const byRef = rows.find.bind(rows);
  assert.equal(byRef(r => r.repository === main && r.branch === 'fix/source').category, 'no-pr');
  assert.equal(byRef(r => r.branch === 'fix/native-base').category, 'open-pr-base');
  assert.deepEqual(byRef(r => r.branch === 'fix/native-base').open_pr_bases, [{ repository: main, number: 1 }]);
  assert.equal(byRef(r => r.repository === forkA && r.branch === 'fix/source').category, 'open-develop-pr');
  assert.equal(byRef(r => r.repository === forkA && r.branch === 'fix/source').open_pr_heads.length, 2);
  assert.equal(byRef(r => r.branch === 'primary').category, 'protected');
  assert.equal(byRef(r => r.branch === 'fix/ruleset').category, 'protected');
});

test('WIP counts distinct task branches at one SHA and deduplicates exact fork copies', () => {
  const ordinary = Array.from({ length: 15 }, (_, index) => 'fix/' + index);
  const snapshots = [
    snapshot(main, [...ordinary.map(name => branch(name)), branch('release/v2'), branch('release-please--automated')], [
      ...ordinary.map((name, index) => pr(index + 1, ref(main, name), ref(main, 'develop'))),
      pr(16, ref(main, 'release/v2'), ref(main, 'develop')),
      pr(17, ref(main, 'release-please--automated'), ref(main, 'develop'))
    ]),
    snapshot(forkA, [branch('fix/0'), branch('fix/1'), branch('fix/2', next)], [
      pr(1, ref(forkA, 'fix/0'), ref(forkA, 'develop'))
    ])
  ];
  const { rows, wip } = branchInventory(snapshots, main);
  assert.equal(wip.main_develop_open_pr_branches, 15);
  assert.equal(wip.develop_open_pr_sources, 15);
  assert.equal(wip.duplicate_open_pr_refs, 1);
  assert.equal(wip.matching_fork_refs, 1);
  assert.equal(wip.pause_new_nonurgent, true);
  assert.equal(rows.find(r => r.repository === forkA && r.branch === 'fix/1').category, 'duplicate-open-pr-ref');
  assert.equal(rows.find(r => r.repository === forkA && r.branch === 'fix/2').category, 'no-pr');
});

test('fork-sourced work with exact main refs occupies main capacity even across protection', () => {
  const names = Array.from({ length: 15 }, (_, index) => 'fix/' + index);
  const { rows, wip } = branchInventory([
    snapshot(main, names.map((name, i) => branch(name, sha, i === 0)),
      [...names.map((name, i) => pr(i + 1, ref(forkA, name), ref(main, 'develop'))),
        pr(16, ref(main, names[2]), ref(main, 'develop'), { state: 'closed', closed_at: '2026-11-01T00:00:00Z' })]),
    snapshot(forkA, names.map((name, i) => branch(name, sha, i === 1)))
  ], main);
  assert.equal(wip.main_develop_open_pr_branches, 15);
  assert.equal(wip.develop_open_pr_sources, 15);
  assert.equal(wip.matching_main_refs, 15);
  assert.equal(wip.unresolved_main_develop_refs, 0);
  assert.equal(wip.pause_new_nonurgent, true);
  assert.equal(rows.find(r => r.repository === main && r.branch === names[0]).category, 'protected');
  assert.equal(rows.find(r => r.repository === forkA && r.branch === names[1]).category, 'protected');
  const previouslyClosed = rows.find(r => r.repository === main && r.branch === names[2]);
  assert.equal(previouslyClosed.category, 'duplicate-open-pr-ref');
  assert.equal(previouslyClosed.pr, 16);
  assert.equal(needsBranchAge(previouslyClosed), false);
});

test('activity dates flag stale branches precisely and preserve changed or unknown identities', () => {
  const now = Date.parse('2026-11-29T12:00:00Z');
  const old = '2026-11-01T00:00:00Z';
  const target = ref(main, 'develop');
  const closed = { state: 'closed', closed_at: old, updated_at: old };
  const { rows } = branchInventory([snapshot(main, [
    branch('old'), branch('boundary'), branch('unknown'), branch('reused', next),
    branch('closed'), branch('recent-comment')
  ], [
    pr(1, ref(main, 'reused'), target, closed), pr(2, ref(main, 'closed'), target, closed),
    pr(3, ref(main, 'recent-comment'), target, { ...closed, updated_at: '2026-11-27T00:00:00Z' })
  ])], main);
  for (const row of rows.filter(needsBranchAge)) {
    addBranchAge(row, { boundary: '2026-11-22T12:00:00Z', unknown: 'invalid' }[row.branch] ?? old, now);
  }
  assert.deepEqual(Object.fromEntries(rows.map(row => [row.branch, row.anomaly])), {
    old: 'no-pr-over-7-days', boundary: null, unknown: 'activity-unknown',
    reused: 'head-changed-since-pr', closed: 'closed-pr-over-14-days', 'recent-comment': null
  });
  assert.equal(rows.find(row => row.branch === 'unknown').age_days, null);
  assert.equal(rows.find(row => row.branch === 'recent-comment').age_days, 2);
});

test('daily inventory resolves the three repository IDs without scanning Release history', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'branch-hygiene-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const repositories = [
    { id: 1429751262, full_name: main, default_branch: 'develop', delete_branch_on_merge: true },
    { id: 1460097312, full_name: forkA, default_branch: 'develop', delete_branch_on_merge: false },
    { id: 1460133275, full_name: forkB, default_branch: 'develop' }
  ];
  const responses = Object.fromEntries(repositories.flatMap((repository, index) => {
    const root = '/repos/' + repository.full_name;
    const metadata = index ? { ...repository, fork: true, parent: { id: 1429751262 } } : repository;
    return [
      ['/repositories/' + repository.id, metadata],
      [root + '/branches?per_page=100&page=1', [branch('develop'), ...(index === 1 ? [branch('fix/source')] : [])]],
      [root + '/pulls?state=all&sort=updated&direction=desc&per_page=100&page=1',
        index ? [] : [pr(1, ref(forkA, 'fix/source'), ref(main, 'develop'))]]
    ];
  }));
  const preload = join(cwd, 'mock.mjs');
  writeFileSync(preload, `const responses = ${JSON.stringify(responses)};
globalThis.fetch = async url => {
  const {pathname, search} = new URL(url);
  const key = pathname + search;
  if (!Object.hasOwn(responses, key)) throw Error('Unexpected request: ' + key);
  return {ok: true, json: async () => responses[key]};
};`);
  const cli = fileURLToPath(new URL('../scripts/branch-hygiene.mjs', import.meta.url));
  execFileSync(process.execPath, ['--import', preload, cli, '--three-repos', '--branches-only'], {
    cwd, env: { ...process.env, GITHUB_TOKEN: 'test', GITHUB_REPOSITORY: main, GITHUB_EVENT_NAME: '' }
  });
  const report = JSON.parse(readFileSync(join(cwd, 'build/branch-hygiene.json'), 'utf8'));
  assert.equal(report.summary.history_audited, false);
  assert.deepEqual(report.summary.repositories.map(row => row.delete_branch_on_merge), [true, false, null]);
  assert.equal(report.summary.wip.develop_open_pr_sources, 1);
  assert.equal(report.branches.find(row => row.branch === 'fix/source').pr_repository, main);
});
