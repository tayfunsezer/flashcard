# Cloze: practise only the words you missed (design)

Date: 2026-12-06. Status: implemented (approved by the user 2026-12-06). Size: a project (core + Home + Cloze + Summary + tests).

## Intent and why
In Cloze "whole expression" mode (`settings.ask === 'whole'`) the learner types the full sentence. On fixed expressions they keep failing the same few words, and retyping the entire sentence for one slip is overwhelming. They want a way to drill only the failed words, **still inside the full sentence**: words already right are shown filled in, only the failed words are blank, each as its own input in the gap.

The user's original request, verbatim:

> In cloze mode I need such a mode that when I work on a full sentence mode, sometimes I keep making mistakes on a fixed expresions. I need a setup that would then allow me to work only on those failed words of mine. But I need it to be configurable at any flexible time like in the bginng of cloze mode and maybe right after when I finish cloze mode.  it is quote overwhelming to wite full sentences for one mistake. And I still want this to be done on full sentece mode/ Inthe uI you can for example fill out the part of the sentence i made correct already and expect me to fill the mistaken parts.

## Goals
- Remember which words were wrong in each sentence (from whole-expression answers), until the user loads new words.
- Choose at the start of every Cloze round whether it is a focus round, and offer the same choice on the Summary screen after a round.
- Focus round: sentence shown with correct words filled in; one inline input per missed word; per-gap feedback.

## Non-goals / anti-goals
- No change to normal word mode or normal whole mode scoring.
- No app-chosen words beyond "what you missed" (see user study routine: no app-picked words).
- Must not touch user-curated Pinned words.
- Focus rounds must not move Leitner boxes, XP, combo or streak (practice only, like `picked`).

## Decisions (the user's)
- Memory lasts until a new word file is loaded; the choice to use it is made per Cloze round (default off, not persisted between rounds).
- Inline input per gap from the start (approach C).

## Approaches considered
- **A** separate per-sentence missed list + single input for all blanks (reuses word-mode multi-blank): simplest, but one verdict per sentence.
- **B** auto-pin missed words: least code, but clobbers hand-made pins.
- **C (chosen)** A's storage with an input inside each gap: per-word feedback, more UI work (focus movement, special letters, phone keyboards).

## Design
**Data.** `progress[id].weak: string[]` = missed word keys (lowercased via `LG.text.lower`, in sentence order, deduped). Validated in `LG.state.withDefaults` (drop if not a non-empty string array). Items gone from the file are ignored; a changed sentence gets a new id, so old entries orphan naturally ("new words" = clean slate). Exported with progress like `pin`.

**Core (pure, tested first), `lg/js/core/play.js` or `words.js`:**
- `weakFromDiff(diff, expectedTokens, lang)`: words flagged wrong, accent-only or missing by `LG.answer.diffWords` -> keys. Accent slips count.
- `addWeak(state, id, keys)` (union), `clearWeak(state, id, keys)` (remove typed-right words; delete field when empty), `weakIds(ids, progress)`.
- `weakBlanks(item, weak, lang)` -> blank descriptors `{index, text}` for tokens whose lowercased text is in `weak` (all occurrences).

**Recording.** In whole mode only, after a non-correct answer in a normal round, call `addWeak` with the diff's words (also on "Show answer": all words of the sentence are not blanked then; record nothing, as nothing was compared; builder may revisit).

**Home.** In the Play card, when `ask === 'whole'`: a toggle "Missed words only (N sentences)" always shown in whole mode (N = sentences with `weak` among the current pool). `ui.focus`, default off, not saved. Applies to Cloze only; Cloze tile's id list becomes `weakIds(pool)` when on. Disabled with "No missed words yet" when 0.

**Cloze screen.** New `focus` mode param (practice-only, like `picked`: `track.practice` true). Sentence rendered as text runs; for each blank token an inline `<input>` sized to the word length; correct words plain. Enter/Tab/auto-advance moves to the next gap; special-letter buttons and Hint act on the focused gap; Submit checks every gap (`checkAnswer`), marks each gap correct/almost/wrong, shows the answer under wrong gaps. Words typed right are removed from `weak` (`clearWeak`); wrong ones stay. Sentence result for the round tally = wrong if any gap wrong, almost if any almost, else correct. Missed sentences return at the end of the round, as in other modes.

**Implemented differently from the first draft:** Show answer in a focus round marks all gaps wrong; an 'almost' sentence does not return later in the same round (LG.round semantics) and stays in `weak`.

**Summary.** After a whole-mode Cloze round (normal or focus), if any sentence has `weak` words: button "Missed words only (N)" -> `go('cloze', { ids, mode: 'focus' })`. A focus round's own Summary has no practice buttons; while words remain, its primary button "Missed words again (N)" replays this round's sentences that still have missed words, otherwise "All missed words cleared.".

## Constraints
- Match lg conventions: IIFE modules on `window.LG`, core pure + tests (`lg/tests`, `node lg/tests/run-node.js`), UI in `js/ui/screens`, runs from `file://`. Refresh-file hooks (`app.activeRound.onDataset`) must keep working in the new screen.
- Add new test files to `tests/manifest.js`.

## Left to the builder
Gap input sizing and tab order, copy of labels, where exactly the helpers live, keyboard behaviour on phones, summary wording, Show-answer handling, check in light/dark at phone width via Claude in Chrome.
