(function () {
  const M = LG.morph;
  // Rule lines copied from data/verbs.json (SJP Hunspell), trimmed to what the fixture words need.
  const DATA = {
    roles: {'B': 'imperative', 'H': 'past', 'J': 'present', 'I': 'present', 'k': 'imperative', 'h': 'present'},
    rules: {
      B: [
        ['ać', 'zże', '[^s]sać'],
        ['ać', 'z', '[^s]sać'],
        ['ać', 'zmyż', '[^s]sać'],
        ['ać', 'zmy', '[^s]sać'],
        ['ać', 'zcież', '[^s]sać'],
        ['ać', 'zcie', '[^s]sać'],
        ['yć', 'ądźże', 'być'],
        ['yć', 'ądź', 'być'],
        ['yć', 'ądźmy', 'być'],
        ['yć', 'ądźmyż', 'być'],
        ['yć', 'ądźcie', 'być'],
        ['yć', 'ądźcież', 'być'],
      ],
      H: [
        ['ć', 'łem', '[^ąeśź]ć'],
        ['ć', 'łam', '[^ąeśź]ć'],
        ['ć', 'łeś', '[^ąeśź]ć'],
        ['ć', 'łaś', '[^ąeśź]ć'],
        ['ć', 'ł', '[^ąeśź]ć'],
        ['ć', 'ła', '[^ąeśź]ć'],
        ['ć', 'ło', '[^ąeśź]ć'],
        ['ć', 'liśmy', '[^ąeśź]ć'],
        ['ć', 'łyśmy', '[^ąeśź]ć'],
        ['ć', 'liście', '[^ąeśź]ć'],
        ['ć', 'łyście', '[^ąeśź]ć'],
        ['ć', 'li', '[^ąeśź]ć'],
        ['ć', 'ły', '[^ąeśź]ć'],
        ['ć', 'łbym', '[^ąeśź]ć'],
        ['ć', 'łabym', '[^ąeśź]ć'],
        ['ć', 'łbyś', '[^ąeśź]ć'],
        ['ć', 'łabyś', '[^ąeśź]ć'],
        ['ć', 'łaby', '[^ąeśź]ć'],
        ['ć', 'łby', '[^ąeśź]ć'],
        ['ć', 'łoby', '[^ąeśź]ć'],
        ['ć', 'liby', '[^ąeśź]ć'],
        ['ć', 'łyby', '[^ąeśź]ć'],
        ['ć', 'libyście', '[^ąeśź]ć'],
        ['ć', 'libyśmy', '[^ąeśź]ć'],
        ['ć', 'łybyście', '[^ąeśź]ć'],
        ['ć', 'łybyśmy', '[^ąeśź]ć'],
      ],
      J: [
        ['ać', 'zę', '[^s]sać'],
        ['ać', 'zesz', '[^s]sać'],
        ['ać', 'ze', '[^s]sać'],
        ['ać', 'zemy', '[^s]sać'],
        ['ać', 'zecie', '[^s]sać'],
        ['ać', 'zą', '[^s]sać'],
        ['ać', 'ę', 'jać'],
        ['ać', 'esz', 'jać'],
        ['ać', 'e', 'jać'],
        ['ać', 'emy', 'jać'],
        ['ać', 'ecie', 'jać'],
        ['ać', 'ą', 'jać'],
      ],
      I: [
        ['ić', 'zę', 'sić'],
        ['ć', 'sz', 'sić'],
        ['ć', '', 'sić'],
        ['ć', 'my', 'sić'],
        ['ć', 'cie', 'sić'],
        ['ić', 'zą', 'sić'],
        ['ć', 'ę', '[bfmnpw]ić'],
        ['ć', 'sz', '[bfmnpw]ić'],
        ['ć', '', '[bfmnpw]ić'],
        ['ć', 'my', '[bfmnpw]ić'],
        ['ć', 'cie', '[bfmnpw]ić'],
        ['ć', 'ą', '[bfmnpw]ić'],
        ['ć', 'm', '[bcdfghijlkmnstwzż]ać'],
        ['ć', 'sz', '[bcdfghijlkmnstwzż]ać'],
        ['ć', '', '[bcdfghijlkmnstwzż]ać'],
        ['ć', 'my', '[bcdfghijlkmnstwzż]ać'],
        ['ć', 'cie', '[bcdfghijlkmnstwzż]ać'],
        ['ć', 'ją', '[bcdfghijlkmnstwzż]ać'],
      ],
      k: [
        ['sić', 'śże', 'sić'],
        ['sić', 'ś', 'sić'],
        ['sić', 'śmyż', 'sić'],
        ['sić', 'śmy', 'sić'],
        ['sić', 'ścież', 'sić'],
        ['sić', 'ście', 'sić'],
        ['obić', 'óbże', 'obić'],
        ['obić', 'ób', 'obić'],
        ['obić', 'óbmyż', 'obić'],
        ['obić', 'óbmy', 'obić'],
        ['obić', 'óbcież', 'obić'],
        ['obić', 'óbcie', 'obić'],
        ['ć', 'jże', '[^błp]ać'],
        ['ć', 'j', '[^błp]ać'],
        ['ć', 'jmyż', '[^błp]ać'],
        ['ć', 'jmy', '[^błp]ać'],
        ['ć', 'jcież', '[^błp]ać'],
        ['ć', 'jcie', '[^błp]ać'],
      ],
      h: [
        ['ć', 'm', 'dać'],
        ['ć', 'sz', 'dać'],
        ['ć', '', 'dać'],
        ['ć', 'my', 'dać'],
        ['ć', 'cie', 'dać'],
        ['ć', 'dzą', 'dać'],
      ],
    },
  };
  const f = (word, flags) => M.forms(DATA, { word, flags });

  // Real rule lines from data/verbs.json whose SJP order is not the person order (ja, ty, on, my, wy, oni).
  const REAL = {
    roles: { B: 'imperative', H: 'past', I: 'present', J: 'present', k: 'imperative', X: 'present' },
    rules: {
      H: [
        ['ć', 'łem', '[^ąeśź]ć'],
        ['ć', 'łam', '[^ąeśź]ć'],
        ['ć', 'łeś', '[^ąeśź]ć'],
        ['ć', 'łaś', '[^ąeśź]ć'],
        ['ć', 'ł', '[^ąeśź]ć'],
        ['ć', 'ła', '[^ąeśź]ć'],
        ['ć', 'ło', '[^ąeśź]ć'],
        ['ć', 'liśmy', '[^ąeśź]ć'],
        ['ć', 'łyśmy', '[^ąeśź]ć'],
        ['ć', 'liście', '[^ąeśź]ć'],
        ['ć', 'łyście', '[^ąeśź]ć'],
        ['ć', 'li', '[^ąeśź]ć'],
        ['ć', 'ły', '[^ąeśź]ć'],
        ['ć', 'łbym', '[^ąeśź]ć'],
        ['ć', 'łabym', '[^ąeśź]ć'],
        ['ć', 'łbyś', '[^ąeśź]ć'],
        ['ć', 'łabyś', '[^ąeśź]ć'],
        ['ć', 'łaby', '[^ąeśź]ć'],
        ['ć', 'łby', '[^ąeśź]ć'],
        ['ć', 'łoby', '[^ąeśź]ć'],
        ['ć', 'liby', '[^ąeśź]ć'],
        ['ć', 'łyby', '[^ąeśź]ć'],
        ['ć', 'libyście', '[^ąeśź]ć'],
        ['ć', 'libyśmy', '[^ąeśź]ć'],
        ['ć', 'łybyście', '[^ąeśź]ć'],
        ['ć', 'łybyśmy', '[^ąeśź]ć'],
        ['nąć', 'łem', 'a[bd]nąć'],
        ['nąć', 'łeś', 'a[bd]nąć'],
        ['nąć', 'ł', 'a[bd]nąć'],
        ['nąć', 'łam', 'a[bd]nąć'],
        ['nąć', 'łaś', 'a[bd]nąć'],
        ['nąć', 'ła', 'a[bd]nąć'],
        ['nąć', 'ło', 'a[bd]nąć'],
        ['nąć', 'liśmy', 'a[bd]nąć'],
        ['nąć', 'liście', 'a[bd]nąć'],
        ['nąć', 'li', 'a[bd]nąć'],
        ['nąć', 'łyśmy', 'a[bd]nąć'],
        ['nąć', 'łyście', 'a[bd]nąć'],
        ['nąć', 'ły', 'a[bd]nąć'],
        ['nąć', 'łbym', 'a[bd]nąć'],
        ['nąć', 'łbyś', 'a[bd]nąć'],
        ['nąć', 'łby', 'a[bd]nąć'],
        ['nąć', 'łabym', 'a[bd]nąć'],
        ['nąć', 'łabyś', 'a[bd]nąć'],
        ['nąć', 'łaby', 'a[bd]nąć'],
        ['nąć', 'łoby', 'a[bd]nąć'],
        ['nąć', 'liby', 'a[bd]nąć'],
        ['nąć', 'łyby', 'a[bd]nąć'],
        ['nąć', 'libyście', 'a[bd]nąć'],
        ['nąć', 'łybyście', 'a[bd]nąć'],
        ['nąć', 'libyśmy', 'a[bd]nąć'],
        ['nąć', 'łybyśmy', 'a[bd]nąć'],
      ],
      I: [
        ['ścić', 'szczę', 'ścić'],
        ['ć', 'sz', 'ścić'],
        ['ć', '', 'ścić'],
        ['ć', 'cie', 'ścić'],
        ['ć', 'my', 'ścić'],
        ['ścić', 'szczą', 'ścić'],
        ['ąć', 'ę', 'nąć'],
        ['ąć', 'iesz', 'nąć'],
        ['ąć', 'ie', 'nąć'],
        ['ąć', 'iemy', 'nąć'],
        ['ąć', 'iecie', 'nąć'],
        ['ć', '', 'nąć'],
      ],
      k: [
        ['cić', 'ćże', 'ścić'],
        ['cić', 'ć', 'ścić'],
        ['cić', 'ćmyż', 'ścić'],
        ['cić', 'ćmy', 'ścić'],
        ['cić', 'ćcież', 'ścić'],
        ['cić', 'ćcie', 'ścić'],
      ],
      B: [
        ['znąć', 'źnijże', '[^r]znąć'],
        ['znąć', 'źnij', '[^r]znąć'],
        ['znąć', 'źnijmy', '[^r]znąć'],
        ['znąć', 'źnijmyż', '[^r]znąć'],
        ['znąć', 'źnijcie', '[^r]znąć'],
        ['znąć', 'źnijcież', '[^r]znąć'],
        ['tać', 'czże', '[kłop]tać'],
        ['tać', 'cz', '[kłop]tać'],
        ['tać', 'czmyż', '[kłop]tać'],
        ['tać', 'czmy', '[kłop]tać'],
        ['tać', 'czcież', '[kłop]tać'],
        ['tać', 'czcie', '[kłop]tać'],
      ],
      J: [
        ['ąć', 'ę', 'znąć'],
        ['ć', '', 'znąć'],
        ['znąć', 'źniesz', 'znąć'],
        ['znąć', 'źnie', 'znąć'],
        ['znąć', 'źniemy', 'znąć'],
        ['znąć', 'źniecie', 'znąć'],
        ['tać', 'czę', '[ąop]tać'],
        ['tać', 'czesz', '[ąop]tać'],
        ['tać', 'cze', '[ąop]tać'],
        ['tać', 'czemy', '[ąop]tać'],
        ['tać', 'czecie', '[ąop]tać'],
        ['tać', 'czą', '[ąop]tać'],
        ['tać', 'cę', '[op]tać'],
        ['tać', 'cesz', '[op]tać'],
        ['tać', 'ce', '[op]tać'],
        ['tać', 'cemy', '[op]tać'],
        ['tać', 'cecie', '[op]tać'],
        ['tać', 'cą', '[op]tać'],
      ],
      X: [['', 'a', 'xa'], ['', 'b', 'xa'], ['', 'c', 'xa'], ['', 'd', 'xa'], ['', 'e', 'xa'], ['', 'f', 'xa']],
    },
  };
  const real = (word, flags) => M.forms(REAL, { word, flags });

  T.test('apply returns every matching rule in order', () => {
    T.eq(M.apply(DATA.rules.J, 'pisać'), ['piszę', 'piszesz', 'pisze', 'piszemy', 'piszecie', 'piszą']);
    T.eq(M.apply(DATA.rules.J, 'xyz'), []);
  });
  T.test('pisać: present, past start, imperative', () => {
    const r = f('pisać', 'BHJ');
    T.eq(r.present, ['piszę', 'piszesz', 'pisze', 'piszemy', 'piszecie', 'piszą']);
    T.eq(r.past.length, 13);
    T.eq(r.past.slice(0, 5), ['pisałem', 'pisałam', 'pisałeś', 'pisałaś', 'pisał']);
    T.eq(r.imperative, ['pisz', 'piszmy', 'piszcie']);
    T.eq(r.alt, []);
  });
  T.test('prosić (flag I) present starts proszę, prosisz, prosi', () => {
    T.eq(f('prosić', 'HIk').present.slice(0, 3), ['proszę', 'prosisz', 'prosi']);
  });
  T.test('robić imperative is rób, róbmy, róbcie', () => {
    T.eq(f('robić', 'HIk').imperative, ['rób', 'róbmy', 'róbcie']);
  });
  T.test('dać (flag h) present ends dadzą', () => {
    const p = f('dać', 'Hhk').present;
    T.eq(p[p.length - 1], 'dadzą');
  });
  T.test('być has no present forms', () => {
    const r = f('być', 'BH');
    T.eq(r.present, null);
    T.ok(r.past && r.past.length === 13);
  });
  T.test('a second present flag fills alt', () => {
    const r = f('bajać', 'IJ');
    T.eq(r.present, ['bajam', 'bajasz', 'baja', 'bajamy', 'bajacie', 'bajają']);
    T.eq(r.alt, [['baję', 'bajesz', 'baje', 'bajemy', 'bajecie', 'bają']]);
  });
  T.test('a flag with the wrong count for the verb is ignored', () => {
    const r = f('xyz', 'J');
    T.eq(r.present, null);
    T.eq(r.past, null);
    T.eq(r.imperative, null);
  });
  T.test('present is put into person slots by ending (puścić: my and wy swapped in the rules)', () => {
    T.eq(real('puścić', 'HIk').present, ['puszczę', 'puścisz', 'puści', 'puścimy', 'puścicie', 'puszczą']);
    T.eq(real('puścić', 'HIk').imperative, ['puść', 'puśćmy', 'puśćcie']);
  });
  T.test('present by ending: grzęznąć has oni second in the rules', () => {
    T.eq(real('grzęznąć', 'BJ').present, ['grzęznę', 'grzęźniesz', 'grzęźnie', 'grzęźniemy', 'grzęźniecie', 'grzęzną']);
  });
  T.test('imperative by ending: grzęznąć rules list -my before -myż', () => {
    T.eq(real('grzęznąć', 'BJ').imperative, ['grzęźnij', 'grzęźnijmy', 'grzęźnijcie']);
  });
  T.test('twelve present forms make two variants (szeptać)', () => {
    const r = real('szeptać', 'BJ');
    T.eq(r.present, ['szepczę', 'szepczesz', 'szepcze', 'szepczemy', 'szepczecie', 'szepczą']);
    T.eq(r.alt, [['szepcę', 'szepcesz', 'szepce', 'szepcemy', 'szepcecie', 'szepcą']]);
    T.eq(r.imperative, ['szepcz', 'szepczmy', 'szepczcie']);
  });
  T.test('past is put into slots by ending (bladnąć lists the masculine forms first)', () => {
    T.eq(real('bladnąć', 'HI').past, ['bladłem', 'bladłam', 'bladłeś', 'bladłaś', 'bladł', 'bladła', 'bladło',
      'bladliśmy', 'bladłyśmy', 'bladliście', 'bladłyście', 'bladli', 'bladły']);
    T.eq(real('bladnąć', 'HI').present, ['bladnę', 'bladniesz', 'bladnie', 'bladniemy', 'bladniecie', 'bladną']);
  });
  T.test('six present forms that do not sort into persons keep the rule order', () => {
    T.eq(real('xa', 'X').present, ['xaa', 'xab', 'xac', 'xad', 'xae', 'xaf']);
  });
})();
