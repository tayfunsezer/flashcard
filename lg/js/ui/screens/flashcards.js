(function (LG) {
  const { h, clear } = LG.dom;

  LG.screens.flashcards = {
    render(root, params) {
      const app = LG.app;
      const { gameHeader, roundTracker, againTag, starButton } = LG.screens.cloze;
      const langS = app.ctx.langSource;
      const langT = app.ctx.langTarget;
      const mode = params.mode || 'review';
      const ids = (params.ids || []).filter((id) => app.ctx.itemsById.has(id));
      const round = { combo: 0, xp: 0, correct: 0, wrong: 0, from: new Map(), before: new Map(), touched: [], unmarked: new Set(), seen: new Set() };
      const track = roundTracker(mode, ids);
      const screen = h('div', { class: 'screen copy-area' });
      root.append(screen);
      let onFlip = null;
      let onGrade = null;
      let goTo = null;
      let shownId = null;

      if (mode === 'study' ? !app.state.studySet : !ids.length) {
        app.banner('Nothing to play in this round.', 'info');
        return app.go('home');
      }

      const keydown = (e) => {
        if (!screen.isConnected) { document.removeEventListener('keydown', keydown); return; }
        if (document.querySelector('dialog[open]')) return; // the Type it pop-up is over the card
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target;
        if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
        if (e.key === ' ') {
          // Buttons outside the card area (Quit) keep their native Space behaviour.
          if (t && t.tagName === 'BUTTON' && (!t.closest('.fc-area') || t.classList.contains('star-btn'))) return;
          e.preventDefault();
          if (onFlip) onFlip();
        } else if (goTo && e.key === 'ArrowLeft') {
          e.preventDefault();
          goTo.back();
        } else if (goTo && e.key === 'ArrowRight') {
          e.preventDefault();
          goTo.forward();
        } else if (onGrade && (e.key === '1' || e.key === '2')) {
          e.preventDefault();
          onGrade(e.key === '2' ? 'correct' : 'wrong');
        }
      };
      document.addEventListener('keydown', keydown);

      function nextId() {
        if (mode === 'study') {
          const set = app.state.studySet;
          if (!set || LG.study.isFinished(set)) return null;
          return track.studyNext(set);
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
          game: 'flashcards', mode, xp: round.xp, correct: round.correct, almost: 0, wrong: round.wrong, moved, missed: track.missed(),
          marked: LG.play.markedIds(Array.from(round.unmarked), app.state.progress), seen: Array.from(round.seen),
          again: () => app.go('flashcards', { ids: app.roundIds('flashcards', mode), mode }),
        });
      }

      // One entry per word: whether it was flipped and the grade given (so Back shows the same card).
      const views = new Map();
      let trail = LG.trail.create();

      function next() {
        const id = nextId();
        if (!id) return finish();
        views.set(id, { flipped: false, grade: undefined });
        trail = LG.trail.push(trail, id);
        show(id, false);
      }

      function advance() {
        if (LG.trail.canForward(trail)) {
          trail = LG.trail.forward(trail);
          return show(LG.trail.current(trail), true);
        }
        const cur = LG.trail.current(trail);
        if (cur && views.get(cur).grade === undefined) track.defer(cur);
        next();
      }

      function goBack() {
        const t = LG.trail.back(trail);
        if (!t) return;
        trail = t;
        show(LG.trail.current(trail), true);
      }

      // Refresh file keeps this round: edited words are renamed (the card is redrawn with the new text), gone words
      // leave. The screen is redrawn only when the word on screen was edited or removed.
      app.activeRound = {
        screen,
        onDataset(map, removed) {
          const C = LG.screens.cloze;
          C.remapRound(round, map, removed);
          C.remapMap(views, map, removed, true);
          track.remap(map, removed);
          trail = LG.trail.remap(trail, map, removed);
          screen.firstChild.replaceWith(gameHeader('Flashcards', Object.assign({}, progressLabel(), { combo: round.combo, xp: round.xp })));
          if (!shownId) return;
          if (removed.has(shownId)) return next();
          if (map.has(shownId)) show(map.get(shownId), true);
        },
      };

      // Small lines from Claude's answers (Ask Claude screen) under the answer: an example sentence.
      function claudeNotes(id) {
        const e = app.notes && app.notes.byId[id];
        if (!e) return null;
        const lines = [];
        if (e.examples) lines.push(h('p', { class: 'fc-note' }, h('span', { lang: langT, 'data-copy': true }, e.examples.sentence), h('span', { class: 'muted' }, ' \u2014 '), h('span', { class: 'muted', lang: langS, 'data-copy': true }, e.examples.translation)));
        return lines.length ? h('div', { class: 'fc-notes' }, lines) : null;
      }

      // The learner's own memory hint for the word (free text, kept on its progress entry). It sits outside .fc-area so
      // Space on its buttons keeps the native behaviour, and the keydown handler above ignores the text box.
      function hintBox(id) {
        const box = h('div', { class: 'fc-hint' });
        let editing = false;
        const draw = () => {
          const text = LG.play.hintOf(app.state.progress[id]);
          clear(box);
          if (editing) {
            const input = h('textarea', { class: 'fc-hint-input', rows: '3', maxlength: String(LG.play.MAX_HINT), 'aria-label': 'Memory hint',
              placeholder: 'e.g. related to burza (storm)' });
            input.value = text;
            const done = (save) => {
              if (save) app.setState(LG.play.setHint(app.state, id, input.value));
              editing = false;
              draw();
            };
            input.addEventListener('keydown', (e) => {
              if (e.key === 'Escape') { e.preventDefault(); done(false); }
              else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); done(true); }
            });
            box.append(input, h('div', { class: 'fc-hint-actions' },
              h('button', { class: 'btn btn-primary', type: 'button', onclick: () => done(true) }, 'Save'),
              h('button', { class: 'btn', type: 'button', onclick: () => done(false) }, 'Cancel'),
              text ? h('button', { class: 'btn fc-hint-remove', type: 'button', onclick: () => { input.value = ''; done(true); } }, 'Remove') : null));
            input.focus();
          } else if (text) {
            box.append(h('p', { class: 'fc-hint-text' }, h('span', { class: 'muted' }, 'Hint: '), h('span', { 'data-copy': true, lang: langS }, text)),
              h('button', { class: 'btn btn-small fc-hint-edit', type: 'button', onclick: () => { editing = true; draw(); } }, 'Edit'));
          } else {
            box.append(h('button', { class: 'btn btn-small fc-hint-add', type: 'button', onclick: () => { editing = true; draw(); } }, '+ Add hint'));
          }
        };
        draw();
        return box;
      }

      function show(id, revisit) {
        const v = views.get(id);
        shownId = id;
        round.seen.add(id);
        const item = app.ctx.itemsById.get(id);
        const s2t = app.state.settings.direction !== 't2s';
        // The learned-language text carries data-pin (the copy menu offers Pin for Cloze) and underlines the pinned words.
        const drawPins = (el, text) => {
          const draw = () => {
            const pins = LG.words.pinWords((app.state.progress[id] || {}).pin);
            const hits = pins.length ? LG.words.resolvePins(pins, LG.text.tokenize(text, langT), langT) : null;
            el.textContent = '';
            if (!hits) { el.append(text); return; }
            let at = 0;
            for (const t of hits) {
              el.append(text.slice(at, t.index), h('span', { class: 'word-pinned' }, text.slice(t.index, t.index + t.text.length)));
              at = t.index + t.text.length;
            }
            el.append(text.slice(at));
          };
          el.pinRedraw = draw;
          draw();
        };
        const side = (text, lang, cls) => {
          const el = h('p', { class: 'fc-text ' + cls, lang, 'data-copy': true }, text);
          if (lang === langT) { el.setAttribute('data-pin', id); drawPins(el, text); }
          return el;
        };
        const front = s2t ? side(item.source, langS, 'fc-front') : side(item.target, langT, 'fc-front');
        const back = s2t ? side(item.target, langT, 'fc-back') : side(item.source, langS, 'fc-back');

        // Clicking the card is a mouse shortcut; the Show answer button and Space cover the keyboard.
        const card = h('div', { class: 'card fc-card', onclick: () => flip() }, front);
        const controls = h('div', { class: 'fc-controls' });
        const area = h('div', { class: 'fc-area' }, card, controls);
        const navHolder = h('div', null);
        const header = () => gameHeader('Flashcards', Object.assign({}, progressLabel(), { combo: round.combo, xp: round.xp }));
        clear(screen).append(header(), againTag(!revisit && v.grade === undefined && track.isRepeat(id)), area, hintBox(id), navHolder);

        function nav() {
          const answered = v.grade !== undefined;
          clear(navHolder).append(LG.screens.cloze.navRow({
            canBack: LG.trail.canBack(trail), onBack: goBack,
            canForward: answered || LG.trail.canForward(trail) || track.canDefer(),
            forwardLabel: answered ? 'Next' : 'Skip', onForward: advance,
          }));
          goTo = { back: goBack, forward: () => { const f = navHolder.querySelector('.nav-forward'); if (f && !f.disabled) f.click(); } };
        }

        function showFront() {
          const showBtn = h('button', { class: 'btn btn-primary', type: 'button', onclick: () => flip() },
            'Show answer', h('span', { class: 'key-hint', 'aria-hidden': 'true' }, 'Space'));
          clear(controls).append(showBtn, starButton(id, (_, now) => { if (now) round.unmarked.add(id); }));
          showBtn.focus();
          onFlip = () => flip();
          onGrade = null;
        }

        function flip() {
          if (v.flipped && card.classList.contains('fc-flipped')) return;
          v.flipped = true;
          onFlip = null;
          card.classList.add('fc-flipped');
          // The native append() writes the text "null" for a null argument, so notes are added only when there are some.
          const notes = claudeNotes(id);
          card.append(h('hr', { class: 'fc-rule' }), back, ...(notes ? [notes] : []));
          LG.copyui.pair(front, back);
          const pressed = (r) => (v.grade !== undefined && (v.grade === 'wrong') === (r === 'wrong') ? 'true' : 'false');
          const knew = h('button', { class: 'btn fc-grade fc-knew', type: 'button', 'aria-pressed': pressed('correct'), onclick: () => grade('correct') },
            h('span', { class: 'choice-key', 'aria-hidden': 'true' }, '2'), 'Knew it');
          const missed = h('button', { class: 'btn fc-grade fc-missed', type: 'button', 'aria-pressed': pressed('wrong'), onclick: () => grade('wrong') },
            h('span', { class: 'choice-key', 'aria-hidden': 'true' }, '1'), "Didn't know");
          clear(controls).append(h('div', { class: 'fc-grades', role: 'group', 'aria-label': 'Did you know it?' }, missed, knew),
            starButton(id, (_, now) => { if (now) round.unmarked.add(id); }), LG.speech.button(() => item.target));
          if (!revisit || v.grade === undefined) knew.focus();
          onGrade = grade;
        }

        function grade(result) {
          onGrade = null;
          LG.screens.cloze.answerWord({ id, result, revisit, round, track });
          v.grade = result;
          screen.firstChild.replaceWith(header());
          advance();
        }

        nav();
        if (v.flipped) flip(); else showFront();
      }

      next();
    },
  };
})(globalThis.LG = globalThis.LG || {});
