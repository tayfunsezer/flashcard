# Row picker: pick rows of the loaded file, export them or practise them once

Date: 2026-11-28. A feature in `lg/` only (`fc/` untouched). Status: draft, waiting for the learner's approval.

## Intent and why

The learner's request (IDEA 2: Row picker for loaded files):

> When I load a file, a UI that shows EACH ROW of that file. In that UI I can pick specific words, one by one, and then do one of: a) Extract the picked rows as JSON, in the format my existing system already knows how to load. b) Mark the picked rows as study candidates, so they appear in ALL of the test modes. ... I want to take that to the next level: pick a custom group of rows and study exactly those online, instead of being limited to the home filter.

Decisions made in the conversation:

- **Not marks.** "Mark is something that I specifically set during working on a file or set of home filter ... I need it to be independent from marking." So the picker never reads or writes `progress[id].star`, and the existing marked export is not involved.
- **One-off.** The picked set is used once; nobody wants to see its progress. Not saved, not named.
- **Practice-only.** "Answers shouldn't count": no Leitner box, due date, XP, combo/streak or study-set movement.
- **The list is the Home filter.** "Base for this list gonna be the home filter." The picker narrows the loaded file by the filter you already set (dates, categories), then you pick individual rows from that.
- **Approach A** (a new `picked` mode in the existing games), chosen over a throwaway-state swap (would overwrite real progress if the tab closes mid-round, because `setState` saves on every call) and a separate simple practice screen (does not cover all test modes).

## Goals

1. Once a file is loaded, Home has a **Pick words** button. It opens a screen listing the rows that pass the current Home filter (`LG.words.filterItems(app.ctx.items, app.filters)`, file order; with no filter set, that is every row). The filter is shown as its usual chips on the picker, read-only; changing it is done on Home: checkbox, target, source (and its date or category as small text when present). A search box (matches target or source, accent-folded via `LG.text.fold`), Select all shown / Select none (both act on the rows currently listed), and a live count.
2. **Export picked as JSON** writes the quiz JSON (`question` = source, answer = target, `correctIndex`, up to 3 distractors) through the shared `LG.marked.quizEntries`, so the file loads in `lg` and in `fc` exactly as the marked export does. File name `picked-<name>-YYYY-MM-DD.json` (same name clean-up as `exportFileName`). It downloads via `LG.dom.download`.
3. **Study these**: buttons for Cloze, Multiple Choice, Flashcards and Pair Match. Each starts a shuffled round of the picked ids that the game can play (`LG.play.eligibleIds`, so MC drops rows that cannot show four options, with the same reason text as Home). The summary's "Play again" replays the same picked set.
4. In `picked` mode no game writes anything that counts: no `answerPrompt`, `reanswerPrompt`, `matchBoard`, `completeRound`, no `studySet` change, no XP.

## Non-goals and anti-goals

- No saved, named or multi-set groups; no progress per set; no persistence across reload.
- No change to marks, the Home filter, the quiz JSON format, or `lg.state` (no VERSION bump).
- No new file format; loading is untouched (the picker works on whatever the loader already produced: Google Sheet export, JSON, others).
- Failure even if it "works": a picked round that moves any box, XP or streak.

## Design

**Filter and picks.** Picks are remembered by id, not by what is visible. If you change the Home filter after picking, earlier picks stay in the set; the picker shows "N picked (K not in the current filter)" so nothing is hidden silently, and Export and Study these use the whole set. Clear empties it. (My call.)

**State.** `app.picked` is a plain in-memory `Set` of item ids on `LG.app` (not in `lg.state`, not in IndexedDB). It survives moving between screens in one session, is emptied by a **Clear** button, and is pruned to existing ids whenever the dataset changes (load or Refresh file). A page reload empties it.

**Pure core** (`js/core/picked.js`, new, tests first in `tests/picked.test.js`; add to `index.html` and `tests/manifest.js` in the same dependency order, after `marked.js`):
- `search(items, query)` returns the rows matching the query (empty query = all), folded and case-insensitive.
- `toggle(set, id)`, `setAll(set, ids, on)` return a new Set (immutable, like the rest of the core).
- `prune(set, items)` drops ids that no longer exist.
- `quiz(items, set, lang, rand)` = `LG.marked.quizEntries(items, items.filter((it) => set.has(it.id)), lang, rand)`.
- `fileName(datasetName, iso)` reuses the `exportFileName` logic with the `picked-` prefix (extract the shared clean-up rather than copy it).

**Round plumbing.**
- `app.roundIds(game, mode)`: new case `mode === 'picked'` returns `startRound(eligibleIds(picked items, game, ...))`, ignoring the Home filter.
- Each of `cloze.js`, `mc.js`, `flashcards.js`, `match.js`: when `params.mode === 'picked'`, the shared `roundTracker`/answer path uses a no-op for state writes. The single place to gate is the existing `track.counts` / `answerWord` / board-save call sites; a `picked` round counts nothing. Stars, pins and hints stay available because they are the learner's own notes, not answers (my call).
- `summary.js`: for `picked`, hide Moved/XP/streak lines and the revenge and marked suggestions; "Play again" calls `roundIds(game, 'picked')`; add "Back to picker".
- Refresh in a game (`app.activeRound`) keeps working: ids are remapped by the games as today, and `prune` runs afterwards.

**UI** (`js/ui/screens/picker.js`, new, registered in `index.html`; CSS in `css/app.css`, reusing the `mm-row`/`mm-toolbar` look of the Manage marked screen, tokens only, dark mode via the existing tokens). The rows list is long, so render all rows but keep it as a plain list (no per-keystroke full re-render of the toolbar; only the list re-draws on search).

## Constraints

Classic scripts, IIFE modules, `file://` works, no build. Preserve each file's line endings (check `git diff --stat`). Banners via `app.banner`. Commits carry no AI attribution (project rule).

## Approaches considered

| | Trade-off | Verdict |
|---|---|---|
| A. `picked` mode in the existing games | Touches four games and the summary; everything else (Play again, Refresh, eligibility) reused | **Chosen** |
| B. Throwaway state while playing | Games barely change, but `setState` saves to localStorage, so closing the tab mid-round overwrites real progress | Rejected |
| C. One simple practice screen | Untouched games, but only two modes | Rejected: wants all modes |

## Left to the builder

Exact copy and layout of the picker screen, where the Home button sits, how the no-write gate is threaded through `roundTracker` and `matchBoard` in the least invasive way, and test coverage for "a picked round leaves `app.state` byte-identical" (a test over the pure gate plus a browser check per game).

## Verification

`node tests/run-node.js` passes with the new tests. In the browser (Claude in Chrome, both themes, phone width): pick rows, export (reload the file in lg and fc), play each game in picked mode and compare `localStorage['lg.state']` before and after (identical, apart from stars/pins/hints if the learner used them).
