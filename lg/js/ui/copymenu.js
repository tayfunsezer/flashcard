(function (LG) {
  const { h } = LG.dom;
  // Right-click / long-press menu and Cmd+C on game texts. Screens only mark elements: `data-copy` (language from `lang`),
  // `data-copy-skip` for decoration inside one, `copy-area` on the screen. One set of listeners for the whole app.
  const BLANK = '_____';
  const HOLD_MS = 500;
  const MOVE_PX = 6;
  let menu = null;
  let pointer = { x: -1, y: -1 };
  let press = null; // the current primary press: where it started and on which text
  let hold = null; // touch long-press timer
  let swallow = false; // the next click belongs to a drag or a long-press
  let toastTimer = null;

  // The text as it reads on screen: blanks and unanswered gaps are a line, decoration is left out.
  function textOf(el) {
    let out = '';
    for (const n of el.childNodes) {
      if (n.nodeType === 3) out += n.nodeValue;
      else if (n.nodeType !== 1 || n.hasAttribute('data-copy-skip')) continue;
      else if (n.classList.contains('blank')) out += BLANK;
      else if (n.classList.contains('gap-slot')) {
        const fix = n.querySelector('.gap-fix');
        const input = n.querySelector('input');
        out += fix ? fix.textContent : input && input.readOnly ? input.value : BLANK;
      } else out += textOf(n);
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  // Both texts are on screen: each offers "Copy with translation".
  function pair(a, b) {
    if (!a || !b) return;
    a.copyPair = b;
    b.copyPair = a;
  }

  // The marked element under a point. elementFromPoint also finds disabled buttons, which get no mouse events.
  function markedAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el ? el.closest('[data-copy]') : null;
  }

  function langOf(el) {
    const at = el.closest('[lang]');
    return at ? at.getAttribute('lang') : '';
  }

  // The word under a point, with the text node and offset it starts at.
  function wordAt(x, y, lang) {
    let node = null;
    let offset = 0;
    if (document.caretRangeFromPoint) {
      const r = document.caretRangeFromPoint(x, y);
      if (r) { node = r.startContainer; offset = r.startOffset; }
    } else if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(x, y);
      if (p) { node = p.offsetNode; offset = p.offset; }
    }
    if (!node || node.nodeType !== 3) return null;
    for (const t of LG.text.tokenize(node.nodeValue, lang)) {
      if (offset < t.index || offset > t.index + t.text.length) continue;
      // The caret snaps to the nearest letter, so check that the pointer really is on the word.
      const range = document.createRange();
      range.setStart(node, t.index);
      range.setEnd(node, t.index + t.text.length);
      const on = Array.from(range.getClientRects()).some((b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom);
      if (on) return { text: t.text, node, index: t.index };
    }
    return null;
  }

  // Character offset of a DOM position within an element's text.
  function offsetIn(el, node, offset) {
    const r = document.createRange();
    r.setStart(el, 0);
    r.setEnd(node, offset);
    return r.toString().length;
  }

  // What "Type it" would blank: the dragged words, else the word under the pointer, else a one-word text.
  function typeTarget(el, lang, word, selected) {
    const text = el.textContent;
    let start = 0;
    let end = text.length;
    if (selected) {
      const r = window.getSelection().getRangeAt(0);
      start = offsetIn(el, r.startContainer, r.startOffset);
      end = offsetIn(el, r.endContainer, r.endOffset);
    } else if (word) {
      start = offsetIn(el, word.node, word.index);
      end = start + word.text.length;
    }
    return LG.typeit.target(text, start, end, lang);
  }

  // The dragged selection, when it lies inside this element.
  function selectionIn(el) {
    const s = window.getSelection();
    if (!s || s.isCollapsed || !el.contains(s.anchorNode) || !el.contains(s.focusNode)) return '';
    return s.toString().replace(/\s+/g, ' ').trim();
  }

  function toast(text) {
    let el = document.querySelector('.copy-toast');
    if (!el) { el = h('div', { class: 'copy-toast', role: 'status' }); document.body.append(el); }
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1200);
  }

  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      toast('Copied');
    } catch (e) {
      LG.app.banner('Copy failed: the browser did not allow the clipboard.', 'warn');
    }
  }

  // Pin (or unpin) the words of a Flashcards sentence; pinning also stars it, as in Cloze.
  function pin(el, id, item, lang) {
    const app = LG.app;
    const tokens = LG.text.tokenize(textOf(el), lang);
    const before = LG.words.pinWords((app.state.progress[id] || {}).pin).length;
    app.setState(item.on ? LG.play.removePins(app.state, id, item.words, lang) : LG.play.addPins(app.state, id, item.words, tokens, lang));
    if (el.pinRedraw) el.pinRedraw();
    const after = LG.words.pinWords((app.state.progress[id] || {}).pin).length;
    toast(item.on ? 'Unpinned' : after === before ? 'Select whole words to pin' : 'Pinned');
  }

  function close() {
    if (!menu) return;
    menu.remove();
    menu = null;
  }

  function open(el, x, y) {
    close();
    const ctx = LG.app.ctx;
    const lang = langOf(el);
    const pinId = el.getAttribute('data-pin'); // Flashcards: the learned-language sentence can be pinned for Cloze
    const entry = pinId && LG.app.state.progress[pinId];
    const word = wordAt(x, y, lang);
    const selection = selectionIn(el);
    const target = pinId ? typeTarget(el, lang, word, selection) : null;
    const list = LG.copymenu.items({
      typeable: !!target, pinnable: !!pinId, pinned: LG.words.pinWords(entry && entry.pin),
      text: textOf(el), lang, word: word ? word.text : '', selection,
      pair: el.copyPair && el.copyPair.isConnected ? textOf(el.copyPair) : '',
      otherLang: ctx ? (lang === ctx.langTarget ? ctx.langSource : ctx.langTarget) : '',
    });
    if (!list.length) return;
    const typeItem = list.find((i) => i.id === 'type');
    if (typeItem) typeItem.label = LG.copymenu.typeLabel(target.expected);
    menu = h('div', { class: 'copy-menu', role: 'menu' });
    let linked = false;
    for (const item of list) {
      if (item.url && !linked) { menu.append(h('hr')); linked = true; }
      menu.append(h('button', { type: 'button', role: 'menuitem', tabindex: '-1', onclick: () => {
        close();
        if (item.url) window.open(item.url, '_blank', 'noopener');
        else if (item.id === 'type') {
          const card = ctx.itemsById.get(pinId);
          LG.typeitui.open({ text: el.textContent, clue: card.source, target, lang, clueLang: ctx.langSource });
        } else if (item.id === 'pin') pin(el, pinId, item, lang);
        else copy(item.value);
      } }, item.label));
    }
    document.body.append(menu);
    const box = menu.getBoundingClientRect();
    menu.style.left = Math.max(4, Math.min(x, window.innerWidth - box.width - 4)) + 'px';
    menu.style.top = Math.max(4, Math.min(y, window.innerHeight - box.height - 4)) + 'px';
    menu.querySelector('button').focus();
  }

  function cancelHold() {
    clearTimeout(hold);
    hold = null;
  }

  let unfocusable = []; // words that lost their tabindex for the length of a drag

  function endDrag() {
    for (const el of unfocusable) el.setAttribute('tabindex', '0');
    unfocusable = [];
    for (const el of document.querySelectorAll('.copy-active')) el.classList.remove('copy-active');
    document.body.classList.remove('copy-dragging');
  }

  window.addEventListener('contextmenu', (e) => {
    if (menu && menu.contains(e.target)) { e.preventDefault(); return; }
    close();
    if (e.shiftKey) return; // Shift + right-click: the browser's own menu (Inspect)
    const el = markedAt(e.clientX, e.clientY);
    if (!el) return;
    e.preventDefault();
    cancelHold();
    open(el, e.clientX, e.clientY);
  }, true);

  window.addEventListener('pointerdown', (e) => {
    swallow = false;
    if (menu && !menu.contains(e.target)) close();
    if (e.button !== 0 || (menu && menu.contains(e.target))) return;
    const el = markedAt(e.clientX, e.clientY);
    press = { x: e.clientX, y: e.clientY, el };
    if (!el) return;
    if (e.pointerType === 'touch') {
      hold = setTimeout(() => { hold = null; swallow = true; open(el, press.x, press.y); }, HOLD_MS);
    } else {
      // While dragging, only the text the drag started in can be selected.
      el.classList.add('copy-active');
      document.body.classList.add('copy-dragging');
      // Chrome drops a selection that starts on the first letter of a focusable word (the pin words in Cloze).
      unfocusable = Array.from(el.querySelectorAll('[tabindex="0"]'));
      for (const w of unfocusable) w.removeAttribute('tabindex');
    }
  }, true);

  window.addEventListener('pointermove', (e) => {
    pointer = { x: e.clientX, y: e.clientY };
    if (hold && Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE_PX * 2) cancelHold();
  }, true);

  window.addEventListener('pointerup', (e) => {
    cancelHold();
    if (press && press.el && Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE_PX && selectionIn(press.el)) swallow = true;
    press = null;
    endDrag();
  }, true);

  window.addEventListener('pointercancel', () => { cancelHold(); press = null; endDrag(); }, true);

  // A drag or long-press never counts as a click: no flip, choice or pin.
  window.addEventListener('click', (e) => {
    if (!swallow || (menu && menu.contains(e.target))) return;
    swallow = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  window.addEventListener('keydown', (e) => {
    if (menu) {
      // No key reaches the game while the menu is open; Enter and Space still press the focused item.
      e.stopImmediatePropagation();
      const buttons = Array.from(menu.querySelectorAll('button'));
      const at = buttons.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        buttons[(at + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length].focus();
      } else if (e.key === 'Tab') { e.preventDefault(); close(); }
      return;
    }
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'c') return;
    if (!window.getSelection().isCollapsed) return; // the browser copies the selection itself
    const active = document.activeElement;
    if (active && typeof active.selectionStart === 'number' && active.selectionStart !== active.selectionEnd) return;
    const el = markedAt(pointer.x, pointer.y);
    if (!el) return;
    e.preventDefault();
    copy(textOf(el));
  }, true);

  window.addEventListener('scroll', close, true);
  window.addEventListener('resize', close);

  LG.copyui = { pair, textOf };
})(globalThis.LG = globalThis.LG || {});
