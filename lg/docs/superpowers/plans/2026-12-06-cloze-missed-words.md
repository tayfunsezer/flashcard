# Cloze Missed Words Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remember the words missed in whole-expression Cloze answers and offer focus rounds that show the sentence with correct words filled in and one inline input per missed word.

**Architecture:** A per-sentence `weak` word list lives on `state.progress[id]` (pure helpers in `play.js`/`words.js`, answer analysis in `answer.js`). Whole-mode Cloze records misses; a new practice-only `focus` mode of the Cloze screen (`clozefocus.js`, delegated to from `cloze.js`) drills them. Home gets a per-round toggle, Summary a follow-up button.

**Tech Stack:** Plain JS IIFE modules on `window.LG`, in-repo test runner (`node lg/tests/run-node.js`, `lg/tests.html`), runs from `file://`.

**Spec:** `lg/docs/superpowers/specs/2026-12-06-cloze-missed-words-design.md`

## Global Constraints
- Match lg conventions: IIFE modules on `window.LG`, core pure + tested first, UI in `js/ui/screens`; no build step, no dependencies; must run from `file://`.
- `weak` = lowercased (`LG.text.lower`) word keys, deduped, sentence order; stored as `progress[id].weak`; absent when empty.
- Accent-only slips count as missed. Show answer records nothing.
- Memory lasts until new words are loaded: entries of items not in the file are ignored (a changed sentence has a new id).
- Focus rounds are practice only: no Leitner box, due date, XP, combo or streak change. Only `weak` is written.
- Pinned words (`pin`) are never touched.
- Focus toggle: per round, default off, not persisted; only shown when `settings.ask === 'whole'` and mode is not Study.
- New test files go in `tests/manifest.js`; new scripts in `index.html` (the service worker picks them up by itself).
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus
- Typed sentence totally unrelated to the target: every expected word becomes weak, so the drill blanks the whole sentence (acceptable; must not crash or loop).
- Same word twice in a sentence: both occurrences become gaps; the key clears only when all its gaps were typed right.
- Sentence with a bracketed optional part (`bać się (czegoś)`): optional words alone never become weak; gap count never exceeds the required tokens.
- Weak entry whose item left the file, or a progress file with a malformed `weak`: ignored, never crashes Home or Cloze.
- All weak words cleared mid-round or none left: the round ends cleanly and Home hides/disables the toggle.
- Phone width and dark theme: gaps stay tappable and do not overflow the card.

---

### Task 1: `LG.answer.missedWords`

**Files:** Modify `js/core/answer.js`; Test `tests/answer.test.js`

**Interfaces:**
- Produces: `LG.answer.missedWords(input: string, expected: string, lang: string) -> string[]`: expected-side word keys (lowercased, sentence order, deduped) that were wrong, accent-only, or left out. `diffWords` also gains `bad: string[]` (same list, not deduped).

- [ ] **Step 1: Write failing tests** in `tests/answer.test.js` (`LG.answer`, lang `'pl'`):
  - `missedWords('Nie przeszkadza mi', 'Nie przeszkadza mi', 'pl')` -> `[]`
  - `missedWords('Nie przeszkada mi', 'Nie przeszkadza mi', 'pl')` -> `['przeszkadza']` (wrong word, expected side reported)
  - `missedWords('Nie mi', 'Nie przeszkadza mi', 'pl')` -> `['przeszkadza']` (left out)
  - `missedWords('Nie przeszkadza mi', 'Nie przeszkadza mi', 'pl')` with accent slip `'zolw'` vs `'żółw'` -> `['żółw']`
  - `missedWords('', 'a b', 'pl')` -> `['a','b']`; `missedWords('bac sie', 'bać się (czegoś)', 'pl')` -> `['bać','się']`
  - duplicates deduped: expected `'ala ma ala'`, typed `'x ma y'` -> `['ala']`
