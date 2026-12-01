(function (LG) {
  const { h, clear } = LG.dom;

  // Verb forms: look a verb up in data/verbs.json (SJP.PL), see its forms split into the base and the ending,
  // then type them. Four tabs; the other three come from LG.screens.verbrules / verbletters / verbpast when loaded.
  const TABS = [
    { id: 'lookup', label: 'Look up a verb', screen: null },
    { id: 'rules', label: 'Rules by ending', screen: 'verbrules' },
    { id: 'letters', label: 'Letter changes', screen: 'verbletters' },
    { id: 'past', label: 'Past tense', screen: 'verbpast' },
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
  let lastWord = null;
  let redraw = null; // set by render(): repaints the tab bar and the open tab (used by openVerb)
  let mode = 'ending';
  let live = null; // set by lookupTab: the live Wiktionary fetch for the open Look up tab (null elsewhere)
  let openWord = null; // set by lookupTab: opens a local headword in the Look up tab (similar-verb links)
  let reqToken = 0; // bumped by every new search, open or live fetch so a late answer is dropped
  const WIKI_PREFIX = 'https://pl.wiktionary.org/wiki/';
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
      && list(e.present, 6) && list(e.past, 13) && list(e.imperative, 3)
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

  // The infinitive with the pattern's ending in the accent colour; a whole verb is plain.
  function bigVerb(v) {
    const p = v.pattern;
    if (!p || !v.word.endsWith(p.ending)) return h('div', { class: 'vbig', lang: 'pl' }, h('span', { class: 'vstem' }, v.word));
    return h('div', { class: 'vbig', lang: 'pl' },
      h('span', { class: 'vstem' }, v.word.slice(0, v.word.length - p.ending.length)),
      h('span', { class: 'vend' }, p.ending));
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
    const out = [table(columnsFor(v, tense), rows, showCell)];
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
          links.push(h('button', { class: 'btn btn-link btn-small', type: 'button', lang: 'pl', onclick: () => { if (openWord) openWord(w); } }, w));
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
    const current = options.includes(mode) ? mode : options[0];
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

  function resultBox(v) {
    const tenses = tensesOf(v);
    let tense = tenses.length ? tenses[0].id : null;
    const meta = h('div', { class: 'btn-row' }, badge(v.tier),
      h('span', { class: 'pill' }, v.asp ? (v.asp.aspect === 'pf' ? 'pf.' : 'impf.') : 'aspect not known'),
      v.asp && v.asp.partner ? h('span', { class: 'muted small' }, 'aspect partner: ', h('span', { lang: 'pl' }, v.asp.partner)) : null);
    const summary = h('div', { class: 'stack', style: 'min-width:0' }, bigVerb(v), meta);
    const e = v.live;
    const link = e && typeof e.url === 'string' && e.url.startsWith(WIKI_PREFIX)
      ? h('a', { href: e.url, target: '_blank', rel: 'noopener' }, 'Wiktionary page') : null;
    if (e) {
      meta.append(h('span', { class: 'muted small' }, 'from Wiktionary', link ? [' \u00b7 ', link] : null));
      if (e.reflexive) meta.append(h('span', { class: 'muted small' }, 'reflexive: się'));
    }
    if (!tenses.length) {
      return LG.dom.fold(summary, [h('p', null, e ? 'The Wiktionary page has no forms for this verb.' : 'The forms are not in the local data.'), e ? null : wiktButton(v.word)], { open: true });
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
      v.forms.present ? null : h('div', { class: 'stack' }, h('p', { class: 'muted small' }, e ? 'Present forms are not on the Wiktionary page.' : 'Present forms are not in the local data.'), e ? null : wiktButton(v.word)),
      e || !v.forms.present ? null : h('div', null, wiktButton(v.word, 'Check the dictionary page', true)),
      chips,
      LG.dom.fold('The rule', rule),
      LG.dom.fold('The forms', forms),
      aboutFold,
      LG.dom.fold('Your turn', practice));
    return LG.dom.fold(summary, body, { open: true });
  }

  function wiktButton(word, label, quiet) {
    const text = label || 'Look it up on Wiktionary';
    const btn = h('button', { class: 'btn btn-small' + (quiet ? ' btn-link' : ''), type: 'button', onclick: () => {
      btn.disabled = true;
      btn.textContent = 'fetching\u2026';
      Promise.resolve(live ? live(word) : null).then((ok) => { if (ok === false && btn.isConnected) { btn.disabled = false; btn.textContent = text; } });
    } }, text);
    return btn;
  }

  function lookupTab(host) {
    const input = h('input', { type: 'text', lang: 'pl', placeholder: 'pisać, napisac, robić …', autocomplete: 'off', autocapitalize: 'off',
      spellcheck: 'false', 'aria-label': 'Verb', class: 'link-input' });
    const msg = h('div', { class: 'stack', role: 'status' });
    const note = h('div', { class: 'stack', role: 'status' }); // live-lookup errors; apart from msg so the button that started it stays
    const result = h('div');
    reqToken++;
    const open = (word) => {
      reqToken++;
      lastWord = word;
      input.value = word;
      clear(msg);
      clear(note);
      clear(result).append(resultBox(viewOf(word)));
    };
    const showLive = (entry, word) => {
      lastWord = LG.verbs.entry(index, word) ? word : null;
      clear(msg);
      clear(note);
      clear(result).append(resultBox(liveView(entry)));
    };
    // Resolves false after an error (the button is re-enabled); true after a rendered result or when the answer was stale.
    openWord = open;
    live = async (word) => {
      const my = ++reqToken;
      const title = LG.wikt.title(word);
      let entry = null;
      try { entry = cacheGet(word, !!LG.verbs.entry(index, word)); } catch (e) { entry = null; }
      if (!entry) {
        const res = await LG.wikt.fetchVerb(title);
        if (my !== reqToken || !note.isConnected) return true;
        if (!res.entry) {
          const retry = () => { clear(note); live(word); };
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
        showLive(entry, word);
      } catch (e) {
        clear(note).append(h('p', { class: 'small' }, 'Something went wrong. Try again.'));
        return false;
      }
      return true;
    };
    const find = () => {
      reqToken++;
      const text = input.value.trim();
      clear(result);
      clear(note);
      lastWord = null;
      if (!text) { clear(msg).append(h('p', { class: 'small' }, 'Type a verb first.')); return; }
      const hits = LG.verbs.find(index, text);
      if (!hits.length) {
        clear(msg).append(h('p', { class: 'small nf-line' }, 'Not found: "' + (text.length > 40 ? text.slice(0, 40) + '\u2026' : text) + '". Check the spelling.'), h('div', null, wiktButton(text)));
        return;
      }
      const typed = LG.text.lower(LG.text.normalizeCell(text), 'pl');
      const exact = hits.find((w) => w === typed);
      if (hits.length === 1 || exact) { open(exact || hits[0]); return; }
      clear(msg).append(h('p', { class: 'small' }, 'More than one verb matches. Choose one:'),
        h('div', { class: 'btn-row' }, hits.map((w) => h('button', { class: 'btn btn-small', type: 'button', lang: 'pl', onclick: () => open(w) }, w))));
    };
    const tries = TRY.filter((w) => LG.verbs.entry(index, w));
    host.append(
      h('div', { class: 'card stack' },
        h('h2', { style: 'margin:0' }, 'Type a verb'),
        h('form', { class: 'link-row', onsubmit: (e) => { e.preventDefault(); find(); } },
          input, h('button', { class: 'btn btn-primary', type: 'submit' }, 'Find')),
        tries.length ? h('div', { class: 'btn-row' }, h('span', { class: 'muted small' }, 'Try:'),
          tries.map((w) => h('button', { class: 'btn btn-small', type: 'button', lang: 'pl', onclick: () => open(w) }, w))) : null,
        h('p', { class: 'muted small' }, 'Accents are optional: "pisac" finds "pisać".'),
        msg, note),
      result);
    if (lastWord && LG.verbs.entry(index, lastWord)) open(lastWord);
    else input.focus();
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
    badge,
    turkish,
    openVerb(word) {
      tab = 'lookup';
      lastWord = word;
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
