(function () {
  const L = LG.lemma;
  // Rule lines copied from data/verbs.json (SJP Hunspell), trimmed to what the fixture words need.
  const DATA = {"roles":{"B":"imperative","H":"past","J":"present","I":"present","k":"imperative"},"rules":{"B":[["ać","ejże","[il]ać"],["ać","ej","[il]ać"],["ać","ejmyż","[il]ać"],["ać","ejmy","[il]ać"],["ać","ejcież","[il]ać"],["ać","ejcie","[il]ać"],["ać","zże","[^s]sać"],["ać","z","[^s]sać"],["ać","zmyż","[^s]sać"],["ać","zmy","[^s]sać"],["ać","zcież","[^s]sać"],["ać","zcie","[^s]sać"],["iąć","nijże","[gmp]iąć"],["iąć","nij","[gmp]iąć"],["iąć","nijmy","[gmp]iąć"],["iąć","nijmyż","[gmp]iąć"],["iąć","nijcie","[gmp]iąć"],["iąć","nijcież","[gmp]iąć"]],"H":[["ć","łem","[^ąeśź]ć"],["ć","łam","[^ąeśź]ć"],["ć","łeś","[^ąeśź]ć"],["ć","łaś","[^ąeśź]ć"],["ć","ł","[^ąeśź]ć"],["ć","ła","[^ąeśź]ć"],["ć","ło","[^ąeśź]ć"],["ć","liśmy","[^ąeśź]ć"],["ć","łyśmy","[^ąeśź]ć"],["ć","liście","[^ąeśź]ć"],["ć","łyście","[^ąeśź]ć"],["ć","li","[^ąeśź]ć"],["ć","ły","[^ąeśź]ć"],["ć","łbym","[^ąeśź]ć"],["ć","łabym","[^ąeśź]ć"],["ć","łbyś","[^ąeśź]ć"],["ć","łabyś","[^ąeśź]ć"],["ć","łaby","[^ąeśź]ć"],["ć","łby","[^ąeśź]ć"],["ć","łoby","[^ąeśź]ć"],["ć","liby","[^ąeśź]ć"],["ć","łyby","[^ąeśź]ć"],["ć","libyście","[^ąeśź]ć"],["ć","libyśmy","[^ąeśź]ć"],["ć","łybyście","[^ąeśź]ć"],["ć","łybyśmy","[^ąeśź]ć"],["ć","łem","[^n]ąć"],["ąć","ęłam","[^n]ąć"],["ć","łeś","[^n]ąć"],["ąć","ęłaś","[^n]ąć"],["ć","ł","[^n]ąć"],["ąć","ęła","[^n]ąć"],["ąć","ęło","[^n]ąć"],["ąć","ęliśmy","[^n]ąć"],["ąć","ęłyśmy","[^n]ąć"],["ąć","ęliście","[^n]ąć"],["ąć","ęłyście","[^n]ąć"],["ąć","ęli","[^n]ąć"],["ąć","ęły","[^n]ąć"],["ć","łbym","[^n]ąć"],["ąć","ęłabym","[^n]ąć"],["ć","łbyś","[^n]ąć"],["ąć","ęłabyś","[^n]ąć"],["ć","łby","[^n]ąć"],["ąć","ęłaby","[^n]ąć"],["ąć","ęłoby","[^n]ąć"],["ąć","ęliby","[^n]ąć"],["ąć","ęłyby","[^n]ąć"],["ąć","ęlibyście","[^n]ąć"],["ąć","ęłybyście","[^n]ąć"],["ąć","ęlibyśmy","[^n]ąć"],["ąć","ęłybyśmy","[^n]ąć"]],"J":[["ać","eję","[il]ać"],["ać","ejesz","[il]ać"],["ać","eje","[il]ać"],["ać","ejemy","[il]ać"],["ać","ejecie","[il]ać"],["ać","eją","[il]ać"],["ać","zę","[^s]sać"],["ać","zesz","[^s]sać"],["ać","ze","[^s]sać"],["ać","zemy","[^s]sać"],["ać","zecie","[^s]sać"],["ać","zą","[^s]sać"]],"I":[["iąć","nę","[aeoouy]piąć"],["iąć","niesz","[aeoouy]piąć"],["iąć","nie","[aeoouy]piąć"],["iąć","niemy","[aeoouy]piąć"],["iąć","niecie","[aeoouy]piąć"],["iąć","ną","[aeoouy]piąć"],["ć","ę","[bfmnpw]ić"],["ć","sz","[bfmnpw]ić"],["ć","","[bfmnpw]ić"],["ć","my","[bfmnpw]ić"],["ć","cie","[bfmnpw]ić"],["ć","ą","[bfmnpw]ić"]],"k":[["obić","óbże","obić"],["obić","ób","obić"],["obić","óbmyż","obić"],["obić","óbmy","obić"],["obić","óbcież","obić"],["obić","óbcie","obić"]]},"verbs":["pisać/BHJ","zapiać/BHJ","zapiąć/BHI","robić/HIk","bać/H"]};
  const idx = LG.verbs.index(DATA);

  T.test('localRoots: a past form gives its verb and what the form is', () => {
    T.eq(L.localRoots(idx, 'pisałam'), [{ word: 'pisać', labels: ['1st person singular, feminine, past'] }]);
    T.eq(L.localRoots(idx, 'pisali'), [{ word: 'pisać', labels: ['3rd person plural, masculine personal, past'] }]);
    T.eq(L.localRoots(idx, 'pisało'), [{ word: 'pisać', labels: ['3rd person singular, neuter, past'] }]);
  });
  T.test('localRoots: present and imperative forms', () => {
    T.eq(L.localRoots(idx, 'piszę'), [{ word: 'pisać', labels: ['1st person singular, present/future'] }]);
    T.eq(L.localRoots(idx, 'robi'), [{ word: 'robić', labels: ['3rd person singular, present/future'] }]);
    T.eq(L.localRoots(idx, 'piszcie'), [{ word: 'pisać', labels: ['2nd person plural, imperative'] }]);
    T.eq(L.localRoots(idx, 'rób'), [{ word: 'robić', labels: ['2nd person singular, imperative'] }]);
  });
  T.test('localRoots: capitals and accent-free typing find the verb', () => {
    T.eq(L.localRoots(idx, 'PISALEM').map((r) => r.word), ['pisać']);
    T.eq(L.localRoots(idx, '  Pisałem. ').map((r) => r.word), ['pisać']);
    T.eq(L.localRoots(idx, 'rob').map((r) => r.word), ['robić']);
  });
  T.test('localRoots: a form two verbs share lists both, accent-exact first', () => {
    T.eq(L.localRoots(idx, 'zapiąłem').map((r) => r.word), ['zapiąć', 'zapiać']);
    T.eq(L.localRoots(idx, 'zapiałem').map((r) => r.word), ['zapiać', 'zapiąć']);
    T.eq(L.localRoots(idx, 'zapialem').map((r) => r.word), ['zapiać', 'zapiąć']); // no accents: data order
  });
  T.test('localRoots: verbs found in the learner\'s own rows come first among equals', () => {
    T.eq(L.localRoots(idx, 'zapialem', ['zapiąć']).map((r) => r.word), ['zapiąć', 'zapiać']);
    T.eq(L.localRoots(idx, 'zapiałem', ['zapiąć']).map((r) => r.word), ['zapiać', 'zapiąć']); // exact still wins
  });
  T.test('localRoots: a leading or trailing się is dropped', () => {
    T.eq(L.localRoots(idx, 'bałem się').map((r) => r.word), ['bać']);
    T.eq(L.localRoots(idx, 'się bałam').map((r) => r.word), ['bać']);
  });
  T.test('localRoots: one verb with several matching slots lists each label once', () => {
    const r = L.localRoots(idx, 'pisała');
    T.eq(r.length, 1);
    T.eq(r[0].labels, ['3rd person singular, feminine, past']);
  });
  T.test('localRoots: no match, empty input and the infinitive itself give []', () => {
    T.eq(L.localRoots(idx, 'kot'), []);
    T.eq(L.localRoots(idx, ''), []);
    T.eq(L.localRoots(idx, '   '), []);
    T.eq(L.localRoots(idx, null), []);
    T.eq(L.localRoots(idx, 'pisać'), []); // the infinitive is LG.verbs.find's job
  });
})();
