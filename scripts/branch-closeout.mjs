#!/usr/bin/env node
// Consumes the existing verified delivery and Backlog results. No age triage.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { planBacklogCloseout, readBacklogRecords } from './backlog-closeout.mjs';
import { projectRepositoryId, projectRepositoryMatches } from './repository-identity.mjs';
import { verifyMergedDelivery } from './verify-delivery.mjs';

const repositoryIds = { origin: projectRepositoryId, 'fork-a': 1460097312, 'fork-b': 1460133275 };
const ordinaryHead = /^(?:feat(?:ure)?|fix|test|perf|docs|ci|refactor|chore|build)\/[A-Za-z0-9._/-]+$/;
const sha = value => /^[a-f0-9]{40}$/.test(value ?? '');
const call = (name, args) => execFileSync(name, args, {
  encoding: 'utf8', windowsHide: true, timeout: 30_000, maxBuffer: 8 * 1024 * 1024,
  stdio: ['ignore', 'pipe', 'pipe'],
});
const cliApi = (...args) => JSON.parse(call('gh', ['api', ...args]));
const cliGit = (...args) => call('git', args);
const fail = message => { throw new Error(message); };

function verifyRepo(remote, repository) {
  const id = repositoryIds[remote];
  if (remote === 'origin') {
    if (!projectRepositoryMatches(repository, repository.full_name)) fail('Unrecognized project repository');
  } else if (!id || repository.id !== id || repository.fork !== true || repository.parent?.id !== projectRepositoryId) {
    fail('Unrecognized project fork: ' + remote);
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository.full_name ?? '') || !repository.default_branch) {
    fail('Repository identity incomplete: ' + remote);
  }
}

function bindRemote(remote, expected, git) {
  for (const side of [[], ['--push']]) {
    const url = git('remote', 'get-url', '--all', ...side, remote).trim();
    const match = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec(url);
    if (match?.[1]?.toLowerCase() !== expected.toLowerCase()) fail('Unexpected Git remote URL for ' + remote);
  }
}

function remoteSha(git, remote, ref) {
  const lines = git('ls-remote', remote, ref).trim();
  if (lines === '') return null;
  const match = /^([a-f0-9]{40})\t([^\n]+)$/.exec(lines);
  if (match?.[2] !== ref) fail('Unexpected remote ref response: ' + ref);
  return match[1];
}

const closeoutDeclarations = body => new Set((body ?? '').replace(/<!--[^]*?(?:-->|$)/g, '')
  .split(/\r?\n/).filter(line => line.startsWith('Closeout-ref: ')).map(line => line.slice(14)));

function allowedRefs(refs, repositories, pr, savedPr, git) {
  const branch = pr.head.ref;
  const head = pr.head.sha;
  if (!ordinaryHead.test(branch) || branch.startsWith('ci/full/')) fail('PR head is outside the temporary-ref scope');
  const suffix = branch.slice(branch.indexOf('/') + 1);
  const liveDeclarations = closeoutDeclarations(pr.body);
  const savedDeclarations = closeoutDeclarations(savedPr.body);
  return [...new Set(refs)].map(spec => {
    const slash = spec.indexOf('/');
    const remote = spec.slice(0, slash);
    const name = spec.slice(slash + 1);
    const repository = repositories[remote];
    if (!repository || name !== branch && (remote === 'origin' || name !== 'ci/full/' + suffix)) {
      fail('Ref is outside this slice: ' + spec);
    }
    if (name === repository.default_branch) fail('Default branch must be retained: ' + spec);
    const fullRef = 'refs/heads/' + name;
    git('check-ref-format', fullRef);
    const declaration = repository.full_name + ':' + name + '@' + head;
    if (remote !== 'origin' && !(liveDeclarations.has(declaration) && savedDeclarations.has(declaration))) {
      fail('Fork ref has no exact delivery ownership declaration: ' + spec);
    }
    bindRemote(remote, repository.full_name, git);
    return { spec, remote, name, fullRef, repository: repository.full_name, head };
  });
}

