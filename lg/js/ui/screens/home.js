(function (LG) {
  const { h } = LG.dom;
  const GAME_INFO = {
    cloze: { name: 'Cloze', desc: 'Type the missing word.', unit: ['item', 'items'] },
    mc: { name: 'Multiple Choice', desc: 'Pick the right translation from four.', unit: ['item', 'items'] },
    match: { name: 'Pair Match', desc: 'Match pairs against the clock, six at a time.', unit: ['item', 'items'] },
    flashcards: { name: 'Flashcards', desc: 'Flip a card, then say if you knew it.', unit: ['card', 'cards'] },
  };
  const SUGGEST = { cloze: 'No items in this set', mc: 'No items in this set', match: 'No items in this set', flashcards: 'No items in this set' };
  // Session-only choices on this screen.
  const ui = { mode: 'review', by: 'category', value: '', aspectOpen: false, focus: false, retry: 'gaps', clozeOpen: false };

  // Missed-words Cloze rounds: whole-expression, not Study. ui.focus is session-only.
  function focusAvailable() { return LG.app.state.settings.ask === 'whole' && ui.mode !== 'study' && ui.mode !== 'pinned'; }
  function focusIds(pool) {
    const app = LG.app;
    return LG.play.weakIds(LG.play.eligibleIds(pool, 'cloze', app.ctx.langTarget, app.ctx.mcIds), app.state.progress);
  }

  function studyItems() {
    const items = LG.app.ctx.items;
    return (ui.by === 'category' ? LG.words.itemsInCategory(items, ui.value) : items.filter((it) => it.date === ui.value));
  }

  function filteredItems() {
    const f = LG.app.filters;
    return LG.words.filterItems(LG.app.ctx.items, { dateFrom: f.dateFrom || null, dateTo: f.dateTo || null, categories: f.categories });
  }

  // { count, reason } for a game button given the current mode and filters.
  function availability(game, pool) {
    const app = LG.app;
    const ids = LG.play.eligibleIds(pool, game, app.ctx.langTarget, app.ctx.mcIds);
    if (game === 'mc' && app.ctx.mcIds.size < LG.play.MC_OPTIONS) return { ids, reason: app.state.settings.ask === 'whole' ? 'Needs at least 4 different answers in the file' : 'Needs at least 4 terms, or sentences with 4 different words, in the file' };
    if (ui.mode === 'study') return { ids, reason: null };
    const usable = ui.mode === 'revenge' ? LG.schedule.revengeIds(ids, app.state.progress)
      : ui.mode === 'marked' ? LG.play.markedIds(ids, app.state.progress)
        : ui.mode === 'pinned' ? (game === 'cloze' ? LG.play.pinnedIds(ids, app.state.progress) : []) : ids;
    let reason = null;
    if (game === 'mc' && ids.length < 4) reason = 'Needs at least 4 items in the filters';
    else if (ids.length < 1) reason = 'No items match the filters';
    else if (ui.mode === 'revenge' && usable.length < 1) reason = 'Revenge pile is empty for this game';
    else if (ui.mode === 'marked' && usable.length < 1) reason = 'No marked items for this game';
    else if (ui.mode === 'pinned' && game !== 'cloze') reason = 'Pinned words are drilled in Cloze';
    else if (ui.mode === 'pinned' && usable.length < 1) reason = 'No pinned sentences match the filters';
    return { ids: usable, reason };
  }

  // Aspect pairs tile: verb-pair rows among the filtered items (starred ones only in Marked mode). Practice only,
  // so Revenge pile and Study set (which need a Leitner box) disable it.
  function aspectAvailability(pool) {
    const app = LG.app;
    const ids = LG.play.eligibleIds(pool, 'aspect', app.ctx.langTarget, app.ctx.mcIds, app.ctx.aspectIds);
    if (app.ctx.aspectIds.size === 0) return { ids: [], reason: 'No verb pairs in this set' };
    if (ui.mode === 'revenge' || ui.mode === 'study' || ui.mode === 'pinned') return { ids: [], reason: 'Practice only, use Review or Marked' };
    if (ui.mode === 'marked') {
      const marked = LG.play.markedIds(ids, app.state.progress);
      return { ids: marked, reason: marked.length ? null : 'No marked pairs' };
    }
    return { ids, reason: ids.length ? null : 'No verb pairs match the filters' };
  }

  function startAspect(ids, dir) {
    LG.app.go('aspect', { ids: LG.play.startRound(ids), mode: ui.mode, dir });
  }

  function start(game, msgBox) {
    const app = LG.app;
    LG.dom.clear(msgBox);
    if (ui.mode === 'study') {
      if (!ui.value) return msgBox.append('Choose a category or date first.');
      const ids = LG.play.eligibleIds(studyItems(), game, app.ctx.langTarget, app.ctx.mcIds);
      if (!ids.length) return msgBox.append(SUGGEST[game]);
      if (app.state.studySet && !window.confirm('Replace the unfinished study set "' + app.state.studySet.value + '"?')) return;
      const set = LG.study.createStudySet({ by: ui.by, value: ui.value, game }, ids, Math.random);
      app.setState(Object.assign({}, app.state, { studySet: set }));
      return app.go(game, { ids: set.queue.slice(), mode: 'study' });
    }
    if (game === 'cloze' && focusAvailable() && ui.focus) {
      const weak = focusIds(filteredItems());
      if (!weak.length) { ui.focus = false; return msgBox.append('No missed words yet.'); }
      return app.go('cloze', { ids: LG.play.startRound(weak), mode: 'focus' });
    }
    const { ids } = availability(game, filteredItems());
    // No cap: every usable id, due words included first, in a fresh random order each Start.
    const round = ui.mode === 'revenge' || ui.mode === 'marked' || ui.mode === 'pinned' ? ids : LG.schedule.buildReviewRound(ids, app.state.progress, Date.now(), Infinity);
    const params = { ids: LG.play.startRound(round), mode: ui.mode };
    if (game === 'cloze') params.retry = ui.retry;
    app.go(game, params);
  }

  function markedCount() {
    const app = LG.app;
    return LG.play.markedIds(app.ctx.items.map((it) => it.id), app.state.progress).length;
  }

  function exportMarked() {
    const app = LG.app;
    const quiz = LG.marked.markedQuiz(app.ctx.items, app.state.progress, app.ctx.langTarget, Math.random);
    LG.dom.download(LG.marked.exportFileName(app.dataset.fileName, LG.dates.todayISO()), JSON.stringify(quiz, null, 2));
  }

  function clearMarks() {
    const app = LG.app;
    const n = markedCount();
    if (!n || !window.confirm('Remove the star from all ' + n + ' marked items?')) return;
    app.setState(LG.play.clearStars(app.state, app.ctx.items.map((it) => it.id)));
    app.refresh();
  }

  function pinnedCount() {
    const app = LG.app;
    return LG.play.pinnedIds(app.ctx.items.map((it) => it.id), app.state.progress).length;
  }

  // One click from Home, no confirm: pins are cheap to set again and stars stay.
  function clearPins() {
    const app = LG.app;
    const ids = LG.play.pinnedIds(app.ctx.items.map((it) => it.id), app.state.progress);
    app.setState(LG.play.clearPins(app.state, ids));
    app.refresh();
    app.banner('Cleared pins on ' + ids.length + (ids.length === 1 ? ' sentence.' : ' sentences.'), 'info');
  }

  function markedButtons() {
    const n = markedCount();
    return [
      h('button', { class: 'btn btn-small export-marked', type: 'button', disabled: n === 0, onclick: exportMarked }, 'Export marked (' + n + ')'),
      h('button', { class: 'btn btn-small manage-marked', type: 'button', disabled: n === 0, onclick: () => LG.app.go('marked') }, 'Manage marked (' + n + ')'),
      h('button', { class: 'btn btn-small clear-marks', type: 'button', disabled: n === 0, onclick: clearMarks }, 'Clear all marks'),
    ];
  }

  function statsRow() {
    const app = LG.app;
    const st = app.state;
    const lv = LG.rewards.levelInfo(st.xp);
    const allIds = app.ctx.items.map((it) => it.id);
    const revenge = LG.schedule.revengeIds(allIds, st.progress).length;
    const marked = LG.play.markedIds(allIds, st.progress).length;
    return h('div', { class: 'stats card' },
      h('div', { class: 'stat-level' },
        h('strong', null, 'Level ' + lv.level),
        h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(lv.progress * 100), 'aria-label': 'XP to next level' },
          h('span', { style: 'width:' + (lv.progress * 100).toFixed(1) + '%' })),
        h('span', { class: 'muted small' }, st.xp + ' / ' + lv.nextXp + ' XP')),
      h('span', null, 'Streak ' + st.streak.current, h('span', { class: 'muted' }, ' (best ' + st.streak.best + ')')),
      h('span', null, 'Revenge ' + revenge),
      h('span', null, 'Marked ' + marked));
  }

  function dailyCard() {
    const app = LG.app;
    const d = app.state.daily;
    const done = d.date === LG.dates.todayISO() && d.done;
    return h('div', { class: 'card spread' },
      h('div', null, h('h2', { style: 'margin:0' }, "Today's word"),
        h('span', { class: 'muted small' }, done ? (d.won ? 'Solved today.' : 'Played today.') : 'Guess the word of the day in six tries.')),
      done ? h('span', { class: 'pill pill-ok' }, 'Done')
        : h('button', { class: 'btn btn-primary', type: 'button', onclick: () => app.go('daily') }, "Play today's word"));
  }

  function studyResume() {
    const app = LG.app;
    const set = app.state.studySet;
    if (!set) return null;
    const label = set.by === 'date' ? LG.dates.formatDate(set.value) : set.value;
    return h('div', { class: 'card spread' },
      h('span', null, 'Resume study set: ' + label + ' (' + LG.app.TITLES[set.game] + ') — ' + set.done.length + '/' + set.total),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn btn-primary', type: 'button', onclick: () => app.go(set.game, { ids: set.queue.slice(), mode: 'study' }) }, 'Resume'),
        h('button', { class: 'btn', type: 'button', onclick: () => {
          if (!window.confirm('Discard this study set?')) return;
          app.setState(Object.assign({}, app.state, { studySet: null }));
          app.refresh();
        } }, 'Discard')));
  }

  function radio(name, value, label, checked, onchange) {
    return h('label', { class: 'choice' },
      h('input', { type: 'radio', name, value, checked, onchange }), label);
  }

  function playCard() {
    const card = h('div', { class: 'card' });
    const render = () => {
      const app = LG.app;
      const opts = LG.words.groupOptions(app.ctx.items);
      const list = ui.by === 'category'
        ? opts.categories.map((c) => [c.name, c.name + ' (' + c.count + ')'])
        : opts.dates.map((d) => [d.date, LG.dates.formatDate(d.date) + ' (' + d.count + ')']);
      if (ui.mode === 'study' && !list.some(([v]) => v === ui.value)) ui.value = list.length ? list[0][0] : '';
      const msgBox = h('p', { class: 'error-text', role: 'status' });
      const pool = ui.mode === 'study' ? studyItems() : filteredItems();
      const focusN = focusAvailable() ? focusIds(pool).length : 0;
      if (focusAvailable() && focusN === 0) ui.focus = false;
      const focusOn = focusAvailable() && ui.focus;
      const setMode = (m) => () => { ui.mode = m; ui.aspectOpen = false; render(); };

      const studyControls = ui.mode !== 'study' ? null : h('div', { class: 'row', style: 'margin-top:8px' },
        h('select', { 'aria-label': 'Study set by', onchange: (e) => { ui.by = e.target.value; ui.value = ''; render(); } },
          h('option', { value: 'category', selected: ui.by === 'category' }, 'Category'),
          h('option', { value: 'date', selected: ui.by === 'date' }, 'Date')),
        ui.by === 'category'
          ? (list.length
            ? LG.catpicker.single({ options: opts.categories, value: ui.value, lang: app.ctx.langTarget, onchange: (name) => { ui.value = name; render(); } })
            : h('span', { class: 'muted small' }, 'No categories in this file.'))
          : (list.length
            ? h('select', { 'aria-label': 'Date', onchange: (e) => { ui.value = e.target.value; render(); } },
              list.map(([v, text]) => h('option', { value: v, selected: v === ui.value }, text)))
            : h('span', { class: 'muted small' }, 'No dated items in this file.')),
        h('span', { class: 'muted small' }, 'Filters are ignored for study sets.'));

      const revengeIdsFor = (g) => LG.schedule.revengeIds(LG.play.eligibleIds(pool, g, app.ctx.langTarget, app.ctx.mcIds), app.state.progress);
      const revengeTotal = ui.mode === 'revenge'
        ? LG.schedule.revengeIds(pool.map((it) => it.id), app.state.progress).length : 0;
      const pinnedTotal = ui.mode === 'pinned'
        ? LG.play.pinnedIds(pool.map((it) => it.id), app.state.progress).length : 0;
      const markedTotal = ui.mode === 'marked'
        ? LG.play.markedIds(pool.map((it) => it.id), app.state.progress).length : 0;
      const modeNote = {
        review: 'Review: every word that matches your filters — due words first, shuffled.',
        revenge: 'Revenge pile: words you answered wrong — ' + revengeTotal + ' right now. Answer them right to clear them.',
        marked: 'Marked words: items you starred — ' + markedTotal + ' right now.',
        pinned: 'Pinned words: sentences with words you pinned in Flashcards, drilled in Cloze — ' + pinnedTotal + ' right now. Practice only.',
        study: 'Study set: every word in one category or date, until you get each one right.',
      }[ui.mode];
      const revengeEmpty = ui.mode === 'revenge' && app.GAMES.every((g) => revengeIdsFor(g).length === 0);

      const markedEmpty = ui.mode === 'marked' && markedTotal === 0;
      const pinnedEmpty = ui.mode === 'pinned' && pinnedTotal === 0;

      const studyLine = ui.mode === 'study' && ui.value
        ? h('p', { class: 'study-line' },
          h('strong', null, 'Studying: ' + (ui.by === 'date' ? LG.dates.formatDate(ui.value) : ui.value)),
          ' (' + pool.length + (pool.length === 1 ? ' word' : ' words') + ')')
        : null;

      const games = revengeEmpty || markedEmpty || pinnedEmpty
        ? h('div', { class: 'empty-pile' },
          h('p', { class: 'muted' }, revengeEmpty
            ? 'Your revenge pile is empty. Words you miss in any game land here.'
            : pinnedEmpty && pinnedCount() > 0 ? 'No pinned sentences match the filters.'
              : pinnedEmpty ? 'No pinned words yet. Right-click a word in Flashcards and choose Pin for Cloze.'
                : 'No marked words yet. Star items with ☆ in any game.'),
          h('button', { class: 'btn btn-small', type: 'button', onclick: setMode('review') }, 'Switch to Review'))
        : h('div', { class: 'grid games' }, app.GAMES.map((g) => {
          const info = GAME_INFO[g];
          const a = availability(g, pool);
          if (g === 'cloze' && focusOn) {
            const n = focusIds(pool).length;
            return h('button', { class: 'btn game', type: 'button', disabled: n === 0, onclick: () => start(g, msgBox) },
              h('strong', null, info.name),
              h('span', { class: 'muted' }, 'Only the sentences you missed.'),
              h('span', { class: 'game-reason' }, n === 0 ? 'No missed words yet' : n + (n === 1 ? ' sentence' : ' sentences')),
              n === 0 ? null : h('span', { class: 'btn-like' }, 'Start ' + info.name));
          }
          const count = ui.mode === 'revenge' ? a.ids.length + ' in revenge pile'
            : ui.mode === 'marked' ? a.ids.length + ' marked' : ui.mode === 'pinned' ? a.ids.length + ' pinned' : a.ids.length + ' ' + info.unit[a.ids.length === 1 ? 0 : 1];
          const desc = g === 'cloze' && app.state.settings.direction === 't2s' && ui.mode !== 'pinned'
            ? 'Type the missing translation word.' : info.desc;
          return h('button', { class: 'btn game', type: 'button', disabled: !!a.reason, onclick: () => start(g, msgBox) },
            h('strong', null, info.name),
            h('span', { class: 'muted' }, desc),
            h('span', { class: 'game-reason' }, a.reason || count),
            a.reason ? null : h('span', { class: 'btn-like' }, 'Start ' + info.name));
        }).concat([aspectTile(pool)], ui.aspectOpen ? [aspectChoices(pool)] : [], [verbsTile(), rootTile(), translateTile()]));

      LG.dom.clear(card).append(
        h('div', { class: 'spread' }, h('h2', { style: 'margin:0' }, 'Play'),
          h('div', { class: 'row' }, askToggle(), directionToggle())),
        focusAvailable() ? clozeOptions(focusN, render) : '', // native append prints null as text
        h('fieldset', { class: 'mode-fieldset' },
          h('legend', { class: 'small' }, 'Mode'),
          h('div', { class: 'row' },
            radio('mode', 'review', 'Review', ui.mode === 'review', setMode('review')),
            radio('mode', 'revenge', 'Revenge pile', ui.mode === 'revenge', setMode('revenge')),
            radio('mode', 'study', 'Study set', ui.mode === 'study', setMode('study')),
            radio('mode', 'marked', 'Marked words', ui.mode === 'marked', setMode('marked')),
            radio('mode', 'pinned', 'Pinned words', ui.mode === 'pinned', setMode('pinned'))),
          h('p', { class: 'muted small mode-note' }, modeNote),
          ui.mode === 'marked' ? h('div', { class: 'btn-row marked-actions' }, markedButtons()) : null,
          ui.mode === 'pinned' ? h('div', { class: 'btn-row marked-actions' },
            h('button', { class: 'btn btn-small manage-pinned', type: 'button', disabled: pinnedCount() === 0, onclick: () => LG.app.go('pinned') }, 'Manage pinned (' + pinnedCount() + ')'),
            h('button', { class: 'btn btn-small clear-pins', type: 'button', disabled: pinnedCount() === 0, onclick: clearPins }, 'Clear all pins')) : null,
          studyControls),
        studyLine || '', games, msgBox);
    };
    card.refresh = render;
    render();
    return card;
  }

  function aspectTile(pool) {
    const a = aspectAvailability(pool);
    return h('button', { class: 'btn game game-wide', type: 'button', disabled: !!a.reason, 'aria-expanded': String(ui.aspectOpen),
      onclick: () => { ui.aspectOpen = !ui.aspectOpen; LG.app.refresh(); } },
      h('strong', null, 'Aspect pairs'),
      h('span', { class: 'muted' }, 'Type the other aspect of a verb.'),
      h('span', { class: 'game-reason' }, a.reason || a.ids.length + (a.ids.length === 1 ? ' pair' : ' pairs')),
      a.reason ? null : h('span', { class: 'btn-like' }, 'Choose direction'));
  }

  function verbsTile() {
    return h('a', { class: 'btn game game-wide', href: '?screen=verbs', target: '_blank', rel: 'noopener' },
      h('strong', null, 'Verb forms'),
      h('span', { class: 'muted' }, 'Look up a verb, learn the rules'),
      h('span', { class: 'btn-like' }, 'Open Verb forms'));
  }

  function rootTile() {
    return h('a', { class: 'btn game game-wide', href: '?screen=root', target: '_blank', rel: 'noopener' },
      h('strong', null, 'Find root'),
      h('span', { class: 'muted' }, 'Any word form to its dictionary form'),
      h('span', { class: 'btn-like' }, 'Open Find root'));
  }

  function translateTile() {
    return h('a', { class: 'btn game game-wide', href: '?screen=translate', target: '_blank', rel: 'noopener' },
      h('strong', null, 'Translate'),
      h('span', { class: 'muted' }, 'Polish, English, Turkish'),
      h('span', { class: 'btn-like' }, 'Open Translate'));
  }

  function aspectChoices(pool) {
    const { ids } = aspectAvailability(pool);
    const go = (dir) => () => startAspect(ids, dir);
    return h('div', { class: 'aspect-choices', role: 'group', 'aria-label': 'Aspect pairs direction' },
      h('button', { class: 'btn', type: 'button', onclick: go('impf-pf') }, 'impf. \u2192 pf.'),
      h('button', { class: 'btn', type: 'button', onclick: go('pf-impf') }, 'pf. \u2192 impf.'),
      h('button', { class: 'btn', type: 'button', onclick: go('random') }, 'Random'),
      h('button', { class: 'btn', type: 'button', onclick: go('random-guess') }, 'Random + guess aspect'));
  }

  function askToggle() {
    const app = LG.app;
    const ask = app.state.settings.ask;
    const btn = (value, label) => h('button', { class: 'btn', type: 'button', 'aria-pressed': String(ask === value),
      onclick: () => { app.setSettings({ ask: value }); app.refresh(); } }, label);
    return h('div', { class: 'ask-toggle row' }, h('span', { class: 'small muted' }, 'Ask for:'),
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'Ask for (Cloze and Multiple Choice)' },
        btn('word', 'One word'), btn('whole', 'Whole expression')));
  }

  // One fold for the two Cloze controls; its closed line always shows the current choices. Open state is session-only.
  function clozeOptions(n, render) {
    const on = ui.focus && n > 0;
    const state = 'Retry as ' + (ui.retry === 'gaps' ? 'missed words' : 'full sentence') + (on ? ' \u00b7 Missed words only (' + n + ')' : '');
    const box = LG.dom.fold(h('span', null, 'Cloze options', h('span', { class: 'small muted fold-state' }, state)),
      h('div', { class: 'row' }, retryToggle(render), focusToggle(n, render)), { open: ui.clozeOpen, className: 'cloze-options' });
    box.addEventListener('toggle', () => { ui.clozeOpen = box.open; });
    return box;
  }

  function retryToggle(render) {
    const btn = (value, label) => h('button', { class: 'btn', type: 'button', 'aria-pressed': String(ui.retry === value),
      onclick: () => { ui.retry = value; render(); } }, label);
    return h('div', { class: 'ask-toggle row retry-toggle' }, h('span', { class: 'small muted' }, 'Retry misses as:'),
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'Retry misses as (Cloze)' },
        btn('gaps', 'Missed words'), btn('whole', 'Full sentence')));
  }

  function focusToggle(n, render) {
    return h('button', { class: 'btn focus-toggle', type: 'button', 'aria-pressed': String(ui.focus && n > 0), disabled: n === 0,
      title: n === 0 ? 'No missed words yet' : 'Cloze on the sentences you missed',
      onclick: () => { ui.focus = !ui.focus; render(); } }, 'Missed words only (' + n + ')');
  }

  function directionToggle() {
    const app = LG.app;
    const dir = app.state.settings.direction;
    const btn = (value, label) => h('button', { class: 'btn', type: 'button', 'aria-pressed': String(dir === value),
      onclick: () => { app.setSettings({ direction: value }); app.refresh(); } }, label);
    return h('div', { class: 'segmented', role: 'group', 'aria-label': 'Direction (Cloze, Multiple Choice, Pair Match and Flashcards)' },
      btn('s2t', 'Source → Target'), btn('t2s', 'Target → Source'));
  }

  // Filters: header with Reset all, chips for the active filters (each removable), and the editing panel.
  // Picking a date or category repaints only the header and chips (so search text and focus stay); Reset all and a chip's ✕
  // redraw the card, because the date inputs and category list must show the cleared values.
  function filtersCard(onchange) {
    const app = LG.app;
    const wrap = h('div', null);
    let open = null;

    function draw() {
      const f = app.filters;
      if (open === null) open = LG.words.activeFilters(f).length > 0;
      let picker = null; // the category list; follows the date range (see paint)
      const count = h('span', { class: 'muted small' });
      const chips = h('div', { class: 'filter-chips' });
      const reset = h('button', { class: 'btn btn-small reset-filters', type: 'button', onclick: () => {
        app.resetFilters();
        draw();
        onchange();
      } }, 'Reset all');

      const label = (e) => (e.key === 'dateFrom' ? 'From ' + LG.dates.formatDate(e.value) : e.key === 'dateTo' ? 'To ' + LG.dates.formatDate(e.value) : e.value);
      const paint = () => {
        const act = LG.words.activeFilters(app.filters);
        count.textContent = act.length ? '(' + act.length + ' active)' : '';
        reset.hidden = act.length === 0;
        chips.hidden = act.length === 0;
        if (picker) picker.setOptions(LG.words.categoryOptions(app.ctx.items, app.filters));
        LG.dom.clear(chips).append(...act.map((e) => h('span', { class: 'chip' }, h('span', { class: 'chip-text' }, label(e)),
          h('button', { type: 'button', class: 'chip-x', 'aria-label': 'Remove ' + label(e), onclick: () => {
            Object.assign(app.filters, LG.words.withoutFilter(app.filters, e));
            draw();
            onchange();
          } }, '\u2715'))));
      };

      const dateField = (key, text) => {
        const input = h('input', { type: 'date', value: f[key] });
        const clear = h('button', { class: 'btn btn-link field-clear small', type: 'button', 'aria-label': 'Clear ' + text.toLowerCase() }, 'Clear');
        clear.hidden = !f[key];
        input.addEventListener('change', () => {
          if (key === 'dateFrom') {
            // End always takes the Start day, so its calendar opens on that month and year.
            Object.assign(f, LG.words.withDateFrom(f, input.value));
            fields.dateTo.input.value = f.dateTo;
            fields.dateTo.clear.hidden = !f.dateTo;
          } else f[key] = input.value;
          clear.hidden = !input.value;
          paint();
          onchange();
        });
        clear.addEventListener('click', () => { input.value = ''; f[key] = ''; clear.hidden = true; paint(); onchange(); });
        fields[key] = { input, clear };
        return h('label', { class: 'field' }, h('span', null, text), h('div', { class: 'field-line' }, input, clear));
      };
      const fields = {};

      const body = !open ? null : h('div', { class: 'stack filters-body' },
        h('div', { class: 'row' }, dateField('dateFrom', 'Date from'), dateField('dateTo', 'Date to')),
        h('fieldset', null, h('legend', { class: 'small' }, 'Categories'),
          (picker = LG.catpicker.multi({ options: LG.words.categoryOptions(app.ctx.items, f), selected: f.categories, lang: app.ctx.langTarget,
            onchange: (sel) => { f.categories = sel; paint(); onchange(); } }))));

      paint();
      LG.dom.clear(wrap).append(h('div', { class: 'card' },
        h('div', { class: 'spread filters-head' },
          h('button', { class: 'btn btn-link filters-toggle', type: 'button', 'aria-expanded': String(open), onclick: () => { open = !open; draw(); } },
            h('strong', null, 'Filters'), ' ' + (open ? '\u25be' : '\u25b8')),
          h('div', { class: 'row' }, count, reset)),
        chips, body));
    }
    draw();
    return wrap;
  }

  function footer() {
    const app = LG.app;
    return h('div', { class: 'card stack' },
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', type: 'button', onclick: () => app.go('map') }, 'Category Map'),
        h('button', { class: 'btn', type: 'button', onclick: () => app.go('leitner') }, 'Leitner boxes'),
        h('button', { class: 'btn export-day', type: 'button', disabled: LG.dayexport.datesIn(app.ctx.items).length === 0, onclick: () => app.go('exportday') }, 'Export a day'),
        h('button', { class: 'btn pick-words', type: 'button', onclick: () => app.go('picker') }, 'Pick words'),
        h('button', { class: 'btn ask-claude', type: 'button', onclick: () => app.go('askclaude') }, 'Ask Claude'),
        h('button', { class: 'btn', type: 'button', onclick: () => app.go('settings') }, 'Settings'),
        h('button', { class: 'btn', type: 'button', onclick: () => app.go('load') }, 'Load new file')),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn btn-small', type: 'button', onclick: () => { app.exportNow(); app.refresh(); } }, 'Export progress'),
        h('button', { class: 'btn btn-small', type: 'button', onclick: async () => { if (await app.importFromFile()) app.refresh(); } }, 'Import progress'),
        h('span', { class: 'muted small' }, 'Last exported: ' + app.lastExportText())));
  }

  LG.screens.home = {
    render(root) {
      const app = LG.app;
      const play = playCard();
      root.append(h('div', { class: 'screen' },
        h('div', { class: 'topbar' }, h('h1', null, 'Language Game'),
          h('div', { class: 'row' },
            h('span', { class: 'muted small file-info' }, app.dataset.fileName + ' · ' + app.ctx.items.length + ' items'),
            app.dataset.fileName === 'Sample data' ? null
              : h('button', { class: 'btn btn-small refresh-file', type: 'button', onclick: () => app.refreshFile({ inGame: false }) }, '↻ Refresh file'))),
        statsRow(), dailyCard(), studyResume(), play, filtersCard(() => { app.saveFilters(); ui.aspectOpen = false; play.refresh(); }), footer()));
    },
  };
})(globalThis.LG = globalThis.LG || {});
