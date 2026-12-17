(function () {
  const P = LG.play, S = LG.state;
  T.test('answerPrompt: schedule, combo, xp', () => {
    let r = P.answerPrompt(S.defaultState(), 'a', 'correct', { hints: 0 }, 0, 4);
    T.eq([r.combo, r.xp, r.state.xp, r.state.progress.a.box], [5, 15, 15, 1]);
    r = P.answerPrompt(r.state, 'a', 'wrong', {}, 0, r.combo);
    T.eq([r.combo, r.xp, r.state.progress.a.revenge], [0, 0, true]);
  });
  T.test('answerPrompt updates an active study set', () => {
    const st = S.defaultState();
    st.studySet = LG.study.createStudySet({ by: 'date', value: '2025-12-13', game: 'cloze' }, ['a'], LG.rng.seeded(1));
    const r = P.answerPrompt(st, 'a', 'almost', {}, 0, 0);
    T.ok(LG.study.isFinished(r.state.studySet));
    T.eq(P.completeRound(r.state, '2025-12-13').studySet, null);
  });
  T.test('study set ignores ids already done or outside the set', () => {
    const st = S.defaultState();
    st.studySet = LG.study.createStudySet({ by: 'date', value: 'x', game: 'cloze' }, ['a', 'b'], LG.rng.seeded(1));
    let r = P.answerPrompt(st, 'a', 'correct', {}, 0, 0);
    const before = r.state.studySet;
    T.eq(before.done, ['a']);
    for (const res of ['wrong', 'correct']) {
      const s2 = P.answerPrompt(r.state, 'a', res, {}, 0, 0).state.studySet;
      T.eq([s2.queue, s2.done], [before.queue, before.done]);
      const s3 = P.matchBoard(r.state, { ids: ['a', 'z'], missedIds: res === 'wrong' ? ['a', 'z'] : [], seconds: 60 }, 0).state.studySet;
      T.eq([s3.queue, s3.done], [before.queue, before.done]);
    }
  });
  T.test('matchBoard', () => {
    const r = P.matchBoard(S.defaultState(), { ids: ['a', 'b'], missedIds: ['b'], seconds: 60 }, 0);
    T.eq(r.state.progress.a.box, 1);
    T.eq(r.state.progress.b.revenge, true);
    T.eq(r.xp, 8);
  });
  T.test('finishDaily leaves progress alone', () => {
    const r = P.finishDaily(S.defaultState(), '2025-12-13', true);
    T.eq([r.xp, r.state.daily.won, r.state.streak.current], [30, true, 1]);
    T.eq(r.state.progress, {});
  });
  T.test('pins and rotation', () => {
    let st = P.setPin(S.defaultState(), 'a', 'kedi');
    T.eq(st.progress.a.pin, ['kedi']);
    st = P.advanceRotation(st, 'a');
    T.eq(st.progress.a.rot, 1);
    T.eq(P.setPin(st, 'a', null).progress.a.pin, null);
  });
  T.test('eligibleIds: cloze, match, flashcards take every item', () => {
    const its = [{ id: 's', target: 'Bugün hava çok güzel' }, { id: 't', target: 'kedi' }, { id: 'u', target: 'nie sprawiedliwe' }];
    T.eq(LG.play.eligibleIds(its, 'cloze', 'pl'), ['s', 't', 'u']);
    T.eq(LG.play.eligibleIds(its, 'match', 'pl'), ['s', 't', 'u']);
    T.eq(LG.play.eligibleIds(its, 'flashcards', 'pl'), ['s', 't', 'u']);
    T.eq(LG.play.eligibleIds(its, 'mc', 'pl'), ['s', 't', 'u']);
  });
  T.test('startRound returns a shuffled copy with every id', () => {
    const ids = Array.from({ length: 25 }, (_, i) => 'i' + i);
    const out = P.startRound(ids, LG.rng.seeded(3));
    T.eq(out.length, 25);
    T.eq(out.slice().sort(), ids.slice().sort());
    T.ok(out.join() !== ids.join(), 'order changed');
    T.eq(ids[0], 'i0');
  });
  T.test('boards splits ids into consecutive boards of up to 6', () => {
    const ids = Array.from({ length: 14 }, (_, i) => 'i' + i);
    T.eq(P.boards(ids, 6).map((b) => b.length), [6, 6, 2]);
    T.eq(P.boards(ids, 6)[2], ['i12', 'i13']);
    T.eq(P.boards(['a', 'b', 'c'], 6), [['a', 'b', 'c']]);
    T.eq(P.boards([], 6), []);
  });
  T.test('mcEligibleIds: terms need 4 terms; sentences need 4 distinct cloze words', () => {
    const term = (id, w) => ({ id, target: w, categories: ['A'] });
    const sent = (id, w) => ({ id, target: w, categories: ['A'] });
    const rarity = (its) => LG.words.buildRarity(its, 'en');
    let its = [term('a', 'cat'), term('b', 'dog'), term('c', 'bird')];
    T.eq(P.mcEligibleIds(its, rarity(its), 'en'), []);
    its = its.concat([term('d', 'fish')]);
    T.eq(P.mcEligibleIds(its, rarity(its), 'en'), ['a', 'b', 'c', 'd']);
    const s1 = sent('s1', 'the quick brown foxes jumped'), s2 = sent('s2', 'lazy sleepy dogs rested quietly');
    its = [term('a', 'cat'), s1, s2];
    T.eq(P.mcEligibleIds(its, rarity(its), 'en'), ['s1', 's2']);
    const lean = [s1, term('a', 'cat')];
    T.eq(P.mcEligibleIds(lean, rarity(lean), 'en'), []);
    its = [term('a', 'cat'), term('b', 'dog'), term('c', 'bird'), term('d', 'fish'), s1];
    T.eq(P.mcEligibleIds(its, rarity(its), 'en'), ['a', 'b', 'c', 'd']);
  });
  T.test('mcEligibleIds whole needs 4 distinct targets', () => {
    const it = (id, t, extra) => Object.assign({ id, target: t, categories: ['A'] }, extra);
    const rarity = (its) => LG.words.buildRarity(its, 'en');
    let its = [it('a', 'the quick brown foxes jumped'), it('b', 'lazy sleepy dogs rested quietly'), it('c', 'a very long walk home'), it('d', 'The Quick Brown Foxes Jumped')];
    T.eq(P.mcEligibleIds(its, rarity(its), 'en', 'whole'), []);
    its = [its[0], its[1], its[2], it('d', 'we ate dinner late tonight')];
    T.eq(P.mcEligibleIds(its, rarity(its), 'en', 'whole'), ['a', 'b', 'c', 'd']);
    const own = [it('a', 'one two three four five', { options: ['x', 'y', 'z'] }), it('b', 'one two three four five')];
    T.eq(P.mcEligibleIds(own, rarity(own), 'en', 'whole'), ['a']);
  });
  T.test('eligibleIds restricts mc to the given set', () => {
    const its = [{ id: 's', target: 'Bugün hava çok güzel' }, { id: 't', target: 'kedi' }];
    T.eq(P.eligibleIds(its, 'mc', 'tr', new Set(['t'])), ['t']);
    T.eq(P.eligibleIds(its, 'cloze', 'tr', new Set(['t'])), ['s', 't']);
  });
  T.test('mcEligibleIds: a sentence with its own options counts without cloze words', () => {
    const s = { id: 's', target: 'jedno dwa trzy cztery pięć', categories: ['A'], options: ['x y z w', 'a b c d', 'e f g h'] };
    const bare = { id: 'b', target: 'jedno dwa trzy cztery pięć', categories: ['A'] };
    const its = [s, bare];
    T.eq(P.mcEligibleIds(its, LG.words.buildRarity(its, 'pl'), 'pl'), ['s']);
  });
  T.test('togglePinWord keeps sentence order and removes on second click', () => {
    const toks = LG.text.tokenize('Nie boję się ciemności', 'pl');
    let st = LG.play.togglePinWord(LG.state.defaultState(), 'x', 'się', toks, 'pl');
    st = LG.play.togglePinWord(st, 'x', 'boję', toks, 'pl');
    T.eq(st.progress.x.pin, ['boję', 'się']);
    st = LG.play.togglePinWord(st, 'x', 'Się', toks, 'pl');
    T.eq(st.progress.x.pin, ['boję']);
    st = LG.play.togglePinWord(st, 'x', 'boję', toks, 'pl');
    T.eq(st.progress.x.pin, null);
  });
  T.test('setPin normalises to array or null', () => {
    const s0 = LG.state.defaultState();
    T.eq(LG.play.setPin(s0, 'a', 'kedi').progress.a.pin, ['kedi']);
    T.eq(LG.play.setPin(s0, 'a', []).progress.a.pin, null);
  });
  T.test('marked helpers', () => {
    const p = { a: { star: true }, b: { star: true, pin: ['x', 'y'] }, c: { pin: ['x'] }, d: { box: 1 } };
    T.ok(LG.play.isMarked(p.a) && LG.play.isMarked(p.b) && !LG.play.isMarked(p.c) && !LG.play.isMarked(p.d) && !LG.play.isMarked(undefined));
    T.eq(LG.play.markedIds(['d', 'b', 'c', 'a', 'e'], p), ['b', 'a']);
    T.eq(LG.play.practiceIds(['a', 'b'], ['b', 'c']), ['a', 'b', 'c']);
    T.eq(LG.play.practiceLabel(1, 0, 1), 'Practice the 1 word you missed');
    T.eq(LG.play.practiceLabel(0, 2, 2), 'Practice the 2 words you marked');
    T.eq(LG.play.practiceLabel(3, 2, 4), 'Practice 4 words — 3 missed, 2 marked');
    T.eq(LG.play.practiceLabel(1, 0, 1, true), 'Retype the 1 sentence you missed');
    T.eq(LG.play.practiceLabel(0, 2, 2, true), 'Retype the 2 sentences you marked');
    T.eq(LG.play.practiceLabel(3, 2, 4, true), 'Retype 4 sentences: 3 missed, 2 marked');
  });
  T.test('stars', () => {
    const S = LG.state;
    let st = S.defaultState();
    st = LG.play.toggleStar(st, 'a');
    T.ok(LG.play.isMarked(st.progress.a));
    st = LG.play.setPin(st, 'a', ['się']);
    st = LG.play.toggleStar(st, 'a');
    T.ok(!LG.play.isMarked(st.progress.a));
    T.eq(st.progress.a.pin, ['się']);
    const toks = LG.text.tokenize('boję się', 'pl');
    st = LG.play.togglePinWord(S.defaultState(), 'b', 'boję', toks, 'pl');
    T.ok(LG.play.isMarked(st.progress.b));
    st = LG.play.clearStars(st, ['b']);
    T.ok(!LG.play.isMarked(st.progress.b));
  });
  T.test('clearStars on a subset keeps the other marks, pins and progress', () => {
    const base = { progress: { a: { star: true, pin: ['x'], box: 3, seen: 5 }, b: { star: true }, c: { star: true, box: 2 } } };
    const st = LG.play.clearStars(LG.state.withDefaults(base), ['a', 'c']);
    T.eq([st.progress.a.star, st.progress.a.pin, st.progress.a.box, st.progress.a.seen], [false, ['x'], 3, 5]);
    T.eq([st.progress.b.star, st.progress.c.star, st.progress.c.box], [true, false, 2]);
  });
  T.test('reanswerPrompt: wrong then right ends as one right answer', () => {
    const s0 = S.defaultState();
    const before = s0.progress.a;
    const first = P.answerPrompt(s0, 'a', 'wrong', {}, 0, 0).state;
    T.eq(first.progress.a.box, 0);
    const again = P.reanswerPrompt(first, 'a', before, 'correct', 1000);
    T.eq([again.progress.a.box, again.progress.a.revenge, again.xp], [1, false, first.xp]);
  });
  T.test('reanswerPrompt: right then wrong ends as one wrong answer', () => {
    const s0 = P.answerPrompt(S.defaultState(), 'a', 'correct', {}, 0, 0).state;
    const first = P.answerPrompt(s0, 'a', 'correct', {}, 0, 0).state;
    T.eq(first.progress.a.box, 2);
    const again = P.reanswerPrompt(first, 'a', s0.progress.a, 'wrong', 1000);
    T.eq([again.progress.a.box, again.progress.a.revenge], [0, true]);
  });
  T.test('reanswerPrompt keeps a star set after the first answer, and the same result changes nothing', () => {
    const s0 = S.defaultState();
    const first = P.toggleStar(P.answerPrompt(s0, 'a', 'correct', {}, 0, 0).state, 'a');
    const again = P.reanswerPrompt(first, 'a', undefined, 'correct', 5);
    T.eq([again.progress.a.star, again.progress.a.box], [true, 1]);
    const twice = P.reanswerPrompt(again, 'a', undefined, 'correct', 5);
    T.eq(twice.progress.a, again.progress.a);
  });
  T.test('reanswerPrompt updates the study set to follow the latest answer', () => {
    const s0 = S.defaultState();
    s0.studySet = LG.study.createStudySet({ by: 'date', value: 'x', game: 'cloze' }, ['a', 'b'], LG.rng.seeded(1));
    const first = P.answerPrompt(s0, 'a', 'wrong', {}, 0, 0).state;
    const again = P.reanswerPrompt(first, 'a', undefined, 'correct', 0);
    T.ok(again.studySet.done.includes('a'));
    T.ok(!again.studySet.queue.includes('a'));
  });
  T.test('remapBoards renames and drops ids only from the given board on; empty boards are omitted', () => {
    const plan = [['a', 'b'], ['c', 'd'], ['e']];
    const out = P.remapBoards(plan, 1, new Map([['c', 'c2']]), new Set(['e']));
    T.eq(out, [['a', 'b'], ['c2', 'd']]);
    T.eq(plan, [['a', 'b'], ['c', 'd'], ['e']], 'input is not mutated');
    T.eq(P.remapBoards(plan, 0, new Map([['a', 'a2']]), new Set(['b'])), [['a2'], ['c', 'd'], ['e']]);
  });
  T.test('practiceAnswer: xp and combo like answerPrompt, progress untouched', () => {
    const st = S.defaultState();
    st.progress = { a: { box: 2, due: 5, seen: true } };
    let r = P.practiceAnswer(st, 'correct', 4);
    T.eq([r.combo, r.xp, r.state.xp], [5, 15, 15]);
    T.ok(r.state.progress === st.progress);
    T.ok(r.state.studySet === st.studySet);
    r = P.practiceAnswer(st, 'wrong', 4);
    T.eq([r.combo, r.xp, r.state.xp], [0, 0, 0]);
    T.ok(r.state.progress === st.progress);
    T.eq(P.practiceAnswer(st, 'almost', 0).xp, 5);
  });
  T.test('eligibleIds aspect filter', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    T.eq(P.eligibleIds(items, 'aspect', 'pl', null, new Set(['b'])), ['b']);
    T.eq(P.eligibleIds(items, 'cloze', 'pl', null, new Set(['b'])), ['a', 'b', 'c']);
  });
  T.test('setHint stores a trimmed hint on the progress entry and leaves scheduling alone', () => {
    let st = P.answerPrompt(S.defaultState(), 'a', 'correct', {}, 0, 0).state;
    st = P.toggleStar(st, 'a');
    const before = st.progress.a;
    const next = P.setHint(st, 'a', '  zabujić ~ burza, storm  ');
    T.eq(P.hintOf(next.progress.a), 'zabujić ~ burza, storm');
    T.eq([next.progress.a.box, next.progress.a.seen, next.progress.a.due, next.progress.a.star], [before.box, before.seen, before.due, before.star]);
    T.eq(P.hintOf(st.progress.a), '');
    T.ok(next !== st);
  });
  T.test('setHint creates an entry for an unseen word without making it seen', () => {
    const next = P.setHint(S.defaultState(), 'n', 'storm');
    T.eq(P.hintOf(next.progress.n), 'storm');
    T.ok(!next.progress.n.seen && !next.progress.n.box);
  });
  T.test('setHint with empty or blank text removes the hint; unknown word plus blank changes nothing', () => {
    let st = P.setHint(S.defaultState(), 'a', 'x');
    st = P.setHint(st, 'a', '   ');
    T.eq(P.hintOf(st.progress.a), '');
    T.ok(!('hint' in st.progress.a));
    const fresh = S.defaultState();
    T.ok(P.setHint(fresh, 'zz', '') === fresh);
  });
  T.test('setHint keeps line breaks inside the text and caps the length', () => {
    T.eq(P.hintOf(P.setHint(S.defaultState(), 'a', 'one\ntwo').progress.a), 'one\ntwo');
    T.eq(P.hintOf(P.setHint(S.defaultState(), 'a', 'x'.repeat(900)).progress.a).length, P.MAX_HINT);
    T.eq(P.MAX_HINT, 500);
    T.eq(P.hintOf(undefined), '');
  });
  T.test('addWeak stores missed keys, keeps pin, unions without duplicates', () => {
    let st = P.setPin(S.defaultState(), 'a', ['x']);
    st = P.addWeak(st, 'a', ['x']);
    T.eq(st.progress.a.weak, ['x']);
    T.eq(st.progress.a.pin, ['x']);
    st = P.addWeak(P.addWeak(S.defaultState(), 'a', ['x', 'y']), 'a', ['x', 'y']);
    T.eq(st.progress.a.weak, ['x', 'y']);
    T.ok(!('seen' in st.progress.a) && !('box' in st.progress.a));
    const fresh = S.defaultState();
    T.ok(P.addWeak(fresh, 'a', []) === fresh);
  });
  T.test('clearWeak removes keys, drops the field when empty, ignores unknown ids', () => {
    let st = P.addWeak(S.defaultState(), 'a', ['x', 'y']);
    st = P.clearWeak(st, 'a', ['x']);
    T.eq(st.progress.a.weak, ['y']);
    st = P.clearWeak(st, 'a', ['y']);
    T.ok(!('weak' in st.progress.a));
    const fresh = S.defaultState();
    T.ok(P.clearWeak(fresh, 'zz', ['x']) === fresh);
  });
  T.test('weakIds keeps the ids that have weak words, in order', () => {
    const st = P.addWeak(P.addWeak(S.defaultState(), 'c', ['x']), 'a', ['y']);
    T.eq(P.weakIds(['a', 'b', 'c'], st.progress), ['a', 'c']);
  });

  const SENT = 'Ja się boję ciemności';
  const toks = (s) => LG.text.tokenize(s, 'pl');
  T.test('addPins pins a group in sentence order and stars; repeats change nothing', () => {
    let st = P.addPins(S.defaultState(), 'a', ['boję', 'się'], toks(SENT), 'pl');
    T.eq(st.progress.a.pin, ['się', 'boję']);
    T.eq(st.progress.a.star, true);
    T.eq(P.addPins(st, 'a', ['się'], toks(SENT), 'pl').progress.a.pin, ['się', 'boję']);
  });
  T.test('addPins ignores words that are not whole words of the sentence (part-of-word selection)', () => {
    const st = P.addPins(S.defaultState(), 'a', ['ję', 'cie'], toks(SENT), 'pl');
    T.eq([st.progress.a && st.progress.a.pin, st.progress.a && st.progress.a.star], [undefined, undefined]);
    const mixed = P.addPins(S.defaultState(), 'a', ['ję', 'boję'], toks(SENT), 'pl');
    T.eq(mixed.progress.a.pin, ['boję']);
  });
  T.test('addPins with a word that occurs twice pins it once', () => {
    const s2 = 'się boję, że się boję';
    let st = P.addPins(S.defaultState(), 'a', ['się'], toks(s2), 'pl');
    st = P.addPins(st, 'a', ['się'], toks(s2), 'pl');
    T.eq(st.progress.a.pin, ['się']);
    T.eq(P.removePins(st, 'a', ['się'], 'pl').progress.a.pin, null);
  });
  T.test('removePins removes only those words, last one gives null, star stays', () => {
    let st = P.addPins(S.defaultState(), 'a', ['się', 'boję'], toks(SENT), 'pl');
    st = P.removePins(st, 'a', ['Się'], 'pl');
    T.eq(st.progress.a.pin, ['boję']);
    st = P.removePins(st, 'a', ['boję'], 'pl');
    T.eq([st.progress.a.pin, st.progress.a.star], [null, true]);
  });
  T.test('pinnedIds keeps ids with a pin, in input order; clearPins nulls pins and keeps stars', () => {
    let st = P.addPins(P.addPins(S.defaultState(), 'c', ['się'], toks(SENT), 'pl'), 'a', ['boję'], toks(SENT), 'pl');
    T.eq(P.pinnedIds(['a', 'b', 'c'], st.progress), ['a', 'c']);
    st = P.clearPins(st, ['a', 'c']);
    T.eq(P.pinnedIds(['a', 'b', 'c'], st.progress), []);
    T.eq([st.progress.a.star, st.progress.c.star], [true, true]);
  });
})();
