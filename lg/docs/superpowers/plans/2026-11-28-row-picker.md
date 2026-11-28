# Row picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From Home, pick individual rows out of the Home-filtered words, then export the picks as quiz JSON or practise exactly those words in Cloze, Multiple Choice, Flashcards or Pair Match, with nothing counting toward progress.

**Architecture:** A small pure module `LG.picked` (search, toggle, prune, quiz, file name, per-game eligibility) is unit-tested. The picked set lives in memory on `LG.app.picked`. A new round mode `'picked'` flows through the four existing games; one flag on `roundTracker` plus a few guarded call sites make that mode write nothing that counts. A new `picker` screen lists the filtered rows.

**Tech Stack:** Classic scripts, IIFE modules on `window.LG`, in-repo test runner (`node tests/run-node.js`), headless/real browser check for the UI.

**Spec:** `lg/docs/superpowers/specs/2026-11-28-row-picker-design.md`

## Global Constraints

- `lg/` only; `fc/` untouched. Works from `file://` (classic scripts, no modules, no build, no npm).
- Picks are independent of marks: never read or write `progress[id].star`; the marked export and `LG.play.markedIds` are not involved.
- The picked set is in memory only: not in `lg.state`, not in IndexedDB; no `LG.state.VERSION` bump. Page reload empties it.
- A `picked` round must not call `answerPrompt`, `reanswerPrompt`, `matchBoard`, `completeRound`, `advanceRotation`, touch `studySet`, or award XP/combo/streak. Stars, pins and hints keep working (spec's call).
- Export format: quiz JSON via `LG.marked.quizEntries`; file name `picked-<name>-YYYY-MM-DD.json`.
- Picker list = `LG.words.filterItems` with the Home filter (`app.filters`), file order; picks are remembered by id, so Export and Study use the whole set even for rows outside the current filter (the screen says "N picked (K not in the current filter)").
- Calm UI: tokens only, dark mode, phone width, no emoji in chrome. `css/app.css` is CRLF; `summary.js`, `mc.js` are CRLF; `flashcards.js` has mixed endings. Preserve each file's endings (check `git diff --stat` after each task).
- New core file goes into `index.html` and `tests/manifest.js` in the same dependency order (after `marked.js`), its test into `manifest.tests`.
- Commits carry **no AI attribution** (no `Co-Authored-By`), per `lg/CLAUDE.md`.
- Node comes from nvm: `source ~/.nvm/nvm.sh` before `node tests/run-node.js`; never brew.
- Work on a branch `feat/row-picker`, not on `main`.

## Review Focus

1. Picked words that are no longer in the file after Refresh or a new load: they are dropped, never crash a round (Task 1 `prune`, Task 2 hook).
2. Multiple Choice with fewer than 4 picked words, or picked words MC cannot play: disabled with a reason, not an empty or broken round (Task 1 `gameIds`).
3. A search that matches nothing, and Select all with a search active: acts only on the listed rows, an empty list shows a message (Task 1 `search`, Task 4).
4. Going Back and re-answering a word, or the automatic "Again" repeat, inside a picked round: still writes nothing (Task 3).
5. A picked round ending: no streak update and no study-set removal, and the summary's practise buttons start another *picked* (practice-only) round, not a counting `review` round (Task 3, Task 4).

---

### Task 1: Pure `LG.picked` module and shared file-name builder

**Files:**
- Create: `js/core/picked.js`, `tests/picked.test.js`
- Modify: `js/core/marked.js` (`exportFileName`), `tests/marked.test.js`, `index.html`, `tests/manifest.js`

**Interfaces:**
- Consumes: `LG.marked.quizEntries(items, selected, lang, rand)`, `LG.text.fold(s, lang)`, `LG.play.eligibleIds(items, game, lang, mcIds)`, `LG.play.MC_OPTIONS`.
- Produces (all pure, never mutate arguments):
  - `LG.picked.search(items: Item[], query: string, lang: string) → Item[]`: items whose `source` or `target` contains the query after `LG.text.fold`; empty/blank query returns a copy of `items`.
  - `LG.picked.toggle(set: Set<string>, id: string) → Set<string>` (new Set).
  - `LG.picked.setAll(set: Set<string>, ids: string[], on: boolean) → Set<string>` (adds or removes exactly `ids`, leaves other ids alone).
  - `LG.picked.prune(set: Set<string>, items: Item[]) → Set<string>` (only ids that exist in `items`).
  - `LG.picked.pickedItems(items: Item[], set: Set<string>) → Item[]` (file order).
  - `LG.picked.quiz(items: Item[], set: Set<string>, lang: string, rand: () => number) → entry[]` (= `quizEntries(items, pickedItems(items, set), lang, rand)`, distractors drawn from all `items`).
  - `LG.picked.fileName(datasetName: string, iso: string) → string` → `picked-<name>-<iso>.json`.
  - `LG.picked.gameIds(items: Item[], set: Set<string>, game: string, lang: string, mcIds: Set<string>) → { ids: string[], reason: string | null }`: ids the game can play among picked items; `reason` is `'Pick some words first'` when the set is empty, `'No picked words work in this game'` when none are playable, and for `mc` also when fewer than `LG.play.MC_OPTIONS` ids are playable: `'Needs at least 4 picked words'`.
  - `LG.marked.exportFileName(datasetName, iso, prefix = 'marked')`: the clean-up also strips a leading `picked-`; existing outputs unchanged.

- [ ] **Step 1: Write the failing tests** in `tests/picked.test.js` (IIFE like `marked.test.js`). Names and assertions:
  - `picked search is accent- and case-insensitive on both sides`: items `[kot/cat, łódź/boat]`; `search(items,'LODZ','pl')` → only łódź; `search(items,'CAT','pl')` → only kot; `search(items,'  ','pl')` → both; `search(items,'zzz','pl')` → `[]`.
  - `picked toggle and setAll are immutable`: `toggle` adds then removes and leaves the input Set unchanged; `setAll(set,['a','b'],true)` keeps an unrelated `'c'`; `setAll(set,['a'],false)` removes only `'a'`.
  - `picked prune drops ids that are not in the items`: result has only existing ids.
  - `picked quiz round-trips through jsonToDataset with the same ids`: build 5 items with `rowsToDataset(..., { learnColumn: 1 })`, pick items 0 and 4, `quiz(items,set,'pl',LG.rng.seeded(3))` has length 2, each entry has 4 options and a valid `correctIndex`, and `jsonToDataset(JSON.stringify(quiz),'picked-x.json').items.map(id)` equals the two picked ids.
  - `picked fileName`: `fileName('polish.xlsx','2026-11-28')` → `picked-polish-2026-11-28.json`; `fileName('picked-polish-2026-11-10.json','2026-11-28')` → `picked-polish-2026-11-28.json`; `fileName('Sample data','2026-11-28')` → `picked-sample-2026-11-28.json`.
  - `picked gameIds`: empty set → `reason 'Pick some words first'`; 3 picked words that are all in `mcIds` → `mc` has `reason 'Needs at least 4 picked words'` while `cloze` returns the 3 ids with `reason null`; 4 picked MC-eligible words → `mc` returns 4 ids, `reason null`; picked words outside `mcIds` → `mc` `reason 'No picked words work in this game'`.
  - In `tests/marked.test.js` add `exportFileName with a prefix`: `exportFileName('polish.xlsx','2026-11-28','picked')` → `picked-polish-2026-11-28.json`, and `exportFileName('picked-polish-2026-11-10.json','2026-11-28')` → `marked-polish-2026-11-28.json`.

- [ ] **Step 2: Register and run to see them fail.** Add `'js/core/picked.js'` after `'js/core/marked.js'` in `tests/manifest.js` `src` and `<script src="js/core/picked.js"></script>` after the `marked.js` line in `index.html`; add `'tests/picked.test.js'` after `'tests/marked.test.js'` in `manifest.tests`. Run `source ~/.nvm/nvm.sh && node tests/run-node.js`. Expected: the new tests FAIL (`LG.picked` undefined / prefix test), the rest pass, no manifest/index drift error.

- [ ] **Step 3: Implement `js/core/picked.js`** with the signatures above in the standard IIFE (`LG.picked = {...}`); `gameIds` filters with `LG.play.eligibleIds(pickedItems, game, lang, mcIds)`. Extend `LG.marked.exportFileName(datasetName, iso, prefix = 'marked')` so the stripped leading token is `(marked|picked)-` and the output uses `prefix`.

- [ ] **Step 4: Run all tests.** `node tests/run-node.js`. Expected: all pass (previous count + the new ones), no drift error.

- [ ] **Step 5: Commit**

```bash
git add js/core/picked.js tests/picked.test.js js/core/marked.js tests/marked.test.js index.html tests/manifest.js
git commit -m "feat(lg): pure picked-set helpers and shared export file name"
```

---

### Task 2: The in-memory set and the `picked` round source

**Files:**
- Modify: `js/ui/app.js` (`app` object, `rebuildCtx`, `roundIds`)

**Interfaces:**
- Consumes: `LG.picked.prune`, `LG.picked.gameIds`, `LG.picked.pickedItems`, `LG.play.startRound`.
- Produces: `LG.app.picked: Set<string>` (always a Set, never null); `LG.app.roundIds(game, 'picked') → string[]` (shuffled ids of picked words `game` can play; the Home filter is ignored).

- [ ] **Step 1: Add `picked: new Set()` to the `app` object.** In `rebuildCtx`, after the ctx is built, set `app.picked = LG.picked.prune(app.picked, items)`; when there is no dataset, set `app.picked = new Set()`.

- [ ] **Step 2: In `roundIds(game, mode)`**, before the filter code, add a `mode === 'picked'` branch returning `LG.play.startRound(LG.picked.gameIds(app.ctx.items, app.picked, game, app.ctx.langTarget, app.ctx.mcIds).ids)`.

- [ ] **Step 3: Run `node tests/run-node.js`.** Expected: all pass (UI-only change, no new test; behaviour is covered by Task 1's `prune`/`gameIds` and by Task 5's browser check).

- [ ] **Step 4: Commit**

```bash
git add js/ui/app.js
git commit -m "feat(lg): in-memory picked set and picked round source"
```

---

### Task 3: Practice-only `picked` mode in the four games

**Files:**
- Modify: `js/ui/screens/cloze.js` (`roundTracker`, `answerWord`, the inline Cloze answer path ~line 360, `finish`), `js/ui/screens/mc.js` (`finish`), `js/ui/screens/flashcards.js` (`finish`), `js/ui/screens/match.js` (board save ~line 205, `finish` ~line 243)

**Interfaces:**
- Consumes: the game `params.mode` (`'picked'`), `track = roundTracker(mode, ids)`.
- Produces: `track.practice: boolean` (true only for mode `'picked'`). In a practice round: `answerWord` returns `{ xp: 0, left }` without `answerPrompt`, `reanswerPrompt`, `advanceRotation` or `app.setState`; tallies (`round.correct/almost/wrong`) still count first answers so the summary shows them; `finish()` and Pair Match's board save skip `completeRound` and `matchBoard`; `round.touched`, `round.xp`, `round.combo` stay empty/0.

- [ ] **Step 1: In `roundTracker` add `practice: mode === 'picked'`** to the returned object; keep `study` false so `counts`/`record` use the normal in-round queue (misses repeat up to `MAX_REPEATS`, first answer is what counts).

- [ ] **Step 2: Guard `answerWord`.** Revisit branch: when `track.practice`, update `round[had]`/`round[result]` and `track.reanswer(id, result)` but skip `reanswerPrompt` and `setState`. First-answer branch: when `track.practice`, skip `round.from/before/touched`, `answerPrompt`, combo and xp, but still do `round[result] += 1` when `track.counts(id)`. Final lines: when `track.practice`, call `track.record` only (no `advanceRotation`, no `setState`).

- [ ] **Step 3: Guard the Cloze inline path** (the `track.counts(id)` block near the `answerPrompt` call): same rule as Step 2: in practice mode only `round[result] += 1`, then `track.record(id, result)` with no `advanceRotation` and no `app.setState(st)`.

- [ ] **Step 4: Guard each `finish()`.** In cloze, mc, flashcards: when `track.practice` skip `app.setState(LG.play.completeRound(...))`. In match: when `mode === 'picked'`, skip the per-board `LG.play.matchBoard(...)` + `app.setState` (tally only) and skip `completeRound`. Keep the `app.go('summary', {... mode ...})` call as is, so `again` → `app.roundIds(game, 'picked')`.

- [ ] **Step 5: Run `node tests/run-node.js`** (must still pass), then in the browser (Claude in Chrome, `python3 -m http.server 8080`, `/lg/?sample=1`): with the sample loaded, run `LG.app.picked = new Set(LG.app.ctx.items.slice(0,6).map(i=>i.id)); const before = localStorage.getItem('lg.state'); LG.app.go('flashcards', { ids: LG.app.roundIds('flashcards','picked'), mode: 'picked' })`, answer all cards (include one Back + re-answer), reach the summary; then `localStorage.getItem('lg.state') === before` must be `true`. Repeat for `cloze` (answer right, wrong, "give up"), `mc`, `match`. Expected: `true` for all four, no console errors.

- [ ] **Step 6: Commit**

```bash
git add js/ui/screens/cloze.js js/ui/screens/mc.js js/ui/screens/flashcards.js js/ui/screens/match.js
git commit -m "feat(lg): practice-only picked mode in the four games"
```

---

### Task 4: Summary for picked rounds, and the picker screen with Home entry

**Files:**
- Create: `js/ui/screens/picker.js`
- Modify: `js/ui/screens/summary.js`, `js/ui/screens/home.js` (footer button), `index.html` (script line after `exportday.js`), `css/app.css` (a few rules next to `.mm-*`)

**Interfaces:**
- Consumes: `LG.picked.*` (Task 1), `app.picked`, `app.filters`, `LG.words.filterItems`, `LG.words.activeFilters`, `LG.dom.download`, `LG.marked.exportFileName`, `app.go('picker')`, `app.roundIds(game, 'picked')`.
- Produces: `LG.screens.picker.render(root)`; Home footer button `Pick words`; summary behaviour for `p.mode === 'picked'`.

- [ ] **Step 1: Summary.** In `summary.js`, when `p.mode === 'picked'`: hide the `+XP`/level row and show a muted line `Practice round: nothing was counted.`; make `practice(game)` start with `mode: 'picked'` (it currently uses `'review'`, which would count); hide the "Play all marked" button; keep "Play again" (`p.again`) and Home, and add a `Back to picker` button (`app.go('picker')`). Do not touch other modes' output.

- [ ] **Step 2: Picker screen** `js/ui/screens/picker.js`, modelled on `marked.js` (reuse `.mm-row`, `.mm-toolbar`, `.mm-text`, `.btn-row`, `.card`, `.chip`):
  - Rows = `LG.words.filterItems(app.ctx.items, { dateFrom, dateTo, categories })` from `app.filters`, then `LG.picked.search(rows, query, app.ctx.langTarget)`; each row: checkbox (checked when in `app.picked`), `it.target` with `it.source` and, when present, date or categories as muted small text.
  - Header: title `Pick words`, `Back` (→ `home`). Read-only filter chips from `LG.words.activeFilters(app.filters)` with a muted note `Change the filter on Home`.
  - Toolbar: search input (re-draws only the list on input), `Select all shown` / `Select none` (call `LG.picked.setAll` on the listed ids), `Clear` (empties the set), and a count line `N picked` plus `(K not in the current filter)` when K > 0.
  - Empty list (no rows or no search match): a muted `No words match.` card.
  - Actions: `Export picked as JSON (N)` → `LG.dom.download(LG.marked.exportFileName(app.dataset.fileName, LG.dates.todayISO(), 'picked'), JSON.stringify(LG.picked.quiz(app.ctx.items, app.picked, app.ctx.langTarget, Math.random), null, 2))`; `Study these` row of four buttons (Cloze, Multiple Choice, Pair Match, Flashcards, `app.GAMES` order) each `disabled` with its `reason` from `LG.picked.gameIds`, starting `app.go(game, { ids: app.roundIds(game, 'picked'), mode: 'picked' })`. Both disabled while the set is empty.
  - State changes use `app.picked = LG.picked.toggle/setAll(...)` (replace, never mutate in place).

- [ ] **Step 3: Wire up.** Add `<script src="js/ui/screens/picker.js"></script>` after the `exportday.js` line in `index.html`. In `home.js` `footer()` add `h('button', { class: 'btn pick-words', type: 'button', onclick: () => app.go('picker') }, 'Pick words')` after `Export a day`. Add the few CSS rules needed (the toolbar search input width, `.picker-count`), tokens only, appended to `css/app.css` with CRLF endings.

- [ ] **Step 4: Run `node tests/run-node.js`.** Expected: all pass.

- [ ] **Step 5: Browser check** (Claude in Chrome, `/lg/?sample=1`, light and dark, phone width ~390px). Verify: Home → Pick words lists the sample rows; setting a Home category filter first narrows the list; ticking rows updates the count; search narrows and `Select all shown` ticks only listed rows; clearing the filter after picking shows `(K not in the current filter)`; Export downloads `picked-sample-YYYY-MM-DD.json` and loading that file through Load gives the same words; `Study these` starts each game in picked mode; the summary shows the practice line, `Play again` restarts a picked round, `Practice them` after a miss stays practice-only; `lg.state` is unchanged after each round (compare `localStorage`); no console errors; reload empties the set.

- [ ] **Step 6: Commit**

```bash
git add js/ui/screens/picker.js js/ui/screens/summary.js js/ui/screens/home.js index.html css/app.css
git commit -m "feat(lg): Pick words screen, export and practice-only study"
```

---

### Task 5: Docs and final verification

**Files:**
- Modify: `README.md` (user-visible: Pick words), `CLAUDE.md` (layout: `picked.js` line, `picker` screen, `picked` mode in "How things flow"), `../CLAUDE.md` only if the root file lists lg screens or export producers (add `Pick words → Export picked as JSON` to the connection table)

- [ ] **Step 1: Update the docs.** README: a short "Pick words" section (what it lists, Export, Study these, practice-only, in-memory). `lg/CLAUDE.md`: add `picked.js` to the core list; add `picker` to the screens list; note that mode `'picked'` is practice-only and `roundTracker.practice` is the gate; bump the test count to the new number from the run. Root `CLAUDE.md`: add the picked export as an lg → file producer.

- [ ] **Step 2: Full verification** (superpowers:verification-before-completion). `source ~/.nvm/nvm.sh && node tests/run-node.js` (all pass, no drift). Also open `lg/tests.html` in the browser if practical. Re-run the Task 3 Step 5 and Task 4 Step 5 browser checks end to end; confirm `git diff --stat` shows no whole-file rewrites of CRLF files.

- [ ] **Step 3: Commit**

```bash
git add README.md CLAUDE.md ../CLAUDE.md docs/superpowers/plans/2026-11-28-row-picker.md docs/superpowers/specs/2026-11-28-row-picker-design.md
git commit -m "docs(lg): row picker spec, plan and user notes"
```

Then stop and report to the learner. The usual drill (fast-forward merge to `main`, push, delete the local branch, stop the :8080 server, verify Pages) runs only after the learner approves the result.
