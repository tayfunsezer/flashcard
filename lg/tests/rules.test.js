(function () {
  const R = LG.rules;
  const TEXT = ['label', 'example', 'past', 'imperative', 'explainEn', 'explainTr'];
  const ROMAN = /(^|[^\p{L}])[IVX]{1,4}[ab]?(?![\p{L}])/u;

  T.test('groups are the fixed list', () => {
    T.eq(R.GROUPS, ['Start here', '-ać', '-eć', '-ić / -yć', '-ować / -ywać', '-nąć', '-ć / -ąć']);
  });
  T.test('every pattern is well formed', () => {
    const ids = new Set();
    for (const p of R.PATTERNS) {
      T.ok(typeof p.id === 'string' && p.id && !ids.has(p.id), 'unique id ' + p.id);
      ids.add(p.id);
      T.ok(R.GROUPS.indexOf(p.group) > 0, p.id + ' group ' + p.group);
      T.ok(Array.isArray(p.endings) && p.endings.length === 6 && p.endings.every((e) => typeof e === 'string' && e), p.id + ' endings');
      T.ok(['regular', 'change', 'whole'].includes(p.badge), p.id + ' badge');
      for (const k of TEXT) T.ok(typeof p[k] === 'string' && p[k].trim(), p.id + ' ' + k);
      T.ok(typeof p.exceptions === 'string', p.id + ' exceptions');
      T.ok(p.example.endsWith(p.ending), p.id + ' example ends in ' + p.ending);
    }
  });
  T.test('every group but Start here has a pattern; START ids exist', () => {
    for (const g of R.GROUPS.slice(1)) T.ok(R.PATTERNS.some((p) => p.group === g), 'group ' + g);
    T.ok(R.START.length > 0);
    for (const id of R.START) T.ok(R.PATTERNS.some((p) => p.id === id), 'start ' + id);
  });
  T.test('no Roman numerals and no "stem" in visible text', () => {
    for (const p of R.PATTERNS) {
      T.ok(!/^[IVX]+[ab]?\b/.test(p.label), p.id + ' label');
      for (const k of TEXT.concat(['exceptions'])) {
        T.ok(!ROMAN.test(p[k]), p.id + ' ' + k + ' has a Roman numeral: ' + p[k]);
        T.ok(!/stem/i.test(p[k]), p.id + ' ' + k + ' says stem');
      }
      T.ok(!ROMAN.test(p.id), p.id + ' id');
    }
    for (const g of Object.keys(R.GROUP_NOTES)) {
      T.ok(R.GROUPS.includes(g), 'note group ' + g);
      T.ok(!ROMAN.test(R.GROUP_NOTES[g]) && !/stem/i.test(R.GROUP_NOTES[g]), 'note ' + g);
    }
  });
  T.test('letter changes and drill agree', () => {
    const labels = R.LETTER_CHANGES.map((c) => c.change);
    T.ok(labels.length > 0);
    for (const c of R.LETTER_CHANGES) T.ok(/^\S+ → \S+( \/ \S+)?$/.test(c.change) && c.endsIn && c.examples, c.change);
    for (const [inf, ja, ch] of R.DRILL) T.ok(inf && ja && labels.includes(ch), inf + ' ' + ch);
  });

  T.test('past default: drop -ć and add the endings', () => {
    T.eq(R.pastPredicted('pisać', 'ac-pisac').slice(0, 5), ['pisałem', 'pisałam', 'pisałeś', 'pisałaś', 'pisał']);
    T.eq(R.pastPredicted('pisać', 'ac-pisac').slice(5), ['pisała', 'pisało', 'pisaliśmy', 'pisałyśmy', 'pisaliście', 'pisałyście', 'pisali', 'pisały']);
    T.eq(R.pastPredicted('malować', 'owac')[4], 'malował');
    T.eq(R.pastPredicted('robić', 'ic-robic')[11], 'robili');
    T.eq(R.pastPredicted('wierzyć', 'yc-wierzyc')[0], 'wierzyłem');
  });
  T.test('past -eć: -ał but -eli for men in the plural', () => {
    T.eq(R.pastPredicted('widzieć', 'iec-widziec'), ['widziałem', 'widziałam', 'widziałeś', 'widziałaś', 'widział', 'widziała', 'widziało',
      'widzieliśmy', 'widziałyśmy', 'widzieliście', 'widziałyście', 'widzieli', 'widziały']);
  });
  T.test('past -nąć: -nął for masculine singular, -nęł- / -nęli elsewhere', () => {
    T.eq(R.pastPredicted('ciągnąć', 'nac'), ['ciągnąłem', 'ciągnęłam', 'ciągnąłeś', 'ciągnęłaś', 'ciągnął', 'ciągnęła', 'ciągnęło',
      'ciągnęliśmy', 'ciągnęłyśmy', 'ciągnęliście', 'ciągnęłyście', 'ciągnęli', 'ciągnęły']);
  });
  T.test('past rule without a known pattern follows the word', () => {
    T.eq(R.pastPredicted('leżeć', null)[11], 'leżeli');
    T.eq(R.pastPredicted('pić', 'nope')[0], 'piłem');
    T.eq(R.pastPredicted('', null), []);
  });

  T.test('evidence counts rows and percentages per pattern', () => {
    const an = (id, exc) => ({ patternId: id, tier: 'regular', slots: [], changes: [], exceptions: exc });
    const rows = [
      { word: 'pisać', analysis: an('ac-pisac', []), past: R.pastPredicted('pisać', 'ac-pisac') },
      { word: 'czesać', analysis: an('ac-pisac', [5]), past: null },
      { word: 'lizać', analysis: an('ac-pisac', []), past: ['x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x'] },
      { word: 'iść', analysis: an(null, []), past: null },
    ];
    const ev = R.evidence(rows);
    T.ok(ev instanceof Map);
    T.eq([...ev.keys()], ['ac-pisac']);
    T.eq(ev.get('ac-pisac'), { n: 3, fit: 2, presentPct: 66, pastPct: 33 });
    T.eq(R.evidence([]).size, 0);
  });

  T.test('evidence never shows 100% unless every verb fits', () => {
    const an = (exc) => ({ patternId: 'p', tier: 'regular', slots: [], changes: [], exceptions: exc });
    const rows = [];
    for (let i = 0; i < 1000; i++) rows.push({ word: 'czytać', analysis: an(i === 0 ? [5] : []), past: R.pastPredicted('czytać', 'p') });
    T.eq(R.evidence(rows).get('p'), { n: 1000, fit: 999, presentPct: 99, pastPct: 100 });
    const miss = rows.slice(0, 1000).map((r, i) => (i === 1 ? Object.assign({}, r, { past: null }) : r));
    T.eq(R.evidence(miss).get('p').pastPct, 99);
    T.eq(R.evidence([rows[1]]).get('p'), { n: 1, fit: 1, presentPct: 100, pastPct: 100 });
  });

  T.test('evidence: a verb that Look up calls Learn whole does not fit the present', () => {
    // jechać and dostać match ac-pisac with no exception slot, but their changes ('ech → ad', 't → tan') are a
    // different base, so LG.rules.tierFor says whole and Look up shows the badge Learn whole.
    const an = (changes) => ({ patternId: 'ac-pisac', tier: 'change', slots: [], changes, exceptions: [] });
    const rows = [
      { word: 'pisać', analysis: an(['s → sz']), past: R.pastPredicted('pisać', null) },
      { word: 'jechać', analysis: an(['ech → ad', 'ch → dzi']), past: null },
      { word: 'dostać', analysis: an(['t → tan']), past: R.pastPredicted('dostać', null) },
      { word: 'kazać', analysis: an(['z → ż']), past: R.pastPredicted('kazać', null) },
    ];
    T.eq(R.tierFor(rows[1].analysis), 'whole');
    T.eq(R.evidence(rows).get('ac-pisac'), { n: 4, fit: 2, presentPct: 50, pastPct: 75 });
    const all = rows.slice(0, 1).concat([rows[3]]);
    T.eq(R.evidence(all).get('ac-pisac'), { n: 2, fit: 2, presentPct: 100, pastPct: 100 });
  });

  // Past forms copied from data/verbs.json (LG.morph.forms on the real SJP data).
  const REAL_PAST = {
    'biegnąć': ['biegłem', 'biegłam', 'biegłeś', 'biegłaś', 'biegł', 'biegła', 'biegło', 'biegliśmy', 'biegłyśmy', 'biegliście', 'biegłyście', 'biegli', 'biegły'],
    'rosnąć': ['rosłem', 'rosłam', 'rosłeś', 'rosłaś', 'rósł', 'rosła', 'rosło', 'rośliśmy', 'rosłyśmy', 'rośliście', 'rosłyście', 'rośli', 'rosły'],
    'oprzeć': ['oparłem', 'oparłam', 'oparłeś', 'oparłaś', 'oparł', 'oparła', 'oparło', 'oparliśmy', 'oparłyśmy', 'oparliście', 'oparłyście', 'oparli', 'oparły'],
    'czytać': ['czytałem', 'czytałam', 'czytałeś', 'czytałaś', 'czytał', 'czytała', 'czytało', 'czytaliśmy', 'czytałyśmy', 'czytaliście', 'czytałyście', 'czytali', 'czytały'],
    'pisać': ['pisałem', 'pisałam', 'pisałeś', 'pisałaś', 'pisał', 'pisała', 'pisało', 'pisaliśmy', 'pisałyśmy', 'pisaliście', 'pisałyście', 'pisali', 'pisały'],
    'ciągnąć': ['ciągnąłem', 'ciągnęłam', 'ciągnąłeś', 'ciągnęłaś', 'ciągnął', 'ciągnęła', 'ciągnęło', 'ciągnęliśmy', 'ciągnęłyśmy', 'ciągnęliście', 'ciągnęłyście', 'ciągnęli', 'ciągnęły'],
  };

  T.test('pastFollowsRule: true only when all 13 forms are the rule', () => {
    for (const w of ['biegnąć', 'rosnąć', 'oprzeć']) T.eq(R.pastFollowsRule(w, REAL_PAST[w]), false, w);
    for (const w of ['czytać', 'pisać', 'ciągnąć']) T.eq(R.pastFollowsRule(w, REAL_PAST[w]), true, w);
    const one = REAL_PAST['pisać'].slice();
    one[12] = 'pisaly';
    T.eq(R.pastFollowsRule('pisać', one), false);
    T.eq(R.pastFollowsRule('pisać', REAL_PAST['pisać'].slice(0, 12)), false);
    T.eq(R.pastFollowsRule('pisać', null), false);
    T.eq(R.pastFollowsRule('', []), false);
  });

  T.test('patterns drive LG.conj.analyse as the verb page expects', () => {
    const P = R.PATTERNS;
    const a1 = LG.conj.analyse('czytać', ['czytam', 'czytasz', 'czyta', 'czytamy', 'czytacie', 'czytają'], P);
    T.eq([a1.patternId, a1.tier], ['ac-czytac', 'regular']);
    const a2 = LG.conj.analyse('pisać', ['piszę', 'piszesz', 'pisze', 'piszemy', 'piszecie', 'piszą'], P);
    T.eq([a2.patternId, a2.changes], ['ac-pisac', ['s → sz']]);
    const a3 = LG.conj.analyse('robić', ['robię', 'robisz', 'robi', 'robimy', 'robicie', 'robią'], P);
    T.eq([a3.patternId, a3.tier], ['ic-robic', 'regular']);
    const a4 = LG.conj.analyse('dawać', ['daję', 'dajesz', 'daje', 'dajemy', 'dajecie', 'dają'], P);
    T.eq(a4.changes, ['w → j']);
    const a5 = LG.conj.analyse('widzieć', ['widzę', 'widzisz', 'widzi', 'widzimy', 'widzicie', 'widzą'], P);
    T.eq([a5.patternId, a5.tier], ['iec-widziec', 'regular']);
  });
  T.test('tierFor: known letter changes keep the tier, unknown ones mean learn whole', () => {
    const an = (tier, changes) => ({ patternId: 'ac-pisac', tier, slots: [], changes, exceptions: [] });
    T.eq(R.tierFor(an('change', ['s → sz'])), 'change');
    T.eq(R.tierFor(an('change', ['śc → szcz'])), 'change');
    T.eq(R.tierFor(an('change', ['r → rz'])), 'change');
    T.eq(R.tierFor(an('change', ['ech → ad', 'ch → dzi'])), 'whole');
    T.eq(R.tierFor(an('change', ['t → tan'])), 'whole');
    T.eq(R.tierFor(an('change', ['r → ior', 'r → ierz'])), 'change');
    T.eq(R.tierFor(an('change', ['r → ierz'])), 'whole');
    T.eq(R.tierFor(an('change', ['r → ior'])), 'whole');
    T.eq(R.tierFor(an('change', ['r → ior', 'r → ierz', 't → tan'])), 'whole');
    T.eq(R.tierFor(an('regular', [])), 'regular');
    T.eq(R.tierFor({ patternId: null, tier: 'whole', slots: null, changes: [], exceptions: [] }), 'whole');
    for (const c of R.LETTER_CHANGES) T.ok(R.KNOWN_CHANGES.includes(c.change), 'known ' + c.change);
  });
  T.test('the cheat sheet has every letter change of the spec', () => {
    T.eq(R.LETTER_CHANGES.map((c) => c.change), ['s → sz', 'z → ż', 'k → cz', 't → cz', 'w → j', 'r → ior / ierz', 'śc → szcz', 'źdz → żdż']);
    for (const ch of ['t → cz', 'śc → szcz']) T.ok(R.DRILL.some((d) => d[2] === ch), 'drill ' + ch);
  });
  T.test('changeLabels joins the r → ior / ierz pair into the cheat sheet label', () => {
    T.eq(R.changeLabels(['r → ior', 'r → ierz']), ['r → ior / ierz']);
    T.eq(R.changeLabels(['r → ierz']), ['r → ierz']);
    T.eq(R.changeLabels(['s → sz']), ['s → sz']);
    T.eq(R.changeLabels([]), []);
    T.ok(R.LETTER_CHANGES.some((c) => c.change === 'r → ior / ierz' && c.examples.includes('zabrać → zabiorę, zabierzesz')));
    T.ok(R.DRILL.filter((d) => /brać$/.test(d[0])).every((d) => d[2] === 'r → ior / ierz'));
  });
  T.test('tierFor: a pattern badged whole means learn whole', () => {
    const a = LG.conj.analyse('zacząć', ['zacznę', 'zaczniesz', 'zacznie', 'zaczniemy', 'zaczniecie', 'zaczną'], R.PATTERNS);
    T.eq([a.patternId, a.tier], ['zaczac', 'regular']);
    T.eq(R.tierFor(a), 'whole');
    const r = LG.conj.analyse('czytać', ['czytam', 'czytasz', 'czyta', 'czytamy', 'czytacie', 'czytają'], R.PATTERNS);
    T.eq(R.tierFor(r), 'regular');
    const c = LG.conj.analyse('pisać', ['piszę', 'piszesz', 'pisze', 'piszemy', 'piszecie', 'piszą'], R.PATTERNS);
    T.eq(R.tierFor(c), 'change');
  });
  T.test('teaching text has no unverified imperative woź', () => {
    for (const p of R.PATTERNS) T.ok(!/(^|[^\p{L}])woź(?!\p{L})/u.test(p.imperative + ' ' + p.explainEn + ' ' + p.explainTr), p.id);
  });
})();
