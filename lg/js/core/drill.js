(function (LG) {
  // Verb drill (pure): single forms typed from memory; each stays in the queue until typed right NEEDED times.
  const GAP = 3; // other questions between two asks of one form
  const NEEDED = 2;
  const MAX_VERBS = 5;
  const TENSES = ['present', 'past', 'imperative'];
  const PRESENT = ['ja', 'ty', 'on / ona', 'my', 'wy', 'oni / one'];
  const IMPERATIVE = ['ty', 'my', 'wy'];
  // [person, slot in the 13 past forms]; slot 6 (neuter -ło) is not asked.
  const PAST = [['ja (m)', 0], ['ja (f)', 1], ['ty (m)', 2], ['ty (f)', 3], ['on', 4], ['ona', 5], ['my (m)', 7], ['my (f)', 8],
    ['wy (m)', 9], ['wy (f)', 10], ['oni', 11], ['one', 12]];

  function label(tense, perfective) {
    if (tense !== 'present') return tense;
    return perfective === true ? 'future' : perfective === false ? 'present' : 'present / future';
  }

  // view = { word, perfective, forms: { present, alt, past, imperative } }, tenses = { present, past, imperative }.
  function build(view, tenses) {
    const out = [];
    const f = (view && view.forms) || {};
    const push = (tense, i, who, accept) => out.push({ key: view.word + '|' + tense + '|' + i, word: view.word, tense, who,
      label: label(tense, view.perfective), accept: [...new Set(accept.filter(Boolean))] });
    if (tenses.present && f.present) f.present.forEach((form, i) => push('present', i, PRESENT[i], [form].concat((f.alt || []).map((a) => a[i]))));
    if (tenses.past && f.past) PAST.forEach(([who, i]) => push('past', i, who, [f.past[i]]));
    if (tenses.imperative && f.imperative) f.imperative.forEach((form, i) => push('imperative', i, IMPERATIVE[i], [form]));
    return out;
  }

  function create(items, rand) {
    const byKey = {};
    for (const it of items) byKey[it.key] = it;
    return { byKey, queue: LG.rng.shuffle(items.map((i) => i.key), rand), right: {}, misses: {}, total: items.length };
  }

  function current(s) {
    return s.queue.length ? s.byKey[s.queue[0]] : null;
  }

  // ok = the current form was typed right. A miss starts its count again.
  function answer(s, ok) {
    if (!s.queue.length) return s;
    const key = s.queue[0];
    const queue = s.queue.slice(1);
    const right = Object.assign({}, s.right, { [key]: ok ? (s.right[key] || 0) + 1 : 0 });
    const misses = ok ? s.misses : Object.assign({}, s.misses, { [key]: (s.misses[key] || 0) + 1 });
    if (right[key] < NEEDED) queue.splice(Math.min(GAP, queue.length), 0, key);
    return Object.assign({}, s, { queue, right, misses });
  }

  function progress(s) {
    return { done: s.total - s.queue.length, total: s.total };
  }

  function missed(s) {
    return Object.keys(s.misses).map((k) => ({ item: s.byKey[k], misses: s.misses[k] })).sort((a, b) => b.misses - a.misses);
  }

  const RANK = { wrong: 0, almost: 1, correct: 2 };
  // "się" is optional on both sides.
  const bare = (x) => LG.text.normalizeCell(String(x == null ? '' : x)).split(' ').filter((w) => !/^si[ęe][.!?]?$/i.test(w)).join(' ');

  function grade(typed, item) {
    let best = 'wrong';
    for (const exp of item.accept) {
      const r = LG.answer.checkAnswer(bare(typed), bare(exp), 'pl');
      if (RANK[r] > RANK[best]) best = r;
    }
    return best;
  }

  function merge(a, b) {
    const out = { present: a.present || b.present || null, alt: a.present ? a.alt || [] : b.alt || [],
      past: a.past || b.past || null, imperative: a.imperative || b.imperative || null };
    return out;
  }

  function missing(forms) {
    return TENSES.filter((t) => !forms || !forms[t]);
  }

  function withDefaults(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const verbs = Array.isArray(r.verbs) ? [...new Set(r.verbs.filter((v) => typeof v === 'string' && v !== ''))].slice(0, MAX_VERBS) : [];
    const t = r.tenses && typeof r.tenses === 'object' ? r.tenses : {};
    let tenses = { present: t.present !== false, past: t.past !== false, imperative: t.imperative !== false };
    if (!TENSES.some((k) => tenses[k])) tenses = { present: true, past: true, imperative: true };
    return { verbs, tenses };
  }

  LG.drill = { GAP, NEEDED, TENSES, label, build, create, current, answer, progress, missed, grade, merge, missing, withDefaults };
})(globalThis.LG = globalThis.LG || {});
