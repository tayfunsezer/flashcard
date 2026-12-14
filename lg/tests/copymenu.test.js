(function () {
  const M = LG.copymenu;
  const ids = (list) => list.map((i) => i.id);
  const by = (list, id) => list.find((i) => i.id === id);
  const base = { text: 'zapomnieć', lang: 'pl', otherLang: 'tr' };

  T.test('copymenu: a single word offers copy and the three links', () => {
    const list = M.items(base);
    T.eq(ids(list), ['text', 'google', 'wiktionary', 'claude']);
    T.eq(by(list, 'text').label, 'Copy text');
    T.eq(by(list, 'text').value, 'zapomnieć');
    T.eq(by(list, 'google').url, 'https://translate.google.com/?sl=pl&tl=tr&text=zapomnie%C4%87&op=translate');
    T.eq(by(list, 'wiktionary').url, 'https://pl.wiktionary.org/wiki/zapomnie%C4%87');
    T.eq(by(list, 'claude').url, 'https://claude.ai/new?q=' + encodeURIComponent('Explain this Polish word: zapomnieć'));
  });

  T.test('copymenu: in a sentence the word under the pointer comes first, lowercased for Wiktionary', () => {
    const list = M.items(Object.assign({}, base, { text: 'Nie przeszkadza mi to.', word: 'Nie' }));
    T.eq(ids(list), ['word', 'text', 'google', 'wiktionary', 'claude']);
    T.eq(by(list, 'word').label, 'Copy "Nie"');
    T.eq(by(list, 'text').label, 'Copy sentence');
    T.eq(by(list, 'wiktionary').url, 'https://pl.wiktionary.org/wiki/nie');
    T.eq(by(list, 'wiktionary').label, 'Open "nie" in Wiktionary');
    T.ok(by(list, 'claude').url.includes(encodeURIComponent('Polish sentence: Nie przeszkadza mi to.')));
  });

  T.test('copymenu: a selection is copied and opened instead of the word', () => {
    const list = M.items(Object.assign({}, base, { text: 'Nie przeszkadza mi to.', word: 'mi', selection: 'przeszkadza mi' }));
    T.eq(ids(list), ['selection', 'text', 'google', 'claude']);
    T.eq(by(list, 'selection').value, 'przeszkadza mi');
    T.ok(by(list, 'google').url.includes('text=przeszkadza%20mi&'));
    T.ok(by(list, 'claude').url.includes(encodeURIComponent('Polish expression: przeszkadza mi')));
  });

  T.test('copymenu: with translation only when a pair is given', () => {
    T.eq(by(M.items(base), 'pair'), undefined);
    T.eq(by(M.items(Object.assign({}, base, { pair: 'unutmak' })), 'pair').value, 'zapomnieć - unutmak');
  });

  T.test('copymenu: other languages, region codes and special characters', () => {
    const en = M.items({ text: 'a & b "c"?', lang: 'en', otherLang: 'pl-PL' });
    T.eq(ids(en), ['text', 'google', 'claude']);
    T.ok(by(en, 'google').url.includes('sl=en&tl=pl&text=a%20%26%20b%20%22c%22%3F&'));
    T.ok(by(M.items({ text: 'dom', lang: 'pl-PL' }), 'wiktionary'));
    T.eq(by(M.items({ text: 'dom', lang: 'pl' }), 'google'), undefined);
    T.eq(M.items({ text: '   ', lang: 'pl' }), []);
  });
})();
