(function (LG) {
  const { h, clear } = LG.dom;
  const MAX_HINTS = 3;
  const MESSAGES = { correct: 'Correct', almost: 'Almost — mind the accents: ', wrong: 'Answer: ' };
  const FB_CLASS = { correct: 'fb-ok', almost: 'fb-almost', wrong: 'fb-bad' };

  // Target sentence as text runs and word tokens; `word(tok)` renders each token.
  function sentence(target, lang, word) {
    const out = [];
    let at = 0;
    for (const t of LG.text.tokenize(target, lang)) {
      if (t.index > at) out.push(target.slice(at, t.index));
      out.push(word(t));
      at = t.index + t.text.length;
    }
    if (at < target.length) out.push(target.slice(at));
    return out;
  }

  // Shared header for game screens: title, progress, combo pill, round XP, quit.
  // `done` set: progress counts finished words ("3 / 10 done"); otherwise `pos` is the current prompt.
  function gameHeader(title, { pos, done, total, combo, xp }) {
    const mult = LG.rewards.comboMultiplier(combo);
    return h('div', { class: 'topbar game-head' },
      h('h1', null, title),
      h('div', { class: 'btn-row' },
        done != null
          ? h('span', { class: 'muted', 'aria-label': done + ' of ' + total + ' done' }, done + ' / ' + total + ' done')
          : h('span', { class: 'muted', 'aria-label': 'Prompt ' + pos + ' of ' + total }, pos + ' / ' + total),
        mult > 1 ? h('span', { class: 'pill pill-accent', title: combo + ' in a row' }, '×' + mult) : null,
        h('span', { class: 'pill' }, '+' + xp + ' XP'),
        LG.app.refreshButton(),
        h('button', { class: 'btn btn-small', type: 'button', onclick: () => {
          if (window.confirm('Leave this round? Answers so far are kept.')) LG.app.go('home');
        } }, 'Quit')));
  }

  // Per-round answer tracking shared by Cloze, Multiple Choice and Flashcards.
  // Non-study modes walk LG.round: a missed word returns at the end, and only its first answer counts.
  // Study mode keeps the LG.study queue (which already re-queues misses); every answer counts there, as before.
  function roundTracker(mode, ids) {
    const study = mode === 'study';
    const practice = mode === 'picked' || mode === 'focus' || mode === 'pinned';
    let r = LG.round.create(study ? [] : ids);
    const studyFirst = new Map();
    const kept = new Map();
    const later = []; // study mode: words skipped for now (the study queue itself lives in the saved state)
    const unlater = (id) => { const i = later.indexOf(id); if (i >= 0) later.splice(i, 1); };
    return {
      // Picked rounds are practice-only: the games write no progress, XP or streak for them.
      practice,
      current: () => LG.round.current(r),
      // Whether this answer goes through answerPrompt and the tallies.
      counts: (id) => study || LG.round.isFirst(r, id),
      isRepeat: (id) => !study && !LG.round.isFirst(r, id),
      // Records the answer; true when the word has left the round (time to advance Cloze rotation).
      record(id, result) {
        unlater(id);
        if (study) { if (!studyFirst.has(id)) studyFirst.set(id, result); return true; }
        r = LG.round.record(r, id, result);
        return !r.queue.includes(id);
      },
      skip(id) { if (!study) r = LG.round.drop(r, id); },
      // Skip a word for now: it comes back later in the round without being answered.
      defer(id) {
        if (study) { if (!later.includes(id)) later.push(id); } else r = LG.round.defer(r, id);
      },
      canDefer() {
        if (!study) return LG.round.canDefer(r);
        const set = LG.app.state.studySet;
        return !!set && set.queue.length > 1;
      },
      // The answer that counts for a word in this round ('correct' | 'almost' | 'wrong'), or undefined.
      counted: (id) => (study ? studyFirst.get(id) : r.first[id]),
      // The learner answered a word again after going back to it: the new answer is the one that counts.
      reanswer(id, result) {
        unlater(id);
        if (study) studyFirst.set(id, result); else r = LG.round.reanswer(r, id, result);
      },
      // The file was refreshed: `map` renames edited words, `removed` are gone (see remapMap).
      remap(map, removed) {
        if (!study) r = LG.round.remap(r, map, removed);
        remapMap(studyFirst, map, removed, true);
        remapMap(kept, map, removed, false);
        for (let i = later.length - 1; i >= 0; i--) {
          if (removed.has(later[i])) later.splice(i, 1);
          else if (map.has(later[i])) later[i] = map.get(later[i]);
        }
      },
      // Study mode: the first queued word that is not excluded and not skipped for now.
      studyNext(set, exclude) {
        const free = (x) => !(exclude && exclude.has(x));
        const id = set.queue.find((x) => free(x) && !later.includes(x));
        if (id) return id;
        later.length = 0;
        return set.queue.find(free) || null;
      },
      label: () => LG.round.progress(r),
      missed: () => (study ? [...studyFirst].filter(([, v]) => v === 'wrong').map(([id]) => id) : LG.round.missed(r)),
      // Value fixed at a word's first showing (e.g. its blank), reused for its repeats.
      keep(id, make) {
        if (study) return make();
        if (!kept.has(id)) kept.set(id, make());
        return kept.get(id);
      },
    };
  }

  // Returns '' (an empty text node) when hidden: callers pass it to Element.append, which would print null.
  function againTag(show) {
    return show ? h('p', { class: 'again-tag muted small' }, 'Again — you missed this one') : '';
  }

  // "boję … się": pinned words in sentence order, joined by a space when adjacent, " … " otherwise.
  function pinLabel(pin, tokens) {
    const hits = LG.words.resolvePins(pin, tokens, LG.app.ctx.langTarget);
    if (!hits) return pin.join(' … ');
    let out = '';
    hits.forEach((hit, i) => {
      if (i) {
        const prev = tokens.findIndex((t) => t.index === hits[i - 1].index);
        out += tokens[prev + 1] && tokens[prev + 1].index === hit.index ? ' ' : ' … ';
      }
      out += hit.text;
    });
    return out;
  }

  // "☆ Mark" / "★ Marked" toggle for one item; `onToggle(id, nowMarked)` runs after each click.
  function starButton(id, onToggle) {
    const app = LG.app;
    const on = () => LG.play.isMarked(app.state.progress[id]);
    const btn = h('button', { class: 'btn btn-small star-btn', type: 'button' });
    const paint = () => {
      const m = on();
      btn.textContent = m ? '★ Marked' : '☆ Mark';
      btn.setAttribute('aria-pressed', String(m));
    };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      app.setState(LG.play.toggleStar(app.state, id));
      paint();
      if (onToggle) onToggle(id, on());
    });
    btn.sync = paint;
    paint();
    return btn;
  }

  // Rename (move) or drop the ids of a Map or Set in place after a file refresh: `map` = edited words old -> new id,
  // `removed` = words no longer in the file. With move false an edited word's entry is dropped (it described the old text).
  function remapMap(m, map, removed, move) {
    const isSet = m instanceof Set;
    const entries = isSet ? Array.from(m, (k) => [k]) : Array.from(m);
    m.clear();
    for (const [k, v] of entries) {
      if (removed.has(k)) continue;
      let key = k;
      if (map.has(k)) { if (!move) continue; key = map.get(k); }
      if (isSet) m.add(key); else m.set(key, v);
    }
    return m;
  }

  // The per-round tallies a game screen keeps, renamed after a refresh.
  function remapRound(round, map, removed) {
    for (const name of ['from', 'before', 'unmarked', 'seen']) if (round[name]) remapMap(round[name], map, removed, true);
    round.touched = round.touched.filter((id) => !removed.has(id)).map((id) => (map.has(id) ? map.get(id) : id));
  }

  // Scores one Multiple Choice / Flashcards answer and saves it; returns { xp, left } (`left`: the word left the round).
  // First answer to a word: counts (Leitner box, XP, tallies). Automatic "Again" repeat: not counted.
  // `revisit`: the learner went back to this word and answers it again: the new answer replaces the counted one
  // (box recomputed from before the first answer, tallies moved, no XP, combo untouched); the same result changes nothing.
  // `round.before` is a Map the screen creates: id -> progress entry before the first counted answer.
  function answerWord({ id, result, revisit, round, track, rotate }) {
    const app = LG.app;
    let st = app.state;
    const practice = track.practice;
    const had = round.before.has(id) ? track.counted(id) : undefined;
    if (revisit && had !== undefined) {
      if ((had === 'wrong') === (result === 'wrong')) return { xp: 0, left: false };
      if (!practice) app.setState(LG.play.reanswerPrompt(st, id, round.before.get(id), result, Date.now()));
      round[had] -= 1;
      round[result] += 1;
      track.reanswer(id, result);
      return { xp: 0, left: false };
    }
    let xp = 0;
    if (track.counts(id) && practice) {
      round.before.set(id, null); // marks the word as answered; nothing is saved
      round[result] += 1;
    } else if (track.counts(id)) {
      if (!round.from.has(id)) {
        round.from.set(id, (st.progress[id] && st.progress[id].box) || 0);
        round.before.set(id, st.progress[id]);
        round.touched.push(id);
      }
      const res = LG.play.answerPrompt(st, id, result, { hints: 0 }, Date.now(), round.combo);
      st = res.state;
      xp = res.xp;
      round.combo = res.combo;
      round.xp += res.xp;
      round[result] += 1;
    }
    const left = track.record(id, result);
    if (practice) return { xp, left };
    if (left && rotate) st = LG.play.advanceRotation(st, id);
    app.setState(st);
    return { xp, left };
  }

  // "← Back" and "Skip →" / "Next →" under a game card. `primary` styles the forward button as the main action.
  function navRow({ canBack, onBack, canForward, forwardLabel, onForward, primary }) {
    return h('div', { class: 'btn-row nav-row' },
      h('button', { class: 'btn btn-small', type: 'button', disabled: !canBack, onclick: onBack }, '\u2190 Back'),
      h('button', { class: 'btn btn-small nav-forward' + (primary ? ' btn-primary enter-target' : ''), type: 'button',
        disabled: !canForward, onclick: onForward }, forwardLabel + ' \u2192'));
  }

  LG.screens.cloze = {
    gameHeader, sentence, roundTracker, againTag, starButton, answerWord, navRow, remapMap, remapRound,
    render(root, params) {
      const app = LG.app;
      if (params.mode === 'focus') {
        if (LG.screens.clozefocus) return LG.screens.clozefocus.render(root, params);
        app.banner('Focus rounds are not available yet.', 'info');
        return app.go('home');
      }
      const mode = params.mode || 'review';
      // Target → Source: the target is the clue and the source is blanked. Pins are target words, so a pinned round stays.
      const flipped = app.state.settings.direction === 't2s' && mode !== 'pinned';
      const lang = flipped ? app.ctx.langSource : app.ctx.langTarget; // the language being typed
      const clueLang = flipped ? app.ctx.langTarget : app.ctx.langSource;
      const asked = (item) => (flipped ? LG.words.flipItem(item) : item);
      let seenCtx = null;
      let flippedRarity = null;
      const rarity = () => {
        if (!flipped) return app.ctx.rarity;
        if (seenCtx !== app.ctx) { seenCtx = app.ctx; flippedRarity = LG.words.buildRarity(app.ctx.items.map(asked), lang); }
        return flippedRarity;
      };
      const ids = (params.ids || []).filter((id) => app.ctx.itemsById.has(id));
      const letters = LG.words.specialLetters(app.ctx.items.map(asked), lang);
      const round = { combo: 0, xp: 0, correct: 0, almost: 0, wrong: 0, from: new Map(), touched: [], unmarked: new Set(), seen: new Set() };
      const track = roundTracker(mode, ids);
      const screen = h('div', { class: 'screen copy-area' });
      root.append(screen);
      let onEnter = null;
      let shownId = null;
      const skipped = new Set();
      // Whole mode: a missed sentence's repeat asks only the words missed in its first answer ('gaps'), or the whole
      // sentence again ('whole'). `firstMiss`: id -> words missed in the first (counted) typed answer this round.
      const retry = params.retry === 'whole' ? 'whole' : 'gaps';
      const firstMiss = new Map();

      if (mode === 'study' ? !app.state.studySet : !ids.length) {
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

      // Refresh file keeps this round: edited words are renamed, gone words leave. The prompt is redrawn only when the
      // word on screen was edited or removed (an unchanged word keeps what was typed).
      app.activeRound = {
        screen,
        onDataset(map, removed) {
          LG.screens.cloze.remapRound(round, map, removed);
          LG.screens.cloze.remapMap(skipped, map, removed, false);
          LG.screens.cloze.remapMap(firstMiss, map, removed, false);
          track.remap(map, removed);
          screen.firstChild.replaceWith(gameHeader('Cloze', Object.assign({}, progressLabel(), { combo: round.combo, xp: round.xp })));
          if (shownId && (map.has(shownId) || removed.has(shownId))) prompt();
        },
      };

      function nextId() {
        if (mode === 'study') {
          const set = app.state.studySet;
          if (!set || LG.study.isFinished(set)) return null;
          return set.queue.find((x) => !skipped.has(x)) || null;
        }
        return track.current();
      }

      function progressLabel() {
        if (mode === 'study') {
          const set = app.state.studySet;
          return { pos: set.total - set.queue.length + 1, total: set.total };
        }
        return track.label();
      }

      function finish() {
        document.removeEventListener('keydown', keydown);
        if (!track.practice) app.setState(LG.play.completeRound(app.state, LG.dates.todayISO()));
        const moved = round.touched
          .map((id) => ({ id, from: round.from.get(id), to: app.state.progress[id].box }))
          .filter((m) => m.from !== m.to);
        app.go('summary', {
          game: 'cloze', mode, xp: round.xp, correct: round.correct, almost: round.almost, wrong: round.wrong, moved, missed: track.missed(),
          marked: LG.play.markedIds(Array.from(round.unmarked), app.state.progress), seen: Array.from(round.seen), flipped,
          again: () => app.go('cloze', { ids: app.roundIds('cloze', mode), mode, retry }), extra: { retry },
        });
      }

      function prompt() {
        let id, item, blanks;
        // A pinned round blanks the pinned words even when Home asks for whole expressions.
        const whole = app.state.settings.ask === 'whole' && mode !== 'pinned';
        for (;;) {
          id = nextId();
          if (!id) return finish();
          item = asked(app.ctx.itemsById.get(id));
          if (whole) break;
          blanks = track.keep(id, () => {
            const entry = app.state.progress[id];
            return LG.words.pickBlanks(item, flipped ? { rot: entry && entry.rot } : entry, rarity(), lang);
          });
          if (blanks.length) break;
          skipped.add(id); // no word to blank (e.g. punctuation only): leave this item out of the round
          track.skip(id);
        }
        round.seen.add(id);
        shownId = id;
        const repeat = track.isRepeat(id);
        const header = () => gameHeader('Cloze', Object.assign({}, progressLabel(), { combo: round.combo, xp: round.xp }));
        if (whole && repeat && retry === 'gaps' && mode !== 'study') {
          const gaps = LG.words.weakBlanks(item.target, firstMiss.get(id) || [], lang);
          if (gaps.length) {
            // Uncounted repeat as the gap drill: no answerPrompt, no tallies, `weak` untouched (cleared only in focus rounds).
            LG.screens.clozefocus.drill({
              screen, item, gaps, lang, letters, header, clueLang,
              speak: app.ctx.itemsById.get(id).target,
              tag: againTag(true),
              onSubmit: (results, verdict) => { track.record(id, verdict); },
              onNext: prompt,
              setEnter: (fn) => { onEnter = fn; },
              rerenderHeader: () => screen.firstChild.replaceWith(header()),
            });
            return;
          }
        }
        const wholeMulti = whole && LG.text.tokenize(item.target, lang).length > 1;
        if (whole) blanks = [];
        const expected = whole ? item.target : blanks.map((b) => b.text).join(' ');
        // What must be typed: bracketed words are optional, so hints and the blank leave them out.
        const required = whole ? (LG.text.stripParens(item.target) || item.target) : expected;
        const optionalParts = whole && required !== item.target;
        const multi = blanks.length > 1;
        let hints = 0;

        const input = h('input', { type: 'text', class: 'cloze-input', lang, autocomplete: 'off', autocapitalize: 'off',
          spellcheck: 'false', 'aria-label': multi || wholeMulti ? 'Missing words' : 'Missing word' });
        const hintLine = h('p', { class: 'hint muted', 'aria-live': 'polite' });
        const hintBtn = h('button', { class: 'btn', type: 'button', onclick: () => {
          hints = Math.min(MAX_HINTS, hints + 1);
          hintLine.textContent = LG.words.hintText(required, hints);
          hintBtn.textContent = hints < MAX_HINTS ? 'Hint (' + (MAX_HINTS - hints) + ' left)' : 'No hints left';
          hintBtn.disabled = hints >= MAX_HINTS;
          input.focus();
        } }, 'Hint (' + MAX_HINTS + ' left)');
        const insert = (ch) => {
          const start = input.selectionStart ?? input.value.length;
          const end = input.selectionEnd ?? start;
          input.setRangeText(ch, start, end, 'end');
          input.focus();
        };
        const letterRow = letters.length ? h('div', { class: 'letters', role: 'group', 'aria-label': 'Special letters' },
          letters.map((ch) => h('button', { class: 'btn btn-small letter', type: 'button', lang,
            onmousedown: (e) => e.preventDefault(), onclick: () => insert(ch) }, ch))) : null;

        const answerLine = whole
          ? h('p', { class: 'sentence', lang, 'data-copy': true }, h('span', { class: 'blank',
            style: 'width:' + Math.min(LG.text.charLength(required) + 1, 40) + 'ch', 'aria-label': 'blank, whole expression' }, ' '))
          : h('p', { class: 'sentence', lang, 'data-copy': true }, sentence(item.target, lang, (t) => {
            const b = blanks.find((x) => x.index === t.index);
            if (!b) return t.text;
            const len = LG.text.charLength(b.text);
            return h('span', { class: 'blank', style: 'width:' + (len + 1) + 'ch', 'aria-label': 'blank, ' + len + ' letters' }, ' ');
          }));
        const clue = h('p', { class: 'clue muted', lang: clueLang, 'data-copy': true }, item.source);
        const card = h('div', { class: 'card fb cloze' }, clue, answerLine);
        if (!whole) LG.copyui.pair(clue, answerLine); // a whole-expression blank has no text to pair yet
        const controls = h('div', { class: 'stack' },
          h('div', { class: 'cloze-field' }, input),
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn btn-primary enter-target', type: 'button', onclick: () => submit() }, 'Submit'),
            hintBtn,
            h('button', { class: 'btn btn-link cloze-giveup', type: 'button', onclick: () => submit(true) }, 'Show answer')),
          wholeMulti ? h('p', { class: 'muted small multi-note' }, 'Type the whole expression'
            + (optionalParts ? ' (words in brackets are optional)' : '') + '; commas and symbols like & can be left out')
            : multi ? h('p', { class: 'muted small multi-note' }, 'Type all ' + blanks.length + ' missing words in order; commas and symbols like & can be left out') : null,
          letterRow, hintLine);

        const label = progressLabel();
        clear(screen).append(gameHeader('Cloze', Object.assign({}, label, { combo: round.combo, xp: round.xp })), againTag(repeat), card, controls);
        input.focus();
        onEnter = () => submit();

        function submit(giveUp) {
          if (!giveUp && !input.value.trim()) { input.focus(); return; }
          // Several words (whole expression or pinned words) compare word by word, so punctuation between them is ignored.
          const result = giveUp ? 'wrong' : whole || multi ? LG.answer.checkWhole(input.value, expected, lang) : LG.answer.checkAnswer(input.value, expected, lang);
          let st = app.state;
          let xp = 0;
          const first = track.counts(id); // read before track.record, which ends the first answer
          if (track.counts(id) && track.practice) {
            round[result] += 1;
          } else if (track.counts(id)) {
            if (!round.from.has(id)) {
              round.from.set(id, (st.progress[id] && st.progress[id].box) || 0);
              round.touched.push(id);
            }
            const res = LG.play.answerPrompt(st, id, result, { hints }, Date.now(), round.combo);
            st = res.state;
            xp = res.xp;
            round.combo = res.combo;
            round.xp += res.xp;
            round[result] += 1;
          }
          // Repeats blank the same word: rotation moves on once the word has left the round.
          if (track.record(id, result) && !whole && !track.practice) st = LG.play.advanceRotation(st, id);
          if (whole && !giveUp && result !== 'correct') {
            const missed = LG.answer.missedWords(input.value, expected, lang);
            if (first) firstMiss.set(id, missed);
            if (!track.practice && !flipped) st = LG.play.addWeak(st, id, missed);
          }
          if (!track.practice) app.setState(st);
          feedback(result, xp, giveUp ? '' : input.value.trim());
        }

        // The typed answer word by word: wrong words underlined, accent-only slips dotted, left-out words as chips.
        function typedWords(typed) {
          const d = LG.answer.diffWords(typed, expected, lang);
          const out = [];
          d.typed.forEach((t, i) => {
            if (i) out.push(' ');
            out.push(h('span', { class: 'typed-' + t.status, lang }, t.text));
          });
          d.missing.forEach((w) => out.push(' ', h('span', { class: 'typed-missing', lang, title: 'missing word' }, '\u2039' + w + '\u203a')));
          return out;
        }

        function feedback(result, xp, typed) {
          const next = h('button', { class: 'btn btn-primary enter-target', type: 'button', onclick: () => prompt() }, 'Next');
          const pinBox = h('div', { class: 'pin-row small' });
          const star = starButton(id, (_, now) => { if (now) round.unmarked.add(id); });
          const answered = h('p', { class: 'sentence', lang, 'data-copy': true });
          LG.copyui.pair(clue, answered);
          // Remembers an item that was unmarked before this change: if it ends marked, it was marked this round.
          const noteUnmarked = () => { if (!LG.play.isMarked(app.state.progress[id])) round.unmarked.add(id); };
          const drawSentence = () => {
            const pin = flipped ? [] : LG.words.pinWords(app.state.progress[id] && app.state.progress[id].pin);
            const pinKeys = new Set(pin.map((w) => LG.text.lower(w, lang)));
            const tokens = LG.text.tokenize(item.target, lang);
            clear(answered).append(...sentence(item.target, lang, (t) => {
              const cls = ['word'];
              if (blanks.some((b) => b.index === t.index)) cls.push('word-answer');
              if (pinKeys.has(LG.text.lower(t.text, lang))) cls.push('word-pinned');
              if (flipped) return h('span', { class: cls.join(' ') }, t.text); // pins are target words
              // A span, not a button, so that part of the sentence can be drag-selected.
              const toggle = () => { noteUnmarked(); app.setState(LG.play.togglePinWord(app.state, id, t.text, tokens, lang)); drawSentence(); star.sync(); };
              return h('span', { class: cls.join(' '), role: 'button', tabindex: '0', title: 'Blank this word next time (click more words to blank an expression)',
                onclick: toggle, onkeydown: (e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  e.stopPropagation(); // Enter must not also press Next
                  toggle();
                } }, t.text);
            }));
            if (flipped) return;
            clear(pinBox).append(...(pin.length
              ? [h('span', null, 'Pinned: ', h('strong', { lang }, pinLabel(pin, tokens))),
                h('button', { class: 'btn btn-small', type: 'button', 'aria-label': 'Clear pinned words',
                  onclick: () => { app.setState(LG.play.setPin(app.state, id, null)); drawSentence(); star.sync(); } }, '✕')]
              : [h('span', { class: 'muted' }, 'Click a word to blank it in this sentence next time.')]));
          };
          drawSentence();
          answerLine.replaceWith(answered);
          card.classList.add(FB_CLASS[result]);
          const msg = h('p', { class: 'fb-msg fb-text-' + result, role: 'status' },
            MESSAGES[result], result === 'correct' ? null : h('strong', { lang, 'data-copy': true }, expected),
            xp ? h('span', { class: 'muted' }, '  +' + xp + ' XP') : null);
          const typedLine = typed && result !== 'correct' ? h('p', { class: 'typed small muted' }, 'You typed: ', typedWords(typed)) : null;
          clear(controls).append(msg, typedLine || '', h('div', { class: 'pin-row small' }, pinBox, star, LG.speech.button(() => app.ctx.itemsById.get(id).target)), h('div', { class: 'btn-row' }, next));
          screen.firstChild.replaceWith(gameHeader('Cloze', Object.assign({}, mode === 'study' ? label : progressLabel(), { combo: round.combo, xp: round.xp })));
          next.focus();
          onEnter = () => prompt();
        }
      }

      prompt();
    },
  };
})(globalThis.LG = globalThis.LG || {});