function readOpenRefs(repositories, api) {
  const refs = new Set();
  for (const repository of Object.values(repositories)) {
    const pages = api('--paginate', '--slurp', 'repos/' + repository.full_name + '/pulls?state=open&per_page=100');
    if (!Array.isArray(pages) || !pages.length || pages.some(page => !Array.isArray(page))) {
      fail('Incomplete open PR inventory: ' + repository.full_name);
    }
    for (const pr of pages.flat()) {
      if (pr.state !== 'open' || !pr.head?.ref || !pr.base?.repo?.full_name || !pr.base?.ref) {
        fail('Invalid open PR inventory: ' + repository.full_name);
      }
      for (const endpoint of [pr.head, pr.base]) {
        const owner = endpoint.repo?.full_name?.toLowerCase() ?? '*';
        refs.add(owner + ':' + endpoint.ref);
      }
    }
  }
  return refs;
}

function readWorktrees(git) {
  return git('worktree', 'list', '--porcelain', '-z').split('\0\0').filter(Boolean).map((entry, index) => {
    const fields = entry.split('\0');
    const name = fields[0].slice('worktree '.length);
    if (!fields[0].startsWith('worktree ') || !isAbsolute(name)) fail('Invalid local worktree inventory');
    const path = resolve(name);
    return { path, main: index === 0, head: fields.find(field => field.startsWith('HEAD '))?.slice(5),
      ref: fields.find(field => field.startsWith('branch '))?.slice(7),
      held: fields.some(field => /^(?:locked|prunable)(?:\s|$)/.test(field)) };
  });
}

function verifyWorktree(git, requested, fullRef, head, trees) {
  if (!requested) return;
  const own = trees.find(tree => tree.path === requested);
  const invocation = relative(realpathSync(requested), realpathSync(process.cwd()));
  const outside = isAbsolute(invocation) || invocation === '..' || invocation.startsWith('..' + sep);
  if (!own || own.main || own.held || own.ref !== fullRef || own.head !== head ||
      !outside) fail('Worktree identity changed or is in use: ' + requested);
  if (git('-C', requested, 'status', '--porcelain=v1', '--untracked-files=all', '--ignored=matching').length) {
    fail('Worktree has tracked, untracked or ignored changes: ' + requested);
  }
}

const backlogDeclaration = body => (body ?? '').split(/\r?\n/).filter(line => line.startsWith('Backlog:')).join('\n');

function verifyBacklog(pr, savedPr, origin, develop, backlog, api, git, readRecords) {
  if (git('rev-parse', 'HEAD').trim() !== develop) fail('Backlog closeout requires the actual develop checkout');
  const pages = api('--paginate', '--slurp', 'repos/' + origin + '/pulls/' + pr.number + '/files?per_page=100');
  if (!Array.isArray(pages) || !pages.length || pages.some(page => !Array.isArray(page)) ||
      pages.flat().length !== pr.changed_files) fail('Incomplete delivery file list');
  const changedTaskIds = [...new Set(pages.flat().map(file =>
    file.filename?.match(/^backlog\/(?:tasks|completed|archive\/tasks)\/task-(\d+(?:\.\d+)*) - /)?.[1])
    .filter(Boolean).map(id => 'TASK-' + id))];
  const declaration = backlogDeclaration(pr.body);
  if (declaration !== backlogDeclaration(savedPr.body)) fail('Backlog declaration changed after verified delivery');
  const ids = new Set(declaration.match(/TASK-\d+(?:\.\d+)*/g) ?? []);
  if (!Array.isArray(backlog.taskIds) || backlog.taskIds.length !== ids.size ||
      new Set(backlog.taskIds).size !== ids.size || backlog.taskIds.some(id => !ids.has(id))) {
    fail('Backlog receipt does not match this PR');
  }
  const plan = planBacklogCloseout({ body: pr.body, records: readRecords(process.cwd(), ids),
    mergeSha: pr.merge_commit_sha, prNumber: pr.number, changedTaskIds });
  if (plan.commands.length || plan.errors.length) fail('Backlog closeout has pending actions or invalid records');
}

