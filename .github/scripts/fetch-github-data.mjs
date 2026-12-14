// Runs in GitHub Actions only. GH_TOKEN comes from secrets, never ships to the browser.
// Place at: .github/scripts/fetch-github-data.mjs
import { writeFileSync } from 'node:fs';
const GH_USER = 'atvimpel';
const headers = { Authorization: `Bearer ${process.env.GH_TOKEN}`, 'User-Agent': 'vimpelsite', Accept: 'application/vnd.github+json' };
const get = async (url) => { const r = await fetch(url, { headers }); if (!r.ok) throw new Error(`${url} -> ${r.status}`); return r.json(); };
const graphql = async (query, variables) => {
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await r.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
};

const repos = await get(`https://api.github.com/users/${GH_USER}/repos?per_page=100`);
const nonForks = repos.filter((r) => !r.fork);
const withLangs = await Promise.all(nonForks.map(async (repo) => ({
  name: repo.name, description: repo.description, html_url: repo.html_url,
  pushed_at: repo.pushed_at, stargazers_count: repo.stargazers_count, fork: false,
  languages: await get(repo.languages_url).catch(() => ({})),
})));
withLangs.sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));
const updated_at = new Date().toISOString();
writeFileSync('github-data.json', JSON.stringify({ updated_at, repos: withLangs.slice(0, 12) }, null, 2) + '\n');

const totals = {};
for (const r of withLangs) for (const [n, b] of Object.entries(r.languages)) totals[n] = (totals[n] || 0) + b;
const grand = Object.values(totals).reduce((a, b) => a + b, 0);
const topLanguages = Object.entries(totals).map(([name, bytes]) => ({ name, bytes, pct: grand ? Math.round((bytes / grand) * 100) : 0 })).sort((a, b) => b.bytes - a.bytes).slice(0, 6);
const stars = withLangs.reduce((s, r) => s + r.stargazers_count, 0);

// ── all-time commit total ──
// GitHub's contribution graph (and its commit count) only exposes one year at a
// time via contributionsCollection, so walk from account creation to now and sum.
// Authenticated as the account owner, this already includes private contributions
// (restrictedContributionsCount covers any that are hidden for other reasons).
let commits = 0;
try {
  const { user } = await graphql(
    `query($login: String!) { user(login: $login) { createdAt } }`,
    { login: GH_USER }
  );
  const createdAt = new Date(user.createdAt);
  const now = new Date();
  const windows = [];
  let from = new Date(createdAt);
  while (from < now) {
    const to = new Date(Math.min(from.getTime() + 365 * 24 * 60 * 60 * 1000, now.getTime()));
    windows.push([new Date(from), to]);
    from = to;
  }
  const yearQuery = `query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        restrictedContributionsCount
      }
    }
  }`;
  const perWindow = await Promise.all(windows.map(([from, to]) =>
    graphql(yearQuery, { login: GH_USER, from: from.toISOString(), to: to.toISOString() })
      .then((d) => d.user.contributionsCollection.totalCommitContributions + d.user.contributionsCollection.restrictedContributionsCount)
      .catch(() => 0)
  ));
  commits = perWindow.reduce((a, b) => a + b, 0);
} catch (err) {
  console.error('commit total failed:', err.message);
}

// ── 52-week commit sparkline ──
// Sum each non-fork repo's weekly commit_activity (own commits only, not the whole
// repo's), so forks/collaborators don't inflate it. GitHub computes these stats
// lazily: a repo with no cached stats yet returns 202 with an empty body on the
// first request. Give it one short retry; otherwise skip that repo for this run
// (the hourly cron will pick it up once GitHub finishes computing it).
async function commitActivityFor(repo) {
  const url = `https://api.github.com/repos/${GH_USER}/${repo}/stats/commit_activity`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetch(url, { headers });
    if (r.status === 202) { await new Promise((res) => setTimeout(res, 2500)); continue; }
    if (!r.ok) return null;
    const body = await r.text();
    if (!body) return null;
    try { return JSON.parse(body); } catch { return null; }
  }
  return null;
}
let sparkline = new Array(52).fill(0);
try {
  const activity = await Promise.all(nonForks.map((r) => commitActivityFor(r.name)));
  for (const weeks of activity) {
    if (!Array.isArray(weeks)) continue;
    const last52 = weeks.slice(-52);
    last52.forEach((w, i) => {
      // right-align: most recent week goes in the last slot
      const idx = 52 - last52.length + i;
      sparkline[idx] += w.total || 0;
    });
  }
} catch (err) {
  console.error('sparkline failed:', err.message);
}

writeFileSync('github-stats.json', JSON.stringify({ updated_at, stars, commits, topLanguages, sparkline }, null, 2) + '\n');
console.log(`wrote ${withLangs.length} repos, ${stars} stars, ${commits} commits (all time), sparkline sum ${sparkline.reduce((a, b) => a + b, 0)}`);
