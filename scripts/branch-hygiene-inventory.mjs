const day = 86_400_000;
const mainDevelopCap = 15;
const shaPattern = /^[a-f0-9]{40}$/;
const repoKey = (repo, ref) => `${repo.toLowerCase()}:${ref}`;
const specialRef = /^(?:archive|gh-readonly-queue|handoff|release|hotfix)\/|^release-please--/;
const frozenExperiment = /design-lab|review-decisions|review-economy|review-presentation/;

export function branchInventory(repositories, mainRepo) {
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
    else if (open.length) category = openDevelopHead ? 'open-develop-pr'
      : open.some(({ pr }) => pr.base?.ref?.startsWith('release/')) ? 'open-release-pr' : 'open-other-pr';
    else if (protectedBase.length) category = 'open-pr-base';
    else if (name.startsWith('archive/')) category = 'archive';
    else if (name.startsWith('gh-readonly-queue/')) category = 'queue-reference';
    else if (name.startsWith('handoff/')) category = 'handoff';
    else if (frozenExperiment.test(name)) category = 'frozen-experiment';
    else if (name.startsWith('release-please--')) category = 'release-automation';
    else if (pr) category = pr.merged_at ? 'merged-pr-head-remains' : 'closed-unmerged-pr';
    else category = matches.length ? 'head-moved' : 'no-pr';

    return {
      repository: repo, branch: name, sha, protected: branch.protected,
      category, pr: pr?.number ?? null, pr_repository: prRepo ?? null, pr_state: pr?.state ?? null,
      pr_base: pr?.base?.ref ?? null, merged: Boolean(pr?.merged_at),
      open_develop_head: openDevelopHead, ordinary_branch: ordinaryBranch,
      open_pr_heads: open.map(({ repo, pr }) => ({ repository: repo, number: pr.number })),
      open_pr_bases: protectedBase, pr_last_activity: pr?.updated_at ?? pr?.closed_at ?? null,
      last_commit: null, age_days: null, anomaly: null
    };
  }));

  const developHeads = rows.filter(row => row.open_develop_head && row.ordinary_branch && shaPattern.test(row.sha));
  // A same-name ref at the same exact commit is one source across the three repositories.
  // Same SHA alone is insufficient: two task branches may start at the same baseline.
  const sourceIdentity = ({ branch, sha }) => `${branch}@${sha}`;
  const knownSources = new Set(developHeads.map(sourceIdentity));
  const activeRefs = rows.filter(row => row.ordinary_branch && knownSources.has(sourceIdentity(row)));
  const mirrors = activeRefs.filter(row => !row.open_develop_head);
  for (const row of mirrors.filter(needsBranchAge)) row.category = 'duplicate-open-pr-ref';
  const ordinaryMain = new Set(activeRefs.filter(row => row.repository === mainRepo).map(sourceIdentity)).size;
  const wip = {
    main_develop_open_pr_branches: ordinaryMain,
    develop_open_pr_sources: knownSources.size,
    duplicate_open_pr_refs: developHeads.length - knownSources.size,
    matching_fork_refs: mirrors.filter(row => row.repository !== mainRepo).length,
    matching_main_refs: mirrors.filter(row => row.repository === mainRepo).length,
    unresolved_main_develop_refs: rows.filter(row => row.repository === mainRepo &&
      ['head-moved', 'no-pr', 'closed-unmerged-pr', 'merged-pr-head-remains'].includes(row.category)).length,
    main_develop_cap: mainDevelopCap,
    pause_new_nonurgent: ordinaryMain >= mainDevelopCap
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
  row.age_days = Number.isFinite(lastActivity) ? Math.floor(Math.max(0, now - lastActivity) / day) : null;
  if (row.category === 'head-moved') row.anomaly = 'head-changed-since-pr';
  else if (row.age_days === null) row.anomaly = 'activity-unknown';
  else if (row.category === 'no-pr' && now - lastActivity > 7 * day) row.anomaly = 'no-pr-over-7-days';
  else if (row.pr_state === 'closed' && now - lastActivity > 14 * day) row.anomaly = 'closed-pr-over-14-days';
}
