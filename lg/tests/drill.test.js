(function () {
  const D = () => LG.drill;
  const ALL = { present: true, past: true, imperative: true };
  const PAST = ['robiłem', 'robiłam', 'robiłeś', 'robiłaś', 'robił', 'robiła', 'robiło', 'robiliśmy', 'robiłyśmy', 'robiliście', 'robiłyście', 'robili', 'robiły'];
  const view = () => ({ word: 'robić', perfective: false, forms: {
    present: ['robię', 'robisz', 'robi', 'robimy', 'robicie', 'robią'], alt: [], past: PAST.slice(), imperative: ['rób', 'róbmy', 'róbcie'] } });
  const items = (t) => D().build(view(), t || ALL);
  const rand = () => LG.rng.seeded(1);

  T.test('drill build: 6 present, 12 past, 3 imperative', () => {
    T.eq(items({ present: true }).length, 6);
    T.eq(items({ past: true }).length, 12);
    T.eq(items({ imperative: true }).length, 3);
    T.eq(items().length, 21);
    T.eq(new Set(items().map((i) => i.key)).size, 21);
    T.eq(items({}).length, 0);
  });

  T.test('drill build: past persons, no neuter', () => {
    const p = items({ past: true });
    T.eq(p.map((i) => i.who), ['ja (m)', 'ja (f)', 'ty (m)', 'ty (f)', 'on', 'ona', 'my (m)', 'my (f)', 'wy (m)', 'wy (f)', 'oni', 'one']);
    T.ok(!p.some((i) => i.accept.includes('robiło')));
    T.eq(p[5].accept, ['robiła']);
  });

  T.test('drill build: alt present forms are accepted, missing tense is skipped', () => {
    const v = view();
    v.forms.alt = [['robiem', 'robisz', 'robi', 'robimy', 'robicie', 'robią']];
    v.forms.past = null;
    const l = D().build(v, ALL);
    T.eq(l.length, 9);
    T.eq(l[0].accept, ['robię', 'robiem']);
    T.eq(D().grade('robiem', l[0]), 'correct');
  });

  T.test('drill grade: accents are almost, się is optional both ways', () => {
    const past = items({ past: true });
    T.eq(D().grade(' Robiłem ', past[0]), 'correct');
    T.eq(D().grade('robilem', past[0]), 'almost');
    T.eq(D().grade('robiłam', past[0]), 'wrong');
    T.eq(D().grade('', past[0]), 'wrong');
    T.eq(D().grade('robiłem się', past[0]), 'correct');
    T.eq(D().grade('boję', { accept: ['boję się'] }), 'correct');
    T.eq(D().grade('się boję', { accept: ['boję'] }), 'correct');
  });

  T.test('drill queue: a form returns after 3 others and needs two right answers', () => {
    let s = D().create(items({ present: true }), rand());
    const first = D().current(s).key;
    s = D().answer(s, true);
    const seen = [];
    for (let i = 0; i < 3; i++) { seen.push(D().current(s).key); s = D().answer(s, true); }
    T.ok(!seen.includes(first));
    T.eq(D().current(s).key, first);
    T.eq(D().progress(s), { done: 0, total: 6 });
    s = D().answer(s, true);
    T.eq(D().progress(s), { done: 1, total: 6 });
    let n = 0;
    while (D().current(s) && n < 100) { s = D().answer(s, true); n++; }
    T.eq(D().progress(s), { done: 6, total: 6 });
    T.eq(n + 5, 12);
  });

  T.test('drill queue: a miss resets the count and is listed, most missed first', () => {
    let s = D().create(items({ imperative: true }), rand());
    const a = D().current(s).key;
    s = D().answer(s, true);
    while (D().current(s).key !== a) s = D().answer(s, true);
    s = D().answer(s, false);
    while (D().current(s).key !== a) s = D().answer(s, true);
    T.eq(D().progress(s).done, 2);
    s = D().answer(s, false);
    T.eq(D().current(s).key, a, 'a single remaining form repeats at once');
    s = D().answer(s, true);
    T.ok(D().current(s), 'one right answer after a miss is not enough');
    s = D().answer(s, true);
    T.eq(D().current(s), null);
    T.eq(D().missed(s).map((m) => [m.item.key, m.misses]), [[a, 2]]);
    let t = D().create(items({ present: true }), rand());
    const k1 = D().current(t).key;
    t = D().answer(t, false);
    const k2 = D().current(t).key;
    t = D().answer(t, false);
    while (D().current(t).key !== k2) t = D().answer(t, true);
    t = D().answer(t, false);
    T.eq(D().missed(t).map((m) => m.item.key), [k2, k1]);
  });

  T.test('drill answer does not mutate the previous state', () => {
    const s = D().create(items({ present: true }), rand());
    const k = D().current(s).key;
    D().answer(s, false);
    T.eq(D().current(s).key, k);
    T.eq(D().missed(s), []);
  });

  T.test('drill labels', () => {
    T.eq(D().label('present', true), 'future');
    T.eq(D().label('present', false), 'present');
    T.eq(D().label('present', null), 'present / future');
    T.eq(D().label('past', true), 'past');
    T.eq(D().label('imperative', false), 'imperative');
  });

  T.test('drill merge and missing', () => {
    const a = { present: null, alt: [], past: PAST, imperative: null };
    const b = { present: view().forms.present, alt: [], past: ['x'], imperative: null };
    T.eq(D().missing(a), ['present', 'imperative']);
    const m = D().merge(a, b);
    T.eq(m.past, PAST);
    T.eq(m.present, b.present);
    T.eq(D().missing(m), ['imperative']);
  });

  T.test('drill withDefaults survives junk', () => {
    const d = { verbs: [], tenses: ALL };
    T.eq(D().withDefaults(null), d);
    T.eq(D().withDefaults('x'), d);
    T.eq(D().withDefaults({ verbs: 'robić', tenses: 5 }), d);
    T.eq(D().withDefaults({ verbs: ['a', 2, '', 'a', 'b', 'c', 'd', 'e', 'f'], tenses: { present: false, past: false, imperative: false } }), { verbs: ['a', 'b', 'c', 'd', 'e'], tenses: ALL });
    T.eq(D().withDefaults({ tenses: { past: false } }).tenses, { present: true, past: false, imperative: true });
  });

  T.test('drill storage round trip', () => {
    const m = new Map();
    const store = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
    T.eq(LG.storage.loadDrill(store).verbs, []);
    LG.storage.saveDrill({ verbs: ['iść'], tenses: ALL }, store);
    T.eq(LG.storage.loadDrill(store).verbs, ['iść']);
    m.set('lg.drill', '{bad');
    T.eq(LG.storage.loadDrill(store).verbs, []);
  });
})();
