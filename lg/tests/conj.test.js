(function () {
  const C = LG.conj;
  const P = [
    { id: 'ac-am', group: 'a', ending: 'ać', endings: ['am', 'asz', 'a', 'amy', 'acie', 'ają'] },
    { id: 'ac-e', group: 'a', ending: 'ać', endings: ['ę', 'esz', 'e', 'emy', 'ecie', 'ą'] },
    { id: 'owac', group: 'o', ending: 'ować', endings: ['uję', 'ujesz', 'uje', 'ujemy', 'ujecie', 'ują'] },
    { id: 'ic', group: 'i', ending: 'ić', endings: ['ę', 'isz', 'i', 'imy', 'icie', 'ą'] },
  ];
  const czytac = ['czytam', 'czytasz', 'czyta', 'czytamy', 'czytacie', 'czytają'];
  const pisac = ['piszę', 'piszesz', 'pisze', 'piszemy', 'piszecie', 'piszą'];

  T.test('regular verb has no changes', () => {
    const a = C.analyse('czytać', czytac, P);
    T.eq(a.patternId, 'ac-am');
    T.eq(a.tier, 'regular');
    T.eq(a.changes, []);
    T.eq(a.exceptions, []);
    T.eq(a.slots[0], { base: 'czyt', ending: 'am', changed: null });
  });
  T.test('pisać has a letter change', () => {
    const a = C.analyse('pisać', pisac, P);
    T.eq(a.patternId, 'ac-e');
    T.eq(a.tier, 'change');
    T.eq(a.changes, ['s → sz']);
    T.eq(a.slots[0], { base: 'pisz', ending: 'ę', changed: 'sz' });
  });
  T.test('longest ending wins', () => {
    const a = C.analyse('malować', ['maluję', 'malujesz', 'maluje', 'malujemy', 'malujecie', 'malują'], P);
    T.eq(a.patternId, 'owac');
    T.eq(a.tier, 'regular');
  });
  T.test('five of six keeps the pattern with an exception', () => {
    const a = C.analyse('dać', ['dam', 'dasz', 'da', 'damy', 'dacie', 'dadzą'], P);
    T.eq(a.patternId, 'ac-am');
    T.eq(a.tier, 'regular');
    T.eq(a.exceptions, [5]);
    T.eq(a.slots[5], { base: 'dadzą', ending: '', changed: null });
  });
  T.test('some slots change, others do not', () => {
    const a = C.analyse('puścić', ['puszczę', 'puścisz', 'puści', 'puścimy', 'puścicie', 'puszczą'], P);
    T.eq(a.tier, 'change');
    T.eq(a.slots[0].changed, 'szcz');
    T.eq(a.slots[1].changed, null);
    T.eq(a.slots[5].changed, 'szcz');
  });
  T.test('no present forms gives whole', () => {
    for (const pr of [null, [], ['a']]) {
      T.eq(C.analyse('być', pr, P), { patternId: null, tier: 'whole', slots: null, changes: [], exceptions: [] });
    }
  });
  T.test('promptFor modes', () => {
    const s = C.analyse('pisać', pisac, P).slots[0];
    T.eq(C.promptFor(s, 'ending'), { shown: 'pisz', expected: 'ę' });
    T.eq(C.promptFor(s, 'change'), { shown: 'pi', expected: 'szę' });
    T.eq(C.promptFor(s, 'whole'), { shown: '', expected: 'piszę' });
    T.eq(C.promptFor({ base: 'czyt', ending: 'am', changed: null }, 'change'), { shown: 'czyt', expected: 'am' });
  });
  T.test('grade delegates to the Polish checker', () => {
    T.eq(C.grade('piszę', 'piszę'), 'correct');
    T.eq(C.grade('pisze', 'piszę'), 'almost');
    T.eq(C.grade('', 'piszę'), 'wrong');
  });
})();
