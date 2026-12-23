(function (LG) {
  // Which words the "Type it" pop-up blanks (spec 2026-12-23-type-it-popup-design.md). Pure: no DOM.
  // `start`/`end` are character offsets in `text`; any word they touch is taken whole.
  function target(text, start, end, lang) {
    const all = LG.text.tokenize(text, lang);
    const tokens = all.filter((t) => t.index < end && t.index + t.text.length > start);
    if (!tokens.length) return null;
    const last = tokens[tokens.length - 1];
    if (tokens.length === all.length) return { tokens, expected: text };
    let expected = text.slice(tokens[0].index, last.index + last.text.length);
    // Words in brackets are optional when checking, so an opened bracket is closed.
    if (expected.split('(').length > expected.split(')').length) expected += ')';
    return { tokens, expected };
  }

  LG.typeit = { target };
})(globalThis.LG = globalThis.LG || {});