function verifyDelivery(evidence, backlog, repositories, api, git, verify, readRecords) {
  if (evidence.state !== 'merged_passed' || verify(evidence).state !== 'merged_passed' ||
      backlog.state !== 'backlog_synced') fail('Verified merged delivery and Backlog closeout required');
  const saved = evidence.pr;
  const origin = repositories.origin.full_name;
  if (evidence.repo !== origin || !Number.isSafeInteger(saved?.number) || saved.number < 1 ||
      !sha(saved.head?.sha) || !sha(saved.merge_commit_sha)) fail('Invalid delivery identity');
  bindRemote('origin', origin, git);
  const pr = api('repos/' + origin + '/pulls/' + saved.number);
  if (pr.number !== saved.number || pr.merged !== true || pr.state !== 'closed' ||
      pr.head?.sha !== saved.head.sha || pr.head.ref !== saved.head.ref ||
      !projectRepositoryMatches(pr.head.repo, origin) || !projectRepositoryMatches(pr.base?.repo, origin) ||
      pr.base.ref !== 'develop' || saved.base?.ref !== 'develop' ||
      pr.merge_commit_sha !== saved.merge_commit_sha) fail('Merged PR identity changed');
  const develop = remoteSha(git, 'origin', 'refs/heads/develop');
  if (!develop) fail('Current develop ref unavailable');
  const comparison = api('repos/' + origin + '/compare/' + pr.merge_commit_sha + '...' + develop);
  if (comparison.base_commit?.sha !== pr.merge_commit_sha ||
      comparison.merge_base_commit?.sha !== pr.merge_commit_sha ||
      !['ahead', 'identical'].includes(comparison.status)) fail('Verified merge no longer reachable from develop');
  verifyBacklog(pr, saved, origin, develop, backlog, api, git, readRecords);
  // A squash preserves the tested tree, but only this separately retained Git
  // ref proves the exact original source commit remains retrievable.
  const retained = 'refs/pull/' + pr.number + '/head';
  if (remoteSha(git, 'origin', retained) !== pr.head.sha) fail('Original source is not retained by the merged PR ref');
  return { pr, retained };
}

function inspectRef(candidate, repositories, api, git, worktree, localRef) {
  const { remote, fullRef, repository, name, head } = candidate;
  const trees = readWorktrees(git);
  verifyWorktree(git, worktree, localRef, head, trees);
  const siblings = trees.filter(tree => tree.path !== worktree &&
    (tree.ref === fullRef || !tree.ref && tree.head === head));
  if (siblings.length) return 'retained: local worktree uses this branch';
  const current = remoteSha(git, remote, fullRef);
  if (current !== null && current !== head) return 'retained: remote HEAD changed';
  if (current !== null) {
    const branch = api('repos/' + repository + '/branches/' + encodeURIComponent(name));
    if (branch.name !== name || branch.protected !== false || branch.commit?.sha !== head) {
      return 'retained: branch protected or changed';
    }
    const runs = api('repos/' + repository + '/actions/runs?branch=' + encodeURIComponent(name) +
      '&head_sha=' + head + '&per_page=100');
    if (!Array.isArray(runs.workflow_runs) || runs.total_count !== runs.workflow_runs.length ||
        runs.workflow_runs.some(run => run.head_branch !== name || run.head_sha !== head || run.status !== 'completed')) {
      return 'retained: workflow active or unverified';
    }
  }
  const open = readOpenRefs(repositories, api);
  if (open.has(repository.toLowerCase() + ':' + name) || open.has('*:' + name)) {
    return 'retained: open PR uses this head or base';
  }
  return current === null ? 'already-absent' : 'eligible';
}

