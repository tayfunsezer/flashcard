(function () {
  const X = LG.tatoeba;
  const tr = (lang, text, direct, more) => Object.assign({ lang, text, is_direct: direct }, more);
  const answer = { data: [
    { id: 7, text: 'On czyta książkę.', translations: [tr('tur', 'O dolaylı.', false), tr('eng', 'He reads a book.', true), tr('tur', 'O kitap okuyor.', true)] },
    { id: 8, text: 'Zła.', is_unapproved: true, translations: [] },
  ] };
  const reply = (body, ok) => Promise.resolve({ ok: ok !== false, json: () => Promise.resolve(body) });

  T.test('forms: unique lowercase one-word forms without się', () => {
    const view = { word: 'bać się', forms: { present: ['boję się', 'boisz się'], past: ['bał', 'bał'], imperative: null } };
    T.eq(X.forms(view), ['bać', 'boję', 'boisz', 'bał']);
    T.eq(X.forms({ word: 'iść', forms: {} }), ['iść']);
  });
  const query = (u) => Object.fromEntries(u.split('?')[1].split('&').map((kv) => kv.split('=').map(decodeURIComponent)));
  T.test('url asks for exact forms with the given translation languages', () => {
    const u = X.url(['czytać', 'czyta'], ['eng', 'tur']);
    T.eq(u.split('?')[0], 'https://api.tatoeba.org/unstable/sentences');
    const p = query(u);
    T.eq([p.q, p.lang, p.word_count, p.limit], ['=czytać|=czyta', 'pol', '4-12', '8']);
    T.eq([p['trans:1:lang'], p['trans:2:lang']], ['eng', 'tur']);
    T.eq(query(X.url(['a'], ['eng']))['trans:2:lang'], undefined);
  });
  T.test('parse prefers direct translations and drops unapproved sentences', () => {
    T.eq(X.parse(answer), [{ id: 7, pl: 'On czyta książkę.', en: 'He reads a book.', tr: 'O kitap okuyor.' }]);
    T.eq(X.parse({}), []);
    T.eq(X.parse(null), []);
  });
  T.test('mark flags whole words that are forms of the verb', () => {
    T.eq(X.mark('Czyta, a czytanka czeka.', ['czyta']), [{ text: 'Czyta', hit: true }, { text: ', a czytanka czeka.', hit: false }]);
  });
  T.test('find returns sentences with both languages', async () => {
    const r = await X.find(() => reply(answer), ['czyta']);
    T.eq([r.ok, r.list.length], [true, 1]);
  });
  T.test('find falls back to English only, then says none', async () => {
    const asked = [];
    const r = await X.find((u) => { asked.push(query(u)['trans:2:lang'] || null); return reply(asked.length === 1 ? { data: [] } : answer); }, ['czyta']);
    T.eq([r.ok, asked], [true, ['tur', null]]);
    T.eq(await X.find(() => reply({ data: [] }), ['x']), { ok: false, reason: 'none' });
  });
  T.test('find never rejects', async () => {
    T.eq(await X.find(() => Promise.reject(new Error('net')), ['x']), { ok: false, reason: 'offline' });
    T.eq(await X.find(() => reply({}, false), ['x']), { ok: false, reason: 'bad' });
  });
})();