- [ ] **Step 2: Run** `node lg/tests/run-node.js`; expect the new tests FAIL (`missedWords` undefined).
- [ ] **Step 3: Implement.** In `align`, record `b[j-1].text` into `bad` on a substitution with cost > 0 and for every left-out word (in sentence order after the reverse); return it. `diffWords` returns `bad` from the chosen alignment. `missedWords` lowercases (`LG.text.lower`) and dedupes `bad`. Export it.
- [ ] **Step 4: Run** the suite; all PASS.
- [ ] **Step 5: Commit** `feat(lg): answer.missedWords lists the expected words a typed sentence got wrong`.

### Task 2: Weak-word helpers and state validation

**Files:** Modify `js/core/play.js`, `js/core/words.js`, `js/core/state.js`; Test `tests/play.test.js`, `tests/words.test.js`, `tests/state.test.js`

**Interfaces:**
- Produces (`LG.play`): `addWeak(state, id, keys: string[]) -> state` (union, sentence order not required, no-op for empty `keys`); `clearWeak(state, id, keys) -> state` (removes keys; deletes `weak` when empty; no-op for unknown id); `weakIds(ids: string[], progress) -> string[]` (ids whose `weak` is non-empty, order kept).
- Produces (`LG.words`): `weakBlanks(target: string, weak: string[], lang) -> {index, text}[]` (every token whose lowercased text is in `weak`, in sentence order); `focusVerdict(results: ('correct'|'almost'|'wrong')[]) -> 'correct'|'almost'|'wrong'` (worst wins; empty -> `'correct'`).
- Consumes: `LG.text.tokenize/lower`, `patchEntry` in play.js (add via it so `star`/`pin` stay intact; do not set `seen`/`box`).

- [ ] **Step 1: Write failing tests:**
  - play: `addWeak` on empty state creates `progress.a.weak = ['x']` and keeps an existing `pin`; adding `['x','y']` twice leaves `['x','y']`; `clearWeak(['x'])` leaves `['y']`; clearing the last key leaves no `weak` property (`'weak' in entry === false`); `weakIds(['a','b','c'], progress)` returns only those with `weak`.
  - words: `weakBlanks('Ala ma kota, ala ma psa', ['ala'], 'pl')` -> two blanks with indexes 0 and 14 (text `Ala`, `ala`); `weakBlanks('x', [], 'pl')` -> `[]`; `focusVerdict(['correct','almost'])` -> `'almost'`; `['correct','wrong','almost']` -> `'wrong'`; `[]` -> `'correct'`.
  - state: `withDefaults({progress:{a:{weak:['x']}}})` keeps `weak`; `weak: []`, `weak: 'x'`, `weak: [1]` are dropped (no `weak` key); non-string entries filtered by dropping the whole field.
- [ ] **Step 2: Run** the suite; new tests FAIL.
- [ ] **Step 3: Implement** per the Interfaces; validation next to the `pin` normalisation in `withDefaults`; export in `LG.play`/`LG.words`.
- [ ] **Step 4: Run** the suite; all PASS.
- [ ] **Step 5: Commit** `feat(lg): weak-word helpers for Cloze focus rounds`.

### Task 3: Record missed words in whole Cloze; focus plumbing

**Files:** Modify `js/ui/screens/cloze.js` (`submit` ~line 340, `roundTracker` line 22-27), `js/ui/app.js` (`roundIds`), `index.html`

**Interfaces:**
- Consumes: `LG.answer.missedWords`, `LG.play.addWeak`, `LG.play.weakIds`.
- Produces: `roundIds('cloze', 'focus')` -> shuffled ids of filtered, eligible pool items that have `weak`; `roundTracker('focus', ids).practice === true`; `LG.screens.cloze.render` delegates to `LG.screens.clozefocus.render(root, params)` when `params.mode === 'focus'` (defined in Task 4; guard so missing module banners instead of throwing).

