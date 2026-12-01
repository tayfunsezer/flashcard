(function (LG) {
  // Verb forms: several verbs at once. Pure helpers over verb views ({ word, perfective, forms }) as built by the Look up screen.
  const MAX = 5;
  const PERSONS = ['ja', 'ty', 'on / ona', 'my', 'wy', 'oni / one'];
  const IMPERATIVE = ['ty', 'my', 'wy'];
  const PAST = PERSONS.flatMap((p) => [p + ' (m)', p + ' (f)']);

  function add(list, view) {
    if (list.some((v) => v.word === view.word)) return { list, status: 'duplicate' };
    if (list.length >= MAX) return { list, status: 'full' };
    return { list: list.concat([view]), status: 'added' };
  }

  // The label of a verb's present: Future for perfective verbs, Present for imperfective, both when the aspect is unknown.
  function presentLabel(view) {
    return view.perfective === true ? 'Future' : view.perfective === false ? 'Present' : 'Present / Future';
  }

  function remove(list, word) {
    return list.filter((v) => v.word !== word);
  }

  // The tenses at least one verb has, in a fixed order. The present is called "Future" for perfective verbs.
  function tenseOptions(list) {
    const out = [];
    const withPresent = list.filter((v) => v.forms && v.forms.present);
    if (withPresent.length) {
      const same = withPresent.every((v) => v.perfective === withPresent[0].perfective);
      out.push({ id: 'present', label: same ? presentLabel(withPresent[0]) : 'Present / Future' });
    }
    if (list.some((v) => v.forms && v.forms.past)) out.push({ id: 'past', label: 'Past' });
    if (list.some((v) => v.forms && v.forms.imperative)) out.push({ id: 'imperative', label: 'Imperative' });
    return out;
  }

  function who(tense) {
    return tense === 'past' ? PAST.slice() : tense === 'imperative' ? IMPERATIVE.slice() : PERSONS.slice();
  }

  // Whole forms for one verb, aligned with who(tense); null where the verb has no such form.
  function cells(view, tense) {
    const forms = view.forms && view.forms[tense];
    if (!forms) return who(tense).map(() => null);
    if (tense === 'past') return LG.conj.pastRows(forms).flatMap((r) => [r.m, r.f]);
    return forms.slice();
  }

  LG.vcompare = { MAX, add, presentLabel, remove, tenseOptions, who, cells };
})(globalThis.LG = globalThis.LG || {});
