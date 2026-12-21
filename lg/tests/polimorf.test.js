(function () {
  const P = LG.polimorf;

  // A miniature of what tools/polimorf_shards.py writes. Tags are ids into TAGS.
  const TAGS = ['subst:sg:gen:m2', 'subst:sg:acc:m2', 'subst:sg:nom:f', 'praet:sg:m1:pri:perf', 'adj:sg:nom.voc:m1:pos', 'qub', 'zzz:odd',
    'praet:sg:m1.m2.m3:perf', 'praet:pl:m1:perf', 'praet:sg:f:perf', 'praet:sg:m1.m2.m3:imperf'];
  const INDEX = { version: 1, maxDepth: 4, shards: { ko: 'ko', za: 'za', pi: 'pi', 'ni': 'ni', 'nie_': 'nie_', nieb: 'nieb', a_: 'a_' } };
  const SHARDS = {
    ko: 'kota\t1:~0,1;0:~2',
    // zapiałem -> zapiać, zapiąłem -> zapiąć; PoliMorf writes a 1st/2nd person past as a past form + an ending
    // (zapięła + m), so the agglutinated words are not in it.
    za: ['zapiałem\t3:ć~3', 'zapiąłem\t3:ć~3', 'zapiął\t1:ć~7', 'zapięła\t3:ąć~9', 'zapięli\t3:ąć~8'].join('\n'),
    pi: 'pisał\t1:ć~10',
    nie_: 'nie\t0:~5',
    nieb: 'niebieski\t0:~4',
    a_: 'a\t0:~5',
  };

  T.test('shardKey: the longest key present, padded for short words', () => {
    T.eq(P.shardKey(INDEX, 'kota'), 'ko');
    T.eq(P.shardKey(INDEX, 'niebo'), 'nieb');
    T.eq(P.shardKey(INDEX, 'nie'), 'nie_');
    T.eq(P.shardKey(INDEX, 'a'), 'a_');
    T.eq(P.shardKey(INDEX, 'nic'), 'ni');
  });
  T.test('shardKey: null when nothing matches', () => {
    T.eq(P.shardKey(INDEX, 'qq'), null);
    T.eq(P.shardKey({ shards: {}, maxDepth: 4 }, 'ab'), null);
    T.eq(P.shardKey(null, 'ab'), null);
  });
  T.test('decodeRoot: drop N characters, append the rest', () => {
    T.eq(P.decodeRoot('kota', '1:'), 'kot');
    T.eq(P.decodeRoot('zapiąłem', '3:ć'), 'zapiąć');
    T.eq(P.decodeRoot('a', '0:'), 'a');
    T.eq(P.decodeRoot('idę', '2:ść'), 'iść');
  });
  T.test('labelOf: class and fields in words', () => {
    T.eq(P.labelOf('subst:sg:gen:m2'), 'noun, singular, genitive, masculine animate');
    T.eq(P.labelOf('praet:sg:m1:pri:perf'), 'past verb, singular, masculine personal, 1st person, perfective');
    T.eq(P.labelOf('adj:sg:nom.voc:m1:pos'), 'adjective, singular, nominative/vocative, masculine personal, positive');
    T.eq(P.labelOf('qub'), 'particle');
    T.eq(P.labelOf('zzz:odd'), 'zzz, odd'); // unknown class and field pass through
    T.eq(P.labelOf(''), '');
  });
  T.test('kindOf: verb forms (participles and gerunds too), nouns, adjectives, the rest', () => {
    for (const t of ['fin:sg:pri:imperf', 'praet:sg:m1:pri:perf', 'impt:sg:sec:imperf', 'inf:imperf', 'ppas:sg:nom:m1:perf:aff', 'pact:sg:nom:m1:imperf:aff', 'ger:sg:nom:n:imperf:aff']) T.eq(P.kindOf(t), 'verb');
    T.eq(P.kindOf('subst:sg:nom:f'), 'noun');
    T.eq(P.kindOf('depr:pl:nom:m2'), 'noun');
    T.eq(P.kindOf('adj:sg:nom:m1:pos'), 'adjective');
    T.eq(P.kindOf('adv:pos'), 'adverb');
    T.eq(P.kindOf('qub'), 'other');
  });

  T.test('lookup: one form, two roots, each with the grammar of the typed form', () => {
    const r = P.lookup(SHARDS.ko, TAGS, 'kota');
    T.eq(r, [
      { word: 'kot', kind: 'noun', labels: ['noun, singular, genitive, masculine animate', 'noun, singular, accusative, masculine animate'] },
      { word: 'kota', kind: 'noun', labels: ['noun, singular, nominative, feminine'] },
    ]);
  });
  T.test('lookup: accents and capitals are optional; when the typed form matches exactly, only those lines count', () => {
    T.eq(P.lookup(SHARDS.za, TAGS, 'ZAPIALEM').map((x) => x.word), ['zapiać', 'zapiąć']);
    T.eq(P.lookup(SHARDS.za, TAGS, 'zapiąłem').map((x) => x.word), ['zapiąć']);
    T.eq(P.lookup(SHARDS.za, TAGS, 'zapiałem').map((x) => x.word), ['zapiać']);
  });
  T.test('lookup: a lowercase root comes before a capitalised one when a lowercase form is typed', () => {
    const text = 'Kota\t1:~0\nkota\t1:~0';
    T.eq(P.lookup(text, TAGS, 'kota').map((x) => x.word), ['kot', 'Kot']);
    T.eq(P.lookup(text, TAGS, 'Kota').map((x) => x.word), ['Kot', 'kot']);
  });
  T.test('labelOf: m1.m2.m3 reads as masculine', () => {
    T.eq(P.labelOf('praet:sg:m1.m2.m3:perf'), 'past verb, singular, masculine, perfective');
  });
  T.test('agglutinated: a past form with a personal ending splits into past form + ending', () => {
    T.eq(P.agglutinated('zapięłam'), [{ base: 'zapięła', number: 'sg', person: 'pri' }]);
    T.eq(P.agglutinated('ZAPIĘLIŚMY').map((x) => x.base), ['zapięli']);
    T.eq(P.agglutinated('zapięliście'), [{ base: 'zapięli', number: 'pl', person: 'sec' }]);
    T.eq(P.agglutinated('pisałeś'), [{ base: 'pisał', number: 'sg', person: 'sec' }]);
    T.eq(P.agglutinated('pisalem').map((x) => x.base), ['pisal']); // accents are optional
    T.eq(P.agglutinated('kot'), []);
    T.eq(P.agglutinated('m'), []);
  });
  T.test('pastWithEnding: keeps the past tags that fit the ending and gives the person', () => {
    const r = P.pastWithEnding([{ word: 'zapiąć', kind: 'verb', tags: [7, 9, 3].map((i) => TAGS[i]) }], { base: 'zapięła', number: 'sg', person: 'pri' });
    T.eq(r, [{ word: 'zapiąć', kind: 'verb', labels: ['past verb, singular, 1st person, masculine, perfective', 'past verb, singular, 1st person, feminine, perfective'] }]);
    T.eq(P.pastWithEnding([{ word: 'zapiąć', kind: 'verb', tags: ['praet:pl:m1:perf'] }], { base: 'x', number: 'sg', person: 'pri' }), []);
    T.eq(P.pastWithEnding([{ word: 'kot', kind: 'noun', tags: ['subst:sg:nom:f'] }], { base: 'x', number: 'sg', person: 'pri' }), []);
  });
  T.test('lookup: a gerund or participle reads as its class only, without case, gender and the rest', () => {
    const tags = ['ger:sg:nom.acc:n:perf:aff', 'ger:sg:gen:n:perf:aff', 'ppas:sg:nom:m1:perf:aff', 'pact:pl:nom:m1:imperf:aff', 'fin:sg:pri:imperf'];
    const text = ['doładowanie\t3:ć~0,1', 'doładowany\t2:ć~2', 'doładujący\t4:ć~3', 'doładuję\t0:ć~4'].join('\n');
    T.eq(P.lookup(text, tags, 'doładowanie'), [{ word: 'doładować', kind: 'verb', labels: ['gerund'] }]);
    T.eq(P.lookup(text, tags, 'doładowany')[0].labels, ['passive participle']);
    T.eq(P.lookup(text, tags, 'doładujący')[0].labels, ['active participle']);
    T.eq(P.lookup(text, tags, 'doładuję')[0].labels, ['present/future verb, singular, 1st person, imperfective']);
  });
  T.test('lookup: an adjective or adverb form says only its degree, and only when it is not the plain one', () => {
    const tags = ['adj:sg:gen:m1.m2.m3.n:sup', 'adj:sg:acc:m1.m2:sup', 'adj:sg:nom:m1:pos', 'adj:sg:nom:m1:com', 'adv:sup', 'adv:pos'];
    const text = ['najlepszego\t0:~0,1', 'dobry\t0:~2', 'lepszy\t0:~3', 'najlepiej\t0:~4', 'dobrze\t0:~5'].join('\n');
    T.eq(P.lookup(text, tags, 'najlepszego'), [{ word: 'najlepszego', kind: 'adjective', labels: ['superlative'] }]);
    T.eq(P.lookup(text, tags, 'dobry'), [{ word: 'dobry', kind: 'adjective', labels: [] }]);
    T.eq(P.lookup(text, tags, 'lepszy')[0].labels, ['comparative']);
    T.eq(P.lookup(text, tags, 'najlepiej'), [{ word: 'najlepiej', kind: 'adverb', labels: ['superlative'] }]);
    T.eq(P.lookup(text, tags, 'dobrze')[0].labels, []);
  });
  T.test('lookup: an unknown form, an empty text and a short word', () => {
    T.eq(P.lookup(SHARDS.ko, TAGS, 'kotu'), []);
    T.eq(P.lookup(SHARDS.ko, TAGS, ''), []);
    T.eq(P.lookup(SHARDS.nie_, TAGS, 'nie'), [{ word: 'nie', kind: 'other', labels: ['particle'] }]);
    T.eq(P.lookup('', TAGS, 'kota'), []);
  });

  // ---- the loader, with a fake fetch and gunzip (a "file" is its own text) ----
  function files() {
    const calls = [];
    const data = { 'data/polimorf/index.json': JSON.stringify(INDEX), 'data/polimorf/tags.json': JSON.stringify(TAGS) };
    for (const [k, v] of Object.entries(SHARDS)) data['data/polimorf/' + k + '.txt.gz'] = v;
    const fetch = async (u) => {
      calls.push(u);
      if (!(u in data)) return { ok: false, status: 404 };
      return { ok: true, status: 200, json: async () => JSON.parse(data[u]), arrayBuffer: async () => data[u] };
    };
    return { calls, fetch, gunzip: async (buf) => buf, data };
  }

  T.test('loader: finds roots, fetching the index, the tags and one shard', async () => {
    const f = files();
    const pm = P.create({ fetch: f.fetch, gunzip: f.gunzip });
    const r = await pm.find('kota');
    T.eq(r.roots.map((x) => x.word), ['kot', 'kota']);
    T.eq(f.calls, ['data/polimorf/index.json', 'data/polimorf/tags.json', 'data/polimorf/ko.txt.gz']);
  });
  T.test('loader: a form PoliMorf writes as past form + ending is found through the ending', async () => {
    const f = files();
    const pm = P.create({ fetch: f.fetch, gunzip: f.gunzip });
    T.eq(await pm.find('zapięłam'), { roots: [{ word: 'zapiąć', kind: 'verb', labels: ['past verb, singular, 1st person, feminine, perfective'] }] });
    T.eq(await pm.find('zapięliśmy'), { roots: [{ word: 'zapiąć', kind: 'verb', labels: ['past verb, plural, 1st person, masculine personal, perfective'] }] });
    T.eq(await pm.find('pisałem'), { roots: [{ word: 'pisać', kind: 'verb', labels: ['past verb, singular, 1st person, masculine, imperfective'] }] });
    T.eq((await pm.find('zapięłam')).roots.length, 1);
  });
  T.test('loader: a second word in the same shard fetches nothing more', async () => {
    const f = files();
    const pm = P.create({ fetch: f.fetch, gunzip: f.gunzip });
    await pm.find('kota');
    await pm.find('kota');
    T.eq(f.calls.length, 3);
  });
  T.test('loader: a form with no shard gives no roots', async () => {
    const f = files();
    const pm = P.create({ fetch: f.fetch, gunzip: f.gunzip });
    T.eq(await pm.find('qqq'), { roots: [] });
    T.eq(await pm.find('   '), { roots: [] });
  });
  T.test('loader: offline or a missing file gives a network error and tries again next time', async () => {
    let down = true;
    const f = files();
    const fetch = async (u) => { if (down) throw new Error('offline'); return f.fetch(u); };
    const pm = P.create({ fetch, gunzip: f.gunzip });
    T.eq(await pm.find('kota'), { error: 'network' });
    down = false;
    T.eq((await pm.find('kota')).roots.length, 2);
    const f2 = files();
    delete f2.data['data/polimorf/ko.txt.gz'];
    const pm2 = P.create({ fetch: f2.fetch, gunzip: f2.gunzip });
    T.eq(await pm2.find('kota'), { error: 'network' });
  });
  T.test('loader: a broken index or gunzip failure is an error, never a throw', async () => {
    const f = files();
    f.data['data/polimorf/index.json'] = 'not json';
    T.eq(await P.create({ fetch: f.fetch, gunzip: f.gunzip }).find('kota'), { error: 'network' });
    const g = files();
    const pm = P.create({ fetch: g.fetch, gunzip: async () => { throw new Error('bad gzip'); } });
    T.eq(await pm.find('kota'), { error: 'network' });
  });
  T.test('loader: base can be changed', async () => {
    const f = files();
    const seen = [];
    const fetch = async (u) => { seen.push(u); return f.fetch(u.replace('x/', 'data/polimorf/')); };
    await P.create({ fetch, gunzip: f.gunzip, base: 'x/' }).find('kota');
    T.eq(seen[0], 'x/index.json');
  });
})();
