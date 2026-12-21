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
  function fieldLabel(f) {
    return f === 'm1.m2.m3' ? 'masculine' : f.split('.').map((x) => FIELDS[x] || x).join('/');
  }

  function labelOf(tag) {
    if (!tag) return '';
    const parts = String(tag).split(':');
    return [CLASSES[parts[0]] || parts[0]].concat(parts.slice(1).map(fieldLabel)).join(', ');
  }

  // What a verb-derived noun or adjective form is, named by its class only: "gerund", not "gerund, singular,
  // nominative/accusative, neuter, perfective, affirmative". The learner needs the verb, not the cases.
  const NOMINAL = new Set(['ger', 'ppas', 'pact', 'pcon', 'pant']);
  // An adjective or adverb form is only worth a note when it is a comparative or superlative (najlepszego of
  // dobry); its cases and genders are left out, and the plain degree says nothing.
  const DEGREE = { sup: 'superlative', com: 'comparative' };
  function readingOf(tag) {
    const c = classOf(tag);
    if (NOMINAL.has(c)) return CLASSES[c];
    if (c === 'adj' || c === 'adja' || c === 'adjp' || c === 'adjc' || c === 'adv') {
      const field = String(tag).split(':').find((f) => DEGREE[f]);
      return field ? DEGREE[field] : '';
    }
    return labelOf(tag);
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

  // Roots of a typed form inside one decoded shard: [{ word, kind, tags }] (tags = the PoliMorf tag strings of
  // that form). When the typed form matches a line exactly (accents and all), only those lines count; otherwise
  // every line with the same folded form does.
  function lookupRaw(shardText, tags, text) {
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
          if (!r) { r = { word, kind, tags: [] }; roots.push(r); }
          if (!r.tags.includes(tag)) r.tags.push(tag);
        }
      }
    }
    return roots;
  }

  // Roots with readable labels: [{ word, kind, labels }]. A lowercase root comes first when a lowercase form was
  // typed (kot before the surname Kot), a capitalised one first when a capital was typed.
  function lookup(shardText, tags, text) {
    const capital = /\p{Lu}/u.test(String(text == null ? '' : text));
    const isCap = (w) => /^\p{Lu}/u.test(w);
    return lookupRaw(shardText, tags, text)
      .map((r) => ({ word: r.word, kind: r.kind, labels: r.tags.map(readingOf).filter((l, i, a) => l && a.indexOf(l) === i) }))
      .map((r, i) => ({ r, i }))
      .sort((a, b) => (isCap(a.r.word) === capital ? 0 : 1) - (isCap(b.r.word) === capital ? 0 : 1) || a.i - b.i)
      .map((x) => x.r);
  }

  // PoliMorf writes a past form with a personal ending as two words (zapięła + m), so zapięłam is not in it.
  // Candidates for "past form + ending", longest ending first; the short -m and -ś follow feminine -a only.
  const ENDINGS = [['ście', 'pl', 'sec'], ['śmy', 'pl', 'pri'], ['eś', 'sg', 'sec'], ['em', 'sg', 'pri'], ['ś', 'sg', 'sec'], ['m', 'sg', 'pri']];
  function agglutinated(text) {
    const typed = typedOf(text);
    const q = LG.text.fold(typed, 'pl');
    const out = [];
    for (const [end, number, person] of ENDINGS) {
      const fe = LG.text.fold(end, 'pl');
      if (q.length <= fe.length || !q.endsWith(fe)) continue;
      const base = typed.slice(0, typed.length - end.length);
      if ((end === 'm' || end === 'ś') && !LG.text.fold(base, 'pl').endsWith('a')) continue;
      out.push({ base, number, person });
    }
    return out;
  }

  // Of the raw roots of a past form (zapięła), keep the verbs' past tags that take this ending, and say the person.
  function pastWithEnding(roots, cand) {
    const out = [];
    for (const r of roots) {
      const labels = [];
      for (const tag of r.tags) {
        const p = tag.split(':');
        if (p[0] !== 'praet' || p[1] !== cand.number || p.some((f) => f === 'pri' || f === 'sec' || f === 'ter')) continue;
        const label = ['past verb', FIELDS[cand.number], FIELDS[cand.person]].concat(p.slice(2).map(fieldLabel)).join(', ');
        if (!labels.includes(label)) labels.push(label);
      }
      if (labels.length) out.push({ word: r.word, kind: 'verb', labels });
    }
    return out;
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
        const rootsOf = async (word, raw) => {
          const key = shardKey(index, LG.text.fold(word, 'pl'));
          if (key === null) return [];
          const text = await loadShard(index.shards[key]);
          return raw ? lookupRaw(text, tags, word) : lookup(text, tags, word);
        };
        const direct = await rootsOf(typed, false);
        if (direct.length) return { roots: direct };
        const found = [];
        for (const cand of agglutinated(typed)) {
          for (const r of pastWithEnding(await rootsOf(cand.base, true), cand)) {
            const same = found.find((x) => x.word === r.word);
            if (same) { for (const l of r.labels) if (!same.labels.includes(l)) same.labels.push(l); } else found.push(r);
          }
        }
        return { roots: found };
      } catch (e) {
        return { error: 'network' };
      }
    }
    return { find };
  }

  LG.polimorf = { labelOf, readingOf, kindOf, decodeRoot, shardKey, lookup, agglutinated, pastWithEnding, create };
})(globalThis.LG = globalThis.LG || {});
