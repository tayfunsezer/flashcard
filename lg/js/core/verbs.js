(function (LG) {
  // Verb lookup over data/verbs.json ('pisać/BHJ' entries) and aspect lookup over loaded word rows.
  const SIE = /^si[eę]\s+|\s+si[eę]$/;

  function key(s) {
    return LG.text.fold(s, 'pl');
  }

  // Pure: headword -> merged flags, plus folded key -> headwords in data order; data is kept for LG.morph.forms.
  function index(data) {
    const flags = new Map();
    const byKey = new Map();
    for (const raw of (data && data.verbs) || []) {
      const at = raw.indexOf('/');
      const word = at < 0 ? raw : raw.slice(0, at);
      const fl = at < 0 ? '' : raw.slice(at + 1);
      if (!word) continue;
      if (flags.has(word)) {
        let merged = flags.get(word);
        for (const c of fl) if (!merged.includes(c)) merged += c;
        flags.set(word, merged);
      } else {
        flags.set(word, [...new Set(fl)].join(''));
        const k = key(word);
        if (!byKey.has(k)) byKey.set(k, []);
        byKey.get(k).push(word);
      }
    }
    return { flags, byKey, data };
  }

  function find(idx, query) {
    const q = LG.text.stripEdges(LG.text.lower(LG.text.normalizeCell(String(query == null ? '' : query)))).replace(SIE, '').trim();
    if (!q) return [];
    return (idx.byKey.get(key(q)) || []).slice();
  }

  function entry(idx, word) {
    return idx.flags.has(word) ? { word, flags: idx.flags.get(word) } : null;
  }

  function aspectFor(items, word) {
    const k = key(LG.text.normalizeCell(String(word == null ? '' : word)));
    if (!k) return null;
    for (const it of items || []) {
      const p = LG.aspect.parse(it.target);
      if (!p) continue;
      if (key(p.impf) === k) return { aspect: 'impf', partner: p.pf };
      if (key(p.pf) === k) return { aspect: 'pf', partner: p.impf };
    }
    return null;
  }

  let cached = null;
  function load(fetchFn, url) {
    if (cached) return cached;
    const f = fetchFn || fetch;
    const p = Promise.resolve()
      .then(() => f(url || 'data/verbs.json'))
      .then((res) => {
        if (!res || !res.ok) throw new Error('Could not load verbs');
        return res.json();
      })
      .then(index);
    cached = p;
    p.catch(() => { if (cached === p) cached = null; });
    return p;
  }

  // _reset is test-only: it clears the load cache.
  LG.verbs = { index, find, entry, aspectFor, load, _reset() { cached = null; } };
})(globalThis.LG = globalThis.LG || {});
