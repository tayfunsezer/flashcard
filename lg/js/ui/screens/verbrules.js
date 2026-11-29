(function (LG) {
  const { h, clear } = LG.dom;

  // Rules by ending: every present pattern as one collapsed box, grouped by infinitive ending. The evidence line
  // (how many verbs fit) is counted once over the whole verb list, in chunks, and cached in module state.
  const WHO = ['ja', 'ty', 'on', 'my', 'wy', 'oni'];
  const CHUNK = 300; // verbs per tick, small enough to keep typing smooth

  let group = 'Start here';
  // scan: words, cursor, rows, map (the result), host (the tab currently waiting), onDone (fills its evidence lines).
  const scan = { words: null, cursor: 0, rows: [], map: null, total: 0, running: false, host: null, onDone: null };

  function startScan(index, root, onDone) {
    scan.host = root; // the tab's own root node: the shell clears the host when another tab opens, so it detaches
    scan.onDone = onDone;
    if (scan.map || scan.running) return;
    if (!scan.words) scan.words = Array.from(index.flags);
    scan.running = true;
    const tick = () => {
      if (!scan.host || !scan.host.isConnected) { scan.running = false; return; } // paused; resumes on the next visit
      try {
        const end = Math.min(scan.cursor + CHUNK, scan.words.length);
        for (; scan.cursor < end; scan.cursor++) {
          const [word, flags] = scan.words[scan.cursor];
          const f = LG.morph.forms(index.data, { word, flags });
          if (!f.present) continue;
          scan.rows.push({ word, analysis: LG.conj.analyse(word, f.present, LG.rules.PATTERNS), past: f.past || null });
        }
      } catch (e) { scan.cursor++; }
      if (scan.cursor < scan.words.length) { setTimeout(tick, 0); return; }
      scan.total = scan.rows.length;
      scan.map = LG.rules.evidence(scan.rows);
      scan.rows = [];
      scan.running = false;
      if (scan.onDone) scan.onDone();
    };
    setTimeout(tick, 0);
  }

  function evidenceText(p) {
    const e = scan.map.get(p.id);
    if (!e) return 'No verb in the data matches this pattern.';
    if (p.badge === 'whole') return e.n + ' verbs match this ending. Learn each one whole.';
    return e.n + ' verbs · ' + e.presentPct + '% fit the present endings · ' + e.pastPct + '% fit the past rule';
  }

  function startNote() {
    const base = 'The most common patterns.';
    if (!scan.map || !scan.total) return base;
    // Only verbs that follow the pattern (fit), so a verb Look up calls Learn whole is not counted.
    const n = LG.rules.START.reduce((a, id) => a + (scan.map.get(id) ? scan.map.get(id).fit : 0), 0);
    return base + ' Together they explain ' + Math.floor(100 * n / scan.total) + '% of the verbs in the data.';
  }

  function formsOf(index, word) {
    const e = LG.verbs.entry(index, word);
    return e ? LG.morph.forms(index.data, e) : {};
  }

  function headline(p, index) {
    const ends = h('div', { class: 'vbig sm', lang: 'pl' },
      h('span', { class: 'vstem' }, '-' + p.ending), '  →  ',
      p.endings.map((e, i) => h('span', { class: 'endcell', style: 'margin-right:10px' },
        h('small', null, WHO[i]), h('span', { class: 'vend' }, '-' + e))));
    const f = formsOf(index, p.example);
    const eg = f.present
      ? h('div', { class: 'muted small' }, 'e.g. ', h('strong', { lang: 'pl' }, p.example), ' → ', h('span', { lang: 'pl' }, f.present.slice(0, 3).join(', ')), ' …')
      : h('div', { class: 'muted small' }, 'e.g. ', h('strong', { lang: 'pl' }, p.example));
    return h('div', { class: 'stack', style: 'min-width:0' }, ends, eg,
      h('div', { class: 'btn-row' }, h('strong', { lang: 'pl' }, p.label), LG.screens.verbs.badge(p.badge)));
  }

  function recipe(p, index) {
    const f = formsOf(index, p.example);
    const base = p.example.endsWith(p.ending) ? p.example.slice(0, p.example.length - p.ending.length) : p.example;
    const a = f.present ? LG.conj.analyse(p.example, f.present, LG.rules.PATTERNS) : null;
    const known = !!(a && a.patternId === p.id);
    const labels = known ? LG.rules.changeLabels(a.changes) : [];
    const steps = [
      h('li', null, 'Take the infinitive and drop ', h('strong', null, '-' + p.ending), ': ', h('span', { lang: 'pl' }, p.example + ' → ' + base + '-')),
      h('li', null, labels.length ? ['Change the end of the base: ', h('strong', null, labels.join(', ')), ' (',
        h('span', { lang: 'pl' }, f.present.slice(0, 2).join(', ')), ' …).'] : (known ? 'Nothing in the base changes for this pattern.' : 'See the worked example.')),
      h('li', null, 'Add the endings: ', h('strong', { lang: 'pl' }, p.endings.map((e) => '-' + e).join(', '))),
    ];
    const out = [h('ol', { style: 'margin:0;padding-left:20px' }, steps)];
    if (f.present) out.push(h('p', { class: 'small' }, 'Worked example: ', h('span', { lang: 'pl' }, p.example + ' → ' + f.present.join(', '))));
    return out;
  }

  function card(p, index, slots, openVerb) {
    const ev = h('p', { class: 'small muted' }, scan.map ? evidenceText(p) : 'counting…');
    slots.push({ ev, p });
    const glance = h('div', { class: 'stack' },
      h('p', { class: 'small', style: 'margin:0' }, h('strong', null, 'When: '), p.explainEn),
      h('p', { class: 'small', style: 'margin:0' }, h('strong', null, 'Past: '), p.past),
      h('p', { class: 'small', style: 'margin:0' }, h('strong', null, 'Imperative: '), p.imperative));
    const body = h('div', { class: 'stack' }, ev,
      LG.dom.fold('The rule at a glance', glance),
      p.badge === 'whole' ? h('p', { class: 'muted small' }, 'No single rule builds these forms: learn the whole forms.')
        : LG.dom.fold('How to build the present', recipe(p, index)),
      LG.dom.fold('Exceptions', p.exceptions ? h('div', { class: 'vexc-note' }, h('p', { style: 'margin:0', lang: 'pl' }, p.exceptions))
        : h('p', { class: 'muted small', style: 'margin:0' }, 'No exceptions checked yet.')),
      p.explainTr ? LG.screens.verbs.turkish(p.explainTr) : null,
      h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-primary btn-small', type: 'button', onclick: () => openVerb(p.example) }, 'Practice this pattern')));
    return LG.dom.fold(headline(p, index), body, { className: 'rule-card' });
  }

  function render(host) {
    const verbs = LG.screens.verbs;
    const index = verbs.loadedIndex();
    if (!index) { host.append(h('p', { class: 'muted' }, 'Loading verbs…')); return; }
    const root = h('div', { class: 'stack' });
    const chips = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Group' });
    const note = h('p', { class: 'muted small' });
    const cards = h('div', { class: 'stack' });
    let slots = [];
    const fillEvidence = () => {
      for (const s of slots) s.ev.textContent = evidenceText(s.p);
      if (group === 'Start here') note.textContent = startNote();
    };
    const draw = () => {
      clear(chips).append(...LG.rules.GROUPS.map((g) => h('button', { class: 'btn', type: 'button', 'aria-pressed': String(g === group),
        onclick: () => { group = g; draw(); } }, g)));
      note.textContent = group === 'Start here' ? startNote() : (LG.rules.GROUP_NOTES[group] || '');
      slots = [];
      const list = LG.rules.PATTERNS.filter((p) => (group === 'Start here' ? LG.rules.START.includes(p.id) : p.group === group));
      clear(cards).append(...list.map((p) => card(p, index, slots, (w) => verbs.openVerb(w))));
    };
    root.append(h('div', { class: 'vscroll' }, chips), note, cards);
    host.append(root);
    draw();
    if (scan.map) return;
    startScan(index, root, fillEvidence);
  }

  LG.screens.verbrules = { render };
})(globalThis.LG = globalThis.LG || {});
