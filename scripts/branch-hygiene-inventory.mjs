const day = 86_400_000;
const mainDevelopCap = 15;
const shaPattern = /^[a-f0-9]{40}$/;
const repoKey = (repo, ref) => `${repo.toLowerCase()}:${ref}`;
const specialRef = /^(?:archive|gh-readonly-queue|handoff|release|hotfix)\/|^release-please--/;
const frozenExperiment = /design-lab|review-decisions|review-economy|review-presentation/;

function activeDevelopRefs(rows, owners) {
  const ordinary = rows.filter(row => row.ordinary_branch && shaPattern.test(row.sha));
  const byBranch = new Map();
  const byCommit = new Map();
  const groups = new Map();
  function groupOf(row) {
    while (groups.has(row)) row = groups.get(row);
    return row;
  }
  function join(left, right) {
    const first = groupOf(left);
    const second = groupOf(right);
    if (first !== second) groups.set(first, second);
  }
  for (const row of ordinary) {
    // Full preflight mirrors carry the whole original ref under ci/full/.
    const key = row.branch.replace(/^ci\/full\//, '') + '@' + row.sha;
    if (byBranch.has(key)) join(row, byBranch.get(key));
    else byBranch.set(key, row);
    const commit = repoKey(row.repository, row.sha);
    const matches = byCommit.get(commit) ?? [];
    matches.push(row);
    byCommit.set(commit, matches);
  }

  const heads = ordinary.filter(row => row.open_develop_head);
  for (const row of heads) {
    const prs = owners.get(repoKey(row.repository, row.branch)) ?? [];
    for (const { pr } of prs) {
      if (pr.state !== 'open' || pr.base?.ref !== 'develop' || pr.head.sha !== row.sha) continue;
      // Reuse the source link already written in PRs. Shared baseline SHAs
      // and commits associated with multiple refs do not identify a slice.
      const body = (pr.body ?? '').replace(/<!--[^]*?(?:-->|$)/g, '');
      const links = body.matchAll(/\[Fork [AB] (?:来源|source)\]\(https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/commit\/([a-f0-9]{40})\)/gi);
      for (const [, repository, sha] of links) {
        if (repository.toLowerCase() === row.repository.toLowerCase()) continue;
        const matches = byCommit.get(repoKey(repository, sha.toLowerCase()));
        if (matches?.length === 1) join(row, matches[0]);
      }
    }
  }
  const sources = new Set(heads.map(groupOf));
  const refs = new Set();
  for (const row of ordinary) {
    const source = groupOf(row);
    if (!sources.has(source)) continue;
    row.develop_slice = repoKey(source.repository, source.branch) + '@' + source.sha;
    refs.add(row);
  }
  return { heads, sources, refs };
}

export function branchInventory(repositories, mainRepo, dynamicLimit = null) {
  const owners = new Map();
  const openBases = new Map();
  const allPrs = repositories.flatMap(({ repo, prs }) => prs.map(pr => ({ repo, pr })));

  for (const source of allPrs) {
    const { repo, pr } = source;
    if (pr.head?.repo?.full_name && pr.head.ref) {
      const key = repoKey(pr.head.repo.full_name, pr.head.ref);
      const matches = owners.get(key) ?? [];
      matches.push(source);
      owners.set(key, matches);
    }
    if (pr.state === 'open' && pr.base?.ref) {
      const key = repoKey(pr.base.repo?.full_name ?? repo, pr.base.ref);
      const matches = openBases.get(key) ?? [];
      matches.push({ repository: repo, number: pr.number });
      openBases.set(key, matches);
    }
  }

  const rows = repositories.flatMap(({ repo, branches, defaultBranch }) => branches.map(branch => {
    const name = branch.name;
    const sha = branch.commit.sha;
    const key = repoKey(repo, name);
    const matches = owners.get(key) ?? [];
    const open = matches.filter(({ pr }) => pr.state === 'open');
    const exact = matches.filter(({ pr }) => pr.head.sha === sha);
    const latest = (open.length ? open : exact).sort((a, b) =>
      String(b.pr.closed_at ?? '').localeCompare(String(a.pr.closed_at ?? '')) || b.pr.number - a.pr.number)[0];
    const protectedBase = openBases.get(key) ?? [];
    const { repo: prRepo, pr } = latest ?? {};
    const openDevelopHead = open.some(({ pr }) => pr.base?.ref === 'develop');
    const ordinaryBranch = ![defaultBranch, 'master', 'develop'].includes(name) &&
      !specialRef.test(name) && !frozenExperiment.test(name);
    let category;
    if (branch.protected || [defaultBranch, 'master', 'develop'].includes(name) ||
        /^(release|hotfix)\//.test(name)) category = 'protected';
    else if (name.startsWith('archive/')) category = 'archive';
    else if (name.startsWith('gh-readonly-queue/')) category = 'queue-reference';
    else if (name.startsWith('handoff/')) category = 'handoff';
    else if (frozenExperiment.test(name)) category = 'frozen-experiment';
    else if (name.startsWith('release-please--')) category = 'release-automation';
    else if (protectedBase.length) category = 'open-pr-base';
    else if (open.length) category = openDevelopHead ? 'open-develop-pr'
      : open.some(({ pr }) => pr.base?.ref?.startsWith('release/')) ? 'open-release-pr' : 'open-other-pr';
    else if (pr) category = pr.merged_at ? 'merged-pr-head-remains' : 'closed-unmerged-pr';
    else category = matches.length ? 'head-moved' : 'no-pr';

    return {
      repository: repo, branch: name, sha, protected: branch.protected,
      category, pr: pr?.number ?? null, pr_repository: prRepo ?? null, pr_state: pr?.state ?? null,
      pr_base: pr?.base?.ref ?? null, merged: Boolean(pr?.merged_at),
      open_develop_head: openDevelopHead, ordinary_branch: ordinaryBranch,
      open_pr_heads: open.map(({ repo, pr }) => ({ repository: repo, number: pr.number })),
      open_pr_bases: protectedBase, pr_last_activity: pr?.updated_at ?? pr?.closed_at ?? null,
      develop_slice: null, last_commit: null, last_activity: null, age_days: null, anomaly: null
    };
  }));

  const { heads, sources, refs: activeRefs } = activeDevelopRefs(rows, owners);
  const isMain = row => row.repository.toLowerCase() === mainRepo.toLowerCase();
  const mirrors = [...activeRefs].filter(row => !row.open_develop_head);
  for (const row of mirrors.filter(needsBranchAge)) row.category = 'duplicate-open-pr-ref';
  const unresolved = rows.filter(row => row.ordinary_branch && !activeRefs.has(row) &&
    (needsBranchAge(row) || row.category === 'open-pr-base' || row.category === 'protected'));
  const ordinaryMain = [...activeRefs].filter(isMain).length;
  const effective = dynamicLimit === null ? null : Math.min(dynamicLimit, mainDevelopCap);
  const wip = {
    main_develop_open_pr_branches: ordinaryMain,
    develop_open_pr_sources: sources.size,
    duplicate_open_pr_refs: heads.length - sources.size,
    matching_fork_refs: mirrors.filter(row => !isMain(row)).length,
    matching_main_refs: mirrors.filter(isMain).length,
    unresolved_main_develop_refs: unresolved.filter(isMain).length,
    unresolved_develop_refs: unresolved.length,
    main_develop_cap: mainDevelopCap,
    dynamic_develop_limit: dynamicLimit,
    effective_develop_limit: effective,
    pause_new_nonurgent: ordinaryMain >= mainDevelopCap || sources.size >= (effective ?? mainDevelopCap)
  };
  return { rows, wip };
}

const ageCategories = new Set(['no-pr', 'head-moved', 'closed-unmerged-pr', 'merged-pr-head-remains']);
export const needsBranchAge = row => ageCategories.has(row.category);

export function addBranchAge(row, commitDate, now) {
  const commitTime = Date.parse(commitDate);
  const prTime = Date.parse(row.pr_last_activity);
  const lastActivity = Math.max(commitTime, Number.isFinite(prTime) ? prTime : commitTime);
  row.last_commit = Number.isFinite(commitTime) ? commitDate : null;
  row.last_activity = Number.isFinite(lastActivity) ? new Date(lastActivity).toISOString() : null;
  row.age_days = row.last_activity ? Math.floor(Math.max(0, now - lastActivity) / day) : null;
  if (row.category === 'head-moved') row.anomaly = 'head-changed-since-pr';
  else if (row.age_days === null) row.anomaly = 'activity-unknown';
  else if (row.category === 'no-pr' && now - lastActivity > 7 * day) row.anomaly = 'no-pr-over-7-days';
  else if (row.pr_state === 'closed' && now - lastActivity > 14 * day) row.anomaly = 'closed-pr-over-14-days';
}
