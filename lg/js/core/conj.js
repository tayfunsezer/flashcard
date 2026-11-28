(function (LG) {
  // Pure analysis of a verb's six present forms against an injected pattern list.
  // Slots are indexed ja, ty, on, my, wy, oni.
  const MIN_MATCH = 5;

  function whole() {
    return { patternId: null, tier: 'whole', slots: null, changes: [], exceptions: [] };
  }

  function matches(pattern, present) {
    let n = 0;
    for (let i = 0; i < 6; i++) if (present[i].endsWith(pattern.endings[i])) n++;
    return n;
  }

  function pick(word, present, patterns) {
    let best = null;
    for (const p of patterns || []) {
      if (!p.ending || !word.endsWith(p.ending)) continue;
      const n = matches(p, present);
      if (n < MIN_MATCH) continue;
      if (!best || n > best.n || (n === best.n && p.ending.length > best.p.ending.length)) best = { p, n };
    }
    return best && best.p;
  }

  function analyse(word, present, patterns) {
    if (!Array.isArray(present) || present.length !== 6 || typeof word !== 'string') return whole();
    const p = pick(word, present, patterns);
    if (!p) return whole();
    const infBase = word.slice(0, word.length - p.ending.length);
    const slots = [];
    const exceptions = [];
    const changes = [];
    let changed = false;
    for (let i = 0; i < 6; i++) {
      const form = present[i];
      if (!form.endsWith(p.endings[i])) {
        exceptions.push(i);
        slots.push({ base: form, ending: '', changed: null });
        continue;
      }
      const base = form.slice(0, form.length - p.endings[i].length);
      let ch = null;
      if (base !== infBase) {
        let cp = 0;
        while (cp < infBase.length && cp < base.length && infBase[cp] === base[cp]) cp++;
        const cp2 = Math.min(cp, Math.max(infBase.length - 1, 0));
        ch = base.slice(cp2);
        const label = infBase.slice(cp2) + ' → ' + ch;
        if (!changes.includes(label)) changes.push(label);
        changed = true;
      }
      slots.push({ base, ending: p.endings[i], changed: ch });
    }
    return { patternId: p.id, tier: changed ? 'change' : 'regular', slots, changes, exceptions };
  }

  // Exception slots (ending === '') must be driven in 'whole' mode by callers.
  function promptFor(slot, mode) {
    if (mode === 'whole') return { shown: '', expected: slot.base + slot.ending };
    if (mode === 'change' && slot.changed) {
      return { shown: slot.base.slice(0, slot.base.length - slot.changed.length), expected: slot.changed + slot.ending };
    }
    return { shown: slot.base, expected: slot.ending };
  }

  function grade(typed, expected) {
    return LG.answer.checkAnswer(typed, expected, 'pl');
  }

  // Past table rows: [masculine slot, feminine slot] per person; slot 6 (-ło) is not shown.
  // In the plural, "masculine" is the form for a group with at least one man.
  const PAST_ROWS = [['ja', 0, 1], ['ty', 2, 3], ['on / ona', 4, 5], ['my', 7, 8], ['wy', 9, 10], ['oni / one', 11, 12]];
  function pastRows(past) {
    if (!Array.isArray(past) || past.length !== 13) return [];
    return PAST_ROWS.map(([who, m, f]) => ({ who, m: past[m], f: past[f] }));
  }

  // perfective: true, false or null (aspect not known).
  function tenseLabel(perfective) {
    if (perfective === true) return 'Future';
    if (perfective === false) return 'Present';
    return 'Present (future for perfective verbs)';
  }

  LG.conj = { analyse, promptFor, grade, pastRows, tenseLabel };
})(globalThis.LG = globalThis.LG || {});
