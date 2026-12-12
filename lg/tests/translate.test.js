(function () {
  const X = LG.translate;

  // Real MyMemory shapes seen 2026-12-09 (status is a number on success, a string on errors).
  const good = (text, match, extra) => Object.assign({ responseData: { translatedText: text, match }, quotaFinished: false, responseStatus: 200 }, extra || {});
  const reply = (body) => () => Promise.resolve({ ok: true, json: () => Promise.resolve(body) });

  T.test('url: MyMemory query with the text and the pair encoded', () => {
    T.eq(X.url('zapomnieć', 'pl', 'tr'), 'https://api.mymemory.translated.net/get?q=zapomnie%C4%87&langpair=pl%7Ctr');
    T.ok(X.url('a & b #1', 'en', 'pl').includes('q=a%20%26%20b%20%231&'));
  });

  T.test('googleUrl: opens Google Translate with the same text', () => {
    T.eq(X.googleUrl('zapomnieć', 'pl', 'en'), 'https://translate.google.com/?sl=pl&tl=en&text=zapomnie%C4%87&op=translate');
  });

  T.test('normalise: NFC, trimmed, one space between words, safe on non-strings', () => {
    T.eq(X.normalise('  Nie   przeszkadza\n mi '), 'Nie przeszkadza mi');
    T.eq(X.normalise('é'), 'é');
    T.eq(X.normalise(null), '');
  });

  T.test('bytes: counts UTF-8 bytes', () => {
    T.eq(X.bytes('ł'), 2);
    T.eq(X.bytes('a'), 1);
  });

  T.test('level: high from 0.85, ok from 0.7, otherwise check', () => {
    T.eq(X.level(1), 'high');
    T.eq(X.level(0.85), 'high');
    T.eq(X.level(0.84), 'ok');
    T.eq(X.level(0.7), 'ok');
    T.eq(X.level(0.69), 'check');
    T.eq(X.level(0), 'check');
    T.eq(X.level(undefined), 'check');
  });

  T.test('parse: a good answer', () => {
    T.eq(X.parse(good('unutmak', 1)), { ok: true, text: 'unutmak', match: 1, level: 'high' });
    T.eq(X.parse(good('unutmak', 1, { responseStatus: '200' })).ok, true);
  });

  T.test('parse: bad status, quota and empty answers', () => {
    T.eq(X.parse({ responseData: { translatedText: 'PLEASE SELECT TWO DISTINCT LANGUAGES' }, quotaFinished: null, responseStatus: '403' }), { ok: false, reason: 'bad' });
    T.eq(X.parse(good('x', 1, { quotaFinished: true })), { ok: false, reason: 'quota' });
    T.eq(X.parse(good('x', 1, { responseStatus: 429 })), { ok: false, reason: 'quota' });
    T.eq(X.parse(good('x', 1, { responseStatus: '429' })), { ok: false, reason: 'quota' });
    T.eq(X.parse(good('MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY. NEXT AVAILABLE IN 05 HOURS', 0)), { ok: false, reason: 'quota' });
    T.eq(X.parse(good('', 0)), { ok: false, reason: 'empty' });
    T.eq(X.parse(good('   ', 0)), { ok: false, reason: 'empty' });
    T.eq(X.parse(null), { ok: false, reason: 'bad' });
    T.eq(X.parse({}), { ok: false, reason: 'bad' });
    T.eq(X.parse('text'), { ok: false, reason: 'bad' });
  });

  T.test('cacheKey: pair plus the normalised text', () => {
    T.eq(X.cacheKey('  zapomnieć ', 'pl', 'tr'), 'pl|tr|zapomnieć');
  });

  T.test('remember: newest last, no mutation, re-adding moves a key last, oldest dropped past max', () => {
    const a = { k1: { text: 'a', match: 1 } };
    const b = X.remember(a, 'k2', { text: 'b', match: 1 });
    T.eq(Object.keys(a), ['k1']);
    T.eq(Object.keys(b), ['k1', 'k2']);
    T.eq(Object.keys(X.remember(b, 'k1', { text: 'a2', match: 1 })), ['k2', 'k1']);
    T.eq(Object.keys(X.remember(b, 'k3', { text: 'c', match: 1 }, 2)), ['k2', 'k3']);
  });

  T.test('withDefaults: unknown or equal languages fall back to Polish to Turkish', () => {
    const def = { from: 'pl', to: 'tr', cache: {} };
    T.eq(X.withDefaults(undefined), def);
    T.eq(X.withDefaults({ from: 'xx', to: 'tr' }), def);
    T.eq(X.withDefaults({ from: 'pl', to: 'pl' }), def);
    T.eq(X.withDefaults('nope'), def);
  });

  T.test('withDefaults: keeps a valid pair and only valid cache entries, newest 200', () => {
    const kept = X.withDefaults({ from: 'tr', to: 'en', cache: { 'tr|en|x': { text: 'y', match: 0.9 }, bad1: { text: 5, match: 1 }, bad2: { text: 'z' }, bad3: null } });
    T.eq(kept, { from: 'tr', to: 'en', cache: { 'tr|en|x': { text: 'y', match: 0.9 } } });
    const big = {};
    for (let i = 0; i < 250; i++) big['pl|en|w' + i] = { text: 't' + i, match: 1 };
    const out = X.withDefaults({ from: 'pl', to: 'en', cache: big }).cache;
    T.eq(Object.keys(out).length, 200);
    T.ok('pl|en|w249' in out);
    T.ok(!('pl|en|w49' in out));
  });

  T.test('lookup: success asks MyMemory with the normalised text', async () => {
    let asked = null;
    const f = (u) => { asked = u; return reply(good('unutmak', 1))(); };
    const r = await X.lookup(f, '  zapomnieć ', 'pl', 'tr');
    T.eq(r, { ok: true, text: 'unutmak', match: 1, level: 'high' });
    T.eq(asked, X.url('zapomnieć', 'pl', 'tr'));
  });

  T.test('lookup: empty, same language and too long never reach the network', async () => {
    let calls = 0;
    const f = () => { calls++; return reply(good('x', 1))(); };
    T.eq(await X.lookup(f, '   ', 'pl', 'tr'), { ok: false, reason: 'empty' });
    T.eq(await X.lookup(f, 'a', 'pl', 'pl'), { ok: false, reason: 'same' });
    T.eq(await X.lookup(f, 'ł'.repeat(251), 'pl', 'en'), { ok: false, reason: 'long' });
    T.eq(calls, 0);
    T.eq((await X.lookup(f, 'ł'.repeat(250), 'pl', 'en')).ok, true);
    T.eq(calls, 1);
  });

  T.test('lookup: quota, offline and unreadable answers become reasons, never exceptions', async () => {
    T.eq(await X.lookup(reply(good('x', 1, { quotaFinished: true })), 'a', 'pl', 'en'), { ok: false, reason: 'quota' });
    T.eq(await X.lookup(() => Promise.reject(new Error('net')), 'a', 'pl', 'en'), { ok: false, reason: 'offline' });
    T.eq(await X.lookup(() => Promise.resolve({ ok: false, status: 500 }), 'a', 'pl', 'en'), { ok: false, reason: 'offline' });
    T.eq(await X.lookup(() => Promise.resolve({ ok: false, status: 429 }), 'a', 'pl', 'en'), { ok: false, reason: 'quota' });
    T.eq(await X.lookup(() => Promise.resolve({ ok: true, json: () => Promise.reject(new Error('json')) }), 'a', 'pl', 'en'), { ok: false, reason: 'bad' });
    T.eq(await X.lookup(() => { throw new Error('sync'); }, 'a', 'pl', 'en'), { ok: false, reason: 'offline' });
  });

  // Storage (LG.storage.loadTranslate / saveTranslate), with a fake localStorage.
  const fakeStore = (init) => {
    const m = Object.assign({}, init);
    return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } };
  };
  const DEF = { from: 'pl', to: 'tr', cache: {} };

  T.test('loadTranslate: missing, corrupt, wrong-shaped or throwing storage gives the defaults', () => {
    T.eq(LG.storage.loadTranslate(fakeStore()), DEF);
    T.eq(LG.storage.loadTranslate(fakeStore({ 'lg.translate': '{oops' })), DEF);
    T.eq(LG.storage.loadTranslate(fakeStore({ 'lg.translate': '[1]' })), DEF);
    T.eq(LG.storage.loadTranslate({ getItem() { throw new Error('no'); } }), DEF);
  });

  T.test('saveTranslate then loadTranslate round-trips the pair and the cache', () => {
    const store = fakeStore();
    const v = { from: 'en', to: 'pl', cache: { 'en|pl|forget': { text: 'zapomnieć', match: 1 } } };
    T.eq(LG.storage.saveTranslate(v, store), true);
    T.eq(LG.storage.loadTranslate(store), v);
    T.eq(LG.storage.TRANSLATE_KEY, 'lg.translate');
  });

  T.test('saveTranslate: a failing store returns false', () => {
    T.eq(LG.storage.saveTranslate(DEF, { setItem() { throw new Error('full'); } }), false);
  });

  T.test('listMeaning: the source text of the word-list entries whose target is the verb', () => {
    const items = [
      { id: 'a', source: 'unutmak', target: 'zapomnieć' },
      { id: 'b', source: 'to forget', target: ' Zapomnieć ' },
      { id: 'c', source: 'yapmak', target: 'robić' },
      { id: 'd', source: 'unutmak', target: 'zapomnieć się' },
    ];
    T.eq(X.listMeaning(items, 'zapomnieć'), ['unutmak', 'to forget']);
    T.eq(X.listMeaning(items, 'ROBIĆ'), ['yapmak']);
    T.eq(X.listMeaning(items, 'pisać'), []);
    T.eq(X.listMeaning(null, 'pisać'), []);
  });
})();
