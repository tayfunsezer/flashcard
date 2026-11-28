(function (LG) {
  const { h, clear } = LG.dom;

  // Past tense: one rule box, verb chips with a table (changed letters underlined), where the rule bends, a quiz.
  const CHIPS = ['czytać', 'robić', 'malować', 'pisać', 'widzieć', 'ciągnąć'];
  const TAILS = { m: ['łem', 'łeś', 'ł', 'liśmy', 'liście', 'li'], f: ['łam', 'łaś', 'ła', 'łyśmy', 'łyście', 'ły'] };
  const RULE = 'Past: take the infinitive, drop -ć and add -ł- and a personal ending (czytać → czyta-ł-em). Feminine takes -ła-. Plural: -li- if the group has at least one man, -ły- for all others. A few verbs change the base (see below).';
  const RULE_TR = 'Geçmiş zaman: mastardan -ć atılır, -ł- ve kişi eki eklenir (czytać → czytałem). Dişil -ła- alır. Çoğulda içinde en az bir erkek olan grup -li-, diğerleri -ły- alır. Bazı fiillerin kökü değişir.';

  function formsOf(index, word) {
    const e = LG.verbs.entry(index, word);
    return e ? LG.morph.forms(index.data, e) : null;
  }

  // One cell: base + -ł- ending; letters of the base that differ from the infinitive's base are underlined.
  function cell(form, tail, word) {
    if (!form) return h('td', null, '');
    if (!form.endsWith(tail)) return h('td', { lang: 'pl' }, form);
    const base = form.slice(0, form.length - tail.length);
    const inf = word.slice(0, -1);
    let i = 0;
    while (i < base.length && i < inf.length && base[i] === inf[i]) i++;
    return h('td', { lang: 'pl' }, h('span', { class: 'vstem' }, base.slice(0, i), base.length > i ? h('span', { class: 'vchg' }, base.slice(i)) : ''), h('span', { class: 'vend' }, tail));
  }

  function table(past, word) {
    const rows = LG.conj.pastRows(past);
    return h('div', { class: 'vscroll' }, h('table', { class: 'vtable' },
      h('thead', null, h('tr', null, h('th', null, ''), h('th', null, 'masculine'), h('th', null, 'feminine'))),
      h('tbody', null, rows.map((r, i) => h('tr', null, h('th', null, r.who), cell(r.m, TAILS.m[i], word), cell(r.f, TAILS.f[i], word))))));
  }

  // Forms of a verb that differ from what LG.rules.pastPredicted gives (the rule the evidence counts use).
  function deviations(past, word) {
    const want = LG.rules.pastPredicted(word, null);
    return past.filter((f, i) => f !== want[i]);
  }

  function formsLine(index, word, slots) {
    const f = formsOf(index, word);
    return f && f.past ? slots.map((i) => f.past[i]).join(', ') : null;
  }

  function bendList(index) {
    const items = [];
    const nq = formsLine(index, 'ciągnąć', [4, 5, 11]);
    if (nq) items.push(h('li', null, h('strong', { lang: 'pl' }, '-nąć'), ': the masculine singular keeps ą, the feminine and the plural take ę: ', h('span', { lang: 'pl' }, nq)));
    const ec = formsLine(index, 'widzieć', [4, 5, 11, 12]);
    if (ec) items.push(h('li', null, h('strong', { lang: 'pl' }, '-eć'), ': a for most forms, but e for men in the plural: ', h('span', { lang: 'pl' }, ec)));
    const odd = [];
    for (const w of ['iść', 'jechać', 'wziąć', 'móc', 'jeść', 'rosnąć']) {
      const f = formsOf(index, w);
      if (f && f.past && f.past.length === 13 && deviations(f.past, w).length) odd.push(h('li', null, h('strong', { lang: 'pl' }, w), ': ', h('span', { lang: 'pl' }, [4, 5, 11].map((i) => f.past[i]).join(', ')), ' (the base changes: learn it whole)'));
    }
    return items.concat(odd).length ? h('ul', { style: 'margin:0;padding-left:20px' }, items.concat(odd)) : h('p', { class: 'muted small' }, 'No example found in the data.');
  }

  const SLOTS = [['ja', 0, 'masculine'], ['ja', 1, 'feminine'], ['ty', 2, 'masculine'], ['ty', 3, 'feminine'], ['on', 4, 'masculine'], ['ona', 5, 'feminine'],
    ['my', 7, 'masculine (a group with a man)'], ['my', 8, 'feminine'], ['wy', 9, 'masculine (a group with a man)'], ['wy', 10, 'feminine'], ['oni', 11, 'masculine'], ['one', 12, 'feminine']];

  function quiz(index) {
    const verbs = CHIPS.filter((w) => { const f = formsOf(index, w); return f && f.past && f.past.length === 13; });
    const box = h('div', { class: 'stack' });
    if (!verbs.length) { box.append(h('p', { class: 'muted small' }, 'No quiz verbs found in the data.')); return box; }
    let cur = null;
    const ask = h('p', { style: 'margin:0' });
    const input = h('input', { type: 'text', class: 'cloze-input', lang: 'pl', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Past form' });
    const fb = h('div', { class: 'small' });
    const next = () => {
      const w = verbs[Math.floor(Math.random() * verbs.length)];
      const s = SLOTS[Math.floor(Math.random() * SLOTS.length)];
      cur = { word: w, who: s[0], gender: s[2], expected: formsOf(index, w).past[s[1]] };
      clear(ask).append('Past of ', h('strong', { lang: 'pl' }, w), ' for ', h('strong', { lang: 'pl' }, s[0]), ' (' + s[2] + ')');
      input.value = ''; fb.className = 'small'; fb.textContent = '';
    };
    const check = () => {
      const res = LG.conj.grade(input.value, cur.expected);
      const cls = { correct: 'fb-ok', almost: 'fb-almost', wrong: 'fb-bad' }[res];
      const text = { correct: 'Correct', almost: 'Almost: check the Polish letters', wrong: 'Not quite' }[res];
      fb.className = 'small rule-card ' + cls; fb.style.padding = '8px 12px';
      clear(fb).append(text + ': ', h('strong', { lang: 'pl' }, cur.expected));
    };
    box.append(ask, input, fb, h('div', { class: 'btn-row' },
      h('button', { class: 'btn btn-primary', type: 'button', onclick: check }, 'Check'),
      h('button', { class: 'btn', type: 'button', onclick: next }, 'Next')));
    next();
    return box;
  }

  function render(host) {
    const verbs = LG.screens.verbs;
    const index = verbs.loadedIndex();
    if (!index) { host.append(h('p', { class: 'muted' }, 'Loading verbs…')); return; }
    const chips = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Verb' });
    const out = h('div', { class: 'stack' });
    let cur = CHIPS.find((w) => { const f = formsOf(index, w); return f && f.past; }) || null;
    const draw = () => {
      clear(chips).append(...CHIPS.map((w) => h('button', { class: 'btn', type: 'button', lang: 'pl', 'aria-pressed': String(w === cur), onclick: () => { cur = w; draw(); } }, w)));
      const f = cur ? formsOf(index, cur) : null;
      clear(out).append(f && f.past ? table(f.past, cur) : h('p', { class: 'muted small' }, 'No past forms in the data for this verb.'));
    };
    draw();
    host.append(h('div', { class: 'stack' },
      LG.dom.fold('One rule for the past', h('div', { class: 'stack' },
        h('p', { class: 'small', style: 'margin:0' }, RULE),
        verbs.turkish(RULE_TR),
        h('div', { class: 'vscroll' }, chips), out,
        h('p', { class: 'muted small' }, 'Underlined letters: the base differs from the infinitive.')), { className: 'rule-card' }),
      LG.dom.fold('Where the rule bends', bendList(index), { className: 'rule-card' }),
      LG.dom.fold('Quiz', quiz(index), { className: 'rule-card' })));
  }

  LG.screens.verbpast = { render };
})(globalThis.LG = globalThis.LG || {});
