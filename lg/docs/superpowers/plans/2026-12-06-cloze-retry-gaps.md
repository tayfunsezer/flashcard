# Cloze Retry-as-Gaps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A missed sentence's in-round "Again" repeat in whole-expression Cloze shows the gap drill (right words filled in, boxes for the missed words), switchable on Home.

**Architecture:** Extract the gap screen of `clozefocus.js` into a reusable `drill()`; Cloze renders it for repeats using a per-round map of the words missed in the first answer; Home gets a per-round `retry` switch passed in the Cloze params.

**Tech Stack:** Plain JS IIFE modules on `window.LG`, no build, test runner `node lg/tests/run-node.js` (361 passing now).

**Spec:** `lg/docs/superpowers/specs/2026-12-06-cloze-retry-gaps-design.md` (builds on `2026-12-06-cloze-missed-words-design.md`)

## Global Constraints
- Match lg conventions (`lg/CLAUDE.md`): IIFE modules, classic scripts, immutable state via `app.setState`, `app.banner` never `alert`; preserve each file's line endings (check with `file`; `git diff --stat` must stay small).
- No `Co-Authored-By` or any attribution in commits (lg/CLAUDE.md forbids it).
- Scoring unchanged: repeats are uncounted (`track.counts(id)` false), no `answerPrompt`, no XP/combo change; a repeat never calls `clearWeak`.
- `retry` values are exactly `'gaps'` (default, also when the param is absent) and `'whole'`; only whole-expression normal rounds are affected; word mode, Study mode and focus rounds are unchanged.
- Show answer first answer, or a first answer with no missed words: the repeat is the normal full-sentence prompt.

## Review Focus
- Repeat of a sentence whose first answer was only an extra word (no missed expected word): must fall back to the full-sentence prompt, not an empty gap screen.
- Show answer on a first answer, then its repeat: full sentence.
- Missed word appearing twice in the sentence: both occurrences are gaps in the repeat.
- Refresh file while a repeat is on screen or queued: no crash; an edited sentence's repeat becomes a full sentence.
- Enter moves between gaps and submits on the last one inside Cloze (the Cloze `keydown` must pass the event); no stray keydown listener after leaving.
- Focus rounds, word mode and Study mode behave exactly as before; Play again keeps the chosen retry mode.

---

### Task 1: Extract the gap drill from `clozefocus.js`

**Files:** Modify `js/ui/screens/clozefocus.js`

**Interfaces:**
- Produces: `LG.screens.clozefocus.drill(opts) -> void` renders into `opts.screen` (clears it and appends header, again-tag, card, controls) and handles submit and feedback. `opts`: `{ screen: Element, item, gaps: {index, text}[], lang, letters: string[], header: () => Element, tag: Element|string, onSubmit(results: ('correct'|'almost'|'wrong')[], verdict) , onNext(): void, setEnter(fn: (e?: KeyboardEvent) => void): void, rerenderHeader(): void }`. `onSubmit` is called once per answer before feedback is drawn (the caller records and may clear weak); `onNext` is called when the learner presses Next; `setEnter` is how the drill tells its host what Enter does now (gap navigation, submit, then next); `rerenderHeader` redraws the host header after feedback.
- Consumes: existing helpers on `LG.screens.cloze` (`sentence`, `againTag`), `LG.answer.checkAnswer`, `LG.words.focusVerdict`, `LG.words.hintText`, `LG.speech.button`.

