(function (LG) {
  // Roots of Polish verb forms (spec 2026-12-21-verb-root-lookup-design.md). Pure; fetch is injected.
  // localRoots reads the SJP verb data (data/verbs.json through LG.verbs and LG.morph); the other parts are below.
  const SIE = /^si[eę]\s+|\s+si[eę]$/;
  const PREFIX = 3; // candidate verbs share this many leading (folded) letters with the typed form

  const PERSON = ['1st person singular', '2nd person singular', '3rd person singular', '1st person plural', '2nd person plural', '3rd person plural'];
  const IMPERATIVE_PERSON = [PERSON[1], PERSON[3], PERSON[4]];
  // The 13 past slots of LG.morph.forms: person index, gender.
  const PAST = [[0, 'm'], [0, 'f'], [1, 'm'], [1, 'f'], [2, 'm'], [2, 'f'], [2, 'n'], [3, 'm'], [3, 'f'], [4, 'm'], [4, 'f'], [5, 'm'], [5, 'f']];
  const GENDER = { m: 'masculine', f: 'feminine', n: 'neuter' };
  const GENDER_PLURAL = { m: 'masculine personal', f: 'non-masculine personal' };

  function pastLabel(i) {
    const [p, g] = PAST[i];
    const plural = p >= 3;
    return PERSON[p] + ', ' + (plural ? GENDER_PLURAL[g] : GENDER[g]) + ', past';
  }

  // [folded form, label] for every present, past and imperative form of one verb entry.
  function formLabels(forms) {
    const out = [];
    const present = [forms.present].concat(forms.alt || []);
    for (const list of present) (list || []).forEach((f, i) => { if (f) out.push([f, PERSON[i] + ', present/future']); });
    (forms.past || []).forEach((f, i) => { if (f && PAST[i]) out.push([f, pastLabel(i)]); });
    (forms.imperative || []).forEach((f, i) => { if (f) out.push([f, IMPERATIVE_PERSON[i] + ', imperative']); });
    return out;
  }

  function clean(text) {
    return LG.text.stripEdges(LG.text.lower(LG.text.normalizeCell(String(text == null ? '' : text)), 'pl')).replace(SIE, '').trim();
  }

  // Verbs of the local SJP data that have the typed form: [{ word, labels }]. Accent-exact matches come first, then
  // verbs in `prefer` (the learner's own words), then data order. The infinitive itself is not a form here.
  function localRoots(idx, text, prefer) {
    const typed = clean(text);
    if (!typed) return [];
    const q = LG.text.fold(typed, 'pl');
    const want = new Set(prefer || []);
    const hits = [];
    let order = 0;
    for (const [key, words] of idx.byKey) {
      const n = Math.min(PREFIX, key.length - 1); // a short verb (bać → bał) changes its stem early
      if (q.slice(0, n) !== key.slice(0, n)) continue;
      for (const word of words) {
        order++;
        const e = LG.verbs.entry(idx, word);
        const forms = LG.morph.forms(idx.data, e);
        const exactLabels = [];
        const foldedLabels = [];
        for (const [form, label] of formLabels(forms)) {
          if (LG.text.fold(form, 'pl') !== q) continue;
          const into = LG.text.lower(form, 'pl') === typed ? exactLabels : foldedLabels;
          if (!into.includes(label)) into.push(label);
        }
        // Accents matter when the typed form has them right: piszę is not pisze.
        const labels = exactLabels.length ? exactLabels : foldedLabels;
        if (labels.length) hits.push({ word, labels, exact: exactLabels.length > 0, pref: want.has(word), order });
      }
    }
    hits.sort((a, b) => (b.exact - a.exact) || (b.pref - a.pref) || (a.order - b.order));
    return hits.map((h) => ({ word: h.word, labels: h.labels }));
  }

  LG.lemma = { localRoots };
})(globalThis.LG = globalThis.LG || {});
