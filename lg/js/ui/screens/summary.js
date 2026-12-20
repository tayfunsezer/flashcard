(function (LG) {
  const { h } = LG.dom;

  function playable(game, ids) {
    const ctx = LG.app.ctx;
    if (game === 'mc' && ctx.mcIds.size < LG.play.MC_OPTIONS) return false;
    return LG.play.eligibleIds(ids.map((id) => ctx.itemsById.get(id)), game, ctx.langTarget, ctx.mcIds, ctx.aspectIds).length > 0;
  }

  LG.screens.summary = {
    // params: { game, mode, xp, correct, almost, wrong, moved: [{ id, from, to }], missed: id[], marked?: id[], again }
    render(root, p) {
      const app = LG.app;
      const set = app.state.studySet;
      const focus = p.mode === 'focus'; // Cloze missed-words round
      const pinnedRound = p.mode === 'pinned';
      const picked = p.mode === 'picked' || focus || pinnedRound; // practice-only round (row picker or missed words): nothing counted
      const studyOpen = p.mode === 'study' && set && set.game === p.game;
      const lv = LG.rewards.levelInfo(app.state.xp);
      const moved = (p.moved || []).filter((m) => app.ctx.itemsById.has(m.id));
      const missed = (p.missed || []).filter((id) => app.ctx.itemsById.has(id));
      // Missed and marked words are practised together (missed first); with any, that is the primary action
      // and the usual buttons step back. Practise in the same game; a game that cannot run on them (e.g. Multiple Choice
      // without four options) falls back to Flashcards.
      const marked = (p.marked || []).filter((id) => app.ctx.itemsById.has(id));
      const practiceList = focus ? [] : LG.play.practiceIds(missed, marked);
      // Whole-expression Cloze: the misses get their own headed group with names that say what you type (spec 2026-12-06-cloze-summary-buttons).
      const whole = p.game === 'cloze' && !pinnedRound && app.state.settings.ask === 'whole';
      const practiceGame = playable(p.game, practiceList) ? p.game : 'flashcards';
      const practice = (game) => () => app.go(game, Object.assign({ ids: LG.play.startRound(practiceList), mode: pinnedRound ? 'pinned' : picked ? 'picked' : 'review' }, game === p.game ? p.extra : null));
      const eligibleMarked = () => {
        const f = app.filters;
        const pool = LG.words.filterItems(app.ctx.items, { dateFrom: f.dateFrom || null, dateTo: f.dateTo || null, categories: f.categories });
        return LG.play.markedIds(LG.play.eligibleIds(pool, p.game, app.ctx.langTarget, app.ctx.mcIds, app.ctx.aspectIds), app.state.progress);
      };
      const markedBtn = h('button', { class: 'btn hidden', type: 'button', onclick: () => {
        const ids = app.roundIds(p.game, 'marked');
        const same = playable(p.game, ids);
        app.go(same ? p.game : 'flashcards', Object.assign({ ids, mode: 'marked' }, same ? p.extra : null));
      } });
      const refreshMarked = () => {
        const n = eligibleMarked().length;
        markedBtn.textContent = 'Play all marked (' + n + ')';
        markedBtn.classList.toggle('hidden', n === 0);
      };
      refreshMarked();
      const seen = (p.seen || []).filter((id) => app.ctx.itemsById.has(id));
      // Whole-sentence Cloze: sentences from this round that still have missed words get their own focus round.
      const weak = p.game === 'cloze' && !focus && !pinnedRound && !p.flipped && app.state.settings.ask === 'whole' ? LG.play.weakIds(seen, app.state.progress) : [];
      const stillWeak = focus ? LG.play.weakIds(seen, app.state.progress) : [];
      const weakBtn = weak.length
        ? h('button', { class: 'btn btn-primary', type: 'button', onclick: () => app.go('cloze', { ids: LG.play.startRound(weak), mode: 'focus' }) },
          'Fix the missed words (' + weak.length + ')')
        : null;
      const hasMisses = !!weakBtn || practiceList.length > 0 || (focus && stillWeak.length > 0);
      const mainCls = hasMisses ? 'btn' : 'btn btn-primary';
      const retypeBtn = practiceList.length
        ? h('button', { class: weakBtn ? 'btn' : 'btn btn-primary', type: 'button', onclick: practice(practiceGame) },
          LG.play.practiceLabel(missed.length, marked.length, practiceList.length, whole && practiceGame === 'cloze'))
        : null;
      const flashBtn = practiceList.length && practiceGame !== 'flashcards'
        ? h('button', { class: 'btn', type: 'button', onclick: practice('flashcards') }, (whole ? 'Review them' : 'Practice them') + ' as Flashcards')
        : null;
      const againBtn = p.mode === 'study' || (focus && !stillWeak.length) ? null
        : h('button', { class: focus ? 'btn btn-primary' : mainCls, type: 'button', onclick: p.again },
          focus ? 'Fix the missed words again (' + stillWeak.length + ')' : whole ? 'New round' : 'Play again');
      // After Flashcards: drill the words pinned there (and in Cloze) in a Cloze round of their own.
      const pinnedIds = p.game === 'flashcards' && !pinnedRound ? app.roundIds('cloze', 'pinned') : [];
      const pinnedBtn = pinnedIds.length
        ? h('button', { class: 'btn', type: 'button', onclick: () => app.go('cloze', { ids: app.roundIds('cloze', 'pinned'), mode: 'pinned' }) },
          'Drill pinned words (' + pinnedIds.length + ')')
        : null;
      const missBtns = whole && focus ? [againBtn] : [weakBtn, retypeBtn, flashBtn];
      const nextBtns = [
        p.mode === 'leitner'
          ? h('button', { class: mainCls, type: 'button', onclick: () => app.go('leitner') }, 'Back to Leitner boxes')
          : studyOpen
          ? h('button', { class: mainCls, type: 'button', onclick: p.again }, 'Continue set (' + set.done.length + '/' + set.total + ')')
          : whole && focus ? null : againBtn,
        pinnedBtn,
        focus || pinnedRound ? null : picked ? h('button', { class: 'btn', type: 'button', onclick: () => app.go('picker') }, 'Back to picker') : markedBtn,
        h('button', { class: 'btn', type: 'button', onclick: () => app.go('home') }, 'Home')];
      const row = (btns) => h('div', { class: 'btn-row summary-actions' }, ...btns);
      const heading = (text) => h('p', { class: 'muted small summary-heading' }, text);
      const actions = whole && missBtns.some(Boolean)
        ? [heading('Practice your misses'), row(missBtns), heading('Next'), row(nextBtns)]
        : [row(missBtns.concat(nextBtns))];
      const wordList = seen.length
        ? h('details', { class: 'card words-card' },
          h('summary', null, 'Words in this round (' + seen.length + ')'),
          h('ul', { class: 'words-list' }, seen.map((id) => {
            const it = app.ctx.itemsById.get(id);
            return h('li', null,
              h('span', { class: 'moved-text' }, h('span', { lang: app.ctx.langSource }, it.source), ' → ', h('span', { lang: app.ctx.langTarget }, it.target)),
              LG.screens.cloze.starButton(id, refreshMarked));
          })))
        : null;
      const count = (label, n, cls) => h('div', { class: 'count ' + cls }, h('strong', null, String(n)), h('span', null, label));

      root.append(h('div', { class: 'screen' },
        h('div', { class: 'topbar' }, h('h1', null, app.TITLES[p.game] + ' — round complete')),
        h('div', { class: 'card stack' },
          picked
            ? h('p', { class: 'muted practice-note' }, 'Practice round: nothing was counted.')
            : h('div', { class: 'spread' },
              h('span', { class: 'xp-gained' }, '+' + p.xp + ' XP'),
              h('span', { class: 'muted small' }, 'Level ' + lv.level + ' · ' + app.state.xp + ' / ' + lv.nextXp + ' XP')),
          h('div', { class: 'counts' },
            count('correct', p.correct || 0, 'c-ok'), count('almost', p.almost || 0, 'c-almost'), count('wrong', p.wrong || 0, 'c-bad')),
          p.mode === 'study' && !studyOpen ? h('p', { class: 'muted' }, 'Study set finished.') : null),
        // Actions sit above the moved list: an uncapped round can move many words.
        ...actions,
        focus && !stillWeak.length ? h('p', { class: 'muted' }, 'All missed words cleared.') : null,
        wordList,
        picked ? null : h('div', { class: 'card' },
          h('h2', null, 'Moved boxes'),
          moved.length
            ? h('ul', { class: 'moved' }, moved.map((m) => {
              const it = app.ctx.itemsById.get(m.id);
              return h('li', null,
                h('span', { class: 'moved-text' }, h('span', { lang: app.ctx.langSource }, it.source), ' → ', h('span', { lang: app.ctx.langTarget }, it.target)),
                h('span', { class: 'moved-box ' + (m.to > m.from ? 'up' : 'down') }, 'box ' + m.from + ' → ' + m.to));
            }))
            : h('p', { class: 'muted' }, 'No items changed box.'))));
      const first = root.querySelector('.btn-primary') || root.querySelector('.btn');
      if (first) first.focus();
    },
  };
})(globalThis.LG = globalThis.LG || {});