- [ ] **Step 1:** Move the body of `prompt()` below the gap computation (inputs, hint line/button, letter row, slots, card, controls, `submit`, `feedback`) into `drill(opts)` with the interface above. `render()`'s `prompt()` keeps: choosing the next id, stale-key pruning, `round.seen`, and now calls `drill({... onSubmit: (results, verdict) => { if (track.counts(id)) round[verdict] += 1; track.record(id, verdict); clear right words from weak (the existing byKey logic) }, onNext: prompt, setEnter: (fn) => { onEnter = fn; }, rerenderHeader: () => screen.firstChild.replaceWith(header()) })`. Behaviour of the focus screen must not change.
- [ ] **Step 2: Verify** `node lg/tests/run-node.js` still 361 passing; then in the browser (serve `python3 -m http.server 8080` from the repo root in the background; use Claude in Chrome: ToolSearch to load tools, tabs_context_mcp first, NEW tab at http://localhost:8080/lg/). The browser holds the USER'S REAL data: first capture raw `localStorage['lg.state']` (length + checksum, copy in a window variable); seed `weak` on 2-3 sentences with `LG.app.setState(LG.play.addWeak(...))` using real tokens, play a focus round (gaps, Enter between gaps, Show answer, right words leave weak), then restore `lg.state` exactly, prove byte equality, stop the server.
- [ ] **Step 3: Commit** `refactor(lg): clozefocus drill() as a reusable gap screen`.

### Task 2: Cloze repeats use the gap drill

**Files:** Modify `js/ui/screens/cloze.js`

**Interfaces:**
- Consumes: `LG.screens.clozefocus.drill` (Task 1), `LG.words.weakBlanks`, `LG.answer.missedWords`, `C.remapMap`.
- Produces: `LG.screens.cloze.render(root, params)` accepts `params.retry` (`'gaps'` default | `'whole'`); `finish()` passes `retry` on in `again`.

- [ ] **Step 1:** Add `const retry = params.retry === 'whole' ? 'whole' : 'gaps';` and `const firstMiss = new Map();` (id -> string[]). In `submit`, for `whole` rounds and a typed (not `giveUp`) answer whose result is not `'correct'`, when `track.counts(id)` (first answer only) set `firstMiss.set(id, LG.answer.missedWords(input.value, expected, lang))` (also for practice/picked rounds, since it only drives the repeat).
- [ ] **Step 2:** In `prompt()`, after `repeat` is known and when `whole && repeat && retry === 'gaps' && mode !== 'study'`: `gaps = LG.words.weakBlanks(item.target, firstMiss.get(id) || [], lang)`; if `gaps.length`, render `LG.screens.clozefocus.drill({ screen, item, gaps, lang, letters, header: () => gameHeader(...same args as the normal prompt...), tag: againTag(true), onSubmit: (results, verdict) => track.record(id, verdict), onNext: prompt, setEnter: (fn) => { onEnter = fn; }, rerenderHeader: ... })` and return; no tally, no `answerPrompt`, no `clearWeak`. Otherwise fall through to the normal prompt.
- [ ] **Step 3:** The Cloze `keydown` handler must call `onEnter(e)` (pass the event). In `onDataset` also call `remapMap(firstMiss, map, removed, false)`. In `finish()` the `again` callback passes `retry`: `app.go('cloze', { ids: app.roundIds('cloze', mode), mode, retry })`.
- [ ] **Step 4: Verify** unit suite green (361); browser (same real-data safety procedure as Task 1: capture and restore `lg.state` byte-for-byte, stop server): with Ask for = whole, miss one word of a 5-word sentence by typing: its repeat shows the sentence with the right words filled in and one box; fixing it ends the repeat and `LG.app.state.progress[id].weak` still contains the word; Show answer then repeat = full sentence; an answer with only an extra word then repeat = full sentence; word mode unchanged; no console errors.
- [ ] **Step 5: Commit** `feat(lg): a missed whole sentence repeats as the gap drill`.

### Task 3: Home "Retry misses as" switch

**Files:** Modify `js/ui/screens/home.js`, `css/app.css` only if the switch needs a rule (reuse `ask-toggle` styling)

**Interfaces:**
- Produces: `ui.retry` in home.js (`'gaps'` default, never persisted); Cloze rounds started from Home carry `retry: ui.retry`.

- [ ] **Step 1:** Add a two-button switch "Retry misses as:" with buttons `Missed words` / `Full sentence` (`aria-pressed`, same look as `askToggle`), rendered in the Play card row when `settings.ask === 'whole'` and `ui.mode !== 'study'`. Clicking sets `ui.retry` and re-renders.
- [ ] **Step 2:** In `start(game)` for `game === 'cloze'` normal (non-focus) rounds, pass `retry: ui.retry` in the `app.go` params.
- [ ] **Step 3: Verify** unit suite green; browser (same real-data safety procedure, restore `lg.state`, stop server): switch visible only in whole mode (hidden in word mode and Study); default Missed words; choose Full sentence, start a Cloze round, miss a word, the repeat is the full-sentence prompt; choose Missed words, repeat is the gap screen; light and dark theme and a 375px-wide view (an iframe is fine); no console errors.
- [ ] **Step 4: Commit** `feat(lg): Home switch for retrying misses as gaps or full sentences`.

### Task 4: Docs

**Files:** Modify `lg/README.md`, `lg/CLAUDE.md`

- [ ] **Step 1:** README: in the missed-words paragraph add that a missed sentence's repeat in a whole-expression round shows only the missed words as boxes, switchable with Home's "Retry misses as" (Missed words / Full sentence); repeats never clear the missed-words list. CLAUDE.md: in the "Missed-words focus rounds" bullet describe `clozefocus.drill`, `params.retry`, the `firstMiss` map and `ui.retry`; update the passing test count if it changed.
- [ ] **Step 2:** Run `node lg/tests/run-node.js`; commit `docs(lg): Cloze retry-as-gaps`.