- [ ] **Step 1:** In `roundTracker`, make `practice` true for `mode === 'focus'` as well as `'picked'`.
- [ ] **Step 2:** In `submit`, for `whole` rounds, a typed (not `giveUp`) answer whose result is not `'correct'` and `!track.practice`: `st = LG.play.addWeak(st, id, LG.answer.missedWords(input.value, expected, lang))` before `app.setState(st)` (this write happens even when the word stays in the round).
- [ ] **Step 3:** `app.roundIds`: add `if (mode === 'focus')` branch after the pool is computed: `LG.play.startRound(LG.play.weakIds(ids, app.state.progress))`.
- [ ] **Step 4:** At the top of `LG.screens.cloze.render`, delegate for `focus`.
- [ ] **Step 5: Verify** with Claude in Chrome (serve `python3 -m http.server 8080`, open `/lg/`): Ask for = whole, type a wrong word in a sentence, then in the console `LG.app.state.progress[<id>].weak` equals the missed word key(s); a correct answer and "Show answer" add nothing. Run the unit suite: still PASS.
- [ ] **Step 6: Commit** `feat(lg): whole Cloze records missed words; focus round plumbing`.

### Task 4: Focus drill screen

**Files:** Create `js/ui/screens/clozefocus.js`; Modify `index.html` (script after `cloze.js`), `css/app.css`

**Interfaces:**
- Consumes: `LG.screens.cloze` helpers (`gameHeader`, `sentence`, `roundTracker`, `againTag`, `navRow` if useful, `remapMap`, `remapRound`), `LG.words.weakBlanks`, `LG.words.focusVerdict`, `LG.answer.checkAnswer`, `LG.play.clearWeak`, `LG.words.specialLetters`, `LG.words.hintText`.
- Produces: `LG.screens.clozefocus.render(root, params: { ids, mode: 'focus' })`; navigates to `summary` with `{ game: 'cloze', mode: 'focus', xp: 0, correct, almost, wrong, moved: [], missed, seen, again }`.

- [ ] **Step 1: Build the screen.** Same frame as Cloze (header titled "Cloze: missed words", clue = `item.source`, again-tag, nav via Enter). For each id: gaps = `weakBlanks(item.target, weak, lang)`; if none (stale entry) skip the item and `track.skip(id)`. Card shows the sentence via `sentence()`: non-gap words as plain text, each gap an `<input class="gap-input" lang>` sized `charLength + 1` ch (min 3ch), `aria-label="Missing word N of M"`, `autocomplete/autocapitalize/spellcheck` off. First gap is focused. Enter in a gap moves to the next gap; Enter in the last gap submits; Submit button; Hint acts on the focused gap (reuse `hintText`, 3 hints max per gap); special-letter buttons insert into the last focused gap (`onmousedown` preventDefault so focus stays); "Show answer" fills nothing, marks all gaps wrong.
- [ ] **Step 2: Check.** Empty gap on Submit focuses it and does not submit. Per gap: `checkAnswer(typed, gap.text, lang)`; verdict `focusVerdict(results)`; result recorded with `track.record(id, verdict)` and tallied (`correct/almost/wrong`), no `answerPrompt`, no XP, no `completeRound`. Feedback: each gap gets class `fb-ok` / `fb-almost` / `fb-bad`; wrong and almost gaps show the correct word beside/under them (typed text kept); `clearWeak(app.state, id, keysAllGapsCorrect)` via `app.setState`, where a key clears only if every gap with that key was exactly `'correct'`. Next button/Enter advances; a missed sentence returns later in the round (tracker handles it; `weak` was not cleared for it).
- [ ] **Step 3:** `finish()`: remove the keydown listener, `app.go('summary', {...})` with `again: () => app.go('cloze', { ids: app.roundIds('cloze','focus'), mode: 'focus' })`. Support Quit (via `gameHeader`) and `app.activeRound.onDataset` like Cloze (remap tallies; redraw if the shown word was edited/removed).
- [ ] **Step 4: CSS** in `css/app.css` next to `.blank`: `.gap-input` inline-block, accent bottom border like `.blank`, `font: inherit`, `min-height: 36px`, `max-width: 100%`, `box-sizing: border-box`; `.gap-input.fb-ok/.fb-almost/.fb-bad` use `--ok`/`--almost`/`--bad`; works in dark theme through the variables.
- [ ] **Step 5: Verify in Chrome** (light + dark, ~375px width): missed words from Task 3 appear as gaps, correct words filled in; typing right clears them (`weak` shrinks), wrong keeps them; a two-gap sentence tabs/enters between gaps; the same-word-twice and all-words-missed cases from Review Focus; no console errors (`read_console_messages`).
- [ ] **Step 6: Commit** `feat(lg): Cloze focus screen with an inline input per missed word`.

