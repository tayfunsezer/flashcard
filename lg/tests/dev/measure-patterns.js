// Dev check: measure LG.rules.PATTERNS on data/verbs.json. Usage: node tests/dev/measure-patterns.js [topN]
// Prints present signatures per infinitive ending, per-pattern counts (regular / letter change / exception slot),
// the commonest signatures of unmatched verbs, the letter changes, evidence, and checks examples and the drill.
// Exits non-zero if an example verb does not match its pattern, a pattern has no verbs, or a drill item disagrees.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..', '..');
const ctx = vm.createContext({ console });
ctx.globalThis = ctx;
for (const f of ['js/core/text.js', 'js/core/answer.js', 'js/core/aspect.js', 'js/core/morph.js', 'js/core/verbs.js', 'js/core/rules.js', 'js/core/conj.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
}
const LG = ctx.LG;
const R = LG.rules;
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/verbs.json'), 'utf8'));
const idx = LG.verbs.index(data);
const TOP = Number(process.argv[2]) || 12;
const problems = [];

const ENDS = ['ować', 'ywać', 'iwać', 'nąć', 'ąć', 'ieć', 'ać', 'eć', 'ić', 'yć', 'ć'];
const endOf = (w) => ENDS.find((e) => w.endsWith(e)) || '(no -ć)';
const signature = (forms) => {
  let p = forms[0];
  for (const f of forms) while (!f.startsWith(p)) p = p.slice(0, -1);
  return forms.map((f) => f.slice(p.length) || '∅').join(' ');
};
const top = (counts, n) => [...counts].sort((a, b) => b[1].length - a[1].length).slice(0, n);
const add = (map, k, w) => { if (!map.has(k)) map.set(k, []); map.get(k).push(w); };

// Slots are ja, ty, on, my, wy, oni; flag a present whose endings are in another order.
const ordered = (p) => /(ę|m)$/.test(p[0]) && p[1].endsWith('sz') && p[3].endsWith('my') && p[4].endsWith('cie') && p[5].endsWith('ą');

const rows = [];
const bySig = new Map();
const noPresent = [];
const imperativeOff = [];
const misordered = [];
for (const [word, flags] of idx.flags) {
  const f = LG.morph.forms(data, { word, flags });
  if (f.imperative && !(f.imperative[1].endsWith('my') && f.imperative[2].endsWith('cie'))) imperativeOff.push(word);
  if (!f.present) { noPresent.push(word); continue; }
  if (!ordered(f.present)) misordered.push(word);
  const e = endOf(word);
  if (!bySig.has(e)) bySig.set(e, new Map());
  add(bySig.get(e), signature(f.present), word);
  rows.push({ word, analysis: LG.conj.analyse(word, f.present, R.PATTERNS), past: f.past, present: f.present });
}

console.log('verbs ' + idx.flags.size + ', with a present ' + rows.length + ', no present ' + noPresent.length + ': ' + noPresent.join(', '));
console.log('imperative out of ty, my, wy order: ' + imperativeOff.length + ' ' + imperativeOff.slice(0, 4).join(', '));
console.log('present slots out of ja..oni order (morph data): ' + misordered.length + ' e.g. ' + misordered.slice(0, 4).join(', '));
const pastOff = rows.filter((r) => r.past && !(r.past[0].endsWith('łem') && r.past[1].endsWith('łam') && r.past[4].endsWith('ł') && r.past[11].endsWith('li')));
console.log('past slots out of -łem, -łam ... order (morph data): ' + pastOff.length + ' e.g. ' + pastOff.slice(0, 4).map((r) => r.word).join(', '));

console.log('\n== Present signatures per infinitive ending (top ' + TOP + ')');
for (const [e, m] of bySig) {
  const n = [...m.values()].reduce((s, v) => s + v.length, 0);
  console.log('-' + e + ' (' + n + ')');
  for (const [s, ws] of top(m, TOP)) console.log(String(ws.length).padStart(7) + '  ' + s + '   e.g. ' + ws.slice(0, 3).join(', '));
}

console.log('\n== Patterns');
const stats = new Map(R.PATTERNS.map((p) => [p.id, { n: 0, reg: 0, chg: 0, exc: 0, whole: 0, excWords: [] }]));
const unmatched = new Map();
const changes = new Map();
for (const r of rows) {
  const a = r.analysis;
  if (!a.patternId) {
    add(unmatched, endOf(r.word) + ' | ' + r.present.map((f) => f.slice(-3)).join(' '), r.word);
    continue;
  }
  const s = stats.get(a.patternId);
  s.n++;
  if (R.tierFor(a) === 'whole') s.whole++;
  if (a.exceptions.length) { s.exc++; s.excWords.push(r.word + ':' + a.exceptions.map((i) => r.present[i]).join('/')); } else if (a.tier === 'change') s.chg++;
  else s.reg++;
  for (const c of a.changes) add(changes, a.patternId + '  ' + c, r.word);
}
const ev = R.evidence(rows);
console.log('id'.padEnd(14) + 'verbs'.padStart(7) + 'regular'.padStart(9) + 'change'.padStart(8) + 'except'.padStart(8) + 'whole*'.padStart(8) + 'pres%'.padStart(7) + 'past%'.padStart(7) + '  badge');
let matched = 0;
for (const p of R.PATTERNS) {
  const s = stats.get(p.id);
  const e = ev.get(p.id) || { presentPct: 0, pastPct: 0 };
  matched += s.n;
  console.log(p.id.padEnd(14) + String(s.n).padStart(7) + String(s.reg).padStart(9) + String(s.chg).padStart(8) + String(s.exc).padStart(8) + String(s.whole).padStart(8)
    + String(e.presentPct).padStart(7) + String(e.pastPct).padStart(7) + '  ' + p.badge + (s.exc ? '   exceptions: ' + s.excWords.slice(0, 8).join(', ') + (s.exc > 8 ? ' ...' : '') : ''));
  if (s.n === 0) problems.push('pattern ' + p.id + ' matches no verb');
}
console.log('(whole* = learn whole by LG.rules.tierFor: an unknown change label)');
console.log('matched ' + matched + ' of ' + rows.length + ', unmatched ' + (rows.length - matched));

console.log('\n== Unmatched verbs: commonest (ending | last 3 letters of the six forms) (top ' + (TOP * 2) + ')');
for (const [k, ws] of top(unmatched, TOP * 2)) console.log(String(ws.length).padStart(7) + '  ' + k + '   e.g. ' + ws.slice(0, 4).join(', '));

console.log('\n== Letter changes reported by LG.conj.analyse (top ' + (TOP * 2) + ')');
for (const [k, ws] of top(changes, TOP * 2)) console.log(String(ws.length).padStart(7) + '  ' + k + '   e.g. ' + ws.slice(0, 4).join(', '));

console.log('\n== Past mismatches per pattern (first 4)');
for (const p of R.PATTERNS) {
  const bad = rows.filter((r) => r.analysis.patternId === p.id && JSON.stringify(r.past) !== JSON.stringify(R.pastPredicted(r.word, p.id)));
  if (bad.length) console.log(p.id.padEnd(14) + String(bad.length).padStart(6) + '  ' + bad.slice(0, 4).map((r) => r.word + ' ' + (r.past ? r.past[4] + '/' + r.past[5] + '/' + r.past[11] : 'no past')).join(', '));
}

const byWord = new Map(rows.map((r) => [r.word, r]));
console.log('\n== Examples');
for (const p of R.PATTERNS) {
  const r = byWord.get(p.example);
  const a = r && r.analysis;
  const ok = a && a.patternId === p.id && a.exceptions.length === 0;
  console.log((ok ? 'ok   ' : 'FAIL ') + p.id.padEnd(14) + p.example + ' → ' + (r ? r.present.join(', ') + (a.changes.length ? '  [' + a.changes.join('; ') + ']' : '') : 'not in data / no present'));
  if (!ok) problems.push('example ' + p.example + ' does not match ' + p.id + (a ? ' (got ' + a.patternId + ')' : ''));
}

console.log('\n== Drill');
const labels = new Set(R.LETTER_CHANGES.map((c) => c.change));
for (const [inf, ja, change] of R.DRILL) {
  const r = byWord.get(inf);
  const a = r && r.analysis;
  const slot = a && a.slots && a.slots[0];
  const jaLabel = slot && slot.changed ? a.changes.find((c) => c.endsWith(' → ' + slot.changed)) : null;
  // The drill label is the cheat sheet row: the ja slot's change, or a pair row that starts with it.
  const got = jaLabel ? R.changeLabels(a.changes).find((c) => c === jaLabel || c.startsWith(jaLabel + ' / ')) : null;
  const tier = a ? R.tierFor(a) : 'none';
  const ok = r && r.present[0] === ja && got === change && labels.has(change) && tier !== 'whole';
  console.log((ok ? 'ok   ' : 'FAIL ') + inf + ' → ' + (r ? r.present[0] : 'no present') + '  label ' + got + '  tierFor ' + tier + ' (want ' + ja + ', ' + change + ')');
  if (!ok) problems.push('drill ' + inf);
}
const rowsSeen = new Set(rows.flatMap((r) => R.changeLabels(r.analysis.changes)));
for (const c of R.LETTER_CHANGES) if (!rowsSeen.has(c.change)) problems.push('letter change ' + c.change + ' never reported');

if (problems.length) {
  console.error('\nFAIL:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log('\nOK: every pattern has verbs, every example matches its pattern, the drill agrees with LG.conj.analyse');
