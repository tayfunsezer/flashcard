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
    T.eq(a.changes, ['śc → szcz']);
  });
  T.test('dawać changes w to j', () => {
    const a = C.analyse('dawać', ['daję', 'dajesz', 'daje', 'dajemy', 'dajecie', 'dają'], P);
    T.eq(a.changes, ['w → j']);
    T.eq(a.slots[0], { base: 'daj', ending: 'ę', changed: 'j' });
  });
  T.test('match count beats ending length; ties keep the first listed', () => {
    const six = ['am', 'asz', 'a', 'amy', 'acie', 'ają'];
    const long5 = { id: 'long', group: 'x', ending: 'zać', endings: ['am', 'asz', 'a', 'amy', 'acie', 'XX'] };
    const short6 = { id: 'short', group: 'x', ending: 'ać', endings: six };
    T.eq(C.analyse('kazać', ['kazam', 'kazasz', 'kaza', 'kazamy', 'kazacie', 'kazają'], [long5, short6]).patternId, 'short');
    const a = { id: 'a', group: 'x', ending: 'ać', endings: six };
    const b = { id: 'b', group: 'x', ending: 'ać', endings: six };
    T.eq(C.analyse('czytać', czytac, [a, b]).patternId, 'a');
    T.eq(C.analyse('czytać', czytac, [b, a]).patternId, 'b');
  });
  T.test('no candidate or too few matching slots gives whole', () => {
    const WHOLE = { patternId: null, tier: 'whole', slots: null, changes: [], exceptions: [] };
    T.eq(C.analyse('czytam', czytac, P), WHOLE);
    const four = { id: 'f', group: 'x', ending: 'ać', endings: ['am', 'asz', 'a', 'amy', 'XX', 'YY'] };
    T.eq(C.analyse('czytać', czytac, [four]), WHOLE);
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
  T.test('pastRows pairs masculine and feminine per person and skips -ło', () => {
    const past = ['pisałem', 'pisałam', 'pisałeś', 'pisałaś', 'pisał', 'pisała', 'pisało',
      'pisaliśmy', 'pisałyśmy', 'pisaliście', 'pisałyście', 'pisali', 'pisały'];
    T.eq(C.pastRows(past), [
      { who: 'ja', m: 'pisałem', f: 'pisałam' },
      { who: 'ty', m: 'pisałeś', f: 'pisałaś' },
      { who: 'on / ona', m: 'pisał', f: 'pisała' },
      { who: 'my', m: 'pisaliśmy', f: 'pisałyśmy' },
      { who: 'wy', m: 'pisaliście', f: 'pisałyście' },
      { who: 'oni / one', m: 'pisali', f: 'pisały' },
    ]);
  });
  T.test('pastRows returns [] for missing or short input', () => {
    T.eq(C.pastRows(null), []);
    T.eq(C.pastRows(['a', 'b']), []);
  });
  T.test('tenseLabel follows the aspect', () => {
    T.eq(C.tenseLabel(false), 'Present');
    T.eq(C.tenseLabel(true), 'Future');
    T.eq(C.tenseLabel(null), 'Present (future for perfective verbs)');
  });
})();
