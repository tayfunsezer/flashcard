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

  const sentence = { text: 'Ja się boję ciemności', lang: 'pl', otherLang: 'tr', pinnable: true };
  T.test('copymenu: pin item comes first for the word under the pointer', () => {
    const list = M.items(Object.assign({ word: 'boję' }, sentence));
    T.eq(ids(list)[0], 'pin');
    T.eq([by(list, 'pin').label, by(list, 'pin').words, by(list, 'pin').on], ['Pin "boję" for Cloze', ['boję'], false]);
  });
  T.test('copymenu: pin item reads Unpin when every target word is already pinned', () => {
    const list = M.items(Object.assign({ word: 'boję', pinned: ['Boję'] }, sentence));
    T.eq([by(list, 'pin').label, by(list, 'pin').on], ['Unpin "boję"', true]);
  });
  T.test('copymenu: a selection pins its words as one group, punctuation dropped', () => {
    const list = M.items(Object.assign({ selection: 'się, boję!' }, sentence));
    T.eq(by(list, 'pin').words, ['się', 'boję']);
    T.eq(by(list, 'pin').label, 'Pin "się boję" for Cloze');
  });
  T.test('copymenu: no pin item for a single word, when not pinnable, or with no target word', () => {
    T.eq(by(M.items({ text: 'zapomnieć', lang: 'pl', pinnable: true }), 'pin'), undefined);
    T.eq(by(M.items(Object.assign({ word: 'boję' }, sentence, { pinnable: false })), 'pin'), undefined);
    T.eq(by(M.items(sentence), 'pin'), undefined);
  });
  T.test('copymenu: a short phrase of two or three words can be pinned too', () => {
    const list = M.items({ text: 'Ani posmakował makowiec.', lang: 'pl', otherLang: 'en', pinnable: true, word: 'posmakował' });
    T.eq([by(list, 'pin').label, by(list, 'pin').words], ['Pin "posmakował" for Cloze', ['posmakował']]);
    T.eq(by(M.items({ text: 'Ani makowiec', lang: 'pl', pinnable: true, word: 'makowiec' }), 'pin').words, ['makowiec']);
  });
})();

(function () {
  const M = LG.copymenu;
  const type = (o) => M.items(Object.assign({ lang: 'pl', otherLang: 'tr', typeable: true }, o)).find((i) => i.id === 'type');

  T.test('copymenu: type item for a pointed word, a selection or a one-word card', () => {
    T.eq(type({ text: 'Nie przeszkadza mi to.', word: 'mi' }).label, 'Type "mi"');
    T.eq(type({ text: 'Nie przeszkadza mi to.', selection: 'przeszkadza mi' }).label, 'Type "przeszkadza mi"');
    T.eq(type({ text: 'zapomnieć' }).label, 'Type "zapomnieć"');
    T.eq(type({ text: 'Nie przeszkadza mi to.' }), undefined);
    T.eq(type({ text: 'zapomnieć', typeable: false }), undefined);
  });
})();
