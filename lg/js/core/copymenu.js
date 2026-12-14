(function (LG) {
  // What the copy menu offers for one game text (spec 2026-12-14-copy-menu-design.md). Pure: no DOM.
  const NAMES = { pl: 'Polish', tr: 'Turkish', en: 'English', de: 'German', fr: 'French', es: 'Spanish' };
  const primary = (lang) => String(lang || '').toLowerCase().split('-')[0];
  const clean = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '');

  // text: the whole tile/option/sentence; word: the word under the pointer; selection: dragged part;
  // pair: its translation when that is on screen too; otherLang: where Google Translate goes.
  function items({ text, lang, word, selection, pair, otherLang }) {
    const all = clean(text);
    if (!all) return [];
    const from = primary(lang);
    const to = primary(otherLang);
    const sel = clean(selection);
    const count = (s) => LG.text.tokenize(s, from).length;
    const under = !sel && count(all) > 1 ? clean(word) : '';
    const out = [];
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

  LG.copymenu = { items };
})(globalThis.LG = globalThis.LG || {});
