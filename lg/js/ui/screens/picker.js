(function (LG) {
  const { h } = LG.dom;
  const NAMES = { cloze: 'Cloze', mc: 'Multiple Choice', match: 'Pair Match', flashcards: 'Flashcards' };

  // Pick rows of the loaded file (the ones that pass the Home filter), then export them as quiz JSON or practise
  // exactly those words. The picked set lives in memory (app.picked); it is not marks and not saved.
  LG.screens.picker = {
    render(root) {
      const app = LG.app;
      const lang = app.ctx.langTarget;
      const f = app.filters;
      const filtered = LG.words.filterItems(app.ctx.items, { dateFrom: f.dateFrom || null, dateTo: f.dateTo || null, categories: f.categories });
      const filteredIds = new Set(filtered.map((it) => it.id));
      let query = '';
      let visible = filtered;

      const count = h('p', { class: 'muted small picker-count', role: 'status' });
      const list = h('div', { class: 'picker-list' });
      const reasons = h('p', { class: 'muted small picker-reasons', role: 'status' });
      const exportBtn = h('button', { class: 'btn btn-primary export-picked', type: 'button' });
      const studyBtns = app.GAMES.map((g) => h('button', { class: 'btn btn-small', type: 'button', onclick: () => app.go(g, { ids: app.roundIds(g, 'picked'), mode: 'picked' }) }, NAMES[g]));

      const paintStatus = () => {
        const n = app.picked.size;
        let outside = 0;
        for (const id of app.picked) if (!filteredIds.has(id)) outside++;
        count.textContent = n + ' picked' + (outside ? ' (' + outside + ' not in the current filter)' : '') + ' · ' + visible.length + ' shown';
        exportBtn.textContent = 'Export picked as JSON (' + n + ')';
        exportBtn.disabled = n === 0;
        const why = [];
        app.GAMES.forEach((g, i) => {
          const r = LG.picked.gameIds(app.ctx.items, app.picked, g, lang, app.ctx.mcIds);
          studyBtns[i].disabled = !!r.reason;
          studyBtns[i].title = r.reason || r.ids.length + ' words';
          if (r.reason && n > 0) why.push(NAMES[g] + ': ' + r.reason.charAt(0).toLowerCase() + r.reason.slice(1) + '.');
        });
        // Visible text (a button title never shows on touch screens). With nothing picked, one line covers every game.
        reasons.textContent = n === 0 ? 'Pick some words first.' : why.join(' ');
      };

      const meta = (it) => [it.date ? LG.dates.formatDate(it.date) : '', it.categories.join(', ')].filter(Boolean).join(' · ');

      const drawList = () => {
        visible = LG.picked.search(filtered, query, lang);
        LG.dom.clear(list);
        if (!visible.length) list.append(h('p', { class: 'muted' }, 'No words match.'));
        for (const it of visible) {
          const m = meta(it);
          list.append(h('label', { class: 'mm-row' },
            h('input', { type: 'checkbox', checked: app.picked.has(it.id), onchange: (e) => {
              app.picked = LG.picked.toggle(app.picked, it.id);
              e.target.checked = app.picked.has(it.id);
              paintStatus();
            } }),
            h('span', { class: 'mm-text' }, h('span', { lang }, it.target), h('span', { class: 'muted small' }, it.source + (m ? ' · ' + m : '')))));
        }
        paintStatus();
      };

      const setShown = (on) => () => { app.picked = LG.picked.setAll(app.picked, visible.map((it) => it.id), on); drawList(); };
      exportBtn.addEventListener('click', () => {
        const quiz = LG.picked.quiz(app.ctx.items, app.picked, lang, Math.random);
        LG.dom.download(LG.picked.fileName(app.dataset.fileName, LG.dates.todayISO()), JSON.stringify(quiz, null, 2));
      });

      const label = (e) => (e.key === 'dateFrom' ? 'From ' + LG.dates.formatDate(e.value) : e.key === 'dateTo' ? 'To ' + LG.dates.formatDate(e.value) : e.value);
      const act = LG.words.activeFilters(f);
      const search = h('input', { type: 'search', class: 'picker-search', placeholder: 'Search words', 'aria-label': 'Search words', oninput: (e) => { query = e.target.value; drawList(); } });

      LG.dom.clear(root).append(h('div', { class: 'screen' },
        h('div', { class: 'topbar' }, h('h1', null, 'Pick words'),
          h('button', { class: 'btn', type: 'button', onclick: () => app.go('home') }, 'Back')),
        h('div', { class: 'card stack' },
          h('div', { class: 'row' },
            h('span', { class: 'muted small' }, act.length ? 'Home filter:' : 'No Home filter: every word.'),
            ...act.map((e) => h('span', { class: 'chip' }, h('span', { class: 'chip-text' }, label(e)))),
            act.length ? h('span', { class: 'muted small' }, 'Change it on Home.') : null),
          h('div', { class: 'mm-toolbar' },
            search,
            h('div', { class: 'btn-row' },
              h('button', { class: 'btn btn-small', type: 'button', onclick: setShown(true) }, 'Select all shown'),
              h('button', { class: 'btn btn-small', type: 'button', onclick: setShown(false) }, 'Select none'),
              h('button', { class: 'btn btn-small', type: 'button', onclick: () => { app.picked = new Set(); drawList(); } }, 'Clear'))),
          count,
          h('div', { class: 'btn-row' }, exportBtn),
          h('div', null, h('p', { class: 'muted small' }, 'Study these (practice only, nothing is counted):'), h('div', { class: 'btn-row' }, studyBtns), reasons)),
        h('div', { class: 'card' }, list)));
      drawList();
    },
  };
})(globalThis.LG = globalThis.LG || {});
