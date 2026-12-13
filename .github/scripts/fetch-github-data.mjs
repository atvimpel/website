// Runs in GitHub Actions only. GH_TOKEN comes from secrets, never ships to the browser.
// Place at: .github/scripts/fetch-github-data.mjs
import { writeFileSync } from 'node:fs';
const GH_USER = 'atvimpel';
const headers = { Authorization: `Bearer ${process.env.GH_TOKEN}`, 'User-Agent': 'vimpelsite', Accept: 'application/vnd.github+json' };
const get = async (url) => { const r = await fetch(url, { headers }); if (!r.ok) throw new Error(`${url} -> ${r.status}`); return r.json(); };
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
let commits = 0;
try {
  const events = await get(`https://api.github.com/users/${GH_USER}/events/public?per_page=100`);
  const pushes = events.filter((e) => e.type === 'PushEvent' && e.payload?.before && e.payload?.head);
  const counts = await Promise.all(pushes.map((e) => get(`https://api.github.com/repos/${e.repo.name}/compare/${e.payload.before}...${e.payload.head}`).then((c) => c.total_commits || 0).catch(() => 0)));
  commits = counts.reduce((a, b) => a + b, 0);
} catch {}
writeFileSync('github-stats.json', JSON.stringify({ updated_at, stars, commits, topLanguages }, null, 2) + '\n');
console.log(`wrote ${withLangs.length} repos, ${stars} stars, ${commits} commits`);
