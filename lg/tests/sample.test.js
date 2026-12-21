T.test('sample data has six aspect pairs in Verbs', () => {
  const { items } = LG.importer.rowsToDataset(LG.sampleRows, { learnColumn: 1 });
  const ids = new Set(LG.aspect.pairIds(items));
  T.eq(ids.size, 6);
  T.ok(items.filter((it) => ids.has(it.id)).every((it) => it.categories.join() === 'Verbs'));
  T.eq(LG.aspect.parse('pytać (impf.) & zapytać (pf.) o coś').extras, 'o coś');
});
