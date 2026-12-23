(function (LG) {
  const { h, clear } = LG.dom;
  const MESSAGES = { correct: 'Correct', almost: 'Almost — mind the accents: ', wrong: 'Answer: ' };
  const FB_CLASS = { correct: 'fb-ok', almost: 'fb-almost', wrong: 'fb-bad' };

  // Practice only: nothing here touches the saved state or the round behind the pop-up.
  // `target` is LG.typeit.target() of `text`; `clue` is its translation.
  function open({ text, clue, target, lang, clueLang }) {
    const letters = LG.words.specialLetters(LG.app.ctx.items, lang);
    const body = h('div', { class: 'stack' });
    const dialog = h('dialog', { class: 'type-it', 'aria-label': 'Type it' },
      h('div', { class: 'type-it-head' }, h('h2', null, 'Type it'),
        h('button', { class: 'btn btn-small', type: 'button', 'aria-label': 'Close', onclick: () => dialog.close() }, '✕')),
      body);
    // Keys typed here never reach the game underneath; Escape still closes the dialog.
    // A held Enter must not press the button the result just focused.
    dialog.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && e.repeat) e.preventDefault(); });
    dialog.addEventListener('close', () => dialog.remove());

    const first = target.tokens[0];
    const from = first.index;
    const to = from + target.expected.length;
    const closeButton = () => h('button', { class: 'btn', type: 'button', onclick: () => dialog.close() }, 'Close');

    function ask() {
      const input = h('input', { type: 'text', class: 'cloze-input', lang, autocomplete: 'off', autocapitalize: 'off',
        spellcheck: 'false', 'aria-label': 'Missing words' });
      const insert = (ch) => {
        const start = input.selectionStart ?? input.value.length;
        input.setRangeText(ch, start, input.selectionEnd ?? start, 'end');
        input.focus();
      };
      const check = (giveUp) => {
        if (!giveUp && !input.value.trim()) return input.focus();
        show(giveUp ? 'wrong' : LG.answer.checkWhole(input.value, target.expected, lang), giveUp ? '' : input.value.trim());
      };
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.repeat && !e.isComposing) { e.preventDefault(); check(); }
      });
      const blank = h('span', { class: 'blank', style: 'width:' + Math.min(LG.text.charLength(target.expected) + 1, 40) + 'ch', 'aria-label': 'blank' }, ' ');
      clear(body).append(
        h('div', { class: 'card fb cloze' }, h('p', { class: 'clue muted', lang: clueLang }, clue),
          h('p', { class: 'sentence', lang }, text.slice(0, from), blank, text.slice(to))),
        h('div', { class: 'cloze-field' }, input),
        letters.length ? h('div', { class: 'letters', role: 'group', 'aria-label': 'Special letters' },
          letters.map((ch) => h('button', { class: 'btn btn-small letter', type: 'button', lang,
            onmousedown: (e) => e.preventDefault(), onclick: () => insert(ch) }, ch))) : '',
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn btn-primary', type: 'button', onclick: () => check() }, 'Check'),
          h('button', { class: 'btn btn-link', type: 'button', onclick: () => check(true) }, 'Show answer'),
          closeButton()));
      input.focus();
    }

    function show(result, typed) {
      const marks = [];
      if (typed && result !== 'correct') {
        const d = LG.answer.diffWords(typed, target.expected, lang);
        d.typed.forEach((t, i) => marks.push(i ? ' ' : '', h('span', { class: 'typed-' + t.status, lang }, t.text)));
        d.missing.forEach((w) => marks.push(' ', h('span', { class: 'typed-missing', lang, title: 'missing word' }, '‹' + w + '›')));
      }
      const again = h('button', { class: 'btn btn-primary', type: 'button', onclick: ask }, 'Try again');
      const close = closeButton();
      clear(body).append(
        h('div', { class: 'card fb cloze ' + FB_CLASS[result] }, h('p', { class: 'clue muted', lang: clueLang }, clue),
          h('p', { class: 'sentence', lang }, text.slice(0, from), h('span', { class: 'word-answer' }, text.slice(from, to)), text.slice(to))),
        h('p', { class: 'fb-msg fb-text-' + result, role: 'status' }, MESSAGES[result],
          result === 'correct' ? '' : h('strong', { lang }, target.expected)),
        marks.length ? h('p', { class: 'typed small muted' }, 'You typed: ', marks) : '',
        h('div', { class: 'btn-row' }, again, close));
      // Enter presses the focused button: done when right, another go otherwise.
      const next = result === 'correct' ? close : again;
      if (result === 'correct') { again.classList.remove('btn-primary'); close.classList.add('btn-primary'); }
      next.focus();
    }

    document.body.append(dialog);
    dialog.showModal();
    ask();
  }

  LG.typeitui = { open };
})(globalThis.LG = globalThis.LG || {});
