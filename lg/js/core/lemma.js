(function (LG) {
  // Roots of Polish verb forms (spec 2026-12-21-verb-root-lookup-design.md). Pure; fetch is injected.
  // localRoots reads the SJP verb data (data/verbs.json through LG.verbs and LG.morph); the other parts are below.
  const SIE = /^si[eę]\s+|\s+si[eę]$/;
  const PREFIX = 3; // candidate verbs share this many leading (folded) letters with the typed form

  const PERSON = ['1st person singular', '2nd person singular', '3rd person singular', '1st person plural', '2nd person plural', '3rd person plural'];
  const IMPERATIVE_PERSON = [PERSON[1], PERSON[3], PERSON[4]];
  // The 13 past slots of LG.morph.forms: person index, gender.
  const PAST = [[0, 'm'], [0, 'f'], [1, 'm'], [1, 'f'], [2, 'm'], [2, 'f'], [2, 'n'], [3, 'm'], [3, 'f'], [4, 'm'], [4, 'f'], [5, 'm'], [5, 'f']];
  const GENDER = { m: 'masculine', f: 'feminine', n: 'neuter' };
  const GENDER_PLURAL = { m: 'masculine personal', f: 'non-masculine personal' };

  function pastLabel(i) {
    const [p, g] = PAST[i];
    const plural = p >= 3;
    return PERSON[p] + ', ' + (plural ? GENDER_PLURAL[g] : GENDER[g]) + ', past';
  }

  // [folded form, label] for every present, past and imperative form of one verb entry.
  function formLabels(forms) {
    const out = [];
    const present = [forms.present].concat(forms.alt || []);
    for (const list of present) (list || []).forEach((f, i) => { if (f) out.push([f, PERSON[i] + ', present/future']); });
    (forms.past || []).forEach((f, i) => { if (f && PAST[i]) out.push([f, pastLabel(i)]); });
    (forms.imperative || []).forEach((f, i) => { if (f) out.push([f, IMPERATIVE_PERSON[i] + ', imperative']); });
    return out;
  }

  function clean(text) {
    return LG.text.stripEdges(LG.text.lower(LG.text.normalizeCell(String(text == null ? '' : text)), 'pl')).replace(SIE, '').trim();
  }

  // Verbs of the local SJP data that have the typed form: [{ word, labels }]. Accent-exact matches come first, then
  // verbs in `prefer` (the learner's own words), then data order. The infinitive itself is not a form here.
  function localRoots(idx, text, prefer) {
    const typed = clean(text);
    if (!typed) return [];
    const q = LG.text.fold(typed, 'pl');
    const set = new Set(Array.isArray(prefer) ? prefer : []);
    const want = { has: typeof prefer === 'function' ? prefer : (w) => set.has(w) };
    const hits = [];
    let order = 0;
    for (const [key, words] of idx.byKey) {
      const n = Math.min(PREFIX, key.length - 1); // a short verb (bać → bał) changes its stem early
      if (q.slice(0, n) !== key.slice(0, n)) continue;
      for (const word of words) {
        order++;
        const e = LG.verbs.entry(idx, word);
        const forms = LG.morph.forms(idx.data, e);
        const exactLabels = [];
        const foldedLabels = [];
        for (const [form, label] of formLabels(forms)) {
          if (LG.text.fold(form, 'pl') !== q) continue;
          const into = LG.text.lower(form, 'pl') === typed ? exactLabels : foldedLabels;
          if (!into.includes(label)) into.push(label);
        }
        // Accents matter when the typed form has them right: piszę is not pisze.
        const labels = exactLabels.length ? exactLabels : foldedLabels;
        if (labels.length) hits.push({ word, labels, exact: exactLabels.length > 0, pref: want.has(word), order });
      }
    }
    hits.sort((a, b) => (b.exact - a.exact) || (b.pref - a.pref) || (a.order - b.order));
    return hits.map((h) => ({ word: h.word, labels: h.labels }));
  }

  // 'iść' is the imperative of iścić, and also a verb the local data lacks. A word ending in ć that matched only
  // as an imperative is looked up as a verb first.
  function verbFirst(text, roots) {
    return clean(text).endsWith('ć') && roots.length > 0 && roots.every((r) => r.labels.every((l) => l.endsWith(', imperative')));
  }

  // ---- en.wiktionary: the root of a form that the local data does not know ----
  const API = 'https://en.wiktionary.org/w/api.php';
  const CACHE_MAX = 400;
  const TAGS = { 1: '1st person', 2: '2nd person', 3: '3rd person', s: 'singular', p: 'plural', m: 'masculine', f: 'feminine', n: 'neuter',
    pres: 'present', past: 'past', fut: 'future', imp: 'imperative', inf: 'infinitive', nom: 'nominative', gen: 'genitive', dat: 'dative',
    acc: 'accusative', ins: 'instrumental', loc: 'locative', voc: 'vocative', pasv: 'passive', act: 'active', impf: 'imperfective', pf: 'perfective' };
  const KINDS = { verb: 'verb', noun: 'noun', adjective: 'adjective', adverb: 'adverb', participle: 'participle', numeral: 'numeral', pronoun: 'pronoun' };

  function url(title) {
    return API + '?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&origin=*&titles=' + encodeURIComponent(title);
  }

  // The "==Polish==" part of an en.wiktionary page (up to the next language), or null.
  function polishSection(text) {
    const start = text.search(/^==Polish==[ \t]*$/m);
    if (start < 0) return null;
    const rest = text.slice(start + 10);
    const end = rest.search(/^==[^=]/m);
    return end < 0 ? rest : rest.slice(0, end);
  }

  // {{inflection of|pl|ROOT||1|s|pres}} -> the root and one label per tag set ("1st person, singular, present").
  function inflection(args) {
    const parts = args.split('|').map((x) => x.trim());
    const root = parts[0];
    const sets = [[]];
    for (const a of parts.slice(2)) { // parts[1] is the alternative form of the root
      if (a === ';') { sets.push([]); continue; }
      if (!a || /^[a-z]+=/.test(a)) continue;
      sets[sets.length - 1].push(TAGS[a] || a);
    }
    return { root, labels: sets.filter((x) => x.length).map((x) => x.join(', ')) };
  }

  // Roots of a Polish form page: [{ word, kind, labels }] or null. kind comes from the part-of-speech heading
  // or the "noun form" in {{pl-head|noun form|ROOT}}.
  function parseEn(text) {
    const sec = typeof text === 'string' ? polishSection(text) : null;
    if (!sec) return null;
    const roots = [];
    const add = (word, kind, labels) => {
      if (!word) return;
      let r = roots.find((x) => x.word === word && x.kind === kind);
      if (!r) { r = { word, kind, labels: [] }; roots.push(r); }
      for (const l of labels) if (!r.labels.includes(l)) r.labels.push(l);
    };
    let kind = 'other';
    for (const line of sec.split('\n')) {
      const h = line.match(/^(={3,})\s*([^=]+?)\s*\1\s*$/);
      if (h) { kind = KINDS[h[2].toLowerCase()] || 'other'; continue; }
      const head = line.match(/\{\{pl-head\|([a-z]+) form\|([^|}]+)/);
      if (head) add(head[2].trim(), KINDS[head[1]] || 'other', []);
      const inf = line.match(/\{\{inflection of\|pl\|([^}]*)\}\}/);
      if (inf) { const r = inflection(inf[1]); add(r.root, kind, r.labels); }
    }
    return roots.length ? { roots } : null;
  }

  // Never rejects: { roots } or { error: 'notfound' | 'network' | 'ratelimit' }.
  async function fetchRoots(title, fetchFn) {
    const t = typeof title === 'string' ? title.trim() : '';
    if (!t) return { error: 'notfound' };
    let res;
    try {
      res = await (fetchFn || globalThis.fetch)(url(t));
    } catch (e) {
      return { error: 'network' };
    }
    if (!res || res.status === 429) return { error: res ? 'ratelimit' : 'network' };
    if (!res.ok) return { error: 'network' };
    let json;
    try { json = await res.json(); } catch (e) { return { error: 'network' }; }
    let text;
    try {
      const pg = json && json.query && json.query.pages && json.query.pages[0];
      if (!pg || pg.missing) return { error: 'notfound' };
      text = pg.revisions[0].slots.main.content;
    } catch (e) {
      return { error: 'notfound' };
    }
    const p = parseEn(text);
    return p || { error: 'notfound' };
  }

  // ---- cache of online answers (stored by LG.storage.loadLemmaCache / saveLemmaCache) ----
  // The key keeps accents: Wiktionary has zapiąłem, not zapialem.
  function cacheKey(text) {
    return LG.wikt.title(text);
  }

  function validEntry(e) {
    return !!e && typeof e === 'object' && Array.isArray(e.roots) && e.roots.length > 0
      && e.roots.every((r) => !!r && typeof r.word === 'string' && r.word !== '' && typeof r.kind === 'string'
        && Array.isArray(r.labels) && r.labels.every((l) => typeof l === 'string'));
  }

  function cacheGet(cache, key) {
    const e = cache && cache[key];
    return validEntry(e) ? e : null;
  }

  // A new cache object with the entry as the newest; at most max keys stay (the oldest go).
  function cachePut(cache, key, entry, max) {
    const out = Object.assign({}, cache);
    delete out[key];
    out[key] = entry;
    const keys = Object.keys(out);
    for (let i = 0; i < keys.length - (max || CACHE_MAX); i++) delete out[keys[i]];
    return out;
  }

  LG.lemma = { verbFirst, clean, localRoots, url, parseEn, fetchRoots, cacheKey, validEntry, cacheGet, cachePut };
})(globalThis.LG = globalThis.LG || {});
