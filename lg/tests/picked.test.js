(function () {
  const mk = (id, source, target) => ({ id, source, target, date: null, categories: ['x'] });

  T.test('picked search is accent- and case-insensitive on both sides', () => {
    const items = [mk('a', 'cat', 'kot'), mk('b', 'boat', 'łódź')];
    T.eq(LG.picked.search(items, 'LODZ', 'pl').map((i) => i.id), ['b']);
    T.eq(LG.picked.search(items, 'CAT', 'pl').map((i) => i.id), ['a']);
    T.eq(LG.picked.search(items, '  ', 'pl').map((i) => i.id), ['a', 'b']);
    T.eq(LG.picked.search(items, 'zzz', 'pl'), []);
  });

  T.test('picked toggle and setAll are immutable', () => {
    const s = new Set(['c']);
    const t = LG.picked.toggle(s, 'a');
    T.eq([...t].sort(), ['a', 'c']);
    T.eq([...s], ['c']);
    T.eq([...LG.picked.toggle(t, 'a')], ['c']);
    const all = LG.picked.setAll(s, ['a', 'b'], true);
    T.eq([...all].sort(), ['a', 'b', 'c']);
    T.eq([...LG.picked.setAll(all, ['a'], false)].sort(), ['b', 'c']);
    T.eq([...s], ['c']);
  });

  T.test('picked prune drops ids that are not in the items', () => {
    const items = [mk('a', 's', 't'), mk('b', 's2', 't2')];
    T.eq([...LG.picked.prune(new Set(['a', 'zz']), items)], ['a']);
  });

  T.test('picked quiz round-trips through jsonToDataset with the same ids', () => {
    const items = LG.importer.rowsToDataset([['boję się', 'I am afraid'], ['dom', 'house'], ['kot', 'cat'], ['pies', 'dog'], ['orać & zaorać pole', 'plough the field']], { learnColumn: 1 }).items;
    const set = new Set([items[0].id, items[4].id]);
    const quiz = LG.picked.quiz(items, set, 'pl', LG.rng.seeded(3));
    T.eq(quiz.length, 2);
    for (const q of quiz) T.ok(q.options.length === 4 && q.correctIndex >= 0 && q.correctIndex < 4);
    T.eq(LG.importer.jsonToDataset(JSON.stringify(quiz), 'picked-x.json').items.map((it) => it.id), [items[0].id, items[4].id]);
  });

  T.test('picked fileName', () => {
    T.eq(LG.picked.fileName('polish.xlsx', '2026-11-28'), 'picked-polish-2026-11-28.json');
    T.eq(LG.picked.fileName('picked-polish-2026-11-10.json', '2026-11-28'), 'picked-polish-2026-11-28.json');
    T.eq(LG.picked.fileName('Sample data', '2026-11-28'), 'picked-sample-2026-11-28.json');
  });

  T.test('picked gameIds', () => {
    const items = ['a', 'b', 'c', 'd', 'e'].map((id) => mk(id, 's' + id, 't' + id));
    const mcIds = new Set(['a', 'b', 'c', 'd']);
    T.eq(LG.picked.gameIds(items, new Set(), 'cloze', 'pl', mcIds), { ids: [], reason: 'Pick some words first' });
    const three = new Set(['a', 'b', 'c']);
    T.eq(LG.picked.gameIds(items, three, 'mc', 'pl', mcIds).reason, 'Needs at least 4 picked words');
    const c = LG.picked.gameIds(items, three, 'cloze', 'pl', mcIds);
    T.eq([c.ids.slice().sort(), c.reason], [['a', 'b', 'c'], null]);
    const four = LG.picked.gameIds(items, new Set(['a', 'b', 'c', 'd']), 'mc', 'pl', mcIds);
    T.eq([four.ids.length, four.reason], [4, null]);
    T.eq(LG.picked.gameIds(items, new Set(['e']), 'mc', 'pl', mcIds).reason, 'No picked words work in this game');
  });
})();
