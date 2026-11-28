(function (LG) {
  const { h, clear } = LG.dom;

  // Letter changes: a cheat sheet (one collapsed box per change, examples built from the real data) and a drill.
  // Expected answers always come from LG.morph.forms, never from typed text.

  function formsOf(index, word) {
    const e = LG.verbs.entry(index, word);
    return e ? LG.morph.forms(index.data, e) : null;
  }

  // Present 'ja' form split: unchanged start, underlined changed letters (up to the last two letters, the ending).
  function jaForm(form, word) {
    const base = word.slice(0, -2);
    let i = 0;
    while (i < form.length && i < base.length && form[i] === base[i]) i++;
    const endLen = form.endsWith('ę') || form.endsWith('ą') ? 1 : 0;
    const mid = form.slice(i, form.length - endLen);
    return h('span', { lang: 'pl' }, form.slice(0, i), mid ? h('span', { class: 'vchg' }, mid) : '', endLen ? h('span', { class: 'vend' }, form.slice(form.length - 1)) : '');
  }

  function exampleLine(index, change) {
    const words = change.examples.split(', ').map((s) => s.split(' → ')[0]);
    const bits = [];
    for (const w of words) {
      const f = formsOf(index, w);
      if (!f || !f.present) continue;
      bits.push(h('div', { class: 'small' }, h('strong', { lang: 'pl' }, w), ' → ', jaForm(f.present[0], w)));
    }
    return bits.length ? bits : h('p', { class: 'muted small' }, 'No example verb found in the data.');
  }

  function sheet(index) {
    return h('div', { class: 'stack' }, LG.rules.LETTER_CHANGES.map((c) =>
      LG.dom.fold(
        h('div', { class: 'stack', style: 'min-width:0' },
          h('div', { class: 'vbig sm', lang: 'pl' }, c.change),
          h('div', { class: 'muted small' }, 'verbs ending in ', h('span', { lang: 'pl' }, c.endsIn))),
        h('div', { class: 'stack' },
          h('p', { class: 'small', style: 'margin:0' }, 'The letters ', h('strong', { lang: 'pl' }, c.change), ' change before the ending of the ja form (and often the oni form).'),
          exampleLine(index, c)),
        { className: 'rule-card' })));
  }

  // Drill items: [{ word, expected, change }], expected from the data; a verb missing from the data is skipped.
  function drillItems(index) {
    const out = [];
    for (const [word, , change] of LG.rules.DRILL) {
      const f = formsOf(index, word);
      if (f && f.present && f.present[0]) out.push({ word, expected: f.present[0], change });
    }
    return out;
  }

  const VERDICT = { correct: ['fb-ok', 'Correct'], almost: ['fb-almost', 'Almost: check the Polish letters'], wrong: ['fb-bad', 'Not quite'] };

  function drill(index) {
    const items = drillItems(index);
    const box = h('div', { class: 'stack' });
    if (!items.length) { box.append(h('p', { class: 'muted small' }, 'No drill verbs found in the data.')); return box; }
    let round = [];
    const summary = h('p', { class: 'small', style: 'margin:0' });
    const rows = h('div', { class: 'stack' });
    const check = h('button', { class: 'btn btn-primary', type: 'button' }, 'Check');
    const again = h('button', { class: 'btn', type: 'button' }, 'New round');
    const fresh = () => {
      round = LG.rng.shuffle(items).map((it) => {
        const input = h('input', { type: 'text', class: 'cloze-input', lang: 'pl', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'ja form of ' + it.word });
        const fb = h('div', { class: 'small', style: 'margin-top:4px' });
        return { it, input, fb, row: h('div', null, h('div', null, h('strong', { lang: 'pl' }, it.word), h('span', { class: 'muted small' }, '  ja (I)')), input, fb) };
      });
      clear(rows).append(...round.map((r) => r.row));
      summary.textContent = 'Type the ja form of each verb, then press Check.';
    };
    check.onclick = () => {
      const n = { correct: 0, almost: 0, wrong: 0 };
      for (const r of round) {
        const res = LG.conj.grade(r.input.value, r.it.expected);
        n[res]++;
        const [cls, text] = VERDICT[res];
        r.row.className = 'rule-card ' + cls;
        r.row.style.padding = '8px 12px';
        clear(r.fb).append(text + ': ', h('strong', { lang: 'pl' }, r.it.expected), ' (', h('span', { lang: 'pl' }, r.it.change), ')');
      }
      summary.textContent = n.correct + ' of ' + round.length + ' correct' + (n.almost ? ', ' + n.almost + ' almost' : '') + '.';
    };
    again.onclick = fresh;
    fresh();
    box.append(summary, rows, h('div', { class: 'btn-row' }, check, again));
    return box;
  }

  function render(host) {
    const index = LG.screens.verbs.loadedIndex();
    if (!index) { host.append(h('p', { class: 'muted' }, 'Loading verbs…')); return; }
    host.append(h('div', { class: 'stack' },
      h('p', { class: 'muted small' }, 'Some verbs change a letter in the base before the present endings. These are the common changes.'),
      sheet(index),
      LG.dom.fold('Drill', drill(index), { className: 'rule-card' })));
  }

  LG.screens.verbletters = { render, drillItems };
})(globalThis.LG = globalThis.LG || {});
