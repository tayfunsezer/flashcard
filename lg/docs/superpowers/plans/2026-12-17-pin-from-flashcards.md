# Pin from Flashcards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pin words or word groups of a sentence from Flashcards (right-click / long-press), then drill only the pinned sentences in Cloze, and clear pins whenever wanted.

**Architecture:** Reuse the existing `progress[id].pin` data. Pure functions in `play.js` and `copymenu.js` carry the logic; the copy-menu UI, Flashcards, Home, Summary and one new list screen wire it up. A new practice-only round mode `pinned` plays Cloze on pinned sentences.

**Tech Stack:** Plain classic-script JS (IIFE modules on `LG`), tests via `node lg/tests/run-node.js` and `lg/tests.html`.

**Spec:** `lg/docs/superpowers/specs/2026-12-17-pin-from-flashcards-design.md`

## Global Constraints
- Work on branch `pin-from-flashcards`; commits carry no AI attribution (lg/CLAUDE.md rule 6).
- No new State fields, so no `LG.state.VERSION` bump.
- CRLF files (`css/app.css`, many others) keep CRLF: check `git diff --stat` after each edit.
- Pins never clear by themselves; clearing keeps the star.
- Colours from CSS tokens only; dark mode first-class.
- Update `README.md` and `CLAUDE.md` (layout list, modes list) for user-visible behaviour.

## Review Focus
- The same word twice in a sentence ("się ... się"): pinning it twice or unpinning must not duplicate or crash (task 1 test).
- A pinned word that no longer exists after Refresh file: Cloze falls back to its normal blank, and Manage pinned still lists the word and can clear it (task 4 test).
- Home set to Whole expression: Pinned words still blanks only the pins (task 3 test).
- Long-press on touch must open the menu and not flip the card; pinning must not flip it either (task 5, browser check).
- Selection that includes punctuation or part of a word: only whole words are pinned (task 1 test).

---

### Task 1: Pin logic in core

**Files:**
- Modify: `js/core/play.js` (add functions, export on `LG.play` at line ~238)
- Modify: `js/core/copymenu.js` (`items`)
- Test: `tests/play.test.js`, `tests/copymenu.test.js`

**Interfaces:**
- Produces: `LG.play.addPins(state, id, words: string[], tokens, lang) -> state` (adds each word not yet pinned via the existing `togglePinWord`, so sentence order and the star come for free); `LG.play.removePins(state, id, words, lang) -> state` (removes only those words, sets `pin: null` when empty, keeps star); `LG.play.pinnedIds(ids, progress) -> id[]` (ids with a non-empty `pin`, input order); `LG.play.clearPins(state, ids) -> state` (sets `pin: null`, keeps star).
- Produces: `LG.copymenu.items({ ..., pinnable?: boolean, pinned?: string[] })` returns an extra first item `{ id: 'pin', label, words: string[], on: boolean }` only when `pinnable` and `kindOf(text)` is `'sentence'`. Target words = tokens of `selection`, else the word under the pointer; none means no item. `on` is true when every target word (lowercased) is in `pinned`; label is `Pin "x" for Cloze` or `Unpin "x"`, x truncated to 30 characters with an ellipsis.

