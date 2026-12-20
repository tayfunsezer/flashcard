# Cloze direction: implementation plan

**Goal:** Target → Source in Cloze shows the Polish and blanks the translation.

**Spec:** `lg/docs/superpowers/specs/2026-12-20-cloze-direction-design.md`

**Approach:** the Cloze screen works on a flipped copy of each item (same id), so blanks, hints and grading need no second code path. No new dependencies.

**Review focus:**
- A Target → Source round must not write `pin` or `weak`, nor offer "Fix the missed words" at the end.
- A word pinned in Polish must not affect which translation word is blanked.
- The speak button must still read Polish, including on gap repeats.
- Refresh file during a flipped round must show the edited text.
- Pinned and Missed words only rounds stay Polish-typing with the toggle on Target → Source.

## Task 1: core helper (test first)
- `LG.words.flipItem(item)`: a copy with `source` and `target` swapped; input not changed.
- Test in `lg/tests/words.test.js`; run `node tests/run-node.js`, see it fail, implement, see it pass.

## Task 2: Cloze screen
- `cloze.js`: `flipped` = direction `t2s` and mode not `pinned`; read when the round starts.
- Answer language, rarity and special letters come from the flipped items.
- Flipped: ignore `pin`, skip `addWeak`, no clickable words or pin row, speak the original target.
- `clozefocus.drill`: optional `clueLang` and `speak`.
- `summary.js`: no "Fix the missed words" after a flipped round.

## Task 3: Home, docs, check
- Cloze tile says "Type the missing translation word." when flipped; toggle label names Cloze.
- Update `lg/README.md` and `lg/CLAUDE.md`.
- Browser check of both directions, One word and Whole expression.
- Commit on `feat/cloze-direction`; no merge or push without your go-ahead.
