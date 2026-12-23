// Refreshes data.json: LeetCode, CodeChef and GitHub. A source that fails keeps its last saved numbers.   Run: node update.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const LC = 'mohitkumaryadav153', CC = 'chef_mohit', GH = 'mohityadav24952-ai';
const D = JSON.parse(readFileSync('data.json', 'utf8')), Y = new Date().getUTCFullYear();
const text = async (url, o) => { const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000), ...o }); if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`); return r.text(); };
const need = (ok, what) => { if (!ok) throw new Error('unexpected answer: ' + what); };

async function leetcode() {
  const query = `{ matchedUser(username:"${LC}"){ submitStatsGlobal{ acSubmissionNum{ difficulty count } } } userContestRanking(username:"${LC}"){ rating topPercentage } userContestRankingHistory(username:"${LC}"){ attended rating ranking contest{ title startTime } } }`;
  const d = JSON.parse(await text('https://leetcode.com/graphql', { method: 'POST', headers: { 'User-Agent': 'Mozilla/5.0', 'Content-Type': 'application/json', Referer: 'https://leetcode.com' }, body: JSON.stringify({ query }) })).data;
  const c = d?.userContestRanking, n = Object.fromEntries((d?.matchedUser?.submitStatsGlobal.acSubmissionNum || []).map(x => [x.difficulty.toLowerCase(), x.count]));
  // attended with rank 0 is a virtual or unrated entry, not a contest
  const contests = (d?.userContestRankingHistory || []).filter(h => h.attended && h.ranking > 0).map(h => ({ name: h.contest.title, rating: Math.round(h.rating), rank: h.ranking, t: h.contest.startTime }));
  need(c?.rating && n.all && contests.length, 'LeetCode');
  Object.assign(D.lc, n); Object.assign(D.ct, { rating: Math.round(c.rating), top: c.topPercentage, max: Math.max(...contests.map(x => x.rating)), contests });
}
async function codechef() {
  const page = await text(`https://www.codechef.com/users/${CC}`), hist = page.match(/all_rating = (\[.*?\]);/), solved = page.match(/Total Problems Solved:\s*(\d+)/);
  const contests = hist ? JSON.parse(hist[1]).map(c => ({ name: c.name.replace(/\s*\(Rated\)/, ''), rating: +c.rating, rank: +c.rank, t: Date.parse(c.end_date.replace(' ', 'T') + '+05:30') / 1000 })) : [];
  need(contests.length && solved, 'CodeChef');
  Object.assign(D.cc, { rating: contests.at(-1).rating, max: Math.max(...contests.map(c => c.rating)), solved: +solved[1], contests });
}
async function github() {
  const days = {};
  for (const y of [Y - 1, Y]) {
    const page = await text(`https://github.com/users/${GH}/contributions?from=${y}-01-01&to=${y}-12-31`);
    const n = Object.fromEntries([...page.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)/g)].map(m => [m[1], parseInt(m[2].replace(/,/g, '')) || 0]));
    for (const td of page.match(/<td[^>]*data-date[^>]*>/g) || []) { const date = td.match(/data-date="([^"]+)"/)[1], id = td.match(/\bid="([^"]+)"/)?.[1]; if (date.startsWith(y)) days[date] = n[id] ?? 0; }
  }
  need(Object.keys(days).length > 300 && Object.values(days).some(Boolean), 'GitHub');
  D.gh.days = days; D.meta.savedAt = new Date().toISOString(); // the activity card counts back from this day
}
const jobs = { leetcode, codechef, github }, done = await Promise.allSettled(Object.values(jobs).map(j => j()));
Object.keys(jobs).forEach((k, i) => console.log(k, done[i].status === 'fulfilled' ? 'updated' : 'kept the saved numbers: ' + done[i].reason.message));
writeFileSync('data.json', JSON.stringify(D) + '\n');
console.log({ leetcode: D.ct.rating, peak: D.ct.max, solved: D.lc.all, codechef: D.cc.rating, peakCC: D.cc.max, solvedCC: D.cc.solved });
