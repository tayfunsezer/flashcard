(function (LG) {
  const { h, clear } = LG.dom;

  // Verb forms → Drill: the learner types 1 to 5 verbs, then types single forms from memory (rules in LG.drill).
  // Practice only; the verb list and tense boxes are remembered in 'lg.drill'.
  const TENSE_NAMES = { present: 'Present / Future', past: 'Past', imperative: 'Imperative' };

  // Module state: survives switching tabs and app.refresh().
  let box = null; // the element of the current render
  let views = [];
  let tenses = null; // null until the saved choice is read
  let phase = 'setup'; // 'setup' | 'ask' | 'end'
  let session = null;
  let wrong = null; // { item, result } while a missed form's answer is on screen
  let flash = ''; // confirmation of the last right answer
  let notes = []; // setup messages
  let choices = []; // several local verbs match the typed text
  let typed = ''; // the setup text box
  let busy = false;

  function draw() {
    if (!box || !box.isConnected) return;
    clear(box);
    if (phase === 'ask') drawAsk();
    else if (phase === 'end') drawEnd();
    else drawSetup();
  }

  function remember() {
    LG.storage.saveDrill({ verbs: views.map((v) => v.word), tenses });
  }

  // Adds one verb to the list; returns false when nothing was added.
  async function load(word) {
    let res = null;
    try { res = await LG.screens.verbs.resolve(word); } catch (e) { res = { view: null, error: 'broken' }; }
    if (!res.view) {
      notes.push(res.error === 'network' || res.error === 'ratelimit'
        ? 'Could not reach Wiktionary for "' + word + '". Check the connection and try again.'
        : 'No verb forms found for "' + word + '". Type an infinitive, with Polish letters if it is a rare one.');
      return false;
    }
    const r = LG.vcompare.add(views, res.view);
    if (r.status === 'duplicate') notes.push(res.view.word + ' is already in the list.');
    else if (r.status === 'full') notes.push('Five verbs are listed. Remove one to add another.');
    views = r.list;
    return r.status === 'added';
  }

  async function add(word) {
    if (busy) return;
    busy = true;
    notes = [];
    choices = [];
    draw();
    const added = await load(word);
    busy = false;
    if (added) { typed = ''; remember(); }
    draw();
    const input = box && box.querySelector('input[type="text"]');
    if (input && phase === 'setup') input.focus();
  }

  function submit() {
    const text = typed.trim();
    if (!text || busy) return;
    const hits = LG.screens.verbs.hits(text);
    const lower = LG.text.lower(LG.text.normalizeCell(text), 'pl');
    if (hits.length > 1 && !hits.includes(lower)) {
      notes = [];
      choices = hits;
      draw();
      return;
    }
    add(hits.includes(lower) ? lower : hits[0] || lower);
  }

  async function restore() {
    const saved = LG.storage.loadDrill();
    tenses = saved.tenses;
    if (!saved.verbs.length) return;
    busy = true;
    draw();
    for (const w of saved.verbs) await load(w);
    busy = false;
    draw();
  }

  function items() {
    return views.flatMap((v) => LG.drill.build(v, tenses));
  }

  function start(list) {
    if (!list.length) return;
    session = LG.drill.create(list, Math.random);
    wrong = null;
    flash = '';
    phase = 'ask';
    draw();
  }

  function drawSetup() {
    const count = items().length;
    const input = h('input', { type: 'text', class: 'link-input', lang: 'pl', value: typed, placeholder: 'robić, iść, być …', 'aria-label': 'Verb to drill',
      autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', oninput: (e) => { typed = e.target.value; } });
    const lacking = views.map((v) => {
      const miss = LG.drill.missing(v.forms);
      return miss.length ? h('p', { class: 'muted small', style: 'margin:0' }, v.word + ': no ' + miss.map((t) => TENSE_NAMES[t].toLowerCase()).join(', no ') + ' forms available.') : null;
    });
    box.append(h('div', { class: 'card stack' },
      h('h2', { style: 'margin:0' }, 'Drill your verbs'),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Add up to five infinitives. Each form is asked until you have typed it right twice.'),
      h('form', { class: 'link-row', onsubmit: (e) => { e.preventDefault(); submit(); } }, input,
        h('button', { class: 'btn', type: 'submit', disabled: busy }, 'Add')),
      choices.length ? h('div', { class: 'btn-row' }, h('span', { class: 'small' }, 'Which one?'),
        choices.map((w) => h('button', { class: 'btn btn-small', type: 'button', lang: 'pl', onclick: () => add(w) }, w))) : null,
      h('div', { role: 'status' }, busy ? h('p', { class: 'muted small', style: 'margin:0' }, 'Loading…') : notes.map((n) => h('p', { class: 'small', style: 'margin:0' }, n))),
      views.length ? h('div', { class: 'btn-row vchips' }, views.map((v) => h('button', { class: 'btn btn-small', type: 'button', lang: 'pl', 'aria-label': 'Remove ' + v.word,
        onclick: () => { views = LG.vcompare.remove(views, v.word); notes = []; remember(); draw(); } }, v.word + ' ×'))) : null,
      lacking,
      h('div', { class: 'btn-row' }, LG.drill.TENSES.map((t) => h('label', { class: 'small' },
        h('input', { type: 'checkbox', checked: tenses[t], onchange: (e) => { tenses = Object.assign({}, tenses, { [t]: e.target.checked }); remember(); draw(); } }),
        ' ' + TENSE_NAMES[t]))),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn btn-primary', type: 'button', disabled: busy || !count, onclick: () => start(items()) }, 'Start'),
        h('span', { class: 'muted small' }, count ? count + ' forms, at least ' + count * LG.drill.NEEDED + ' answers' : 'Add a verb and tick a tense.'))));
  }

  function drawAsk() {
    const item = wrong ? wrong.item : LG.drill.current(session);
    const p = LG.drill.progress(session);
    const input = h('input', { type: 'text', class: 'cloze-input', lang: 'pl', 'aria-label': item.word + ', ' + item.label + ', ' + item.who,
      autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', readonly: !!wrong,
      // A held Enter must not run past the correction.
      onkeydown: (e) => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); } });
    if (wrong) input.value = wrong.text;
    const answer = (ok, result, text) => {
      session = LG.drill.answer(session, ok);
      if (ok) {
        const next = LG.drill.current(session);
        // The same form coming straight back must not be shown in the confirmation.
        flash = next && next.key === item.key ? 'Correct. Once more.' : 'Correct: ' + item.accept[0];
        if (!next) phase = 'end';
      } else {
        flash = '';
        wrong = { item, result, text };
      }
      draw();
    };
    const onsubmit = (e) => {
      e.preventDefault();
      if (wrong) { wrong = null; draw(); return; }
      if (!input.value.trim()) return;
      const result = LG.drill.grade(input.value, item);
      answer(result === 'correct', result, input.value);
    };
    box.append(h('div', { class: 'card stack' },
      h('div', { class: 'btn-row', style: 'justify-content:space-between' },
        h('span', { class: 'muted small' }, p.done + ' of ' + p.total + ' forms done'),
        h('button', { class: 'btn btn-small', type: 'button', onclick: () => { wrong = null; phase = 'end'; draw(); } }, 'Stop')),
      h('div', { class: 'vbig sm', lang: 'pl' }, item.word),
      LG.meaning.block(item.word),
      h('p', { style: 'margin:0' }, item.label + ' · ', h('strong', { lang: 'pl' }, item.who)),
      h('form', { class: 'stack', onsubmit },
        input,
        h('div', { role: 'status' },
          wrong ? h('p', { class: 'fb-msg fb-text-' + wrong.result, style: 'margin:0' },
            wrong.result === 'almost' ? 'Check the Polish letters: ' : wrong.text ? 'Not quite: ' : 'Answer: ',
            h('span', { lang: 'pl' }, item.accept.join(' / ')))
            : flash ? h('p', { class: 'fb-msg fb-text-correct', lang: 'pl', style: 'margin:0' }, flash) : null),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn btn-primary', type: 'submit' }, wrong ? 'Next' : 'Check'),
          wrong ? null : h('button', { class: 'btn', type: 'button', onclick: () => answer(false, 'wrong', '') }, 'Show answer')))));
    input.focus();
  }

  function drawEnd() {
    const p = LG.drill.progress(session);
    const list = LG.drill.missed(session);
    box.append(h('div', { class: 'card stack' },
      h('h2', { style: 'margin:0' }, p.done === p.total ? 'All ' + p.total + ' forms done' : 'Stopped: ' + p.done + ' of ' + p.total + ' forms done'),
      list.length ? h('div', { class: 'vscroll' }, h('table', { class: 'vtable' },
        h('thead', null, h('tr', null, h('th', null, 'Verb'), h('th', null, 'Form'), h('th', null, 'Answer'), h('th', null, 'Misses'))),
        h('tbody', null, list.map((m) => h('tr', null, h('td', { lang: 'pl' }, m.item.word), h('td', { class: 'muted' }, m.item.label + ' · ' + m.item.who),
          h('td', { lang: 'pl' }, m.item.accept.join(' / ')), h('td', null, String(m.misses)))))))
        : h('p', { class: 'muted', style: 'margin:0' }, 'No misses.'),
      h('div', { class: 'btn-row' },
        list.length ? h('button', { class: 'btn btn-primary', type: 'button', onclick: () => start(list.map((m) => m.item)) }, 'Drill the missed ones') : null,
        h('button', { class: 'btn' + (list.length ? '' : ' btn-primary'), type: 'button', onclick: () => start(items()) }, 'Same verbs again'),
        h('button', { class: 'btn', type: 'button', onclick: () => { phase = 'setup'; draw(); } }, 'Change verbs'))));
  }

  LG.screens.verbdrill = {
    render(host) {
      box = h('div', { class: 'stack' });
      host.append(box);
      // host may not be on the page yet on the first paint, so draw without the isConnected guard.
      const first = tenses === null;
      if (first) tenses = LG.storage.loadDrill().tenses;
      if (phase === 'ask') drawAsk();
      else if (phase === 'end') drawEnd();
      else drawSetup();
      if (first) restore();
    },
  };
})(globalThis.LG = globalThis.LG || {});
