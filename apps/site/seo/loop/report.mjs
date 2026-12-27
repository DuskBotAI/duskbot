// the weekly report, in plain words, kept in the state folder
const plus = (n) => (n > 0 ? `+${n}` : String(n));
const table = (head, rows) => (rows.length ? `| ${head.join(' | ')} |\n| ${head.map(() => '---').join(' | ')} |\n${rows.map((r) => `| ${r.map((c) => String(c ?? '').replace(/\|/g, '/')).join(' | ')} |`).join('\n')}\n` : 'nothing yet.\n');

export function weeklyReport({ aeo, today, from, snapshot, ledger, plan, history, tries, results, spent, notes = [] }) {
  const now = history.at(-1) || {}, then = history.filter((h) => h.day <= from).at(-1) || history[0] || now;
  const week = (d) => d && d > from && d <= today, all = ledger.filter((e) => week(e.live_at) || week(e.at)), did = all.filter((e) => e.kind !== 'new'), fresh = all.filter((e) => e.kind === 'new'), judged = ledger.filter((e) => week(e.judged_at));
  const ranks = Object.entries(snapshot.ranks).map(([q, r]) => ({ q, ...r, volume: snapshot.tracked.keywords.find((k) => k.q === q)?.volume || 0 })).sort((a, b) => (a.rank || 99) - (b.rank || 99) || b.volume - a.volume);
  const engines = [...new Set(snapshot.answers.rows.map((r) => r.engine))].map((engine) => { const rows = snapshot.answers.rows.filter((r) => r.engine === engine), count = {}; rows.flatMap((r) => r.rivals).forEach((r) => { count[r] = (count[r] || 0) + 1; }); return [engine, `${rows.filter((r) => r.named).length} of ${rows.length}`, rows.filter((r) => r.cited).length, Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([r, n]) => `${r} ${n}`).join(', ')]; });
  const cited = {}; snapshot.answers.rows.flatMap((r) => r.sources).forEach((h) => { cited[h] = (cited[h] || 0) + 1; });
  return `# dusk.bot search, week to ${today}

clicks that were not searches for our name, last 28 days: **${now.clicks}** (${plus((now.clicks || 0) - (then.clicks || 0))} since ${then.day}). shown ${now.impressions} times. google has ${now.indexed} of ${now.pages} pages.
on google's first page for ${now.pageOne} of ${now.tracked} tracked searches. ai assistants named us in ${now.named} of ${now.asked} answers.

## what changed

${table(['page', 'what', 'live since', 'why'], did.map((e) => [e.path, e.kind, e.live_at || 'not live yet', e.note]))}
new pages: ${fresh.length}. ${fresh.slice(0, 40).map((e) => e.path).join(', ')}

## what worked

${table(['page', 'what', 'result', 'clicks', 'views', 'against untouched pages'], judged.map((e) => { const n = results[e.id] || {}; return [e.path, e.kind, e.verdict + (e.reverted_at ? ', put back' : ''), n.clicks?.join(' to '), n.views?.join(' to '), n.times ? `${n.times} times` : '']; }))}
## google

${table(['search', 'place', 'before', 'searches a month', 'first now'], ranks.slice(0, 30).map((r) => [r.q, r.rank || 'not on page one', r.was || '', r.volume || '', r.top?.[0]]))}
## ai answers (${snapshot.answers.day || 'not asked yet'})

${table(['assistant', 'named us', 'linked us', 'named instead'], engines)}
${aeo?.answer ? `the ai answer tracker's own look (${aeo.day}):\n\n\`\`\`json\n${JSON.stringify(aeo.answer.summary ?? aeo.answer, null, 1).slice(0, 1500)}\n\`\`\`\n\n` : ''}they read these most: ${Object.entries(cited).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([h, n]) => `${h} (${n})`).join(', ') || 'nothing yet'}.

## what each kind of page earns

${table(['kind', 'pages', 'clicks', 'weight', 'new ones'], Object.entries(plan.families).filter(([, f]) => f.pages).sort((a, b) => b[1].weight - a[1].weight).map(([n, f]) => [n, f.pages, f.clicks, f.weight, f.stopped ? 'stopped' : 'yes']))}
## next

${table(['page', 'what', 'score', 'why'], plan.found.slice(0, 8).map((a) => [a.path, a.kind, a.score, a.why]))}
new pages: ${plan.stock.length} in stock. ${plan.going.why}.

## did not ship

${table(['page', 'what', 'why'], tries.filter((t) => week(t.at)).map((t) => [t.path, t.kind, t.why?.[0]]))}
${notes.length ? `## look at these\n\n${notes.map((n) => `- ${n}`).join('\n')}\n\n` : ''}spent this week: ${spent}.
`;
}