export function runCloseout({ evidence, backlog, refs, worktree, apply = false },
  { api = cliApi, git = cliGit, verify = verifyMergedDelivery, readRecords = readBacklogRecords } = {}) {
  if (!Array.isArray(refs) || !refs.length) fail('Supply exact owned temporary refs with --ref');
  const repositories = Object.fromEntries(Object.entries(repositoryIds).map(([remote, id]) => {
    const repository = api('repositories/' + id);
    verifyRepo(remote, repository);
    return [remote, repository];
  }));
  const { pr, retained } = verifyDelivery(evidence, backlog, repositories, api, git, verify, readRecords);
  const candidates = allowedRefs(refs, repositories, pr, evidence.pr, git);
  const localRef = 'refs/heads/' + pr.head.ref;
  let absentWorktree = false;
  if (worktree) {
    if (!isAbsolute(worktree)) fail('Supply the absolute path of the owned worktree');
    worktree = resolve(worktree);
    if (existsSync(worktree)) {
      if (realpathSync(worktree) !== worktree) fail('Worktree path may not be an alias');
      verifyWorktree(git, worktree, localRef, pr.head.sha, readWorktrees(git));
    } else {
      absentWorktree = true;
      worktree = null;
    }
  }
  const results = [];
  for (const candidate of candidates) {
    const { remote, fullRef, head, spec } = candidate;
    if (apply && remoteSha(git, 'origin', retained) !== head) fail('Retained PR head changed before cleanup');
    // Read live PR associations immediately before the leased push. Git's
    // lease protects the ref SHA; GitHub PR/workflow state has no matching lease.
    const result = { ref: spec, head, status: inspectRef(candidate, repositories, api, git, worktree, localRef) };
    results.push(result);
    if (result.status === 'eligible' && absentWorktree) fail('Requested worktree missing with live refs remaining');
    if (result.status === 'eligible' && apply) {
      let status = 'deleted';
      try {
        git('push', '--porcelain', '--force-with-lease=' + fullRef + ':' + head, '--', remote, ':' + fullRef);
      } catch (error) {
        const after = remoteSha(git, remote, fullRef);
        if (after === head) throw error;
        if (after !== null) {
          result.status = 'retained: remote HEAD changed';
          continue;
        }
        status = 'absent-after-push-error';
      }
      if (remoteSha(git, remote, fullRef) !== null) fail('Remote ref still present after cleanup: ' + spec);
      if (remoteSha(git, 'origin', retained) !== head) fail('Retained PR head changed after cleanup');
      result.status = status;
    }
  }
  let worktreeStatus = absentWorktree ? 'already-absent' : worktree ? 'eligible' : null;
  if (worktree && results.some(row => row.status.startsWith('retained:'))) worktreeStatus = 'retained';
  if (worktreeStatus === 'eligible' && apply) {
    verifyWorktree(git, worktree, localRef, pr.head.sha, readWorktrees(git));
    git('worktree', 'remove', worktree);
    if (existsSync(worktree)) fail('Worktree still present after cleanup');
    worktreeStatus = 'removed';
  }
  return { pr: pr.number, merge: pr.merge_commit_sha, source: retained, apply, refs: results, worktree: worktreeStatus };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const usage = 'Usage: node scripts/branch-closeout.mjs <merged evidence.json> --ref <remote/branch> ' +
      '[--ref <remote/branch>] [--worktree <absolute path>] [--apply]';
    const { positionals, values } = parseArgs({ allowPositionals: true, options: {
      ref: { type: 'string', multiple: true }, worktree: { type: 'string' }, apply: { type: 'boolean' },
      help: { type: 'boolean' }
    } });
    if (values.help) console.log(usage + '\nUse the paired output of verify:delivery --merged. ' +
      'Fork refs require an exact Closeout-ref: <owner/repo>:<branch>@<head> line in the merged PR. Dry-run is the default.');
    else {
      if (positionals.length !== 1) fail(usage);
      const file = positionals[0];
      const json = path => JSON.parse(readFileSync(path, 'utf8'));
      const result = runCloseout({ evidence: json(file), backlog: json(join(dirname(file), 'backlog.json')),
        refs: values.ref, worktree: values.worktree, apply: values.apply });
      console.log(JSON.stringify(result, null, 2));
      if (result.refs.some(row => row.status.startsWith('retained:'))) process.exitCode = 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
