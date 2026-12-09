(function (LG) {
  const { h, clear } = LG.dom;

  // Translate: type a word or sentence, pick the languages, read the MyMemory translation. Practice-only: nothing goes into lg.state.
  const MESSAGES = {
    empty: 'Type something to translate.',
    long: 'That is too long: the limit is about 500 bytes (roughly 250 Polish letters). Try a shorter piece.',
    quota: 'The free daily limit of the translation service is used up. Try again tomorrow, or open it in Google Translate.',
    offline: 'No connection to the translation service.',
    bad: 'The translation service gave an answer the app could not read.',
    same: 'Pick two different languages.',
  };
  const NOTE = { high: 'Confident match', ok: 'Probably right', check: 'Check this: low confidence' };
  const LISTEN = ['pl', 'en'];

  LG.screens.translate = {
    render(root) {
      const app = LG.app;
      const X = LG.translate;
      let pref = LG.storage.loadTranslate();
      let seq = 0; // bumped by every new request, text edit or pair change so a late answer is dropped
      let busy = false;

      const box = h('div', { class: 'tr-result', 'aria-live': 'polite' });
      const area = h('textarea', { class: 'tr-text', rows: '3', 'aria-label': 'Text to translate', spellcheck: 'false' });
      const fromSel = h('select', { 'aria-label': 'From' }, X.LANGS.map((l) => h('option', { value: l.id }, l.name)));
      const toSel = h('select', { 'aria-label': 'To' }, X.LANGS.map((l) => h('option', { value: l.id }, l.name)));
      const sync = () => { fromSel.value = pref.from; toSel.value = pref.to; };
      const setPair = (from, to) => {
        pref = Object.assign({}, pref, { from, to });
        LG.storage.saveTranslate(pref);
        seq++;
        busy = false;
        clear(box);
        sync();
      };
      fromSel.addEventListener('change', () => setPair(fromSel.value, fromSel.value === pref.to ? pref.from : pref.to));
      toSel.addEventListener('change', () => setPair(toSel.value === pref.from ? pref.to : pref.from, toSel.value));
      const swap = h('button', { class: 'btn', type: 'button', 'aria-label': 'Swap languages', onclick: () => setPair(pref.to, pref.from) }, '⇄');

      function show(r, text, from, to) {
        clear(box);
        busy = false;
        if (r.ok) {
          box.append(h('p', { class: 'tr-out', lang: to }, r.text), h('p', { class: 'muted small' }, NOTE[r.level]));
          if (LISTEN.includes(to) && LG.speech.hasVoice(to)) box.append(h('button', { class: 'btn btn-small', type: 'button', onclick: () => LG.speech.speak(r.text, to) }, 'Listen'));
        } else {
          box.append(h('p', { class: r.reason === 'empty' ? 'muted' : 'error-text', role: 'alert' }, MESSAGES[r.reason] || MESSAGES.bad));
        }
        if (text) box.append(h('p', { class: 'small' }, h('a', { href: X.googleUrl(text, from, to), target: '_blank', rel: 'noopener' }, 'Open in Google Translate')));
      }

      function run() {
        const text = X.normalise(area.value);
        const { from, to } = pref;
        const my = ++seq;
        if (!text) { show({ ok: false, reason: 'empty' }, '', from, to); return; }
        const hit = pref.cache[X.cacheKey(text, from, to)];
        if (hit) { show({ ok: true, text: hit.text, match: hit.match, level: X.level(hit.match) }, text, from, to); return; }
        busy = true;
        clear(box).append(h('p', { class: 'muted' }, 'Translating…'));
        X.lookup(null, text, from, to).then((r) => {
          if (my !== seq || !box.isConnected) return;
          if (r.ok) {
            pref = Object.assign({}, pref, { cache: X.remember(pref.cache, X.cacheKey(text, from, to), { text: r.text, match: r.match }) });
            LG.storage.saveTranslate(pref);
          }
          show(r, text, from, to);
        });
      }

      area.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); run(); } });
      area.addEventListener('input', () => { seq++; if (busy) { busy = false; clear(box); } });
      sync();

      root.append(h('div', { class: 'screen' },
        h('div', { class: 'topbar' }, h('h1', null, 'Translate'),
          h('button', { class: 'btn', type: 'button', onclick: () => app.go(app.dataset ? 'home' : 'load') }, 'Back')),
        h('div', { class: 'stack' },
          area,
          h('div', { class: 'tr-row' },
            h('label', { class: 'field' }, h('span', null, 'From'), fromSel), swap,
            h('label', { class: 'field' }, h('span', null, 'To'), toSel),
            h('button', { class: 'btn btn-primary', type: 'button', onclick: run }, 'Translate')),
          box,
          h('p', { class: 'muted small' }, 'Translations by MyMemory (free, no account). Short texts only.'))));
      area.focus();
    },
  };
})(globalThis.LG = globalThis.LG || {});
