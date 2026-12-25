(function () {
  const w = LG.words;
  const items = (targets) => targets.map((t, i) => ({ id: 'i' + i, source: 's' + i, target: t, date: null, categories: ['C'] }));
  T.test('kindOf splits at 4 tokens', () => {
    T.eq(w.kindOf('merhaba', 'tr'), 'term');
    T.eq(w.kindOf('dondurma külahı', 'tr'), 'term');
    T.eq(w.kindOf('Bugün hava çok güzel', 'tr'), 'sentence');
  });
  T.test('clozeCandidates prefers rare, long-enough words', () => {
    const its = items(['ve bir kedi geldi', 've bir köpek geldi', 've bir kuş uçtu']);
    const rar = w.buildRarity(its, 'tr');
    T.eq(rar.get('geldi'), 2);
    T.eq(w.clozeCandidates('ve bir kedi geldi', rar, 'tr').map(c => c.text), ['kedi', 'geldi']);
  });
  T.test('clozeCandidates falls back to longest token', () => {
    const rar = w.buildRarity(items(['o bu şu da']), 'tr');
    T.eq(w.clozeCandidates('o bu şu da', rar, 'tr'), [{ text: 'bu', index: 2 }]);
  });
  T.test('pickBlank: pin, rotation, stale pin', () => {
    const its = items(['ve bir kedi geldi', 've bir köpek geldi']);
    const rar = w.buildRarity(its, 'tr');
    T.eq(w.pickBlank(its[0], { pin: 'geldi', rot: 0 }, rar, 'tr').text, 'geldi');
    T.eq(w.pickBlank(its[0], { pin: null, rot: 1 }, rar, 'tr').text, 'geldi');
    T.eq(w.pickBlank(its[0], { pin: null, rot: 2 }, rar, 'tr').text, 'kedi');
    T.eq(w.pickBlank(its[0], { pin: 'yok', rot: 0 }, rar, 'tr').text, 'kedi');
    T.eq(w.pickBlank(its[0], undefined, rar, 'tr').text, 'kedi');
    T.eq(w.pickBlank(its[0], { rot: 1 }, rar, 'tr').text, 'geldi');
  });
  T.test('pickBlank on short items: one word fully, two words one of them, punctuation-only none', () => {
    const its = [{ id: 'a', target: 'kedi' }, { id: 'b', target: 'trafik kazası' }, { id: 'c', target: '...' }];
    const rar = w.buildRarity(its, 'tr');
    T.eq(w.pickBlank(its[0], undefined, rar, 'tr'), { text: 'kedi', index: 0 });
    T.ok(['trafik', 'kazası'].includes(w.pickBlank(its[1], undefined, rar, 'tr').text));
    T.ok(!w.pickBlank(its[2], undefined, rar, 'tr'), 'no blank for punctuation-only');
  });
  T.test('pickBlank returns a single occurrence index', () => {
    const its = items(['kedi kedi kedi geldi']);
    const b = w.pickBlank(its[0], { pin: 'kedi', rot: 0 }, w.buildRarity(its, 'tr'), 'tr');
    T.eq(b, { text: 'kedi', index: 0 });
  });
  T.test('hintText ladder', () => {
    T.eq(w.hintText('kedi', 0), '');
    T.eq(w.hintText('kedi', 1), 'k…');
    T.eq(w.hintText('kedi', 2), 'k _ _ _');
    T.eq(w.hintText('kedi', 3), 'k _ d _');
  });
  T.test('specialLetters', () => {
    T.eq(w.specialLetters(items(['çok güzel', 'ışık ağaç']), 'tr').slice().sort(), ['ç', 'ğ', 'ı', 'ş', 'ü'].sort());
  });
  T.test('filterItems / groupOptions / itemsInCategory with multiple categories', () => {
    const its = [{ id: 'a', categories: ['A', 'B'], date: null }, { id: 'b', categories: ['B'], date: null }];
    T.eq(w.filterItems(its, { categories: ['A'] }).map(i => i.id), ['a']);
    T.eq(w.filterItems(its, { categories: ['B'] }).map(i => i.id), ['a', 'b']);
    T.eq(w.groupOptions(its).categories, [{ name: 'A', count: 1 }, { name: 'B', count: 2 }]);
    T.eq(w.itemsInCategory(its, 'B').map(i => i.id), ['a', 'b']);
  });
  T.test('filterItems and groupOptions', () => {
    const its = [
      { id: 'a', target: 'x', date: '2025-12-01', categories: ['A'] },
      { id: 'b', target: 'x', date: '2025-12-13', categories: ['B'] },
      { id: 'c', target: 'x', date: null, categories: ['A'] }];
    T.eq(w.filterItems(its, {}).length, 3);
    T.eq(w.filterItems(its, { dateFrom: '2025-12-01', dateTo: '2025-12-01' }).map(i => i.id), ['a']);
    T.eq(w.filterItems(its, { categories: ['A'] }).map(i => i.id), ['a', 'c']);
    T.eq(w.groupOptions(its), {
      categories: [{ name: 'A', count: 2 }, { name: 'B', count: 1 }],
      dates: [{ date: '2025-12-13', count: 1 }, { date: '2025-12-01', count: 1 }] });
  });
  T.test('categoryOptions: only categories with words in the date range, per-range counts, pipe items under both', () => {
    const its = [
      { id: 'a', date: '2026-10-01', categories: ['Food', 'Travel'] },
      { id: 'b', date: '2026-10-01', categories: ['Food'] },
      { id: 'c', date: '2026-10-02', categories: ['Work'] },
      { id: 'd', date: null, categories: ['Home'] }];
    T.eq(w.categoryOptions(its, {}), w.groupOptions(its).categories);
    T.eq(w.categoryOptions(its, { dateFrom: '2026-10-01', dateTo: '2026-10-01' }), [{ name: 'Food', count: 2 }, { name: 'Travel', count: 1 }]);
    T.eq(w.categoryOptions(its, { dateFrom: '2026-10-02' }), [{ name: 'Work', count: 1 }]);
    T.eq(w.categoryOptions(its, { dateTo: '2026-10-01' }), [{ name: 'Food', count: 2 }, { name: 'Travel', count: 1 }]);
  });
  T.test('categoryOptions: a ticked category with no words in the range stays with count 0, in name order', () => {
    const its = [{ id: 'a', date: '2026-10-01', categories: ['Food'] }, { id: 'b', date: '2026-10-02', categories: ['Work'] }];
    T.eq(w.categoryOptions(its, { dateFrom: '2026-10-02', dateTo: '2026-10-02', categories: ['Food'] }),
      [{ name: 'Food', count: 0 }, { name: 'Work', count: 1 }]);
    T.eq(w.categoryOptions(its, { dateFrom: '2026-10-02', categories: ['Work'] }), [{ name: 'Work', count: 1 }]);
  });
  T.test('searchCategories: empty query by count, prefix before contains, accent-insensitive, limit', () => {
    const o = [{ name: 'Zwierzęta', count: 3 }, { name: 'Żywność', count: 9 }, { name: 'Praca', count: 5 }, { name: 'Współpraca', count: 1 }];
    T.eq(LG.words.searchCategories(o, '', 'pl').map(c => c.name), ['Żywność', 'Praca', 'Zwierzęta', 'Współpraca']);
    T.eq(LG.words.searchCategories(o, 'praca', 'pl').map(c => c.name), ['Praca', 'Współpraca']);
    T.eq(LG.words.searchCategories(o, 'zyw', 'pl').map(c => c.name), ['Żywność']);
    T.eq(LG.words.searchCategories(o, '', 'pl', 2).length, 2);
  });
  T.test('pickBlanks: multi-word pin in sentence order; falls back when unresolved', () => {
    const it = { id: 'x', target: 'Nie boję się ciemności', categories: ['A'], date: null };
    const rar = LG.words.buildRarity([it], 'pl');
    T.eq(LG.words.pickBlanks(it, { pin: ['boję', 'się'] }, rar, 'pl').map(b => b.text), ['boję', 'się']);
    T.eq(LG.words.pickBlanks(it, { pin: ['się', 'boję'] }, rar, 'pl').map(b => b.text), ['boję', 'się']);
    T.eq(LG.words.pickBlanks(it, { pin: 'ciemności' }, rar, 'pl').map(b => b.text), ['ciemności']);
    T.eq(LG.words.pickBlanks(it, { pin: ['boję', 'kot'] }, rar, 'pl').length, 1);
  });
  T.test('pickBlanks: repeated pinned word matches successive occurrences; pickBlank takes one-word array pins', () => {
    const it = { id: 'y', target: 'ona ona śpi dobrze', categories: ['A'], date: null };
    const rar = LG.words.buildRarity([it], 'pl');
    T.eq(LG.words.pickBlanks(it, { pin: ['ona', 'ona'] }, rar, 'pl').map(b => b.index), [0, 4]);
    T.eq(LG.words.pickBlank(it, { pin: ['dobrze'] }, rar, 'pl').text, 'dobrze');
    T.eq(LG.words.pickBlank(it, { pin: ['ona', 'śpi'], rot: 0 }, rar, 'pl').text !== undefined, true);
  });
  T.test('clozeCandidates skips words inside parentheses', () => {
    const w = LG.words;
    const its = items(['bać się (czegoś strasznego)', 'kot']);
    const rar = w.buildRarity(its, 'pl');
    T.eq(w.clozeCandidates('bać się (czegoś strasznego)', rar, 'pl').map(c => c.text).includes('czegoś'), false);
    T.eq(w.clozeCandidates('bać się (czegoś strasznego)', rar, 'pl').map(c => c.text).includes('strasznego'), false);
    // Only bracketed words long enough: fall back to the words outside, not inside.
    T.eq(w.clozeCandidates('iść (gdzieś daleko)', w.buildRarity(items(['iść (gdzieś daleko)']), 'pl'), 'pl').map(c => c.text), ['iść']);
    // Everything in brackets: the whole item can still be blanked.
    T.ok(w.clozeCandidates('(czegoś)', rar, 'pl').length > 0);
  });
  T.test('activeFilters lists dates then categories, nothing when empty', () => {
    T.eq(LG.words.activeFilters({ dateFrom: '', dateTo: '', categories: [] }), []);
    T.eq(LG.words.activeFilters({ dateFrom: '2026-11-01', dateTo: '', categories: ['a', 'b'] }),
      [{ key: 'dateFrom', value: '2026-11-01' }, { key: 'category', value: 'a' }, { key: 'category', value: 'b' }]);
  });
  T.test('withoutFilter clears only the named filter and does not mutate', () => {
    const f = { dateFrom: '2026-11-01', dateTo: '2026-11-30', categories: ['a', 'b'] };
    T.eq(LG.words.withoutFilter(f, { key: 'category', value: 'b' }), { dateFrom: '2026-11-01', dateTo: '2026-11-30', categories: ['a'] });
    T.eq(LG.words.withoutFilter(f, { key: 'dateFrom', value: '2026-11-01' }), { dateFrom: '', dateTo: '2026-11-30', categories: ['a', 'b'] });
    T.eq(f.categories, ['a', 'b']);
  });
  T.test('withDateFrom fills an empty End with the picked Start', () => {
    const f = { dateFrom: '', dateTo: '', categories: ['a'] };
    T.eq(LG.words.withDateFrom(f, '2026-10-05'), { dateFrom: '2026-10-05', dateTo: '2026-10-05', categories: ['a'] });
    T.eq(f.dateFrom, '', 'input is not mutated');
  });
  T.test('withDateFrom moves End along when Start changes again (29 Oct then 30 Oct)', () => {
    const first = LG.words.withDateFrom({ dateFrom: '', dateTo: '', categories: [] }, '2026-10-29');
    T.eq(LG.words.withDateFrom(first, '2026-10-30'), { dateFrom: '2026-10-30', dateTo: '2026-10-30', categories: [] });
  });
  T.test('withDateFrom overwrites an End chosen earlier, even an earlier one', () => {
    T.eq(LG.words.withDateFrom({ dateFrom: '', dateTo: '2026-09-01', categories: [] }, '2026-10-05'), { dateFrom: '2026-10-05', dateTo: '2026-10-05', categories: [] });
  });
  T.test('withDateFrom: clearing Start leaves End alone', () => {
    T.eq(LG.words.withDateFrom({ dateFrom: '2026-10-05', dateTo: '2026-10-05', categories: [] }, ''), { dateFrom: '', dateTo: '2026-10-05', categories: [] });
  });
  T.test('weakBlanks lists every token whose lowercase is weak, in sentence order', () => {
    T.eq(LG.words.weakBlanks('Ala ma kota, ala ma psa', ['ala'], 'pl'), [{ index: 0, text: 'Ala' }, { index: 13, text: 'ala' }]);
    T.eq(LG.words.weakBlanks('x', [], 'pl'), []);
  });
  T.test('weakBlanks never asks for an optional word in brackets', () => {
    const t = 'Niszczyć (impf.) & Zniszczyć (pf.) plony';
    T.eq(LG.words.weakBlanks(t, ['impf', 'pf'], 'pl'), []);
    T.eq(LG.words.weakBlanks(t, ['impf', 'plony'], 'pl').map((g) => g.text), ['plony']);
    T.eq(LG.words.weakBlanks('to (to) x', ['to'], 'pl'), [{ index: 0, text: 'to' }], 'same word outside brackets stays');
    T.eq(LG.words.weakBlanks('(tak)', ['tak'], 'pl').length, 1, 'all bracketed: nothing is optional');
  });
  T.test('flipItem swaps source and target on a copy, keeping the id', () => {
    const item = { id: 'x1', source: 'kedi', target: 'kot', date: null, categories: ['a'] };
    T.eq(LG.words.flipItem(item), { id: 'x1', source: 'kot', target: 'kedi', date: null, categories: ['a'] });
    T.eq(item.target, 'kot', 'input is not mutated');
  });
  T.test('focusVerdict: worst result wins, empty is correct', () => {
    T.eq(LG.words.focusVerdict(['correct', 'almost']), 'almost');
    T.eq(LG.words.focusVerdict(['correct', 'wrong', 'almost']), 'wrong');
    T.eq(LG.words.focusVerdict([]), 'correct');
  });
})();
