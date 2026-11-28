# Random + guess aspect: the dropdown is about the answer

Date: 2026-11-28. A small fix in `lg/` only. Approved by the learner in chat. Revises `2026-11-25-aspect-guess-design.md`.

## Intent

The learner's words: "I pick rozważać and imp and it says it is wrong" and, when asked what the dropdown meant to them: "I was thinking that I was guessing the aspect of the answer that I was typing."

The first build asked for the aspect of the **shown** verb. The learner types the partner and naturally picks the aspect of **what they typed**, so correct play was scored Almost ("right verb, wrong aspect"). Checked first: the sheet row (`Rozważać (impf.) & Rozważyć (pf.)`, row 4694) and the grading were correct; only the meaning of the dropdown was the mismatch.

## Goals

1. The dropdown is the aspect of the **answer the learner types** (the partner verb): first option "My answer is…", then impf. and pf.
2. `gradeGuess(typed, picked, c, lang)` compares `picked` with `c.answerAspect` (was `c.shownKind`). Scoring is otherwise unchanged: right partner and right aspect as before; right partner, wrong aspect Almost; wrong partner Wrong.
3. The reveal line says `Aspect of <answer>: pf. ✓` or `You picked impf., but <answer> is pf.`; with no pick (Show answer) it states the answer's aspect.

## Non-goals

No change to the Random mode, directions, cards, or the fixed modes; no state change.

## Approaches

- **A. Change what the pick is compared with (picked):** one line in the core, new wording on the screen. The two aspects are opposites, so no information is lost.
- B. Add a setting for which verb the dropdown refers to: more UI for a choice the learner has already made.

## Left to the builder

Exact placeholder wording.
