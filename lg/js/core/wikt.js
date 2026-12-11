(function (LG) {
  const API = 'https://pl.wiktionary.org/w/api.php';
  const WIKI = 'https://pl.wiktionary.org/wiki/';
  const TEMPLATE = 'odmiana-czasownik-polski';

  function url(title) {
    return API + '?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&origin=*&titles=' + encodeURIComponent(title);
  }

  // The text of the first {{odmiana-czasownik-polski ...}} (balanced braces), or null.
  function templateBody(text) {
    const start = text.search(/\{\{\s*odmiana-czasownik-polski\s*(\||\n|\})/);
    if (start < 0) return null;
    let depth = 0;
    for (let i = start; i < text.length - 1; i++) {
      const two = text.substr(i, 2);
      if (two === '{{') { depth++; i++; } else if (two === '}}') { depth--; i++; if (depth === 0) return text.slice(start + 2, i - 1); }
    }
    return null;
  }

  // Split on top-level pipes only (not inside {{ }} or [[ ]]); returns { name: value }.
  function fields(body) {
    const out = {};
    const parts = [];
    let depth = 0;
    let cur = '';
    for (let i = 0; i < body.length; i++) {
      const two = body.substr(i, 2);
      if (two === '{{' || two === '[[') { depth++; cur += two; i++; continue; }
      if (two === '}}' || two === ']]') { depth--; cur += two; i++; continue; }
      if (body[i] === '|' && depth === 0) { parts.push(cur); cur = ''; continue; }
      cur += body[i];
    }
    parts.push(cur);
    for (const p of parts.slice(1)) {
      const eq = p.indexOf('=');
      if (eq < 0) continue;
      out[p.slice(0, eq).trim()] = p.slice(eq + 1).trim();
    }
    return out;
  }

  // The aspect partner from the meaning line, e.g. "''czasownik przechodni niedokonany'' ({{dk}} [[napisać]])".
  function partnerOf(text) {
    const m = /''czasownik[^\n]*?\(\{\{(?:dk|ndk)\}\}\s*\[\[([^\]|#]+)/.exec(text);
    return m ? m[1].trim() : null;
  }

  function stripEnd(s, end) { return s.endsWith(end) ? s.slice(0, -end.length) : null; }

  // 13 past forms in the LG.morph slot order from masculine, feminine and plural forms.
  function buildPast(f, p) {
    const ok = (n) => (f[n] && !/[\[{<,\s]/.test(f[n]) ? f[n] : null);
    const ł = ok(p.m), fem = ok(p.f), pl = ok(p.p), first = ok(p.first);
    if (!ł || !fem || !pl) return null;
    const femO = stripEnd(fem, 'ła');
    const plStem = stripEnd(pl, 'li');
    if (femO === null || plStem === null) return null;
    const plF = plStem + 'ły';
    return [first || ł + 'em', fem + 'm', ł + 'eś', fem + 'ś', ł, fem, femO + 'ło', pl + 'śmy', plF + 'śmy', pl + 'ście', plF + 'ście', pl, plF];
  }

  // Parse a verb page's wikitext; null when it has no verb conjugation template.
  function parse(wikitext) {
    if (typeof wikitext !== 'string') return null;
    const body = templateBody(wikitext);
    if (body === null) return null;
    const f = fields(body);
    // Reflexive verbs: `się=się` is its own field; a leading or trailing się inside a value is stripped so every form stays plain.
    let reflexive = f['się'] === 'się';
    for (const k of Object.keys(f)) {
      if (k === 'się') continue;
      // 'jestem / -(e)m' (być): the clitic alternative is not a form of its own.
      const plain = f[k].replace(/\s*\/\s*-\(e\)\S+$/, '');
      const v = plain.replace(/^się\s+|\s+się$/g, '');
      if (v !== plain) reflexive = true;
      f[k] = v;
    }
    const perfective = f.dokonany === 'tak' ? true : f.dokonany === 'nie' ? false : null;
    const pre = perfective ? 'zrob' : 'rob';
    // Field names follow the model verb: robić/robię/robi/robią (imperfective) or zrobić/zrobię/… (perfective).
    const inf = f[pre + 'ić'] || f.robić || f.zrobić;
    // Markup, refs or a list of forms in a value: not a single plain form, so not used.
    const g = (name, strict) => (f[name] && !/[\[{<,]/.test(f[name]) && !(strict && /[\s\/]/.test(f[name])) ? f[name] : null);
    const ja = g(pre + 'ię'), on = g(pre + 'i'), oni = g(pre + 'ią');
    // Wiktionary gives only ja, on and oni; ty, my and wy are formed from the 3rd person singular. być ('jest')
    // is the exception: its page lists them, so they are read from there.
    let present = null;
    if (ja && on && oni && on !== 'jest') present = [ja, on + 'sz', on, on + 'my', on + 'cie', oni];
    else if (ja && on && oni) {
      const ty = g(pre + 'isz'), my = g(pre + 'imy'), wy = g(pre + 'icie');
      if (ty && my && wy) present = [ja, ty, on, my, wy, oni];
    }
    const past = buildPast(f, { first: pre + 'iłem', m: pre + 'ił', f: pre + 'iła', p: pre + 'ili' });
    const ty = g(perfective ? 'zrób' : 'rób', true);
    const imperative = ty ? [ty, ty + 'my', ty + 'cie'] : null;
    const heading = /^==\s*([^\n(=]+?)\s*\(\s*\{\{język polski\}\}/m.exec(wikitext);
    const word = inf || (heading ? heading[1] : null);
    if (!word) return null;
    return { word, perfective, reflexive, present, past, imperative, partner: partnerOf(wikitext) };
  }

  // Fetch and parse one verb. Never throws.
  // The page title (and the cache key) for typed text: trimmed, NFC, lowercase, trailing punctuation and spaces
  // dropped ('iść.' → 'iść'). Accents are kept: kąpać and kapać are different pages.
  function title(text) {
    if (text === null || text === undefined) return '';
    return String(text).normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl').replace(/[\s\p{P}]+$/u, '');
  }

  async function fetchVerb(title, fetchFn) {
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
    const p = parse(text);
    if (!p) return { error: 'notfound' };
    return { entry: { word: p.word, perfective: p.perfective, reflexive: p.reflexive, present: p.present, alt: [], past: p.past, imperative: p.imperative, partner: p.partner, source: 'wiktionary', url: WIKI + encodeURIComponent(t) } };
  }

  LG.wikt = { url, parse, title, fetchVerb };
})(globalThis.LG = globalThis.LG || {});