### Task 5: Summary button

**Files:** Modify `js/ui/screens/summary.js`

**Interfaces:**
- Consumes: `LG.play.weakIds`, `p.game === 'cloze'`, `p.mode`.

- [ ] **Step 1:** Treat `p.mode === 'focus'` like `picked` where it hides "Moved boxes" and shows the practice note ("Practice round: nothing was counted."); focus has no "Back to picker" button, only Play again / Home.
- [ ] **Step 2:** For `p.game === 'cloze'` and `settings.ask === 'whole'`, compute `weakIds(<all item ids>, app.state.progress)` limited to this round's `p.seen` (normal rounds) or the full set (focus rounds, via `again`); when non-empty add the button "Practise missed words (N)" before "Play again" -> `app.go('cloze', { ids: LG.play.startRound(list), mode: 'focus' })`. In focus rounds the existing "Play again" already restarts the focus round; show it only while `weakIds(...)` is non-empty, otherwise show a "All missed words cleared" line.
- [ ] **Step 3: Verify in Chrome:** finish a whole round with a miss: button shows with the right count and starts a focus round; finishing a focus round that clears everything shows the cleared line and no button.
- [ ] **Step 4: Commit** `feat(lg): Summary offers a missed-words round after whole Cloze`.

### Task 6: Home toggle

**Files:** Modify `js/ui/screens/home.js` (`ui` state, `start`, Cloze tile availability/count, `askToggle` area ~line 221/266)

**Interfaces:**
- Consumes: `LG.play.weakIds`, `filteredItems()`, `availability`.
- Produces: `ui.focus: boolean` (default false, never saved).

- [ ] **Step 1:** Add a button-toggle next to `askToggle`, labelled `Missed words only (N)` with `aria-pressed`, shown only if `settings.ask === 'whole'` and `ui.mode !== 'study'`; `N = weakIds(filteredItems ids, progress).length`; disabled with title "No missed words yet" when `N === 0`; turning off/disabled when N hits 0 resets `ui.focus`.
- [ ] **Step 2:** When `ui.focus` is on, the Cloze tile's ids = those weak ids and its count reads `N sentences`; `start('cloze')` goes to `app.go('cloze', { ids: LG.play.startRound(weakIds), mode: 'focus' })`. Other games and tiles ignore the toggle.
- [ ] **Step 3: Verify in Chrome:** toggle hidden in word mode and Study; visible with count in whole mode; Start runs a focus round; toggle state resets after a reload.
- [ ] **Step 4: Commit** `feat(lg): Home toggle to start Cloze on missed words only`.

### Task 7: Docs, full check, finish

**Files:** Modify `lg/CLAUDE.md` (Cloze section: `weak`, focus mode, `clozefocus.js`), `lg/README.md` if it lists Cloze behaviour; this plan stays as history.

- [ ] **Step 1:** Update the docs in the same style as neighbouring entries.
- [ ] **Step 2:** Run `node lg/tests/run-node.js` (all PASS) and open `lg/tests.html` in Chrome (all green). Do one end-to-end pass in light and dark at phone width, including a progress export/import round trip keeping `weak`.
- [ ] **Step 3: Commit** `docs(lg): Cloze missed-words focus rounds`, then stop and report to the user; merging follows the usual drill only after their approval.
