(function (LG) {
  const { h } = LG.dom;

  // Manage pinned: every sentence with pinned words (Flashcards / Cloze pins). Clearing removes the pin only; the star stays.
  LG.screens.pinned = {
    render(root) {
      const app = LG.app;
      const chosen = new Set();

      const draw = () => {
        const all = new Set(LG.play.pinnedIds(app.ctx.items.map((it) => it.id), app.state.progress));
        const items = app.ctx.items.filter((it) => all.has(it.id));
        // Keep only selections that are still pinned (a list that shrank must not carry stale ids).
        for (const id of [...chosen]) if (!all.has(id)) chosen.delete(id);
        const clearIds = (ids) => {
          app.setState(LG.play.clearPins(app.state, ids));
          chosen.clear();
          draw();
          app.banner('Cleared pins on ' + ids.length + (ids.length === 1 ? ' sentence.' : ' sentences.'), 'info');
        };
        const clearSel = h('button', { class: 'btn btn-primary clear-selected', type: 'button', disabled: chosen.size === 0,
          onclick: () => clearIds([...chosen]) }, 'Clear selected (' + chosen.size + ')');
        const rows = items.map((it) => h('label', { class: 'mm-row' },
          h('input', { type: 'checkbox', checked: chosen.has(it.id), onchange: (e) => {
            if (e.target.checked) chosen.add(it.id); else chosen.delete(it.id);
            clearSel.disabled = chosen.size === 0;
            clearSel.textContent = 'Clear selected (' + chosen.size + ')';
          } }),
          h('span', { class: 'mm-text' }, h('span', { lang: app.ctx.langTarget }, it.target),
            h('span', { class: 'muted small' }, 'Pinned: ', h('strong', { lang: app.ctx.langTarget }, LG.words.pinWords(app.state.progress[it.id].pin).join(' \u2026 '))))));
        const setAll = (on) => () => {
          chosen.clear();
          if (on) items.forEach((it) => chosen.add(it.id));
          draw();
        };
        LG.dom.clear(root).append(h('div', { class: 'screen' },
          h('div', { class: 'topbar' }, h('h1', null, 'Pinned words (' + items.length + ')'),
            h('button', { class: 'btn', type: 'button', onclick: () => app.go('home') }, 'Back')),
          items.length
            ? h('div', { class: 'card' },
              h('div', { class: 'mm-toolbar' },
                h('div', { class: 'btn-row' },
                  h('button', { class: 'btn btn-small', type: 'button', onclick: setAll(true) }, 'Select all'),
                  h('button', { class: 'btn btn-small', type: 'button', onclick: setAll(false) }, 'Select none'),
                  h('button', { class: 'btn btn-small clear-all', type: 'button', onclick: () => clearIds(items.map((it) => it.id)) }, 'Clear all')),
                clearSel),
              rows)
            : h('div', { class: 'card' }, h('p', { class: 'muted' }, 'No pinned words.'))));
      };
      draw();
    },
  };
})(globalThis.LG = globalThis.LG || {});
