(function () {
  const W = LG.wikt;

  // Real pl.wiktionary.org wikitext (fetched 2026-11-29), cut to the meaning line, the conjugation template and the related-words line.
  const PISAC = `== pisać ({{język polski}}) ==
{{znaczenia}}
''czasownik przechodni niedokonany'' ({{dk}} [[napisać]])
: (1.1) [[umieszczać]] [[tekst]]
{{odmiana}}
: (1.1-4) {{odmiana-czasownik-polski
| dokonany=nie
| koniugacja=IX
| robić=pisać
| robię=piszę
| robi=pisze
| robią=piszą
| robiłem=pisałem
| robił=pisał
| robiła=pisała
| robili=pisali
| robiono=pisano
| rób=pisz
| robiąc=pisząc
| robiony=pisany
| robieni=pisani
| robienie=pisanie
}}
{{pokrewne}}
: {{czas}} [[wpisywać]] {{ndk}}, [[pisywać]] {{ndk}}, [[napisać]] {{dk}}`;

  const NAPISAC = `== napisać ({{język polski}}) ==
{{znaczenia}}
''czasownik przechodni dokonany''
: (1.1) [[wyrazić]] [[coś]] [[słowo|słowami]] [[na]] [[pismo|piśmie]]
{{odmiana}}
: (1.1) {{odmiana-czasownik-polski
| dokonany=tak
| koniugacja=IX
| zrobić=napisać
| zrobię=napiszę
| zrobi=napisze
| zrobią=napiszą
| zrobiłem=napisałem
| zrobił=napisał
| zrobiła=napisała
| zrobili=napisali
| zrobiono=napisano
| zrób=napisz
| zrobiwszy=napisawszy
| zrobiony=napisany
| zrobieni=napisani
| zrobienie=napisanie
}}
{{pokrewne}}
: {{czas}} [[pisać]] {{ndk}}, [[pisywać]] {{ndk}}`;

  const DAC = `== dać ({{język polski}}) ==
{{znaczenia}}
''czasownik przechodni dokonany'' ({{ndk}} [[dawać]])
: (1.1) [[wręczyć]], [[ofiarować]] [[coś]]
{{odmiana}}
: (1.1-2) {{odmiana-czasownik-polski
| dokonany=tak
| koniugacja=I
| zrobić=dać
| zrobię=dam
| zrobi=da
| zrobią=dadzą
| zrobiłem=dałem
| zrobił=dał
| zrobiła=dała
| zrobili=dali
| zrobiono=dano
| zrób=daj
| zrobiwszy=dawszy
| zrobiony=dany
| zrobieni=dani
| zrobienie=danie
}}
: (2.1) {{odmiana-czasownik-polski
| dokonany=tak
| zrobić=dać
| zrobię=dam
}}`;

  const ISC = `== iść ({{język polski}}) ==
{{znaczenia}}
''czasownik nieprzechodni niedokonany'' ({{dk}} [[pójść]])
: (1.1) [[poruszać się]]
{{odmiana}}
: (1.1-9) {{odmiana-czasownik-polski
| dokonany = nie
| robić = iść
| robię = idę
| robi = idzie
| robią = idą
| robiłem = szedłem
| robił = szedł
| robiła = szła
| robili = szli
| robiono =
| rób = idź
| robiąc = idąc
| robienie2 = {{rzad}} [[iście]]<ref>{{DoroszewskiOnline|hasło=iście II}}</ref>, [[nieiście]]
}}`;

  // Real page for a reflexive verb: the reflexive is its own field `się=się`, the forms are plain.
  const BAC = `== bać [[się]] ({{język polski}}) ==
{{znaczenia}}
''czasownik zwrotny niedokonany'' ({{dk}} ''brak'')
{{odmiana}}
: (1.1-2) {{odmiana-czasownik-polski
| dokonany=nie
| się=się
| koniugacja=
| robić=bać
| robię=boję
| robi=boi
| robią=boją
| robiłem=bałem
| robił=bał
| robiła=bała
| robili=bali
| robiono=bano
| rób=bój
| robiąc=bojąc
| robiony=
| robieni=
| robienie=banie
}}`;

  const page = (text) => ({ query: { pages: [{ title: 'x', revisions: [{ slots: { main: { content: text } } }] }] } });
  const okRes = (body) => ({ ok: true, status: 200, json: async () => body });

  T.test('wikt.title: trimmed, NFC, lowercase, trailing punctuation dropped, accents kept', () => {
    T.eq(LG.wikt.title('  iść. '), 'iść');
    T.eq(LG.wikt.title('Kąpać?!'), 'kąpać');
    T.eq(LG.wikt.title('kapać'), 'kapać');
    T.ok(LG.wikt.title('kąpać') !== LG.wikt.title('kapać'), 'kąpać and kapać are different titles');
    T.eq(LG.wikt.title('dąć'), 'dąć');
    T.eq(LG.wikt.title('ka\u0328pac\u0301'), 'kąpać');
    T.eq(LG.wikt.title('bać się,'), 'bać się');
    T.eq(LG.wikt.title(''), '');
    T.eq(LG.wikt.title(null), '');
  });
  T.test('wikt.url builds the pl.wiktionary API url with an encoded title', () => {
    const u = W.url('pisać');
    T.ok(u.startsWith('https://pl.wiktionary.org/w/api.php?'));
    T.ok(u.includes('action=query') && u.includes('prop=revisions') && u.includes('rvslots=main'));
    T.ok(u.includes('formatversion=2') && u.includes('origin=*'));
    T.ok(u.endsWith('titles=' + encodeURIComponent('pisać')));
  });

  T.test('parse pisać: imperfective, six present forms, past, imperative, partner', () => {
    const r = W.parse(PISAC);
    T.eq(r.word, 'pisać');
    T.eq(r.perfective, false);
    T.eq(r.present, ['piszę', 'piszesz', 'pisze', 'piszemy', 'piszecie', 'piszą']);
    T.eq(r.past.length, 13);
    T.eq(r.past[0], 'pisałem');
    T.eq(r.past, ['pisałem', 'pisałam', 'pisałeś', 'pisałaś', 'pisał', 'pisała', 'pisało', 'pisaliśmy', 'pisałyśmy', 'pisaliście', 'pisałyście', 'pisali', 'pisały']);
    T.eq(r.imperative, ['pisz', 'piszmy', 'piszcie']);
    T.eq(r.partner, 'napisać');
  });

  T.test('parse napisać: perfective uses the future-named fields; no partner field on the page', () => {
    const r = W.parse(NAPISAC);
    T.eq(r.perfective, true);
    T.eq(r.word, 'napisać');
    T.eq(r.present[0], 'napiszę');
    T.eq(r.imperative, ['napisz', 'napiszmy', 'napiszcie']);
    T.eq(r.partner, null);
  });

  T.test('parse dać: irregular present, first template wins, partner from the meaning line', () => {
    const r = W.parse(DAC);
    T.eq(r.present, ['dam', 'dasz', 'da', 'damy', 'dacie', 'dadzą']);
    T.eq(r.present[5], 'dadzą');
    T.eq(r.partner, 'dawać');
    T.eq(r.imperative, ['daj', 'dajmy', 'dajcie']);
  });

  T.test('parse iść: spaced fields, suppletive past, nested templates ignored', () => {
    const r = W.parse(ISC);
    T.eq(r.perfective, false);
    T.eq(r.present, ['idę', 'idziesz', 'idzie', 'idziemy', 'idziecie', 'idą']);
    T.eq(r.past, ['szedłem', 'szłam', 'szedłeś', 'szłaś', 'szedł', 'szła', 'szło', 'szliśmy', 'szłyśmy', 'szliście', 'szłyście', 'szli', 'szły']);
    T.eq(r.imperative, ['idź', 'idźmy', 'idźcie']);
    T.eq(r.partner, 'pójść');
  });

  T.test('parse być: own ty, my, wy fields; the enclitic alternatives are dropped', () => {
    const r = LG.wikt.parse(['{{odmiana-czasownik-polski', '| dokonany = nie', '| robić = być', '| robię = jestem / -(e)m', '| robi = jest',
      '| robisz = jesteś / -(e)ś', '| robią = są', '| robimy = jesteśmy / -(e)śmy', '| robicie = jesteście / -(e)ście', '| robiłem = byłem',
      '| robił = był', '| robiła = była', '| robili = byli', '| rób = bądź', '}}'].join('\n'));
    T.eq(r.present, ['jestem', 'jesteś', 'jest', 'jesteśmy', 'jesteście', 'są']);
    T.eq([r.past[0], r.past[4], r.past[8]], ['byłem', 'był', 'byłyśmy']);
    T.eq(r.imperative, ['bądź', 'bądźmy', 'bądźcie']);
  });

  T.test('parse gives null parts for missing fields and null without the template', () => {
    T.eq(W.parse('{{nie szablon}}'), null);
    T.eq(W.parse(''), null);
    T.eq(W.parse(null), null);
    const r = W.parse('{{odmiana-czasownik-polski\n| dokonany=nie\n| robić=x\n| robię=xę\n}}');
    T.eq(r.present, null);
    T.eq(r.past, null);
    T.eq(r.imperative, null);
    T.eq(r.perfective, false);
  });

  T.test('fetchVerb: good response gives an entry shaped like local data', async () => {
    const calls = [];
    const res = await W.fetchVerb('pisać', async (u) => { calls.push(u); return okRes(page(PISAC)); });
    T.eq(calls, [W.url('pisać')]);
    T.eq(Object.keys(res), ['entry']);
    const e = res.entry;
    T.eq(e.word, 'pisać');
    T.eq(e.source, 'wiktionary');
    T.eq(e.url, 'https://pl.wiktionary.org/wiki/' + encodeURIComponent('pisać'));
    T.eq(e.alt, []);
    T.eq(e.present[0], 'piszę');
    T.eq(e.past.length, 13);
    T.eq(e.imperative, ['pisz', 'piszmy', 'piszcie']);
    T.eq(e.partner, 'napisać');
    T.eq(e.perfective, false);
  });

  T.test('fetchVerb maps failures to errors and never throws', async () => {
    T.eq(await W.fetchVerb('x', async () => ({ ok: false, status: 429, json: async () => ({}) })), { error: 'ratelimit' });
    T.eq(await W.fetchVerb('x', async () => ({ ok: false, status: 500, json: async () => ({}) })), { error: 'network' });
    T.eq(await W.fetchVerb('x', () => Promise.reject(new Error('down'))), { error: 'network' });
    T.eq(await W.fetchVerb('x', () => { throw new Error('sync'); }), { error: 'network' });
    T.eq(await W.fetchVerb('x', async () => okRes({})), { error: 'notfound' });
    T.eq(await W.fetchVerb('x', async () => okRes({ query: { pages: [{ title: 'x', missing: true }] } })), { error: 'notfound' });
    T.eq(await W.fetchVerb('x', async () => okRes(page('== x ==\nrzeczownik'))), { error: 'notfound' });
  });

  T.test('reflexive: bać się gives plain forms and reflexive true; pisać is not reflexive', () => {
    const r = W.parse(BAC);
    T.eq(r.reflexive, true);
    T.eq(r.word, 'bać');
    T.eq(r.present, ['boję', 'boisz', 'boi', 'boimy', 'boicie', 'boją']);
    T.eq(r.past[0], 'bałem');
    T.eq(r.imperative, ['bój', 'bójmy', 'bójcie']);
    T.eq(W.parse(PISAC).reflexive, false);
  });

  T.test('reflexive się inside values is stripped before deriving forms', () => {
    const t = '{{odmiana-czasownik-polski\n| dokonany=nie\n| robić=bać się\n| robię=boję się\n| robi=się boi\n| robią=boją się\n| robiłem=bałem się\n| robił=bał się\n| robiła=bała się\n| robili=bali się\n| rób=bój się\n}}';
    const r = W.parse(t);
    T.eq(r.reflexive, true);
    T.eq(r.present, ['boję', 'boisz', 'boi', 'boimy', 'boicie', 'boją']);
    T.eq(r.past[1], 'bałam');
    T.eq(r.past[8], 'bałyśmy');
    T.eq(r.imperative, ['bój', 'bójmy', 'bójcie']);
  });

  T.test('values with markup or lists are not used; multi-form imperative gives null', () => {
    const t = (extra) => '{{odmiana-czasownik-polski\n| dokonany=nie\n| robić=x\n| robię=xę\n| robi=xi\n| robią=xą\n' + extra + '\n}}';
    T.eq(W.parse(t('| rób=[[xij]]')).imperative, null);
    T.eq(W.parse(t('| rób=xij, xyj')).imperative, null);
    T.eq(W.parse(t('| rób=xij / xyj')).imperative, null);
    T.eq(W.parse(t('| rób=xij')).imperative, ['xij', 'xijmy', 'xijcie']);
    T.eq(W.parse('{{odmiana-czasownik-polski\n| dokonany=nie\n| robić=x\n| robię=xę\n| robi=xi<ref>a</ref>\n| robią=xą\n}}').present, null);
  });

  T.test('fetchVerb: unparsable JSON body gives network (retry-friendly)', async () => {
    T.eq(await W.fetchVerb('x', async () => ({ ok: true, status: 200, json: async () => { throw new Error('bad json'); } })), { error: 'network' });
  });

  T.test('fetchVerb with an empty or non-string title does not call fetch', async () => {
    let n = 0;
    const f = async () => { n++; return okRes(page(PISAC)); };
    T.eq(await W.fetchVerb('', f), { error: 'notfound' });
    T.eq(await W.fetchVerb('   ', f), { error: 'notfound' });
    T.eq(await W.fetchVerb(null, f), { error: 'notfound' });
    T.eq(n, 0);
  });

  const fakeStore = (init) => {
    const m = Object.assign({}, init);
    return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m };
  };

  T.test('verb cache: missing, bad or throwing storage gives {}', () => {
    T.eq(LG.storage.loadVerbCache(fakeStore()), {});
    T.eq(LG.storage.loadVerbCache(fakeStore({ 'lg.verbcache': '{oops' })), {});
    T.eq(LG.storage.loadVerbCache(fakeStore({ 'lg.verbcache': '[1]' })), {});
    T.eq(LG.storage.loadVerbCache({ getItem() { throw new Error('no'); } }), {});
  });

  T.test('verb cache: save then load round-trips; save survives a throwing store', () => {
    const s = fakeStore();
    T.ok(LG.storage.saveVerbCache({ pisać: { word: 'pisać' } }, s));
    T.ok('lg.verbcache' in s.m);
    T.eq(LG.storage.loadVerbCache(s), { pisać: { word: 'pisać' } });
    T.eq(LG.storage.saveVerbCache({}, { setItem() { throw new Error('full'); } }), false);
  });
})();
