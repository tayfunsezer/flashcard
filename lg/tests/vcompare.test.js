(function () {
  const V = LG.vcompare;
  const seq = (p, n) => Array.from({ length: n }, (_, i) => p + i);
  const view = (word, perfective, full) => ({ word, perfective, forms: full === false
    ? { present: null, past: null, imperative: null }
    : { present: seq(word + 'P', 6), past: seq(word + 'T', 13), imperative: seq(word + 'I', 3) } });
  const pisac = view('pisać', false);
  const napisac = view('napisać', true);
  const bare = view('x', null, false);

  T.test('vcompare add: adds, refuses a duplicate word, refuses a 6th', () => {
    const r = V.add([], pisac);
    T.eq(r.status, 'added');
    T.eq(r.list.length, 1);
    const d = V.add(r.list, view('pisać', false));
    T.eq(d.status, 'duplicate');
    T.eq(d.list, r.list);
    const five = ['a', 'b', 'c', 'd', 'e'].map((w) => view(w, false));
    const f = V.add(five, view('f', false));
    T.eq(f.status, 'full');
    T.eq(f.list, five);
    T.eq(five.length, 5);
    T.eq(V.MAX, 5);
  });

  T.test('vcompare add: a duplicate in a full list is a duplicate, not full', () => {
    const five = ['a', 'b', 'c', 'd', 'e'].map((w) => view(w, false));
    T.eq(V.add(five, view('c', false)).status, 'duplicate');
  });

  T.test('vcompare presentLabel: short label per aspect, unknown aspect is Present / Future', () => {
    T.eq(V.presentLabel(pisac), 'Present');
    T.eq(V.presentLabel(napisac), 'Future');
    T.eq(V.presentLabel(view('y', null)), 'Present / Future');
  });

  T.test('vcompare tenseOptions: verbs of unknown aspect give the short Present / Future label', () => {
    T.eq(V.tenseOptions([view('y', null)])[0].label, 'Present / Future');
    T.eq(V.tenseOptions([view('y', null), view('z', null)])[0].label, 'Present / Future');
    T.eq(V.tenseOptions([view('y', null), pisac])[0].label, 'Present / Future');
  });

  T.test('vcompare remove: drops by word, keeps order', () => {
    const list = [pisac, napisac, bare];
    T.eq(V.remove(list, 'napisać').map((v) => v.word), ['pisać', 'x']);
    T.eq(list.length, 3);
    T.eq(V.remove([pisac], 'pisać'), []);
  });

  T.test('vcompare tenseOptions: union in fixed order, present label by aspect', () => {
    T.eq(V.tenseOptions([pisac]).map((o) => o.label), ['Present', 'Past', 'Imperative']);
    T.eq(V.tenseOptions([pisac]).map((o) => o.id), ['present', 'past', 'imperative']);
    T.eq(V.tenseOptions([napisac])[0].label, 'Future');
    T.eq(V.tenseOptions([pisac, napisac])[0].label, 'Present / Future');
    T.eq(V.tenseOptions([bare]), []);
    T.eq(V.tenseOptions([]), []);
    const onlyImp = { word: 'y', perfective: false, forms: { present: null, past: null, imperative: ['a', 'b', 'c'] } };
    T.eq(V.tenseOptions([bare, onlyImp]).map((o) => o.id), ['imperative']);
  });

  T.test('vcompare who: lengths and labels', () => {
    T.eq(V.who('present').length, 6);
    T.eq(V.who('imperative'), ['ty', 'my', 'wy']);
    T.eq(V.who('past').length, 12);
    T.eq(V.who('past')[1], 'ja (f)');
    T.eq(V.who('past')[4], 'on / ona (m)');
  });

  T.test('vcompare cells: aligned whole forms, null when the tense is missing', () => {
    T.eq(V.cells(pisac, 'present'), pisac.forms.present);
    const rows = LG.conj.pastRows(pisac.forms.past);
    const past = V.cells(pisac, 'past');
    T.eq(past.length, 12);
    T.eq(past[0], rows[0].m);
    T.eq(past[1], rows[0].f);
    T.eq(past[11], rows[5].f);
    T.eq(V.cells(bare, 'present'), [null, null, null, null, null, null]);
    T.eq(V.cells(bare, 'past').length, 12);
    T.ok(V.cells(bare, 'past').every((c) => c === null));
    T.eq(V.cells(pisac, 'imperative'), pisac.forms.imperative);
  });
})();
