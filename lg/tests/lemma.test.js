(function () {
  const L = LG.lemma;
  // Rule lines copied from data/verbs.json (SJP Hunspell), trimmed to what the fixture words need.
  const DATA = {"roles":{"B":"imperative","H":"past","J":"present","I":"present","k":"imperative"},"rules":{"B":[["ać","ejże","[il]ać"],["ać","ej","[il]ać"],["ać","ejmyż","[il]ać"],["ać","ejmy","[il]ać"],["ać","ejcież","[il]ać"],["ać","ejcie","[il]ać"],["ać","zże","[^s]sać"],["ać","z","[^s]sać"],["ać","zmyż","[^s]sać"],["ać","zmy","[^s]sać"],["ać","zcież","[^s]sać"],["ać","zcie","[^s]sać"],["iąć","nijże","[gmp]iąć"],["iąć","nij","[gmp]iąć"],["iąć","nijmy","[gmp]iąć"],["iąć","nijmyż","[gmp]iąć"],["iąć","nijcie","[gmp]iąć"],["iąć","nijcież","[gmp]iąć"]],"H":[["ć","łem","[^ąeśź]ć"],["ć","łam","[^ąeśź]ć"],["ć","łeś","[^ąeśź]ć"],["ć","łaś","[^ąeśź]ć"],["ć","ł","[^ąeśź]ć"],["ć","ła","[^ąeśź]ć"],["ć","ło","[^ąeśź]ć"],["ć","liśmy","[^ąeśź]ć"],["ć","łyśmy","[^ąeśź]ć"],["ć","liście","[^ąeśź]ć"],["ć","łyście","[^ąeśź]ć"],["ć","li","[^ąeśź]ć"],["ć","ły","[^ąeśź]ć"],["ć","łbym","[^ąeśź]ć"],["ć","łabym","[^ąeśź]ć"],["ć","łbyś","[^ąeśź]ć"],["ć","łabyś","[^ąeśź]ć"],["ć","łaby","[^ąeśź]ć"],["ć","łby","[^ąeśź]ć"],["ć","łoby","[^ąeśź]ć"],["ć","liby","[^ąeśź]ć"],["ć","łyby","[^ąeśź]ć"],["ć","libyście","[^ąeśź]ć"],["ć","libyśmy","[^ąeśź]ć"],["ć","łybyście","[^ąeśź]ć"],["ć","łybyśmy","[^ąeśź]ć"],["ć","łem","[^n]ąć"],["ąć","ęłam","[^n]ąć"],["ć","łeś","[^n]ąć"],["ąć","ęłaś","[^n]ąć"],["ć","ł","[^n]ąć"],["ąć","ęła","[^n]ąć"],["ąć","ęło","[^n]ąć"],["ąć","ęliśmy","[^n]ąć"],["ąć","ęłyśmy","[^n]ąć"],["ąć","ęliście","[^n]ąć"],["ąć","ęłyście","[^n]ąć"],["ąć","ęli","[^n]ąć"],["ąć","ęły","[^n]ąć"],["ć","łbym","[^n]ąć"],["ąć","ęłabym","[^n]ąć"],["ć","łbyś","[^n]ąć"],["ąć","ęłabyś","[^n]ąć"],["ć","łby","[^n]ąć"],["ąć","ęłaby","[^n]ąć"],["ąć","ęłoby","[^n]ąć"],["ąć","ęliby","[^n]ąć"],["ąć","ęłyby","[^n]ąć"],["ąć","ęlibyście","[^n]ąć"],["ąć","ęłybyście","[^n]ąć"],["ąć","ęlibyśmy","[^n]ąć"],["ąć","ęłybyśmy","[^n]ąć"]],"J":[["ać","eję","[il]ać"],["ać","ejesz","[il]ać"],["ać","eje","[il]ać"],["ać","ejemy","[il]ać"],["ać","ejecie","[il]ać"],["ać","eją","[il]ać"],["ać","zę","[^s]sać"],["ać","zesz","[^s]sać"],["ać","ze","[^s]sać"],["ać","zemy","[^s]sać"],["ać","zecie","[^s]sać"],["ać","zą","[^s]sać"]],"I":[["iąć","nę","[aeoouy]piąć"],["iąć","niesz","[aeoouy]piąć"],["iąć","nie","[aeoouy]piąć"],["iąć","niemy","[aeoouy]piąć"],["iąć","niecie","[aeoouy]piąć"],["iąć","ną","[aeoouy]piąć"],["ć","ę","[bfmnpw]ić"],["ć","sz","[bfmnpw]ić"],["ć","","[bfmnpw]ić"],["ć","my","[bfmnpw]ić"],["ć","cie","[bfmnpw]ić"],["ć","ą","[bfmnpw]ić"]],"k":[["obić","óbże","obić"],["obić","ób","obić"],["obić","óbmyż","obić"],["obić","óbmy","obić"],["obić","óbcież","obić"],["obić","óbcie","obić"]]},"verbs":["pisać/BHJ","zapiać/BHJ","zapiąć/BHI","robić/HIk","bać/H"]};
  const idx = LG.verbs.index(DATA);

  T.test('localRoots: a past form gives its verb and what the form is', () => {
    T.eq(L.localRoots(idx, 'pisałam'), [{ word: 'pisać', labels: ['1st person singular, feminine, past'] }]);
    T.eq(L.localRoots(idx, 'pisali'), [{ word: 'pisać', labels: ['3rd person plural, masculine personal, past'] }]);
    T.eq(L.localRoots(idx, 'pisało'), [{ word: 'pisać', labels: ['3rd person singular, neuter, past'] }]);
  });
  T.test('localRoots: present and imperative forms', () => {
    T.eq(L.localRoots(idx, 'piszę'), [{ word: 'pisać', labels: ['1st person singular, present/future'] }]);
    T.eq(L.localRoots(idx, 'robi'), [{ word: 'robić', labels: ['3rd person singular, present/future'] }]);
    T.eq(L.localRoots(idx, 'piszcie'), [{ word: 'pisać', labels: ['2nd person plural, imperative'] }]);
    T.eq(L.localRoots(idx, 'rób'), [{ word: 'robić', labels: ['2nd person singular, imperative'] }]);
  });
  T.test('localRoots: capitals and accent-free typing find the verb', () => {
    T.eq(L.localRoots(idx, 'PISALEM').map((r) => r.word), ['pisać']);
    T.eq(L.localRoots(idx, '  Pisałem. ').map((r) => r.word), ['pisać']);
    T.eq(L.localRoots(idx, 'rob').map((r) => r.word), ['robić']);
  });
  T.test('localRoots: a form two verbs share lists both, accent-exact first', () => {
    T.eq(L.localRoots(idx, 'zapiąłem').map((r) => r.word), ['zapiąć', 'zapiać']);
    T.eq(L.localRoots(idx, 'zapiałem').map((r) => r.word), ['zapiać', 'zapiąć']);
    T.eq(L.localRoots(idx, 'zapialem').map((r) => r.word), ['zapiać', 'zapiąć']); // no accents: data order
  });
  T.test('localRoots: verbs found in the learner\'s own rows come first among equals', () => {
    T.eq(L.localRoots(idx, 'zapialem', ['zapiąć']).map((r) => r.word), ['zapiąć', 'zapiać']);
    T.eq(L.localRoots(idx, 'zapiałem', ['zapiąć']).map((r) => r.word), ['zapiać', 'zapiąć']); // exact still wins
  });
  T.test('localRoots: prefer may be a function', () => {
    T.eq(L.localRoots(idx, 'zapialem', (w) => w === 'zapiąć').map((r) => r.word), ['zapiąć', 'zapiać']);
  });
  T.test('localRoots: a leading or trailing się is dropped', () => {
    T.eq(L.localRoots(idx, 'bałem się').map((r) => r.word), ['bać']);
    T.eq(L.localRoots(idx, 'się bałam').map((r) => r.word), ['bać']);
  });
  T.test('localRoots: one verb with several matching slots lists each label once', () => {
    const r = L.localRoots(idx, 'pisała');
    T.eq(r.length, 1);
    T.eq(r[0].labels, ['3rd person singular, feminine, past']);
  });
  T.test('localRoots: no match, empty input and the infinitive itself give []', () => {
    T.eq(L.localRoots(idx, 'kot'), []);
    T.eq(L.localRoots(idx, ''), []);
    T.eq(L.localRoots(idx, '   '), []);
    T.eq(L.localRoots(idx, null), []);
    T.eq(L.localRoots(idx, 'pisać'), []); // the infinitive is LG.verbs.find's job
  });
  // Real en.wiktionary.org wikitext (fetched 2026-12-21), trimmed to the Polish section where the page is long.
  const IDE = `{{also|Appendix:Variations of "ide"}}
==Polish==

===Pronunciation===
{{pl-pr|a=LL-Q809 (pol)-Olaf-idę.wav|hh=Idę}}

===Verb===
{{head|pl|verb form}}

# {{inflection of|pl|iść||1|s|pres}}
#: {{uxi|pl|Walcie się, '''idę''' do domu.|Screw you guys, I'm going home.}}`;
  const ZAPIALEM = `==Polish==

===Etymology===
{{ety|pl|nl=1}}

===Pronunciation===
{{pl-pr}}

===Verb===
{{pl-head|verb form|zapiąć}}`;
  const MIALEM = `==Polish==

===Pronunciation===
{{pl-pr|a=LL-Q809 (pol)-Olaf-miałem.wav}}

===Etymology 1===
{{ety|pl|nl=1}}

====Verb====
{{pl-head|verb form|mieć}}

===Etymology 2===
{{ety|pl|nl=1}}

====Noun====
{{pl-head|noun form|miał|g=m-in}}

===Further reading===
* {{R:pl:PWN}}`;
  const KOTA = `==Polish==

===Pronunciation===
{{pl-pr|a=LL-Q809 (pol)-Olaf-kota.wav}}

===Noun===
{{pl-head|noun form|kot|g=m-anml}}

==Swedish==

===Noun===
{{sv-noun|c}}
# {{inflection of|sv|kot||def|s}}`;
  const SWEDISH_ONLY = '==Swedish==\n\n===Noun===\n{{sv-noun|c}}';
  const GEN_PL = '==Polish==\n\n===Verb===\n{{head|pl|verb form}}\n\n# {{inflection of|pl|pisać||3|p|past|m-pr|;|f|s|pres|lang=pl}}';

  T.test('parseEn: inflection of gives the root and what the form is', () => {
    T.eq(L.parseEn(IDE), { roots: [{ word: 'iść', kind: 'verb', labels: ['1st person, singular, present'] }] });
  });
  T.test('parseEn: pl-head alone gives the root without grammar', () => {
    T.eq(L.parseEn(ZAPIALEM), { roots: [{ word: 'zapiąć', kind: 'verb', labels: [] }] });
  });
  T.test('parseEn: a verb form and a noun form on one page give both roots, with their kinds', () => {
    T.eq(L.parseEn(MIALEM), { roots: [{ word: 'mieć', kind: 'verb', labels: [] }, { word: 'miał', kind: 'noun', labels: [] }] });
  });
  T.test('parseEn: only the Polish section counts', () => {
    T.eq(L.parseEn(KOTA), { roots: [{ word: 'kot', kind: 'noun', labels: [] }] });
  });
  T.test('parseEn: no Polish section, no text or no root gives null', () => {
    T.eq(L.parseEn(SWEDISH_ONLY), null);
    T.eq(L.parseEn(''), null);
    T.eq(L.parseEn(null), null);
    T.eq(L.parseEn('==Polish==\n\n===Interjection===\n{{pl-head|interjection}}'), null);
  });
  T.test('parseEn: several tag sets give one label each; named arguments are skipped', () => {
    const r = L.parseEn(GEN_PL);
    T.eq(r.roots.length, 1);
    T.eq(r.roots[0].word, 'pisać');
    T.eq(r.roots[0].kind, 'verb');
    T.eq(r.roots[0].labels, ['3rd person, plural, past, m-pr', 'feminine, singular, present']);
  });

  const okRes = (body) => ({ ok: true, status: 200, json: async () => body });
  const page = (text) => ({ query: { pages: [{ title: 'x', revisions: [{ slots: { main: { content: text } } }] }] } });

  T.test('url asks en.wiktionary with an encoded title and open CORS', () => {
    const u = L.url('zapiąłem');
    T.ok(u.startsWith('https://en.wiktionary.org/w/api.php?'));
    T.ok(u.includes('origin=*'));
    T.ok(u.endsWith('titles=' + encodeURIComponent('zapiąłem')));
  });
  T.test('fetchRoots: a good response gives roots', async () => {
    const calls = [];
    const res = await L.fetchRoots('idę', async (u) => { calls.push(u); return okRes(page(IDE)); });
    T.eq(res, { roots: [{ word: 'iść', kind: 'verb', labels: ['1st person, singular, present'] }] });
    T.eq(calls.length, 1);
  });
  T.test('fetchRoots maps failures to errors and never throws', async () => {
    T.eq(await L.fetchRoots('x', async () => ({ ok: false, status: 429, json: async () => ({}) })), { error: 'ratelimit' });
    T.eq(await L.fetchRoots('x', async () => ({ ok: false, status: 500, json: async () => ({}) })), { error: 'network' });
    T.eq(await L.fetchRoots('x', () => Promise.reject(new Error('down'))), { error: 'network' });
    T.eq(await L.fetchRoots('x', () => { throw new Error('sync'); }), { error: 'network' });
    T.eq(await L.fetchRoots('x', async () => okRes({})), { error: 'notfound' });
    T.eq(await L.fetchRoots('x', async () => okRes({ query: { pages: [{ title: 'x', missing: true }] } })), { error: 'notfound' });
    T.eq(await L.fetchRoots('x', async () => okRes(page(SWEDISH_ONLY))), { error: 'notfound' });
    T.eq(await L.fetchRoots('  ', async () => okRes(page(IDE))), { error: 'notfound' });
  });

  const ENTRY = { roots: [{ word: 'zapiąć', kind: 'verb', labels: [] }] };
  T.test('cache: key keeps accents (zapiąłem and zapialem are different pages)', () => {
    T.eq(L.cacheKey('  Zapiąłem. '), 'zapiąłem');
    T.ok(L.cacheKey('zapiąłem') !== L.cacheKey('zapialem'));
  });
  T.test('cache: put then get; a bad entry is a miss', () => {
    const c = L.cachePut({}, 'zapiąłem', ENTRY);
    T.eq(L.cacheGet(c, 'zapiąłem'), ENTRY);
    T.eq(L.cacheGet(c, 'nic'), null);
    const bad = { a: { roots: 'x' }, b: { roots: [{ word: '', kind: 'verb', labels: [] }] }, c: null, d: { roots: [] } };
    for (const k of Object.keys(bad)) T.eq(L.cacheGet(bad, k), null);
    T.ok(L.validEntry(ENTRY));
    T.ok(!L.validEntry({ roots: [{ word: 'x', kind: 'verb', labels: [1] }] }));
  });
  T.test('cache: keeps at most max keys, dropping the oldest', () => {
    let c = {};
    for (let i = 0; i < 5; i++) c = L.cachePut(c, 'k' + i, ENTRY, 3);
    T.eq(Object.keys(c), ['k2', 'k3', 'k4']);
    c = L.cachePut(c, 'k2', ENTRY, 3); // a rewrite makes it the newest
    T.eq(Object.keys(c), ['k3', 'k4', 'k2']);
  });
  T.test('lemma cache storage round trip', () => {
    const mem = {};
    const store = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
    T.eq(LG.storage.loadLemmaCache(store), {});
    T.ok(LG.storage.saveLemmaCache({ a: ENTRY }, store));
    T.eq(LG.storage.loadLemmaCache(store), { a: ENTRY });
    mem['lg.lemmacache'] = '[1,2]';
    T.eq(LG.storage.loadLemmaCache(store), {});
    mem['lg.lemmacache'] = 'not json';
    T.eq(LG.storage.loadLemmaCache(store), {});
  });
  T.test('root source preference storage', () => {
    const mem = {};
    const store = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
    T.eq(LG.storage.loadRoot(store), { source: 'polimorf' });
    T.ok(LG.storage.saveRoot({ source: 'sjp' }, store));
    T.eq(LG.storage.loadRoot(store), { source: 'sjp' });
    LG.storage.saveRoot({ source: 'nonsense' }, store);
    T.eq(LG.storage.loadRoot(store), { source: 'polimorf' });
    mem['lg.root'] = 'not json';
    T.eq(LG.storage.loadRoot(store), { source: 'polimorf' });
  });
  T.test('verbFirst: a word ending in ć that matched only as an imperative may be a verb itself', () => {
    const imp = [{ word: 'iścić', labels: ['2nd person singular, imperative'] }];
    T.eq(LG.lemma.verbFirst('iść', imp), true);
    T.eq(LG.lemma.verbFirst(' Iść się ', imp), true);
    T.eq(LG.lemma.verbFirst('rób', imp), false);
    T.eq(LG.lemma.verbFirst('iść', [{ word: 'x', labels: ['3rd person singular, present/future'] }]), false);
    T.eq(LG.lemma.verbFirst('iść', imp.concat({ word: 'y', labels: ['1st person singular, masculine, past'] })), false);
    T.eq(LG.lemma.verbFirst('iść', []), false);
  });
})();
