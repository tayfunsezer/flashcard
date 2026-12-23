(function () {
  const X = LG.typeit;
  const at = (text, part, from) => {
    const s = text.indexOf(part, from || 0);
    return X.target(text, s, s + part.length, 'pl');
  };
  const words = (r) => r.tokens.map((t) => t.text);

  T.test('typeit: a part-word drag takes the whole words', () => {
    const r = at('Boję się ciemnego lasu.', 'ę ciem');
    T.eq(words(r), ['się', 'ciemnego']);
    T.eq(r.expected, 'się ciemnego');
  });

  T.test('typeit: a repeated word is the one pointed at', () => {
    const text = 'To jest to.';
    T.eq(at(text, 'to', 3).tokens[0].index, 8);
  });

  T.test('typeit: brackets stay balanced, and the whole text is kept as it is', () => {
    T.eq(at('Trzeba bać się (czegoś) teraz', 'bać się (czegoś').expected, 'bać się (czegoś)');
    T.eq(at('bać się (czegoś)', 'bać się (czegoś').expected, 'bać się (czegoś)');
  });

  T.test('typeit: nothing under the range', () => {
    T.eq(X.target('Tak, nie.', 3, 4, 'pl'), null);
  });
})();
