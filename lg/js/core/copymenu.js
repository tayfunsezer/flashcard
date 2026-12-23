(function (LG) {
  // What the copy menu offers for one game text (spec 2026-12-14-copy-menu-design.md). Pure: no DOM.
  const NAMES = { pl: 'Polish', tr: 'Turkish', en: 'English', de: 'German', fr: 'French', es: 'Spanish' };
  const primary = (lang) => String(lang || '').toLowerCase().split('-')[0];
  const clean = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '');

  const short = (s) => (s.length > 30 ? s.slice(0, 29) + '\u2026' : s);
  const typeLabel = (s) => 'Type "' + short(s) + '"';

  // text: the whole tile/option/sentence; word: the word under the pointer; selection: dragged part;
  // pair: its translation when that is on screen too; otherLang: where Google Translate goes.
  function items({ text, lang, word, selection, pair, otherLang, pinnable, pinned, typeable }) {
    const all = clean(text);
    if (!all) return [];
    const from = primary(lang);
    const to = primary(otherLang);
    const sel = clean(selection);
    const count = (s) => LG.text.tokenize(s, from).length;
    const under = !sel && count(all) > 1 ? clean(word) : '';
    const out = [];
    // Type it (Flashcards only): the dragged words, else the word under the pointer, else a one-word text.
    const typed = sel || under || (count(all) === 1 ? all : '');
    if (typeable && typed) out.push({ id: 'type', label: typeLabel(typed) });
    // Pin for Cloze (Flashcards only): the dragged words as one group, else the word under the pointer.
    if (pinnable && count(all) > 1) {
      const words = sel ? LG.text.tokenize(sel, from).map((t) => t.text) : under ? [under] : [];
      if (words.length) {
        const have = new Set((pinned || []).map((w) => LG.text.lower(w, from)));
        const on = words.every((w) => have.has(LG.text.lower(w, from)));
        const shown = words.join(' ');
        const x = short(shown);
        out.push({ id: 'pin', label: on ? 'Unpin "' + x + '"' : 'Pin "' + x + '" for Cloze', words, on });
      }
    }
    if (sel) out.push({ id: 'selection', label: 'Copy selection', value: sel });
    if (under) out.push({ id: 'word', label: 'Copy "' + under + '"', value: under });
    out.push({ id: 'text', label: LG.words.kindOf(all, from) === 'sentence' ? 'Copy sentence' : 'Copy text', value: all });
    if (clean(pair)) out.push({ id: 'pair', label: 'Copy with translation', value: all + ' - ' + clean(pair) });

    const target = sel || all;
    if (to && to !== from) out.push({ id: 'google', label: 'Open in Google Translate', url: LG.translate.googleUrl(target, from || 'auto', to) });
    // Wiktionary looks up one word: the text itself, or the word under the pointer inside a longer one.
    const single = count(target) === 1 ? LG.text.stripEdges(target) : under;
    if (from === 'pl' && single) {
      const title = LG.text.lower(single, 'pl');
      out.push({ id: 'wiktionary', label: single === target ? 'Open in Wiktionary' : 'Open "' + title + '" in Wiktionary', url: 'https://pl.wiktionary.org/wiki/' + encodeURIComponent(title) });
    }
    const kind = count(target) === 1 ? 'word' : LG.words.kindOf(target, from) === 'sentence' ? 'sentence' : 'expression';
    const prompt = 'Explain this ' + (NAMES[from] ? NAMES[from] + ' ' : '') + kind + ': ' + target;
    out.push({ id: 'claude', label: 'Open in Claude', url: 'https://claude.ai/new?q=' + encodeURIComponent(prompt) });
    return out;
  }

  LG.copymenu = { items, typeLabel };
})(globalThis.LG = globalThis.LG || {});
