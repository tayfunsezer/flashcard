(function (LG) {
  // Rows of `items` whose source or target contains `query` (accent- and case-insensitive); a blank query keeps all.
  function search(items, query, lang) {
    const q = LG.text.fold(String(query || '').trim(), lang);
    if (!q) return items.slice();
    return items.filter((it) => LG.text.fold(it.source, lang).includes(q) || LG.text.fold(it.target, lang).includes(q));
  }

  function toggle(set, id) {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  }

  function setAll(set, ids, on) {
    const next = new Set(set);
    for (const id of ids) { if (on) next.add(id); else next.delete(id); }
    return next;
  }

  function prune(set, items) {
    const have = new Set(items.map((it) => it.id));
    return new Set([...set].filter((id) => have.has(id)));
  }

  function pickedItems(items, set) {
    return items.filter((it) => set.has(it.id));
  }

  // Quiz JSON entries for the picked rows; distractors come from every item.
  function quiz(items, set, lang, rand) {
    return LG.marked.quizEntries(items, pickedItems(items, set), lang, rand);
  }

  function fileName(datasetName, iso) {
    return LG.marked.exportFileName(datasetName, iso, 'picked');
  }

  // The picked ids `game` can play, or why it cannot start.
  function gameIds(items, set, game, lang, mcIds) {
    const picked = pickedItems(items, set);
    if (!picked.length) return { ids: [], reason: 'Pick some words first' };
    const ids = LG.play.eligibleIds(picked, game, lang, mcIds);
    if (!ids.length) return { ids, reason: 'No picked words work in this game' };
    if (game === 'mc' && ids.length < LG.play.MC_OPTIONS) return { ids, reason: 'Needs at least 4 picked words' };
    return { ids, reason: null };
  }

  LG.picked = { search, toggle, setAll, prune, pickedItems, quiz, fileName, gameIds };
})(globalThis.LG = globalThis.LG || {});
