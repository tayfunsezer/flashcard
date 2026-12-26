(function (LG) {
  const { h, clear } = LG.dom;

  // Verb forms: look a verb up in data/verbs.json (SJP.PL), see its forms split into the base and the ending,
  // then type them. Four tabs; the other three come from LG.screens.verbrules / verbletters / verbpast when loaded.
  const TABS = [
    { id: 'lookup', label: 'Look up a verb', screen: null },
    { id: 'rules', label: 'Rules by ending', screen: 'verbrules' },
    { id: 'letters', label: 'Letter changes', screen: 'verbletters' },
    { id: 'past', label: 'Past tense', screen: 'verbpast' },
    { id: 'drill', label: 'Drill', screen: 'verbdrill' },
  ];
  const TRY = ['pisać', 'robić', 'malować', 'dać', 'czytać'];
  const WHO = ['ja', 'ty', 'on / ona', 'my', 'wy', 'oni / one'];
  const IMP_WHO = ['ty', 'my', 'wy'];
  const PAST_TAILS = { m: ['łem', 'łeś', 'ł', 'liśmy', 'liście', 'li'], f: ['łam', 'łaś', 'ła', 'łyśmy', 'łyście', 'ły'] };
  const BADGE = { regular: 'Regular', change: 'Regular + letter change', whole: 'Learn whole' };
  const MODES = { ending: 'Type the ending', change: 'Type changed letters + ending', whole: 'Type the whole form' };
  const FB = { correct: 'fb-ok', almost: 'fb-almost', wrong: 'fb-bad' };
  const SIMILAR_MAX = 6;
  const SCAN_CHUNK = 300; // verbs per tick, small enough to keep typing smooth

  // Module state: the loaded index, the open tab, the last verb and the practice mode survive app.refresh().
  let index = null;
  let tab = 'lookup';
  let verbParam = true; // the first render may carry ?verb=<headword> (from Find root): open that verb once
  let lastWords = []; // local headwords of the shown verbs (restored when the Look up tab is drawn again)
  let shown = []; // the verb views shown in Look up: one = the single-verb result, 2 to 5 = compare
  let compareTense = null; // the tense shared by all shown verbs when 2+ are shown
  let cmpMode = null; // practice mode chosen while comparing (null = not chosen yet: whole forms)
  let redraw = null; // set by render(): repaints the tab bar and the open tab (used by openVerb)
  let mode = 'whole';
  let live = null; // set by lookupTab: the live Wiktionary fetch for the open Look up tab (null elsewhere)
  let openWord = null; // set by lookupTab: openWord(word, add) shows a local headword in Look up, next to the others when add
  let reqToken = 0; // bumped by every new search, open or live fetch so a late answer is dropped
  const WIKI_PREFIXES = ['https://pl.wiktionary.org/wiki/', 'https://en.wiktionary.org/wiki/'];
  const CACHE_MAX = 200;
  const similar = { lists: new Map(), cursor: 0, words: null, queue: Promise.resolve() };

  function patternOf(id) {
    return LG.rules.PATTERNS.find((p) => p.id === id) || null;
  }

  // Everything the result box needs for one headword.
  function viewOf(word) {
    const e = LG.verbs.entry(index, word);
    const forms = LG.morph.forms(index.data, e);
    const analysis = forms.present ? LG.conj.analyse(word, forms.present, LG.rules.PATTERNS) : null;
    const tier = LG.rules.tierFor(analysis);
    const pattern = analysis && tier !== 'whole' ? patternOf(analysis.patternId) : null;
    const items = LG.app.ctx && LG.app.ctx.items;
    const asp = LG.verbs.aspectFor(items || [], word);
    return { word, forms, analysis, tier, pattern, asp, perfective: asp ? asp.aspect === 'pf' : null, pastRule: pastRuleOf(word, forms) };
  }

  // Whether the pattern's past rule may be stated (and the past split into base and ending) for this verb.
  function pastRuleOf(word, forms) {
    return !!forms.past && LG.rules.pastFollowsRule(word, forms.past);
  }

  // The same view model from a Wiktionary entry: forms straight from the entry, rule and badge from the same analysis.
  function liveView(entry) {
    const word = entry.word;
    const forms = { present: entry.present || null, alt: entry.alt || [], past: entry.past || null, imperative: entry.imperative || null };
    const analysis = forms.present ? LG.conj.analyse(word, forms.present, LG.rules.PATTERNS) : null;
    const tier = LG.rules.tierFor(analysis);
    const pattern = analysis && tier !== 'whole' ? patternOf(analysis.patternId) : null;
    const items = LG.app.ctx && LG.app.ctx.items;
    const local = LG.verbs.aspectFor(items || [], word);
    const asp = local || (entry.perfective === true || entry.perfective === false
      ? { aspect: entry.perfective ? 'pf' : 'impf', partner: entry.partner || null } : null);
    return { word, forms, analysis, tier, pattern, asp, perfective: asp ? asp.aspect === 'pf' : null, pastRule: pastRuleOf(word, forms), live: entry };
  }

  // Cache key: the Wiktionary title (trimmed, NFC, lowercase, accents kept, so kąpać and kapać never share a key).
  function cacheKey(text) {
    return LG.wikt.title(text);
  }

  // A cached entry is used only when its shape is what the result view expects; otherwise it is dropped (a miss).
  function validEntry(e) {
    const list = (a, n) => a === null || (Array.isArray(a) && a.length === n && a.every((x) => typeof x === 'string'));
    return !!e && typeof e === 'object' && typeof e.word === 'string' && e.word !== ''
      && !(e.word === 'być' && e.present === null) // cached before być's own forms were read
      && list(e.present, 6) && list(e.past, 13) && list(e.imperative, 3)
      && !!(e.present || e.past || e.imperative)
      && (e.alt === null || e.alt === undefined || Array.isArray(e.alt))
      && (e.perfective === true || e.perfective === false || e.perfective === null);
  }

  // headword: the request came from a local headword, so the entry must be that very verb (an old cache written
  // with accent-folded keys could hold kąpać under the key of kapać).
  function cacheGet(word, headword) {
    const c = LG.storage.loadVerbCache();
    const k = cacheKey(word);
    const e = c[k];
    if (e === undefined) return null;
    if (validEntry(e)) return headword && LG.wikt.title(e.word) !== k ? null : e;
    try { delete c[k]; LG.storage.saveVerbCache(c); } catch (x) { /* ignore */ }
    return null;
  }

  // The cap counts keys: an entry is stored under the typed key and its headword key, so up to 400 keys = about 200 verbs.
  function cachePut(word, entry) {
    try {
      const c = LG.storage.loadVerbCache();
      for (const k of [cacheKey(word), cacheKey(entry.word)]) { delete c[k]; c[k] = entry; }
      const keys = Object.keys(c);
      for (let i = 0; i < keys.length - CACHE_MAX * 2; i++) delete c[keys[i]];
      LG.storage.saveVerbCache(c);
    } catch (e) { /* storage trouble never breaks the lookup */ }
  }

  // Other verbs with the same pattern id, scanned in chunks (the walk over all verbs happens at most once per
  // session and is shared by every pattern; each list keeps SIMILAR_MAX + 1 so the current verb can be left out).
  function similarFor(patternId) {
    const run = () => new Promise((resolve, reject) => {
      if (!similar.words) similar.words = Array.from(index.flags);
      const enough = () => (similar.lists.get(patternId) || []).length > SIMILAR_MAX;
      const step = () => { try { scan(); } catch (e) { similar.cursor++; reject(e); } };
      const scan = () => {
        const end = Math.min(similar.cursor + SCAN_CHUNK, similar.words.length);
        for (; similar.cursor < end && !enough(); similar.cursor++) {
          const [w, flags] = similar.words[similar.cursor];
          const f = LG.morph.forms(index.data, { word: w, flags });
          if (!f.present) continue;
          const a = LG.conj.analyse(w, f.present, LG.rules.PATTERNS);
          if (!a.patternId || a.exceptions.length || LG.rules.tierFor(a) === 'whole') continue;
          const list = similar.lists.get(a.patternId) || [];
          if (list.length <= SIMILAR_MAX) { list.push(w); similar.lists.set(a.patternId, list); }
        }
        if (enough() || similar.cursor >= similar.words.length) resolve(similar.lists.get(patternId) || []);
        else setTimeout(step, 0);
      };
      step();
    });
    // A failed scan rejects this call only; the chain is reset so later calls still run.
    const result = similar.queue.then(run);
    similar.queue = result.catch(() => {});
    return result;
  }

  // Speaker icon for a Polish word. Always 'pl': this page opens without a loaded list.
  const say = (text) => LG.speech.icon(text, 'pl');

  // The infinitive with the pattern's ending in the accent colour; a whole verb is plain.
  function bigVerb(v) {
    const p = v.pattern;
    if (!p || !v.word.endsWith(p.ending)) return h('div', { class: 'vbig', lang: 'pl' }, h('span', { class: 'vstem' }, v.word), say(v.word));
    return h('div', { class: 'vbig', lang: 'pl' },
      h('span', { class: 'vstem' }, v.word.slice(0, v.word.length - p.ending.length)),
      h('span', { class: 'vend' }, p.ending), say(v.word));
  }

  function badge(tier) {
    return h('span', { class: 'vbadge vbadge-' + tier }, BADGE[tier]);
  }

  // A form split for display: the base (changed letters underlined) and the ending.
  function splitNode(slot) {
    const base = slot.changed ? [slot.base.slice(0, slot.base.length - slot.changed.length), h('span', { class: 'vchg' }, slot.changed)] : [slot.base];
    return [h('span', { class: 'vstem' }, base), h('span', { class: 'vend' }, slot.ending)];
  }

  function pastSlot(form, tail, whole) {
    return !whole && form.endsWith(tail) ? { base: form.slice(0, form.length - tail.length), ending: tail, changed: null }
      : { base: form, ending: '', changed: null, whole: true };
  }

  // Rows of cells for a tense: { who, cells: [slot] }; a slot with whole: true is shown and typed whole.
  function rowsFor(v, tense) {
    const whole = v.tier === 'whole';
    if (tense === 'present') {
      return v.forms.present.map((form, i) => {
        const s = !whole && v.analysis.slots ? v.analysis.slots[i] : null;
        const slot = s && s.ending ? s : { base: form, ending: '', changed: null, whole: true, exception: !!s };
        return { who: WHO[i], cells: [slot] };
      });
    }
    if (tense === 'past') {
      const plain = whole || !v.pastRule; // a past that does not follow the rule is shown and typed whole
      return LG.conj.pastRows(v.forms.past).map((r, i) => ({
        who: r.who, cells: [pastSlot(r.m, PAST_TAILS.m[i], plain), pastSlot(r.f, PAST_TAILS.f[i], plain)],
      }));
    }
    return v.forms.imperative.map((form, i) => ({ who: IMP_WHO[i], cells: [{ base: form, ending: '', changed: null, whole: true }] }));
  }

  function columnsFor(v, tense) {
    if (tense === 'present') return [LG.conj.tenseLabel(v.perfective).toLowerCase()];
    if (tense === 'past') return ['masculine', 'feminine'];
    return ['imperative'];
  }

  function tensesOf(v) {
    const out = [];
    if (v.forms.present) out.push({ id: 'present', label: LG.conj.tenseLabel(v.perfective) });
    if (v.forms.past) out.push({ id: 'past', label: 'Past' });
    if (v.forms.imperative) out.push({ id: 'imperative', label: 'Imperative' });
    return out;
  }

  function segmented(label, options, current, onPick) {
    return h('div', { class: 'segmented', role: 'group', 'aria-label': label },
      options.map((o) => h('button', { class: 'btn', type: 'button', 'aria-pressed': String(o.id === current), onclick: () => onPick(o.id) }, o.label)));
  }

  function table(cols, rows, cell) {
    return h('div', { class: 'vscroll' }, h('table', { class: 'vtable' },
      h('thead', null, h('tr', null, h('th', null, ''), cols.map((c) => h('th', null, c)))),
      h('tbody', null, rows.map((r) => h('tr', null, h('td', { class: 'muted' }, r.who), r.cells.map((s, j) => h('td', { lang: 'pl' }, cell(s, j))))))));
  }

  function formsBody(v, tense) {
    const rows = rowsFor(v, tense);
    const showCell = (s) => {
      if (v.tier === 'whole' || (s.whole && !s.exception)) return h('span', { class: 'vstem' }, s.base);
      if (s.exception) return h('span', { class: 'vexc' }, s.base);
      return splitNode(s);
    };
    const sayCell = (s) => [showCell(s), say(s.base + (s.ending || ''))];
    const out = [table(columnsFor(v, tense), rows, sayCell)];
    if (tense === 'past') out.push(h('p', { class: 'muted small' }, 'In the plural, "masculine" means a group with at least one man; "feminine" is every other group.'));
    if (v.tier === 'whole') {
      out.push(h('p', { class: 'muted small' }, 'Whole forms: no split, because no single rule covers this verb.'));
    } else if (tense === 'past' && !v.pastRule) {
      out.push(h('p', { class: 'muted small' }, 'Whole forms: this past does not follow the rule.'));
    } else if (tense !== 'imperative') {
      const hasChange = rows.some((r) => r.cells.some((s) => s.changed));
      const hasExc = rows.some((r) => r.cells.some((s) => s.exception));
      out.push(h('p', { class: 'muted small' },
        h('span', { class: 'vstem' }, 'the base'), ' in normal text · ', h('span', { class: 'vend' }, 'ending'), ' in the accent colour',
        hasChange ? [' · ', h('span', { class: 'vchg' }, 'letters'), ' underlined: changed from the infinitive'] : null,
        hasExc ? [' · ', h('span', { class: 'vexc' }, 'form'), ' dotted: an exception to the pattern'] : null));
    }
    return out;
  }

  function turkish(text) {
    const panel = h('div', { class: 'vtr', lang: 'tr', hidden: true }, text);
    const btn = h('button', { class: 'btn btn-link btn-small', type: 'button', 'aria-expanded': 'false', onclick: () => {
      panel.hidden = !panel.hidden;
      btn.setAttribute('aria-expanded', String(!panel.hidden));
      btn.textContent = panel.hidden ? 'Türkçe' : 'Türkçe (gizle)';
    } }, 'Türkçe');
    return h('div', null, btn, panel);
  }

  function ruleBody(v, tense) {
    const p = v.pattern;
    if (!p) {
      return [h('p', { class: 'vrule' }, 'No single pattern covers this verb, so the forms are shown whole and no rule is claimed. Learn them as they are.')];
    }
    const text = tense === 'past' ? (v.pastRule ? 'Past: ' + p.past : 'This verb\'s past does not follow the rule: learn it whole.')
      : tense === 'imperative' ? 'Imperative: ' + p.imperative : p.explainEn;
    const out = [h('p', { class: 'vrule' }, text)];
    const labels = LG.rules.changeLabels(v.analysis.changes);
    if (tense === 'present' && labels.length) out.push(h('p', { class: 'small' }, 'Letter change in this verb: ', h('strong', null, labels.join(', ')), '.'));
    if (tense === 'present' && v.analysis.exceptions.length) {
      out.push(h('div', { class: 'vexc-note' }, v.analysis.exceptions.map((i) => h('p', { style: 'margin:0' },
        h('strong', { lang: 'pl' }, v.forms.present[i]), ' is an exception to the pattern.'))));
    }
    if (p.explainTr) out.push(turkish(p.explainTr));
    return out;
  }

  function aboutBody(v) {
    const p = v.pattern;
    if (p && v.live) return [h('p', { class: 'small' }, 'Pattern: ', h('strong', null, p.label), '. Example: ', h('span', { lang: 'pl' }, p.example), '.')];
    if (!p) return [h('p', { class: 'muted small' }, 'This verb does not follow one of the patterns, so it has no similar verbs to show.')];
    const sims = h('p', { class: 'small' }, 'Finding verbs that follow the same pattern…');
    const box = [h('p', { class: 'small' }, 'Pattern: ', h('strong', null, p.label), '. Example: ', h('span', { lang: 'pl' }, p.example), '.'), sims];
    const fill = () => {
      similarFor(p.id).then((list) => {
        const others = list.filter((w) => w !== v.word).slice(0, SIMILAR_MAX);
        // Each similar verb is a link-style button that opens it in Look up (text nodes only, never innerHTML).
        const links = [];
        others.forEach((w, i) => {
          if (i) links.push(', ');
          links.push(h('button', { class: 'btn btn-link btn-small', type: 'button', lang: 'pl', onclick: () => { if (openWord) openWord(w, shown.length >= 2); } }, w));
        });
        clear(sims).append(...(others.length
          ? ['Verbs that follow the same pattern: ', ...links, '.']
          : ['No other verb in the data follows this pattern without an exception.']));
      }, () => { clear(sims).append('Could not list similar verbs.'); });
    };
    return { nodes: box, fill };
  }

  // "Your turn": one input per form of the chosen tense.
  function practiceBody(v, tense) {
    const rows = rowsFor(v, tense);
    const splittable = rows.some((r) => r.cells.some((s) => !s.whole));
    const changed = rows.some((r) => r.cells.some((s) => s.changed));
    const options = Object.keys(MODES).filter((m) => m === 'whole' || (splittable && (m !== 'change' || changed)));
    const current = options.includes(mode) ? mode : 'whole';
    const host = h('div', { class: 'stack' });
    const inputs = [];
    const status = h('p', { class: 'small', role: 'status' }, '');

    const note = current === 'whole' ? 'Type the whole form.'
      : current === 'change' ? 'The base is shown up to the letters that change. Type the changed letters and the ending.'
        : 'The base is shown. Type only the ending.';
    const cellNode = (s) => {
      const m = s.whole ? 'whole' : current;
      const pr = LG.conj.promptFor(s, m);
      const input = h('input', { type: 'text', lang: 'pl', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
        style: 'width:7.5rem;min-width:0', 'aria-label': 'Form', onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } } });
      const answer = h('span', { class: 'muted small' }, '');
      inputs.push({ input, answer, expected: pr.expected });
      return [pr.shown ? h('span', { class: 'vstem' }, pr.shown) : null, input, ' ', answer];
    };
    function check() {
      const n = { correct: 0, almost: 0, wrong: 0 };
      for (const it of inputs) {
        it.input.classList.remove('fb-ok', 'fb-almost', 'fb-bad');
        it.answer.textContent = '';
        if (!it.input.value.trim()) continue;
        const r = LG.conj.grade(it.input.value, it.expected);
        n[r]++;
        it.input.classList.add(FB[r]);
        if (r !== 'correct') it.answer.textContent = it.expected;
      }
      status.textContent = n.correct + ' correct, ' + n.almost + ' almost (missing a Polish letter), ' + n.wrong + ' wrong';
    }
    const select = h('select', { 'aria-label': 'What to type', onchange: (e) => { mode = e.target.value; clear(host).append(...practiceBody(v, tense)); } },
      options.map((m) => h('option', { value: m, selected: m === current }, MODES[m])));
    host.append(
      h('div', { class: 'btn-row' }, select),
      h('p', { class: 'muted small' }, note, rows.some((r) => r.cells.some((s) => s.exception)) && current !== 'whole' ? ' The exception is typed whole.' : ''),
      table(columnsFor(v, tense), rows, cellNode),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-primary', type: 'button', onclick: check }, 'Check'), status));
    return [host];
  }

  // Aspect, partner and Wiktionary notes of one verb (the badge first).
  function metaOf(v) {
    const meta = h('div', { class: 'btn-row' }, badge(v.tier),
      h('span', { class: 'pill' }, v.asp ? (v.asp.aspect === 'pf' ? 'pf.' : 'impf.') : 'aspect not known'),
      v.asp && v.asp.partner ? h('span', { class: 'muted small' }, 'aspect partner: ', h('span', { lang: 'pl' }, v.asp.partner)) : null);
    const e = v.live;
    const link = e && typeof e.url === 'string' && WIKI_PREFIXES.some((p) => e.url.startsWith(p))
      ? h('a', { href: e.url, target: '_blank', rel: 'noopener' }, 'Wiktionary page') : null;
    if (e) {
      meta.append(h('span', { class: 'muted small' }, e.source === 'en-wiktionary' ? 'from English Wiktionary' : 'from Wiktionary', link ? [' \u00b7 ', link] : null));
      if (e.reflexive) meta.append(h('span', { class: 'muted small' }, 'reflexive: się'));
    }
    return meta;
  }

  function resultBox(v) {
    const tenses = tensesOf(v);
    let tense = tenses.length ? tenses[0].id : null;
    const summary = h('div', { class: 'stack', style: 'min-width:0' }, bigVerb(v), LG.meaning.block(v.word), metaOf(v));
    const e = v.live;
    if (!tenses.length) {
      return LG.dom.fold(summary, [LG.example.block(v), h('p', null, e ? 'The Wiktionary page has no forms for this verb.' : 'The forms are not in the local data.'), e ? null : wiktButton(v.word)], { open: true });
    }
    const chips = h('div');
    const rule = h('div', { class: 'stack' });
    const forms = h('div', { class: 'stack' });
    const practice = h('div');
    const about = aboutBody(v);
    const aboutFold = LG.dom.fold('About this pattern and similar verbs', about.nodes || about);
    if (about.fill) {
      let filled = false;
      aboutFold.addEventListener('toggle', () => { if (aboutFold.open && !filled) { filled = true; about.fill(); } });
    }
    const draw = () => {
      clear(chips).append(segmented('Tense', tenses, tense, (t) => { tense = t; draw(); }));
      clear(rule).append(...ruleBody(v, tense));
      clear(forms).append(...formsBody(v, tense));
      clear(practice).append(...practiceBody(v, tense));
    };
    draw();
    const body = h('div', { class: 'stack' },
      LG.example.block(v),
      v.forms.present ? null : h('div', { class: 'stack' }, h('p', { class: 'muted small' }, e ? 'Present forms are not on the Wiktionary page.' : 'Present forms are not in the local data.'), e ? null : wiktButton(v.word)),
      e || !v.forms.present ? null : h('div', null, wiktButton(v.word, 'Check the dictionary page', true)),
      chips,
      LG.dom.fold('The rule', rule),
      LG.dom.fold('The forms', forms),
      aboutFold,
      LG.dom.fold('Your turn', practice));
    return LG.dom.fold(summary, body, { open: true });
  }

  // ---- Several verbs at once (2 to 5 shown) -------------------------------------------------------------

  // One verb's heading in the compare box: the verb, its badge, aspect and Wiktionary notes.
  function viewHeader(v) {
    return h('div', { class: 'stack vhead', style: 'min-width:0' },
      h('div', { class: 'vbig sm', lang: 'pl' }, v.word, say(v.word)), LG.meaning.block(v.word), metaOf(v),
      tensesOf(v).length ? null : h('p', { class: 'muted small', style: 'margin:0' }, v.live ? 'No forms on the Wiktionary page.' : 'No forms in the local data.'));
  }

  // The forms of every shown verb for one tense: persons as rows, a column per verb, plain whole forms.
  function compareForms(list, tense) {
    const who = LG.vcompare.who(tense);
    const cols = list.map((v) => LG.vcompare.cells(v, tense));
    const mixed = tense === 'present' && new Set(list.filter((v) => v.forms.present).map((v) => v.perfective)).size > 1;
    const out = [h('div', { class: 'vscroll' }, h('table', { class: 'vtable' },
      h('thead', null, h('tr', null, h('th', null, ''), list.map((v) => h('th', { lang: 'pl' }, v.word,
        mixed && v.forms.present ? [h('br'), h('span', { class: 'muted small' }, LG.vcompare.presentLabel(v))] : null)))),
      h('tbody', null, who.map((w, i) => h('tr', null, h('td', { class: 'muted' }, w),
        cols.map((c) => h('td', { lang: 'pl' }, c[i] === null ? '—' : [h('span', { class: 'vstem' }, c[i]), say(c[i])])))))))];
    if (tense === 'past') out.push(h('p', { class: 'muted small' }, 'In the plural, "masculine" means a group with at least one man; "feminine" is every other group.'));
    return out;
  }

  // The slots of one verb for a tense, aligned with LG.vcompare.who(tense); [] when the verb has no such tense.
  function slotsFlat(v, tense) {
    if (!v.forms || !v.forms[tense]) return [];
    const rows = rowsFor(v, tense);
    return tense === 'past' ? rows.flatMap((r) => [r.cells[0], r.cells[1]]) : rows.map((r) => r.cells[0]);
  }

  // "Your turn" for several verbs: one input per verb per form, one Check.
  function practiceCompare(list, tense) {
    const who = LG.vcompare.who(tense);
    const cols = list.map((v) => slotsFlat(v, tense));
    const all = cols.flat();
    const splittable = all.some((s) => !s.whole);
    const changed = all.some((s) => s.changed);
    const options = Object.keys(MODES).filter((m) => m === 'whole' || (splittable && (m !== 'change' || changed)));
    const current = options.includes(cmpMode) ? cmpMode : 'whole';
    const host = h('div', { class: 'stack' });
    const inputs = [];
    const status = h('p', { class: 'small', role: 'status' }, '');
    const note = current === 'whole' ? 'Type the whole form.'
      : current === 'change' ? 'The base is shown up to the letters that change. Type the changed letters and the ending.'
        : 'The base is shown. Type only the ending.';
    const cellNode = (s) => {
      if (!s) return '—';
      const pr = LG.conj.promptFor(s, s.whole ? 'whole' : current);
      const input = h('input', { type: 'text', lang: 'pl', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
        style: 'width:7.5rem;min-width:0', 'aria-label': 'Form', onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } } });
      const answer = h('span', { class: 'muted small' }, '');
      inputs.push({ input, answer, expected: pr.expected });
      return [pr.shown ? h('span', { class: 'vstem' }, pr.shown) : null, input, ' ', answer];
    };
    function check() {
      const n = { correct: 0, almost: 0, wrong: 0 };
      for (const it of inputs) {
        it.input.classList.remove('fb-ok', 'fb-almost', 'fb-bad');
        it.answer.textContent = '';
        if (!it.input.value.trim()) continue;
        const r = LG.conj.grade(it.input.value, it.expected);
        n[r]++;
        it.input.classList.add(FB[r]);
        if (r !== 'correct') it.answer.textContent = it.expected;
      }
      status.textContent = n.correct + ' correct, ' + n.almost + ' almost (missing a Polish letter), ' + n.wrong + ' wrong';
    }
    const select = h('select', { 'aria-label': 'What to type', onchange: (e) => { cmpMode = e.target.value; clear(host).append(...practiceCompare(list, tense)); } },
      options.map((m) => h('option', { value: m, selected: m === current }, MODES[m])));
    host.append(
      h('div', { class: 'btn-row' }, select),
      h('p', { class: 'muted small' }, note, all.some((s) => s.exception) && current !== 'whole' ? ' The exception is typed whole.' : ''),
      h('div', { class: 'vscroll' }, h('table', { class: 'vtable' },
        h('thead', null, h('tr', null, h('th', null, ''), list.map((v) => h('th', { lang: 'pl' }, v.word)))),
        h('tbody', null, who.map((w, i) => h('tr', null, h('td', { class: 'muted' }, w), cols.map((c) => h('td', { lang: 'pl' }, cellNode(c[i]))))))
      )),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-primary', type: 'button', onclick: check }, 'Check'), status));
    return [host];
  }

  // Rule, About and Your turn for several verbs: the folds are built once (so they stay open when the tense changes),
  // fill(tense) redraws what depends on the tense.
  function compareExtras(list) {
    const ruleHost = h('div', { class: 'stack' });
    const practiceHost = h('div');
    const abouts = list.map((v) => {
      const about = aboutBody(v);
      const f = LG.dom.fold('About ' + v.word + ': pattern and similar verbs', about.nodes || about);
      if (about.fill) {
        let filled = false;
        f.addEventListener('toggle', () => { if (f.open && !filled) { filled = true; about.fill(); } });
      }
      return f;
    });
    const fill = (tense) => {
      clear(ruleHost).append(...list.map((v) => h('div', { class: 'stack' },
        h('strong', { lang: 'pl' }, v.word),
        ...(v.forms && v.forms[tense] ? ruleBody(v, tense) : [h('p', { class: 'muted small', style: 'margin:0' }, 'No forms of this tense for this verb.')]))));
      clear(practiceHost).append(...practiceCompare(list, tense));
    };
    return { nodes: [LG.dom.fold('The rule', ruleHost), ...abouts, LG.dom.fold('Your turn', practiceHost)], fill };
  }

  function compareBox(list) {
    const options = LG.vcompare.tenseOptions(list);
    if (!options.some((o) => o.id === compareTense)) compareTense = options.length ? options[0].id : null;
    const body = h('div', { class: 'stack' }, list.map((v) => LG.example.block(v, true)));
    if (!compareTense) {
      body.append(h('p', { class: 'muted small' }, 'No forms to show for these verbs.'));
    } else {
      const switchHost = h('div');
      const formsHost = h('div', { class: 'stack' });
      const extras = compareExtras(list);
      const draw = () => {
        clear(switchHost).append(segmented('Tense', options, compareTense, (t) => { compareTense = t; draw(); }));
        clear(formsHost).append(...compareForms(list, compareTense));
        extras.fill(compareTense);
      };
      draw();
      body.append(switchHost, formsHost, ...extras.nodes);
    }
    return LG.dom.fold(h('div', { class: 'vheads' }, list.map(viewHeader)), body, { open: true, className: 'vcompare' });
  }

  function wiktButton(word, label, quiet, add) {
    const text = label || 'Look it up on Wiktionary';
    const btn = h('button', { class: 'btn btn-small' + (quiet ? ' btn-link' : ''), type: 'button', onclick: () => {
      btn.disabled = true;
      btn.textContent = 'fetching\u2026';
      Promise.resolve(live ? live(word, add) : null).then((ok) => { if (ok === false && btn.isConnected) { btn.disabled = false; btn.textContent = text; } });
    } }, text);
    return btn;
  }

  // For the Drill tab: a verb view by local data, completed from Wiktionary (and its cache) when the word is not
  // local or lacks a tense. view is null when no forms were found anywhere; error is wikt's reason or null.
  async function resolve(word) {
    const local = LG.verbs.entry(index, word) ? viewOf(word) : null;
    if (local && !LG.drill.missing(local.forms).length) return { view: local, error: null };
    const title = LG.wikt.title(local ? word : word.replace(/^si[eę]\s+|\s+si[eę]$/i, ''));
    let entry = null;
    let error = null;
    try { entry = cacheGet(title, !!local); } catch (e) { entry = null; }
    if (!entry) {
      const res = await LG.wikt.fetchForms(title);
      if (res.entry) { entry = res.entry; cachePut(title, entry); } else error = res.error;
    }
    let view = local;
    if (entry) {
      const other = liveView(entry);
      view = local ? Object.assign({}, local, { perfective: local.perfective === null ? other.perfective : local.perfective,
        forms: LG.drill.merge(local.forms, other.forms) }) : other;
    }
    if (view && LG.drill.missing(view.forms).length === LG.drill.TENSES.length) view = null;
    return { view, error };
  }

  function lookupTab(host) {
    const input = h('input', { type: 'text', lang: 'pl', placeholder: 'pisać, napisac, robić …', autocomplete: 'off', autocapitalize: 'off',
      spellcheck: 'false', 'aria-label': 'Verb', class: 'link-input' });
    const msg = h('div', { class: 'stack', role: 'status' });
    const note = h('div', { class: 'stack', role: 'status' }); // live-lookup errors; apart from msg so the button that started it stays
    const result = h('div', { class: 'stack' });
    reqToken++;
    const renderResult = () => {
      clear(result);
      if (shown.length === 1) result.append(resultBox(shown[0]));
      else if (shown.length >= 2) {
        result.append(h('div', { class: 'btn-row vchips' }, shown.map((v) => h('button', { class: 'btn btn-small', type: 'button', lang: 'pl',
          'aria-label': 'Remove ' + v.word, onclick: () => { reqToken++; setShown(LG.vcompare.remove(shown, v.word)); } }, v.word + ' ×'))),
        compareBox(shown));
      }
    };
    const setShown = (list) => {
      if (shown.length < 2 && list.length >= 2) compareTense = null; // a new compare set starts on its first tense
      shown = list;
      lastWords = list.map((v) => v.word).filter((w) => LG.verbs.entry(index, w));
      clear(msg);
      clear(note);
      renderResult();
    };
    // Show a verb view: replace everything, or (add) put it next to the others when there is room.
    const put = (view, add) => {
      if (!add || !shown.length) { setShown([view]); return; }
      const r = LG.vcompare.add(shown, view);
      if (r.status === 'added') { setShown(r.list); return; }
      clear(note);
      clear(msg).append(h('p', { class: 'small' }, r.status === 'duplicate' ? view.word + ' is already shown.' : 'Five verbs are shown. Remove one to add another.'));
      msg.scrollIntoView({ block: 'nearest' }); // the click may have come from a fold far down the page
    };
    const open = (word, add) => {
      reqToken++;
      put(viewOf(word), add);
      input.value = add ? '' : word;
    };
    const showLive = (entry, add) => {
      put(liveView(entry), add);
      if (add) input.value = '';
    };
    // Resolves false after an error (the button is re-enabled); true after a rendered result or when the answer was stale.
    openWord = open;
    // auto: the lookup Find starts by itself; when nothing is found it ends on the plain "Not found" line.
    live = async (word, add, auto) => {
      const my = ++reqToken;
      const title = LG.wikt.title(word);
      let entry = null;
      try { entry = cacheGet(word, !!LG.verbs.entry(index, word)); } catch (e) { entry = null; }
      if (!entry) {
        const res = await LG.wikt.fetchForms(title);
        if (my !== reqToken || !note.isConnected) return true;
        if (!res.entry && auto && res.error === 'notfound') {
          clear(msg).append(notFoundLine(word));
          return false;
        }
        if (!res.entry) {
          const retry = () => { clear(note); live(word, add); };
          const nf = msg.querySelector('.nf-line');
          if (nf) nf.remove(); // one message only: the live note replaces the "Not found" line, the button stays
          clear(note).append(res.error === 'ratelimit'
            ? h('p', { class: 'small' }, 'Wiktionary asked us to slow down. Try again in a few seconds. ', h('button', { class: 'btn btn-small', type: 'button', onclick: retry }, 'Retry'))
            : h('p', { class: 'small' }, res.error === 'network' ? 'No connection. The local verbs still work.'
              : 'Wiktionary has no conjugation table for this word (no page, or a page without one). Wiktionary needs the Polish letters, for example iść.'));
          return false;
        }
        entry = res.entry;
        cachePut(word, entry);
      }
      try {
        showLive(entry, add);
      } catch (e) {
        clear(note).append(h('p', { class: 'small' }, 'Something went wrong. Try again.'));
        return false;
      }
      return true;
    };
    // The typed text is not an infinitive: it may be a form of a verb (zapiąłem). Local SJP data first, then en.wiktionary.
    const notFoundLine = (text) => h('p', { class: 'small nf-line' }, 'Not found: "' + (text.length > 40 ? text.slice(0, 40) + '…' : text) + '". Check the spelling.');
    // lookForms: the typed text may be an infinitive the local data does not have, so fetch its forms now.
    const notFound = (text, add, error, lookForms) => {
      if (lookForms && (!error || error === 'notfound')) {
        clear(msg).append(h('p', { class: 'small nf-line' }, 'Not in the local verbs. Looking it up online\u2026'));
        live(text, add, true);
        return;
      }
      clear(msg).append(notFoundLine(text), h('div', null, wiktButton(text, null, false, add)));
      if (error === 'network') clear(note).append(h('p', { class: 'small' }, 'No connection, so the online root lookup was skipped. The local verbs still work.'));
      else if (error === 'ratelimit') clear(note).append(h('p', { class: 'small' }, 'Wiktionary asked us to slow down. Try again in a few seconds.'));
    };
    const formLine = (typed, root, labels, online) => h('p', { class: 'small' }, '"' + typed + '" is a form of ',
      h('strong', { lang: 'pl' }, root), labels.length ? ' (' + labels.join('; ') + ')' : '', online ? ' \u00b7 from en.wiktionary' : '');
    // roots: [{ word, labels }] of verbs. One opens at once; several are offered as buttons, as for infinitives.
    const pickRoot = (typed, roots, add, online) => {
      const show = async (r) => {
        const ok = LG.verbs.entry(index, r.word) ? (open(r.word, add), true) : await live(r.word, add);
        if (ok !== false && msg.isConnected) msg.append(formLine(typed, r.word, r.labels, online));
      };
      if (roots.length === 1) { show(roots[0]); return; }
      clear(msg).append(h('p', { class: 'small' }, '"' + typed + '" fits more than one verb. Choose one:'),
        h('div', { class: 'stack' }, roots.map((r) => h('div', { class: 'btn-row' },
          h('button', { class: 'btn btn-small', type: 'button', lang: 'pl', onclick: () => show(r) }, r.word),
          h('span', { class: 'muted small' }, r.labels.join('; '))))));
    };
    const findRoot = async (text, add) => {
      const my = reqToken;
      const items = LG.app.ctx && LG.app.ctx.items;
      const local = LG.lemma.localRoots(index, text, (w) => !!LG.verbs.aspectFor(items || [], w));
      if (local.length && !LG.lemma.verbFirst(text, local)) { pickRoot(text, local, add, false); return; }
      if (local.length) {
        clear(msg).append(h('p', { class: 'small nf-line' }, 'Looking it up online\u2026'));
        const token = reqToken + 1; // the one live() takes
        const found = await live(text, add, true);
        if (reqToken !== token || !msg.isConnected) return;
        if (!found) { clear(note); pickRoot(text, local, add, false); return; }
        msg.append(h('p', { class: 'small' }, '"' + text + '" is also the imperative of ', local.map((r) =>
          h('button', { class: 'btn btn-small', type: 'button', lang: 'pl', onclick: () => open(r.word, add) }, r.word))));
        return;
      }
      // A verb looked up before opens from the saved copy, also without a connection.
      let saved = null;
      try { saved = cacheGet(text, false); } catch (e) { saved = null; }
      if (saved) { live(text, add); return; }
      const key = LG.lemma.cacheKey(LG.lemma.clean(text));
      if (!key) { notFound(text, add, null, true); return; }
      let entry = null;
      let error = null;
      try { entry = LG.lemma.cacheGet(LG.storage.loadLemmaCache(), key); } catch (e) { entry = null; }
      if (!entry) {
        clear(msg).append(h('p', { class: 'small' }, 'Not in the local verbs. Looking it up online\u2026'));
        const res = await LG.lemma.fetchRoots(key);
        if (my !== reqToken || !msg.isConnected) return;
        if (res.roots) {
          entry = res;
          try { LG.storage.saveLemmaCache(LG.lemma.cachePut(LG.storage.loadLemmaCache(), key, entry)); } catch (e) { /* the cache is optional */ }
        } else error = res.error;
      }
      if (!entry) { notFound(text, add, error, true); return; }
      const verbs = entry.roots.filter((r) => r.kind === 'verb');
      if (verbs.length) { pickRoot(text, verbs, add, true); return; }
      // zejść is also listed as a form of the noun zejście: an infinitive is tried as a verb before saying so.
      if (/[ćc]$/.test(LG.lemma.clean(text))) {
        const token = reqToken + 1; // the one live() takes
        const found = await live(text, add, true);
        if (found || reqToken !== token || !msg.isConnected) return;
        clear(note);
      }
      const other = entry.roots[0];
      clear(msg).append(h('p', { class: 'small nf-line' }, '"' + text + '" is a form of ', h('strong', { lang: 'pl' }, other.word),
        ' (' + other.kind + '), not a verb. Verb forms only covers verbs.'));
    };
    const find = (add) => {
      reqToken++;
      const text = input.value.trim();
      clear(note);
      if (!add) setShown([]);
      if (!text) { clear(msg).append(h('p', { class: 'small' }, 'Type a verb first.')); return; }
      const hits = LG.verbs.find(index, text);
      if (!hits.length) { findRoot(text, add); return; }
      const typed = LG.text.lower(LG.text.normalizeCell(text), 'pl');
      const exact = hits.find((w) => w === typed);
      if (hits.length === 1 || exact) { open(exact || hits[0], add); return; }
      clear(msg).append(h('p', { class: 'small' }, 'More than one verb matches. Choose one:'),
        h('div', { class: 'btn-row' }, hits.map((w) => h('button', { class: 'btn btn-small', type: 'button', lang: 'pl', onclick: () => open(w, add) }, w))));
    };
    const tries = TRY.filter((w) => LG.verbs.entry(index, w));
    host.append(
      h('div', { class: 'card stack' },
        h('h2', { style: 'margin:0' }, 'Type a verb'),
        h('form', { class: 'link-row', onsubmit: (e) => { e.preventDefault(); find(false); } },
          input, h('button', { class: 'btn btn-primary', type: 'submit' }, 'Find'),
          h('button', { class: 'btn', type: 'button', onclick: () => find(true) }, 'Add')),
        tries.length ? h('div', { class: 'btn-row' }, h('span', { class: 'muted small' }, 'Try:'),
          tries.map((w) => h('button', { class: 'btn btn-small', type: 'button', lang: 'pl', onclick: () => open(w) }, w))) : null,
        h('p', { class: 'muted small' }, 'Accents are optional: "pisac" finds "pisać". Add puts a verb next to the others (up to five).'),
        msg, note),
      result);
    let want = null;
    if (verbParam) {
      verbParam = false;
      try { want = LG.text.normalizeCell(new URLSearchParams(globalThis.location.search).get('verb') || ''); } catch (e) { want = null; }
    }
    if (want) {
      input.value = want;
      if (LG.verbs.entry(index, want)) open(want, false);
      else live(want, false); // not in the SJP data: the pl.wiktionary table, as the Wiktionary button does
      return;
    }
    const keep = lastWords.filter((w) => LG.verbs.entry(index, w));
    if (keep.length) {
      setShown(keep.map(viewOf));
      if (keep.length === 1) input.value = keep[0];
    } else input.focus();
  }

  function drawTab(host) {
    clear(host);
    const t = TABS.find((x) => x.id === tab) || TABS[0];
    if (!t.screen) return lookupTab(host);
    const mod = LG.screens[t.screen];
    if (mod && typeof mod.render === 'function') return mod.render(host);
    host.append(h('div', { class: 'card' }, h('p', { class: 'muted', style: 'margin:0' }, 'Built in a later step.')));
  }

  LG.screens.verbs = {
    tabs: TABS,
    // Helpers for the other tabs: the loaded index (null until loaded), badge, Türkçe toggle, and a way to open a verb in Look up.
    loadedIndex: () => index,
    hits: (text) => (index ? LG.verbs.find(index, text) : []),
    resolve,
    badge,
    turkish,
    openVerb(word) {
      tab = 'lookup';
      lastWords = [word];
      if (redraw) redraw();
    },
    render(root) {
      const app = LG.app;
      const screen = h('div', { class: 'screen' });
      const content = h('div', { class: 'stack' });
      screen.append(
        h('div', { class: 'topbar' }, h('h1', null, 'Verb forms'),
          h('button', { class: 'btn', type: 'button', onclick: () => app.go(app.dataset ? 'home' : 'load') }, 'Back')),
        content,
        h('p', { class: 'muted small', style: 'margin-top:24px' }, 'Verb forms: SJP.PL, CC BY 4.0'));
      root.append(screen);

      const tabsHost = h('div', { class: 'vscroll' });
      const inner = h('div', { class: 'stack' });
      const drawTabs = () => clear(tabsHost).append(h('div', { class: 'segmented', role: 'tablist', 'aria-label': 'Verb forms' },
        TABS.map((t) => h('button', { class: 'btn', type: 'button', role: 'tab', 'aria-selected': String(t.id === tab), 'aria-pressed': String(t.id === tab),
          onclick: () => { tab = t.id; drawTabs(); drawTab(inner); } }, t.label))));

      redraw = () => { if (index && screen.isConnected) { drawTabs(); drawTab(inner); } };
      const start = () => {
        if (index) {
          clear(content).append(tabsHost, inner);
          drawTabs();
          drawTab(inner);
          return;
        }
        clear(content).append(h('p', { class: 'muted' }, 'Loading verbs\u2026'));
        LG.verbs.load().then((ix) => {
          index = ix;
          if (screen.isConnected) start();
        }, () => {
          if (!screen.isConnected) return;
          clear(content).append(h('div', { class: 'banner banner-error', role: 'alert' },
            h('span', null, 'The verb list could not be loaded. Check the connection and try again.'),
            h('button', { class: 'btn btn-small', type: 'button', onclick: start }, 'Retry')));
        });
      };
      start();
    },
  };
})(globalThis.LG = globalThis.LG || {});
