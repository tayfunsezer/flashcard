(function (LG) {
  // Roots of Polish word forms from the PoliMorf shards (spec 2026-12-21-verb-root-lookup-design.md).
  // tools/polimorf_shards.py writes data/polimorf/: index.json (folded prefix -> shard), tags.json and gzipped
  // shards, one line per form:  form TAB root-edit~tagids;root-edit~tagids  (an edit "N:rest" = drop the last N
  // characters of the form, then add rest). Pure except create(), which takes fetch and gunzip as arguments.
  const DEPTH = 2;

  const CLASSES = {
    subst: 'noun', depr: 'noun (depreciative)', adj: 'adjective', adja: 'adjective (combining form)', adjp: 'adjective (after a preposition)',
    adjc: 'adjective (predicative)', adv: 'adverb', fin: 'present/future verb', praet: 'past verb', impt: 'imperative', inf: 'infinitive',
    imps: 'impersonal verb', pcon: 'adverbial participle (simultaneous)', pant: 'adverbial participle (anterior)', pact: 'active participle',
    ppas: 'passive participle', ger: 'gerund', bedzie: 'future of być', winien: 'winien', pred: 'predicative', aglt: 'agglutinative form',
    prep: 'preposition', conj: 'conjunction', comp: 'conjunction (comp.)', qub: 'particle', interj: 'interjection', num: 'numeral',
    numcol: 'collective numeral', ppron12: 'personal pronoun', ppron3: 'personal pronoun', siebie: 'reflexive pronoun', brev: 'abbreviation',
    burk: 'burkinostka', interp: 'punctuation', xxx: 'foreign word', ign: 'unknown', part: 'particle',
  };
  const FIELDS = {
    sg: 'singular', pl: 'plural', nom: 'nominative', gen: 'genitive', dat: 'dative', acc: 'accusative', inst: 'instrumental', loc: 'locative',
    voc: 'vocative', m1: 'masculine personal', m2: 'masculine animate', m3: 'masculine inanimate', f: 'feminine', n: 'neuter', n1: 'neuter',
    n2: 'neuter', p1: 'plural personal', p2: 'plural', p3: 'plural', pri: '1st person', sec: '2nd person', ter: '3rd person',
    imperf: 'imperfective', perf: 'perfective', pos: 'positive', com: 'comparative', sup: 'superlative', aff: 'affirmative', neg: 'negative',
    refl: 'reflexive', nrefl: 'non-reflexive', akc: 'accented', nakc: 'unaccented', praep: 'after a preposition', npraep: 'not after a preposition',
    agl: 'agglutinative', nagl: 'non-agglutinative', congr: 'agreeing', rec: 'governing', pt: 'plural-only', col: 'collective', ncol: 'non-collective',
    wok: 'vocalic', nwok: 'non-vocalic', depr: 'depreciative', manedit: 'edited',
  };
  const VERB = new Set(['fin', 'praet', 'impt', 'inf', 'imps', 'pcon', 'pant', 'pact', 'ppas', 'ger', 'bedzie', 'winien', 'aglt']);
  const ADJ = new Set(['adj', 'adja', 'adjp', 'adjc']);

  function classOf(tag) {
    return String(tag || '').split(':')[0];
  }

  // A readable label for a PoliMorf tag: "subst:sg:gen:m2" -> "noun, singular, genitive, masculine animate".
  // Unknown classes and fields pass through; "nom.voc" (alternatives) become "nominative/vocative".
  function labelOf(tag) {
    if (!tag) return '';
    const parts = String(tag).split(':');
    const out = [CLASSES[parts[0]] || parts[0]];
    for (const f of parts.slice(1)) out.push(f.split('.').map((x) => FIELDS[x] || x).join('/'));
    return out.join(', ');
  }

  function kindOf(tag) {
    const c = classOf(tag);
    return VERB.has(c) ? 'verb' : c === 'subst' || c === 'depr' ? 'noun' : ADJ.has(c) ? 'adjective' : c === 'adv' ? 'adverb' : 'other';
  }

  function decodeRoot(form, edit) {
    const at = edit.indexOf(':');
    return form.slice(0, form.length - Number(edit.slice(0, at))) + edit.slice(at + 1);
  }

  // The longest key of the index that is a prefix of the folded form (padded with "_"), or null.
  function shardKey(index, folded) {
    if (!index || !index.shards) return null;
    for (let d = index.maxDepth || 8; d >= DEPTH; d--) {
      const k = folded.slice(0, d).padEnd(d, '_');
      if (Object.prototype.hasOwnProperty.call(index.shards, k)) return k;
    }
    return null;
  }

  function typedOf(text) {
    return LG.text.lower(LG.text.normalizeCell(String(text == null ? '' : text)), 'pl');
  }

  // Roots of a typed form inside one decoded shard: [{ word, kind, labels }]. When the typed form matches a line
  // exactly (accents and all), only those lines count; otherwise every line with the same folded form does.
  function lookup(shardText, tags, text) {
    const typed = typedOf(text);
    if (!typed || !shardText) return [];
    const q = LG.text.fold(typed, 'pl');
    const folded = [];
    const exact = [];
    for (const line of shardText.split('\n')) {
      const tab = line.indexOf('\t');
      if (tab < 0) continue;
      const form = line.slice(0, tab);
      if (LG.text.fold(form, 'pl') !== q) continue;
      (LG.text.lower(form, 'pl') === typed ? exact : folded).push([form, line.slice(tab + 1)]);
    }
    const roots = [];
    for (const [form, rest] of exact.length ? exact : folded) {
      for (const part of rest.split(';')) {
        const at = part.indexOf('~');
        if (at < 0) continue;
        const word = decodeRoot(form, part.slice(0, at));
        for (const id of part.slice(at + 1).split(',')) {
          const tag = tags[Number(id)];
          if (tag === undefined) continue;
          const kind = kindOf(tag);
          let r = roots.find((x) => x.word === word && x.kind === kind);
          if (!r) { r = { word, kind, labels: [] }; roots.push(r); }
          const label = labelOf(tag);
          if (!r.labels.includes(label)) r.labels.push(label);
        }
      }
    }
    return roots;
  }

  // gunzip of a downloaded file in the browser (DecompressionStream: Chrome, Edge, Firefox 113+, Safari 16.4+).
  async function browserGunzip(buf) {
    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).text();
  }

  // A finder over one data folder. find(text) never rejects: { roots } or { error: 'network' }. The index, the
  // tags and every shard used are kept for the session; a failure is not kept, so the next call tries again.
  function create(opts) {
    const o = opts || {};
    const fetchFn = o.fetch || ((u) => globalThis.fetch(u));
    const gunzip = o.gunzip || browserGunzip;
    const base = o.base == null ? 'data/polimorf/' : o.base;
    let head = null;
    const shards = new Map();

    async function getJson(name) {
      const res = await fetchFn(base + name);
      if (!res || !res.ok) throw new Error('fetch ' + name);
      return res.json();
    }
    function loadHead() {
      if (!head) {
        head = Promise.all([getJson('index.json'), getJson('tags.json')]).then(([index, tags]) => {
          if (!index || typeof index.shards !== 'object' || !Array.isArray(tags)) throw new Error('bad data');
          return { index, tags };
        });
        head.catch(() => { head = null; });
      }
      return head;
    }
    function loadShard(stem) {
      if (!shards.has(stem)) {
        const p = (async () => {
          const res = await fetchFn(base + stem + '.txt.gz');
          if (!res || !res.ok) throw new Error('fetch shard');
          return gunzip(await res.arrayBuffer());
        })();
        shards.set(stem, p);
        p.catch(() => { if (shards.get(stem) === p) shards.delete(stem); });
      }
      return shards.get(stem);
    }

    async function find(text) {
      const typed = typedOf(text);
      if (!typed) return { roots: [] };
      try {
        const { index, tags } = await loadHead();
        const key = shardKey(index, LG.text.fold(typed, 'pl'));
        if (key === null) return { roots: [] };
        return { roots: lookup(await loadShard(index.shards[key]), tags, typed) };
      } catch (e) {
        return { error: 'network' };
      }
    }
    return { find };
  }

  LG.polimorf = { labelOf, kindOf, decodeRoot, shardKey, lookup, create };
})(globalThis.LG = globalThis.LG || {});
