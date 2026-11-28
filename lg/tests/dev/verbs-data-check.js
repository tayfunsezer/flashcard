// Dev check: facts about the real data/verbs.json run through LG.morph. Usage: node tests/dev/verbs-data-check.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..', '..');
const ctx = vm.createContext({ globalThis: null, console });
ctx.globalThis = ctx;
for (const f of ['js/core/text.js', 'js/core/morph.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
}
const M = ctx.LG.morph;
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/verbs.json'), 'utf8'));
const flagsOf = (w) => {
  const e = data.verbs.find((v) => v.split('/')[0] === w);
  if (!e) fail('verb not in data: ' + w);
  return e.split('/')[1] || '';
};
const fail = (m) => { console.error('FAIL: ' + m); process.exit(1); };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) fail(m + ': got ' + JSON.stringify(a) + ' expected ' + JSON.stringify(b)); };
const F = (w) => M.forms(data, { word: w, flags: flagsOf(w) });

const pisac = F('pisać');
eq(pisac.present, ['piszę', 'piszesz', 'pisze', 'piszemy', 'piszecie', 'piszą'], 'pisać present');
eq(pisac.past.slice(0, 5), ['pisałem', 'pisałam', 'pisałeś', 'pisałaś', 'pisał'], 'pisać past');
eq(pisac.imperative, ['pisz', 'piszmy', 'piszcie'], 'pisać imperative');
eq(F('prosić').present.slice(0, 3), ['proszę', 'prosisz', 'prosi'], 'prosić present');
eq(F('robić').imperative, ['rób', 'róbmy', 'róbcie'], 'robić imperative');
const dac = F('dać').present;
eq(dac && dac[dac.length - 1], 'dadzą', 'dać present end');
eq(F('być').present, null, 'być present');
eq(F('puścić').present, ['puszczę', 'puścisz', 'puści', 'puścimy', 'puścicie', 'puszczą'], 'puścić present by person');
eq(F('grzęznąć').present, ['grzęznę', 'grzęźniesz', 'grzęźnie', 'grzęźniemy', 'grzęźniecie', 'grzęzną'], 'grzęznąć present by person');
eq(F('bladnąć').past, ['bladłem', 'bladłam', 'bladłeś', 'bladłaś', 'bladł', 'bladła', 'bladło', 'bladliśmy', 'bladłyśmy', 'bladliście', 'bladłyście', 'bladli', 'bladły'], 'bladnąć past by slot');
const szept = F('szeptać');
if (!szept.present || ![szept.present].concat(szept.alt).some((v) => v.includes('szepczę'))) fail('szeptać has no present with szepczę');
const two = data.verbs.map((v) => v.split('/')).find(([w, fl]) => fl && M.forms(data, { word: w, flags: fl }).alt.length > 0);
if (!two) fail('no headword with an alt present found');
console.log('OK: 12 facts hold on verbs.json (' + data.verbs.length + ' verbs; alt example: ' + two[0] + ')');
