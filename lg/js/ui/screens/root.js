(function (LG) {
  const { h, clear } = LG.dom;

  // Find the root: type any Polish word form, see its root(s). The picked source answers first (PoliMorf = every
  // word class, SGJP = verbs only, both offline); en.wiktionary is the fallback when it finds nothing.
  // Practice-only: nothing goes into lg.state. Spec 2026-12-21-verb-root-lookup-design.md.
  const SOURCES = [
    { id: 'polimorf', label: 'Morfeusz data (PoliMorf)', note: 'all word classes' },
    { id: 'sjp', label: 'SGJP verbs', note: 'verbs only' },
  ];
  const SHOWN_LABELS = 6;
  const KIND_NAME = { verb: 'verb', noun: 'noun', adjective: 'adjective', adverb: 'adverb', participle: 'participle', numeral: 'numeral', pronoun: 'pronoun', other: '' };

  let finder = null; // one PoliMorf finder for the session, so shards fetched once stay in memory

  function polimorf() {
    if (!finder) finder = LG.polimorf.create();
    return finder;
  }

  LG.screens.root = {
    render(root) {
      const app = LG.app;
      let pref = LG.storage.loadRoot();
      let seq = 0; // bumped by every search, edit or source change so a late answer is dropped

      const input = h('input', { type: 'text', lang: 'pl', placeholder: 'zapiąłem, kota, najlepszego …', autocomplete: 'off', autocapitalize: 'off',
        spellcheck: 'false', 'aria-label': 'Polish word form', class: 'link-input' });
      const result = h('div', { class: 'stack', 'aria-live': 'polite' });
      const sourceHost = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Main source' });

      const drawSources = () => clear(sourceHost).append(...SOURCES.map((s) => h('button', { class: 'btn', type: 'button',
        'aria-pressed': String(s.id === pref.source), title: s.note,
        onclick: () => { pref = { source: s.id }; LG.storage.saveRoot(pref); seq++; clear(result); drawSources(); } }, s.label)));

      const line = (text, cls) => h('p', { class: cls || 'small' }, text);

      // What the typed form is, for verbs (and the degree of an adjective or adverb): "past, 1st person, feminine" is short and tells you something.
      // Case and gender readings of nouns and adjectives are left out: one form has many of them and they hide the root.
      function grammar(typed, r, shown, more) {
        if ((r.kind === 'adjective' || r.kind === 'adverb') && (r.labels.includes('superlative') || r.labels.includes('comparative'))) {
          return h('p', { class: 'small', style: 'margin:0' }, '"' + typed + '" is the ' + (r.labels.includes('superlative') ? 'superlative' : 'comparative') + ' of ' + r.word + '.');
        }
        if (r.kind !== 'verb' || !r.labels.length) return null;
        return h('p', { class: 'small', style: 'margin:0' }, '"' + typed + '": ' + shown.join('; ') + (more > 0 ? '; +' + more + ' more' : ''));
      }

      // roots: [{ word, kind, labels }]
      function showRoots(typed, roots, from) {
        clear(result);
        result.append(h('p', { class: 'muted small' }, 'From ' + from + ':'));
        for (const r of roots) {
          const shown = r.labels.slice(0, SHOWN_LABELS);
          const more = r.labels.length - shown.length;
          result.append(h('div', { class: 'card stack' },
            h('div', { class: 'btn-row' },
              h('strong', { lang: 'pl', style: 'font-size:1.2em' }, r.word),
              KIND_NAME[r.kind] ? h('span', { class: 'muted small' }, KIND_NAME[r.kind]) : null,
              LG.speech && LG.speech.icon ? LG.speech.icon(r.word, 'pl') : null),
            grammar(typed, r, shown, more),
            r.kind === 'verb' ? h('a', { class: 'btn btn-small', href: '?screen=verbs&verb=' + encodeURIComponent(r.word), target: '_blank', rel: 'noopener' }, 'Open in Verb forms') : null));
        }
      }

      // The picked source. Returns { roots } or { error }.
      async function primary(text) {
        if (pref.source === 'polimorf') return polimorf().find(text);
        let idx;
        try { idx = await LG.verbs.load(); } catch (e) { return { error: 'network' }; }
        const items = app.ctx && app.ctx.items;
        const own = (w) => !!LG.verbs.aspectFor(items || [], w);
        const fromForms = LG.lemma.localRoots(idx, text, own).map((r) => ({ word: r.word, kind: 'verb', labels: r.labels }));
        const infinitives = LG.verbs.find(idx, text).filter((w) => !fromForms.some((r) => r.word === w)).map((w) => ({ word: w, kind: 'verb', labels: ['infinitive'] }));
        return { roots: infinitives.concat(fromForms) };
      }

      // The fallback: en.wiktionary, with its own small cache.
      async function fallback(text) {
        const key = LG.lemma.cacheKey(LG.lemma.clean(text));
        if (!key) return { roots: [] };
        let entry = null;
        try { entry = LG.lemma.cacheGet(LG.storage.loadLemmaCache(), key); } catch (e) { entry = null; }
        if (entry) return entry;
        const res = await LG.lemma.fetchRoots(key);
        if (res.roots) {
          try { LG.storage.saveLemmaCache(LG.lemma.cachePut(LG.storage.loadLemmaCache(), key, res)); } catch (e) { /* the cache is optional */ }
        }
        return res;
      }

      async function run() {
        const text = input.value.trim();
        const my = ++seq;
        if (!text) { clear(result).append(line('Type a word first.', 'muted small')); return; }
        const sourceName = pref.source === 'polimorf' ? 'PoliMorf' : 'SGJP';
        clear(result).append(line('Looking\u2026', 'muted small'));
        const first = await primary(text);
        if (my !== seq || !result.isConnected) return;
        if (first.roots && first.roots.length) { showRoots(text, first.roots, sourceName); return; }
        const why = first.error === 'network'
          ? (pref.source === 'polimorf' ? 'The offline data for this word could not be loaded (a connection is needed once). ' : 'The verb list could not be loaded. ')
          : 'Not found in ' + sourceName + '. ';
        clear(result).append(line(why + 'Asking en.wiktionary\u2026', 'muted small'));
        const second = await fallback(text);
        if (my !== seq || !result.isConnected) return;
        if (second.roots && second.roots.length) { showRoots(text, second.roots, 'en.wiktionary (fallback)'); return; }
        clear(result).append(line('No root found for "' + (text.length > 40 ? text.slice(0, 40) + '\u2026' : text) + '". Check the spelling, with the Polish letters.', 'small'));
        if (second.error === 'network') result.append(line('No connection, so Wiktionary could not be asked.', 'muted small'));
        else if (second.error === 'ratelimit') result.append(line('Wiktionary asked us to slow down. Try again in a few seconds.', 'muted small'));
      }

      input.addEventListener('input', () => { seq++; });
      drawSources();
      root.append(h('div', { class: 'screen' },
        h('div', { class: 'topbar' }, h('h1', null, 'Find the root'),
          h('button', { class: 'btn', type: 'button', onclick: () => app.go(app.dataset ? 'home' : 'load') }, 'Back')),
        h('div', { class: 'stack' },
          h('div', { class: 'card stack' },
            h('h2', { style: 'margin:0' }, 'Type a word form'),
            h('form', { class: 'link-row', onsubmit: (e) => { e.preventDefault(); run(); } },
              input, h('button', { class: 'btn btn-primary', type: 'submit' }, 'Find')),
            h('div', { class: 'stack' }, h('span', { class: 'muted small' }, 'Main source (both work offline):'), sourceHost),
            h('p', { class: 'muted small' }, 'If the main source finds nothing, en.wiktionary is asked as a fallback (needs a connection). Accents are optional offline.')),
          result,
          h('p', { class: 'muted small', style: 'margin-top:24px' }, 'Roots: ',
            h('a', { href: 'https://zil.ipipan.waw.pl/PoliMorf', target: '_blank', rel: 'noopener' }, 'PoliMorf'),
            ' (Institute of Computer Science PAS, BSD 2-clause), SGJP verbs: SJP.PL, CC BY 4.0, fallback: ',
            h('a', { href: 'https://en.wiktionary.org', target: '_blank', rel: 'noopener' }, 'en.wiktionary'),
            '. ', h('a', { href: 'data/polimorf/LICENSE.txt', target: '_blank', rel: 'noopener' }, 'Licence text')))));
      input.focus();
    },
  };
})(globalThis.LG = globalThis.LG || {});