- [ ] **Step 1: Write failing tests.** In `play.test.js`: `addPins` with `['boję','się']` on tokens of "Ja się boję ciemności" gives `pin` `['się','boję']` in sentence order and `star: true`; `addPins` of an already pinned word changes nothing; "się ... się" pinned twice stays one entry; `removePins` of one of two words keeps the other, removing the last gives `pin: null` and `star` still true; `pinnedIds(['a','b','c'], progress)` returns only ids with a pin; `clearPins` nulls pins and keeps stars. In `copymenu.test.js`: with `pinnable: true`, a sentence and `word: 'boję'` the first item has `id: 'pin'`, `words: ['boję']`, label `Pin "boję" for Cloze`; with `pinned: ['boję']` it is `Unpin "boję"` and `on: true`; a selection `'się, boję!'` gives `words: ['się','boję']` (punctuation dropped); a single-word text or `pinnable` false gives no pin item.
- [ ] **Step 2: Run** `node lg/tests/run-node.js`. Expected: the new tests FAIL (functions undefined).
- [ ] **Step 3: Implement** the four `play` functions and the `copymenu.items` extension as specified above; use `LG.text.tokenize(s, lang)` for words and `LG.text.lower` for comparison.
- [ ] **Step 4: Run** `node lg/tests/run-node.js`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(lg): pin logic and menu item for pinning words`.

### Task 2: Pinned round mode

**Files:**
- Modify: `js/ui/app.js` (`roundIds`, line ~115), `js/ui/screens/cloze.js` (`roundTracker` line ~43, whole-mode checks at ~306 and ~336), `js/ui/screens/summary.js` (line ~16 `picked`)
- Test: `tests/play.test.js` (only for pure parts)

**Interfaces:**
- Consumes: `LG.play.pinnedIds`.
- Produces: `app.roundIds(game, 'pinned')` returns `startRound(pinnedIds(eligible ids under the Home filters, progress))`; round mode string `'pinned'`.

- [ ] **Step 1:** In `roundIds`, add the `mode === 'pinned'` branch next to `'marked'`.
- [ ] **Step 2:** In `roundTracker`, `practice` also true for `'pinned'`. In `summary.js`, treat `'pinned'` like `'picked'` (practice-only wording, no counted progress).
- [ ] **Step 3:** In `cloze.js`, define once `const whole = app.state.settings.ask === 'whole' && mode !== 'pinned'` and use it at every place that now reads `settings.ask === 'whole'` for blanking (lines ~306, ~336, and the focus/retry logic that follows) so a pinned round always blanks the pins.
- [ ] **Step 4: Verify** `node lg/tests/run-node.js` still passes (no regressions); the screen is checked in task 6.
- [ ] **Step 5: Commit** `feat(lg): pinned round mode for Cloze`.

### Task 3: Home mode "Pinned words"

**Files:**
- Modify: `js/ui/screens/home.js` (`availability` ~31, `aspectAvailability` ~51, `start` ~79, mode radios ~250, `modeNote` ~203, empty pile ~218, count text ~235)
- Modify: `css/app.css` only if the button row needs a rule (reuse `.marked-actions`)

**Interfaces:**
- Consumes: `LG.play.pinnedIds`, screen name `'pinned'` (task 4).
- Produces: `ui.mode === 'pinned'`.

- [ ] **Step 1:** Add radio `radio('mode', 'pinned', 'Pinned words', ...)` after Marked words and the note `Pinned words: sentences with words you pinned — N right now.`
- [ ] **Step 2:** `availability`: for `pinned`, only `cloze` is usable (`pinnedIds(ids, progress)`); other games get reason `Pinned words are drilled in Cloze`; empty gives `No pinned sentences for this game`. `aspectAvailability` returns `{ ids: [], reason: 'Practice only, use Review or Marked' }` for `pinned` too.
- [ ] **Step 3:** `start`: for `pinned`, round is the ids as they are (like `marked`, no review builder); params `{ ids: startRound(ids), mode: 'pinned' }`. Count line shows `N pinned`.
- [ ] **Step 4:** Empty state `No pinned words yet. Right-click a word in Flashcards.` with a Switch to Review button, as for marked. Under the note, `Manage pinned (N)` button that calls `LG.app.go('pinned')`, disabled at 0.
- [ ] **Step 5: Commit** `feat(lg): Pinned words mode on Home`.

### Task 4: Manage pinned screen

**Files:**
- Create: `js/ui/screens/pinned.js`
- Modify: `index.html` (script tag right after `js/ui/screens/marked.js`, same place the other screens are listed), screen registration the same way `marked` is registered (grep `screens/marked.js` and `screens.marked` to find every spot)
- Modify: `css/app.css` (reuse `.mm-row`, `.mm-toolbar`; add only what is missing)

**Interfaces:**
- Consumes: `LG.play.pinnedIds`, `LG.play.clearPins`, `LG.words.pinWords`.
- Produces: `LG.screens.pinned.render(root)`.

- [ ] **Step 1:** Build the screen on the model of `js/ui/screens/marked.js`: title `Pinned words (N)`, Back to Home, list of all pinned items in file order (not filtered), each row a checkbox, the sentence, and the pinned words joined by ` … ` in a `.muted small` line. Buttons: Select all, Select none, `Clear selected (N)` (disabled at 0), `Clear all`. Clearing calls `app.setState(LG.play.clearPins(app.state, ids))`, redraws and shows a banner `Cleared pins on N sentences.`; stale ticked ids are dropped on redraw. Empty list shows `No pinned words.`
- [ ] **Step 2: Verify** `node lg/tests/run-node.js` (the index/manifest drift check must pass) and open the screen in the browser (task 6).
- [ ] **Step 3: Commit** `feat(lg): Manage pinned screen`.

### Task 5: Pin from the Flashcards card

**Files:**
- Modify: `js/ui/screens/flashcards.js` (`side()` at ~177 and where `front`/`back` are built)
- Modify: `js/ui/copymenu.js` (`open()` ~104)
- Modify: `css/app.css` only for contrast of `.word-pinned` on the card if needed

**Interfaces:**
- Consumes: `LG.play.addPins`, `LG.play.removePins`, `LG.copymenu.items` with `pinnable`/`pinned`.
- Produces: the convention `data-pin="<item id>"` on a text element, plus the expando `el.pinRedraw = () => void` that the menu calls after a pin change.

- [ ] **Step 1:** In `flashcards.js`, the target-language side (lang `langT`) gets `data-pin` set to the item id and renders its text as spans, with `class: 'word-pinned'` on tokens matched by `LG.words.resolvePins(pins, tokens, langT)` (plain text when no pins); set `el.pinRedraw` to redraw just that element's children (no `show()` call, so the flip state stays).
- [ ] **Step 2:** In `copymenu.js` `open()`, read `el.dataset.pin`; pass `pinnable: !!id` and `pinned: LG.words.pinWords(progress[id].pin)` to `items`. For the `pin` item, the click handler calls `app.setState(on ? removePins(...) : addPins(...))` using the item's `words`, the item's tokens (`LG.text.tokenize(sentenceText, lang)`) and the target language, then `el.pinRedraw && el.pinRedraw()` and `toast(on ? 'Unpinned' : 'Pinned')`. Items without a `url` or `value` must not fall into `copy(undefined)`.
- [ ] **Step 3:** Flashcards summary: add the `Drill pinned words (N)` button in `summary.js` for `p.game === 'flashcards'`, using `app.roundIds('cloze', 'pinned')`, hidden at 0, starting `app.go('cloze', { ids, mode: 'pinned' })`.
- [ ] **Step 4: Verify** `node lg/tests/run-node.js` passes.
- [ ] **Step 5: Commit** `feat(lg): pin words from the Flashcards card`.

### Task 6: Browser check, docs, finish

**Files:**
- Modify: `README.md`, `CLAUDE.md` (lg), `tests` count line in `CLAUDE.md`

- [ ] **Step 1:** Run `node lg/tests/run-node.js` and open `lg/tests.html`; all pass.
- [ ] **Step 2:** Serve `python3 -m http.server 8080` (stop it afterwards, by its pid) and check with Claude in Chrome in light and dark at phone width: pin by right-click; pin a dragged phrase; unpin; long-press on touch emulation does not flip the card; Home Pinned words with Whole expression selected blanks only the pins and writes no progress; Flashcards summary button; Manage pinned clear one, several and all, star stays; Refresh file with a pinned word removed from its sentence.
- [ ] **Step 3:** Update README (user-visible behaviour) and CLAUDE.md (modes list now `review | revenge | study | marked | leitner | picked | focus | pinned`, play.js function list, new screen).
- [ ] **Step 4: Commit** `docs(lg): pinned words from Flashcards`, then wait for the user's approval before the usual drill (ff-merge to main, push, stop :8080, verify Pages).
