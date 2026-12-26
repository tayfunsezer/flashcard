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

  // ---- en.wiktionary: the rendered conjugation table, for verbs pl.wiktionary has no forms for ----
  const EN_API = 'https://en.wiktionary.org/w/api.php';
  const EN_WIKI = 'https://en.wiktionary.org/wiki/';
  const PERSONS = { '1st': 0, '2nd': 1, '3rd': 2 };

  function enUrl(title) {
    return EN_API + '?action=parse&prop=text&format=json&formatversion=2&origin=*&page=' + encodeURIComponent(title);
  }

  function cellText(html) {
    return html.replace(/<sup[^>]*>\s*\d+\s*<\/sup>/g, '').replace(/<[^>]*>/g, '')
      .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n))).replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Table rows as { heads, cells } of plain text.
  function tableRows(table) {
    return (table.match(/<tr[\s\S]*?<\/tr>/g) || []).map((row) => {
      const heads = [];
      const cells = [];
      for (const m of row.matchAll(/<(th|td)[^>]*>([\s\S]*?)<\/\1>/g)) {
        // 1<sup>st</sup> keeps its 'st'; only a footnote number is dropped.
        (m[1] === 'th' ? heads : cells).push(cellText(m[2]));
      }
      return { heads, cells };
    });
  }

  // The first form of a cell ('rozszedłem, -(e)m rozszedł' → 'rozszedłem'), or null when it is not one word.
  function enForm(text) {
    const f = String(text || '').split(',')[0].trim();
    return /^\p{L}+$/u.test(f) ? f : null;
  }

  const whole = (list) => (list.every(Boolean) ? list : null);

  // Reflexive only when every meaning (top-level item of the first list) is marked "reflexive with się".
  function enReflexive(section) {
    const start = section.indexOf('<ol>');
    if (start < 0) return false;
    let depth = 0;
    let top = '';
    let from = start;
    // Keep the outer list's own text: nested lists (examples, quotations, sub-meanings) are skipped.
    for (const m of section.slice(start).matchAll(/<(\/?)(ol|ul|dl)\b[^>]*>/g)) {
      const at = start + m.index;
      if (depth === 1) top += section.slice(from, at);
      depth += m[1] ? -1 : 1;
      from = at + m[0].length;
      if (depth === 0) break;
    }
    const items = top.split(/<li\b/).slice(1);
    return items.length > 0 && items.every((li) => li.includes('#reflexive'));
  }

  // Forms from an en.wiktionary page's HTML, or null. Only the Polish section, only the table of this infinitive.
  function parseEnForms(html, title) {
    if (typeof html !== 'string') return null;
    const start = html.search(/<h2[^>]*\bid="Polish"/);
    if (start < 0) return null;
    const rest = html.slice(start + 3);
    const end = rest.search(/<h2\b/);
    const section = end < 0 ? rest : rest.slice(0, end);
    let rows = null;
    for (const table of section.match(/<table[\s\S]*?<\/table>/g) || []) {
      const r = tableRows(table);
      if (r.some((x) => x.heads[0] === 'infinitive' && x.cells[0] === title)) { rows = r; break; }
    }
    if (!rows) return null;
    const present = [];
    const past = [[], [], []];
    const imperative = [];
    let perfective = null;
    let block = null; // the tense of the current rows
    for (const { heads, cells } of rows) {
      const person = PERSONS[heads[heads.length - 1]];
      if (person === undefined) { block = null; continue; }
      if (heads.length > 1) {
        block = heads[0];
        // The first tense block is the present (imperfective) or the simple future (perfective); a later
        // 'future tense' block is the compound one.
        if (perfective === null && (block === 'present tense' || block === 'future tense')) {
          perfective = block === 'future tense';
          block = 'first';
        }
      }
      // A row split by gender (powinien) has more cells: not this layout, so the tense stays null.
      if (block === 'first' && cells.length === 2) { present[person] = enForm(cells[0]); present[person + 3] = enForm(cells[1]); }
      else if (block === 'past tense' && cells.length === 5) past[person] = cells.map(enForm);
      else if (block === 'imperative' && cells.length === 2) {
        if (person === 0) imperative[1] = enForm(cells[1]);
        if (person === 1) { imperative[0] = enForm(cells[0]); imperative[2] = enForm(cells[1]); }
      }
    }
    // Past cells per person are m, f, n, virile, nonvirile; LG.morph has no 1st/2nd person neuter.
    const at = (p, i) => (past[p] && past[p][i]) || null;
    const forms = {
      present: present.length === 6 ? whole(Array.from(present)) : null,
      past: whole([at(0, 0), at(0, 1), at(1, 0), at(1, 1), at(2, 0), at(2, 1), at(2, 2),
        at(0, 3), at(0, 4), at(1, 3), at(1, 4), at(2, 3), at(2, 4)]),
      imperative: imperative.length === 3 ? whole(Array.from(imperative)) : null,
    };
    if (!forms.present && !forms.past && !forms.imperative) return null;
    return Object.assign({ perfective, reflexive: enReflexive(section) }, forms);
  }

  // Fetch and parse one en.wiktionary verb page. Never throws.
  async function fetchEnVerb(title, fetchFn) {
    let res;
    try {
      res = await (fetchFn || globalThis.fetch)(enUrl(title));
    } catch (e) {
      return { error: 'network' };
    }
    if (!res || res.status === 429) return { error: res ? 'ratelimit' : 'network' };
    if (!res.ok) return { error: 'network' };
    let json;
    try { json = await res.json(); } catch (e) { return { error: 'network' }; }
    const p = parseEnForms(json && json.parse && json.parse.text, title);
    if (!p) return { error: 'notfound' };
    return { entry: { word: title, perfective: p.perfective, reflexive: p.reflexive, present: p.present, alt: [], past: p.past, imperative: p.imperative, partner: null, source: 'en-wiktionary', url: EN_WIKI + encodeURIComponent(title) } };
  }

  // The whole lookup: pl.wiktionary 'title', then 'title się' (reflexive-only pages), then en.wiktionary.
  // Only 'notfound' moves on; a network or rate-limit error is returned as it is.
  async function fetchForms(title, fetchFn) {
    const base = String(title || '').trim().replace(/\s+si[eę]$/, '');
    if (!base) return { error: 'notfound' };
    // A page whose table holds no forms counts as not found.
    const pl = async (t) => {
      const r = await fetchVerb(t, fetchFn);
      return r.entry && !r.entry.present && !r.entry.past && !r.entry.imperative ? { error: 'notfound' } : r;
    };
    let res = await pl(title);
    if (res.error === 'notfound' && !/ si[eę]$/.test(title)) res = await pl(title + ' się');
    if (res.error === 'notfound') res = await fetchEnVerb(base, fetchFn);
    return res;
  }

  LG.wikt = { url, parse, title, fetchVerb, parseEnForms, fetchEnVerb, fetchForms };
})(globalThis.LG = globalThis.LG || {});
