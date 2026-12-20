// Cloze focus round: the sentence with the words already right filled in and one inline input per missed word.
// Practice-only (no Leitner box, XP, combo or streak). A word leaves `progress[id].weak` once every gap with it is typed right.
(function (LG) {
  const { h, clear } = LG.dom;
  const MAX_HINTS = 3;
  const FB_CLASS = { correct: 'fb-ok', almost: 'fb-almost', wrong: 'fb-bad' };
  const TITLE = 'Cloze: missed words';

  LG.screens.clozefocus = {
    render(root, params) {
      const app = LG.app;
      const C = LG.screens.cloze;
      const lang = app.ctx.langTarget;
      let ids = (params.ids || []).filter((id) => app.ctx.itemsById.has(id));
      const letters = LG.words.specialLetters(app.ctx.items, lang);
      const round = { correct: 0, almost: 0, wrong: 0, touched: [], seen: new Set() };
      const track = C.roundTracker('focus', ids);
      const screen = h('div', { class: 'screen copy-area' });
      root.append(screen);
      let onEnter = null;
      let shownId = null;

      if (!ids.length) {
        app.banner('Nothing to play in this round.', 'info');
        return app.go('home');
      }

      const keydown = (e) => {
        if (!screen.isConnected) { document.removeEventListener('keydown', keydown); return; }
        if (e.key !== 'Enter' || !onEnter) return;
        if (e.target.tagName === 'BUTTON' && !e.target.classList.contains('enter-target')) return;
        e.preventDefault();
        onEnter(e);
      };
      document.addEventListener('keydown', keydown);

      const header = () => C.gameHeader(TITLE, Object.assign({}, track.label(), { combo: 0, xp: 0 }));

      // Refresh file keeps the round; the sentence is redrawn only when the one on screen was edited or removed.
      app.activeRound = {
        screen,
        onDataset(map, removed) {
          C.remapRound(round, map, removed);
          ids = ids.filter((x) => !removed.has(x)).map((x) => map.get(x) || x);
          track.remap(map, removed);
          screen.firstChild.replaceWith(header());
          if (shownId && (map.has(shownId) || removed.has(shownId))) prompt();
        },
      };

      function finish() {
        document.removeEventListener('keydown', keydown);
        app.go('summary', {
          game: 'cloze', mode: 'focus', xp: 0, correct: round.correct, almost: round.almost, wrong: round.wrong,
          moved: [], missed: track.missed(), seen: Array.from(round.seen),
          again: () => app.go('cloze', { ids: LG.play.startRound(LG.play.weakIds(ids, app.state.progress)), mode: 'focus' }),
        });
      }

      function prompt() {
        let id, item, gaps;
        for (;;) {
          id = track.current();
          if (!id) return finish();
          item = app.ctx.itemsById.get(id);
          const entry = app.state.progress[id];
          gaps = item ? LG.words.weakBlanks(item.target, (entry && entry.weak) || [], lang) : [];
          // Weak keys that match no gap are stale (the sentence changed): prune them so it can leave `weak`.
          const live = gaps.map((g) => LG.text.lower(g.text, lang));
          const stale = ((entry && entry.weak) || []).filter((k) => !live.includes(k));
          if (stale.length) app.setState(LG.play.clearWeak(app.state, id, stale));
          if (gaps.length) break;
          track.skip(id); // stale entry: no missed word left in this sentence
        }
        round.seen.add(id);
        shownId = id;
        LG.screens.clozefocus.drill({
          screen, item, gaps, lang, letters, header,
          tag: C.againTag(track.isRepeat(id)),
          onSubmit: (results, verdict) => {
            if (track.counts(id)) round[verdict] += 1;
            track.record(id, verdict);
            // A word leaves the weak list only when every gap with it was typed exactly right.
            const byKey = new Map();
            gaps.forEach((g, i) => {
              const key = LG.text.lower(g.text, lang);
              byKey.set(key, (byKey.get(key) !== false) && results[i] === 'correct');
            });
            const cleared = [...byKey].filter(([, ok]) => ok).map(([k]) => k);
            if (cleared.length) app.setState(LG.play.clearWeak(app.state, id, cleared));
          },
          onNext: prompt,
          setEnter: (fn) => { onEnter = fn; },
          rerenderHeader: () => screen.firstChild.replaceWith(header()),
        });
      }

      prompt();
    },

    // The gap screen: the sentence with one inline input per gap, hints, special letters and per-gap feedback.
    // Used by the focus round and by Cloze for in-round repeats. It never touches `weak` or a round tracker:
    // `onSubmit(results, verdict)` runs once per answer before the feedback is drawn, and the caller records it.
    drill(opts) {
      const { screen, item, gaps, lang, letters } = opts;
      const C = LG.screens.cloze;
      const hints = gaps.map(() => 0);
      let active = 0;

      const inputs = gaps.map((g, i) => {
        const len = Math.max(3, LG.text.charLength(g.text) + 1);
        const input = h('input', { type: 'text', class: 'gap-input', lang, autocomplete: 'off', autocapitalize: 'off',
          spellcheck: 'false', 'aria-label': 'Missing word ' + (i + 1) + ' of ' + gaps.length,
          style: 'width:calc(' + len + 'ch + 10px)' });
        input.addEventListener('focus', () => { active = i; paintHint(); });
        return input;
      });
      const hintLine = h('p', { class: 'hint muted', 'aria-live': 'polite' });
      const hintBtn = h('button', { class: 'btn', type: 'button', onclick: () => {
        hints[active] = Math.min(MAX_HINTS, hints[active] + 1);
        paintHint();
        inputs[active].focus();
      } });
      function paintHint() {
        const n = hints[active];
        hintLine.textContent = LG.words.hintText(gaps[active].text, n);
        hintBtn.textContent = n < MAX_HINTS ? 'Hint (' + (MAX_HINTS - n) + ' left)' : 'No hints left';
        hintBtn.disabled = n >= MAX_HINTS;
      }
      paintHint();
      const insert = (ch) => {
        const input = inputs[active];
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? start;
        input.setRangeText(ch, start, end, 'end');
        input.focus();
      };
      const letterRow = letters.length ? h('div', { class: 'letters', role: 'group', 'aria-label': 'Special letters' },
        letters.map((ch) => h('button', { class: 'btn btn-small letter', type: 'button', lang,
          onmousedown: (e) => e.preventDefault(), onclick: () => insert(ch) }, ch))) : null;

      // Each gap sits in a wrapper so the correction can appear beside it after Submit.
      const slots = gaps.map((g, i) => h('span', { class: 'gap-slot' }, inputs[i]));
      const clue = h('p', { class: 'clue muted', lang: opts.clueLang || LG.app.ctx.langSource, 'data-copy': true }, item.source);
      const line = h('p', { class: 'sentence', lang, 'data-copy': true }, C.sentence(item.target, lang, (t) => {
        const i = gaps.findIndex((g) => g.index === t.index);
        return i < 0 ? t.text : slots[i];
      }));
      LG.copyui.pair(clue, line);
      const card = h('div', { class: 'card fb cloze cloze-focus' }, clue, line);
      const controls = h('div', { class: 'stack' },
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn btn-primary enter-target', type: 'button', onclick: () => submit() }, 'Submit'),
          hintBtn,
          h('button', { class: 'btn btn-link cloze-giveup', type: 'button', onclick: () => submit(true) }, 'Show answer')),
        gaps.length > 1 ? h('p', { class: 'muted small multi-note' }, 'Enter moves to the next gap; Enter in the last gap checks.') : null,
        letterRow, hintLine);

      clear(screen).append(opts.header(), opts.tag, card, controls);
      inputs[0].focus();
      opts.setEnter((e) => {
        const i = inputs.indexOf(e && e.target);
        if (i >= 0 && i < inputs.length - 1) inputs[i + 1].focus();
        else submit();
      });

      function submit(giveUp) {
        if (!giveUp) {
          const empty = inputs.find((x) => !x.value.trim());
          if (empty) { empty.focus(); return; }
        }
        const results = gaps.map((g, i) => (giveUp ? 'wrong' : LG.answer.checkAnswer(inputs[i].value, g.text, lang)));
        const verdict = LG.words.focusVerdict(results);
        opts.onSubmit(results, verdict);
        feedback(results, verdict);
      }

      function feedback(results, verdict) {
        gaps.forEach((g, i) => {
          const input = inputs[i];
          input.readOnly = true;
          input.classList.add(FB_CLASS[results[i]]);
          if (results[i] !== 'correct') slots[i].append(h('span', { class: 'gap-fix fb-text-' + results[i], lang }, g.text));
        });
        card.classList.add(FB_CLASS[verdict]);
        const next = h('button', { class: 'btn btn-primary enter-target', type: 'button', onclick: () => opts.onNext() }, 'Next');
        const msg = h('p', { class: 'fb-msg fb-text-' + verdict, role: 'status' },
          verdict === 'correct' ? 'Correct' : verdict === 'almost' ? 'Almost — mind the accents: ' : 'Answer: ',
          verdict === 'correct' ? null : h('strong', { lang, 'data-copy': true }, item.target));
        clear(controls).append(msg, h('div', { class: 'pin-row small' }, LG.speech.button(() => opts.speak || item.target)), h('div', { class: 'btn-row' }, next));
        opts.rerenderHeader();
        next.focus();
        opts.setEnter(() => opts.onNext());
      }
    },
  };
})(globalThis.LG = globalThis.LG || {});
