(function () {
  const V = LG.verbs;
  const data = { source: 't', rules: {}, roles: {}, verbs: ['pisać/BHJ', 'bać/X', 'pisać/Y', 'żyć/Z', 'zyć/Q'] };
  const idx = V.index(data);

  T.test('index merges repeated headwords', () => {
    T.eq(V.entry(idx, 'pisać'), { word: 'pisać', flags: 'BHJY' });
    T.eq(V.entry(idx, 'kot'), null);
  });
  T.test('find folds accents, case and spaces', () => {
    for (const q of ['pisać', 'pisac', '  PISAC ']) T.eq(V.find(idx, q), ['pisać']);
  });
  T.test('find drops a leading or trailing się', () => {
    T.eq(V.find(idx, 'bać się'), ['bać']);
    T.eq(V.find(idx, 'się bać'), ['bać']);
  });
  T.test('find returns every headword sharing the folded key, in data order', () => {
    T.eq(V.find(idx, 'zyc'), ['żyć', 'zyć']);
  });
  T.test('find returns [] for empty or unknown queries', () => {
    for (const q of ['', '   ', 'kot', 'się']) T.eq(V.find(idx, q), []);
  });
  T.test('aspectFor reads loaded aspect-pair rows', () => {
    const items = [{ id: 'a', target: 'kot' }, { id: 'b', source: 'to do', target: 'robić (impf.) & zrobić (pf.)' }];
    T.eq(V.aspectFor(items, 'robić'), { aspect: 'impf', partner: 'zrobić' });
    T.eq(V.aspectFor(items, 'zrobić'), { aspect: 'pf', partner: 'robić' });
    T.eq(V.aspectFor(items, 'ZROBIC'), { aspect: 'pf', partner: 'robić' });
    T.eq(V.aspectFor(items, 'pisać'), null);
  });
  T.test('load fetches once and caches the promise', async () => {
    let n = 0;
    const f = () => { n++; return Promise.resolve({ ok: true, json: () => Promise.resolve(data) }); };
    const a = await V.load(f, 'x.json');
    const b = await V.load(f, 'x.json');
    T.eq(n, 1);
    T.eq(V.entry(a, 'bać'), { word: 'bać', flags: 'X' });
    T.ok(a === b);
  });
  T.test('load rejects on failure and retries later', async () => {
    V._reset();
    let n = 0;
    const bad = () => { n++; return Promise.resolve({ ok: false }); };
    let failed = false;
    try { await V.load(bad); } catch (e) { failed = true; }
    T.ok(failed);
    const good = () => { n++; return Promise.resolve({ ok: true, json: () => Promise.resolve(data) }); };
    const ix = await V.load(good);
    T.eq(n, 2);
    T.ok(V.entry(ix, 'żyć') !== null);
    V._reset();
  });
})();
