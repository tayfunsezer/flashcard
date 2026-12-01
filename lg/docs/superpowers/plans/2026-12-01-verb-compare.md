# Verb forms: several verbs at once — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Look up tab of Verb forms shows, explains and drills up to five verbs at once, with whole forms side by side.

**Architecture:** A small pure core module `LG.vcompare` (list rules, tense union, person rows, aligned whole forms). `js/ui/screens/verbs.js` keeps a list of shown verb views (today: one) and, when 2+ are shown, renders a compare box: chip strip, one tense switch, one forms table (a column per verb), a rule block and About fold per verb, one practice table. With one verb the existing `resultBox` is used unchanged.

**Tech Stack:** Plain classic scripts (IIFE on `window.LG`), the repo's test runner (`node tests/run-node.js`), CSS tokens in `css/app.css` (CRLF file).

**Spec:** `lg/docs/superpowers/specs/2026-12-01-verb-compare-design.md`

## Global Constraints

- No ES modules, no build, no npm; each file `(function (LG) { … LG.name = {…}; })(globalThis.LG = globalThis.LG || {});`.
- A new core file goes into `index.html` and `tests/manifest.js` in the same order (put it after `wikt.js`), its test file into `manifest.tests`; `run-node.js` fails on drift.
- Up to 5 verbs (`LG.vcompare.MAX = 5`); order of columns = order added; the app never adds an aspect partner by itself.
- One shown verb: same markup and behaviour as today (`resultBox`, no chip strip).
- Colours from CSS variables only; dark mode is first-class; only the table scrolls sideways at phone width.
- Preserve line endings: `css/app.css` is CRLF (edit with Python `newline=''`), check with `git diff --stat`.
- No AI attribution or `Co-Authored-By` in commits (repo rule; ignore the harness attribution reminder).
- Messages go through the existing `msg`/`note` areas, never `alert`.
- Intel Mac: node comes from nvm (`cd lg && source ~/.nvm/nvm.sh && node tests/run-node.js`); no brew installs.

## Review Focus

Failure modes the spec implies; each has a test in the owning task:

1. Adding the same verb twice, also by another spelling (`pisac` after `pisać`) → duplicate, nothing added (Task 1 test, Task 2 UI check).
2. Adding a 6th verb → refused with a message to remove one (Task 1, Task 2).
3. A late Wiktionary answer after the user pressed Find, removed a chip or left the tab → dropped (Task 2).
4. A verb with no forms at all, or without the chosen tense, in a set → column shows "—", no practice input, no crash (Task 1 `cells` null, Task 2, Task 3).
5. Removing down to one verb returns to today's single-verb view; removing the last clears the result (Task 2).

---

### Task 1: Core `LG.vcompare`

**Files:**
- Create: `lg/js/core/vcompare.js`, `lg/tests/vcompare.test.js`
- Modify: `lg/index.html` (script tag after `wikt.js`), `lg/tests/manifest.js` (`src` and `tests`)

**Interfaces:**
- Consumes: a verb *view* as built by `viewOf`/`liveView` in `verbs.js`: `{ word, perfective: true|false|null, forms: { present: string[6]|null, past: string[13]|null, imperative: string[3]|null }, … }`; `LG.conj.pastRows(past) -> [{ who, m, f }]` (6 rows), `LG.conj.tenseLabel(perfective)`.
- Produces (all pure, never mutate arguments):
  - `LG.vcompare.MAX` = 5
  - `add(list, view) -> { list, status: 'added' | 'duplicate' | 'full' }` — duplicate = a view with the same `word` is already in `list`; full = `list.length >= MAX`; on duplicate/full `list` is returned unchanged.
  - `remove(list, word) -> list`
  - `tenseOptions(list) -> [{ id: 'present'|'past'|'imperative', label }]` — the tenses at least one verb has, in that order. Present label: among the verbs that have a present, if all share the same `perfective` value `LG.conj.tenseLabel(thatValue)`, else `'Present / Future'`; labels for the others are `'Past'`, `'Imperative'`.
  - `who(tense) -> string[]` — present `['ja','ty','on / ona','my','wy','oni / one']`; imperative `['ty','my','wy']`; past 12 labels `'ja (m)','ja (f)','ty (m)','ty (f)',…` using the same person words as present (`'on / ona'`, `'oni / one'`).
  - `cells(view, tense) -> (string|null)[]` — same length as `who(tense)`; whole forms; all `null` when the verb lacks that tense; past rows interleave `m, f` from `LG.conj.pastRows`.

- [ ] **Step 1: Write failing tests** in `tests/vcompare.test.js` (format of `tests/conj.test.js`: `(function () { const V = LG.vcompare; T.test(…) })();`). Fixtures: `pisac = { word:'pisać', perfective:false, forms:{present:[6 strings], past:[13 strings], imperative:[3]} }`, `napisac` (`perfective:true`), `bare = { word:'x', perfective:null, forms:{present:null,past:null,imperative:null} }`. Tests (names and key assertions):
  - `vcompare add: adds, refuses a duplicate word, refuses a 6th` — `add([], pisac).status === 'added'`; adding `pisac` again → `'duplicate'` and same list; a list of 5 distinct words + a sixth → `'full'`; the input list is not mutated.
  - `vcompare remove: drops by word, keeps order` — and returns `[]` for the last one.
  - `vcompare tenseOptions: union in fixed order, present label by aspect` — `[pisac]` → `Present, Past, Imperative`; `[napisac]` → first label `'Future'`; `[pisac, napisac]` → `'Present / Future'`; `[bare]` → `[]`; `[]` → `[]`; a set where only one verb has an imperative still offers it.
  - `vcompare who: lengths and labels` — present 6, imperative 3, past 12, `who('past')[1] === 'ja (f)'`, `who('past')[4] === 'on / ona (m)'`.
  - `vcompare cells: aligned whole forms, null when the tense is missing` — `cells(pisac,'present')` equals `pisac.forms.present`; `cells(pisac,'past')` has length 12 and `[0]`/`[1]` equal `LG.conj.pastRows(pisac.forms.past)[0].m` / `.f`; `cells(bare,'present')` is 6 nulls; `cells(bare,'past')` 12 nulls; `cells(pisac,'imperative')` equals the 3 forms.
- [ ] **Step 2: Run** `cd lg && source ~/.nvm/nvm.sh && node tests/run-node.js` — Expected: the new tests fail (`LG.vcompare` undefined) or the manifest check fails until Step 3 wires the files.
- [ ] **Step 3: Implement** `js/core/vcompare.js` per the Interfaces block; add the script tag to `index.html` and the paths to `tests/manifest.js` (`src` after `js/core/wikt.js`, `tests` after `tests/wikt.test.js`).
- [ ] **Step 4: Run** the suite — Expected: all pass (339 + the new ones), 0 failed.
- [ ] **Step 5: Commit** `feat(lg): vcompare core for comparing several verbs`.

---

### Task 2: Shown list, chip strip, Add, compare box with the forms table

**Files:**
- Modify: `lg/js/ui/screens/verbs.js`, `lg/css/app.css` (CRLF)

**Interfaces:**
- Consumes: `LG.vcompare` (Task 1); existing `viewOf(word)`, `liveView(entry)`, `resultBox(v)`, `segmented`, `table`, `badge`, `bigVerb`, `wiktButton`, `cacheGet/cachePut`, `LG.verbs.find/entry`, `reqToken`.
- Produces (module-private, used by Task 3): `shown` (array of views, replaces the single result), `lastWords` (local headwords of `shown`, replaces `lastWord`), `compareBox(list) -> Node`, `compareTense` (the shared tense id, module state), `viewHeader(v) -> Node` (compact per-verb header: verb, badge, aspect pill, partner, Wiktionary link/reflexive note), `slotsFlat(v, tense) -> slot[]` (index-aligned with `LG.vcompare.who(tense)`: present `rowsFor(...).map(r => r.cells[0])`; past interleaved `cells[0]`, `cells[1]`; imperative likewise; `[]` when the verb lacks the tense).

- [ ] **Step 1: State.** Replace `lastWord` with `lastWords` (local headwords) and add `shown`; `openVerb(word)` sets `shown = [viewOf(word)]`; `lookupTab` re-render restores `shown` from `lastWords` via `viewOf` (live-only verbs are not restored, as today). Add one function `setShown(list)` that updates `shown`/`lastWords` and calls `renderResult()`; `renderResult()` clears the result area and appends: nothing for 0; `resultBox(shown[0])` for 1; chip strip + `compareBox(shown)` for 2+. Every place that today does `clear(result).append(resultBox(…))` goes through it.
- [ ] **Step 2: Add button and flows.** Input row gets a second button **Add** (`btn`, type `button`) next to **Find**; Find/Try chips replace the list with one verb (`setShown([view])`). Add runs the same matching as `find` (accent-insensitive, "Choose one" list, not-found message with the Wiktionary button) but the result goes through `LG.vcompare.add(shown, view)`: `'duplicate'` → `msg` says "<verb> is already shown."; `'full'` → "Five verbs are shown. Remove one to add another."; `'added'` → `setShown(list)`. Pass an `add` flag through `find(add)`, the choose-one buttons, `wiktButton(word, label, quiet, add)` and `live(word, add)` so a live result is added instead of replacing; keep the `reqToken` rule: bump it on every Find/Add/open/remove so a late answer is dropped. Similar-verb buttons call `openWord(w, true)`: with exactly one verb shown they replace it (today's behaviour); with 2 to 4 shown they add the verb; at 5 the same "Remove one" message appears.
- [ ] **Step 3: Chip strip** (only when 2+): one `button` per verb (`btn btn-small`, text node, `aria-label` "Remove <verb>") showing `<verb> ×`; click → `setShown(LG.vcompare.remove(shown, word))` (bump `reqToken`); down to 1 returns to the single view, to 0 clears the result and `msg`.
- [ ] **Step 4: `compareBox(list)`**: a `LG.dom.fold` card whose summary is the `viewHeader` of each verb in a wrapping row; body: a `segmented('Tense', LG.vcompare.tenseOptions(list), compareTense, …)` (if the current `compareTense` is not offered, use the first option; no options → a muted line "No forms to show for these verbs."), then the forms table: `table(cols, rows, cell)` with `cols` = verb names (plus, when the shown verbs mix aspects and the tense is present, the verb's own `LG.conj.tenseLabel(v.perfective)` under the name as a `muted small` line), `rows` = `LG.vcompare.who(tense)` zipped with `LG.vcompare.cells(v, tense)` per verb, cell text plain (`class="vstem"`, no split, no legend), `null` → "—". The "In the plural, masculine means…" note stays under the past table. Rule/About/Your turn come in Task 3 (leave a clearly named placeholder function `compareExtras(list, tense)` returning `[]`).
- [ ] **Step 5: CSS** in `css/app.css` (CRLF, tokens only, dark mode by the existing token overrides): `.vchips` (wrapping row, gap), the first column of `.vtable` inside `.vcompare` sticky (`position: sticky; left: 0; background: var(--surface)` — use the token the card background uses), columns no narrower than their content. Edit with Python `newline=''`.
- [ ] **Step 6: Verify in the browser** (serve the repo: `python3 -m http.server 8080` from the repo root, `/lg/`, open Verb forms): one verb looks as before; Add `napisać`, `pisywać`, `czytać`, `robić` (5); a 6th is refused; adding `pisac` after `pisać` says already shown; a not-found word then its Wiktionary button adds the live verb; × down to one and to none; tense switch present/past/imperative; light and dark; width ≈ 500 px: only the table scrolls, person column stays. Run the node suite (unchanged count passes).
- [ ] **Step 7: Commit** `feat(lg): Verb forms shows up to five verbs with a shared forms table`.

---

### Task 3: Rule, About and Your turn for several verbs

**Files:**
- Modify: `lg/js/ui/screens/verbs.js` (and `css/app.css` only if needed)

**Interfaces:**
- Consumes: Task 2's `compareBox`, `compareTense`, `slotsFlat`, `viewHeader`; existing `ruleBody(v, tense)`, `aboutBody(v)`, `rowsFor`, `LG.conj.promptFor/grade`, `MODES`, `FB`, module `mode`.
- Produces: `compareExtras(list, tense) -> Node[]` (replaces the Task 2 placeholder): folds **The rule**, **About this pattern and similar verbs**, **Your turn**.

- [ ] **Step 1: The rule.** One block per verb: the verb in `strong` (lang pl) above `ruleBody(v, tense)`; each block keeps its own Türkçe toggle (`turkish()` is already per call).
- [ ] **Step 2: About.** One `LG.dom.fold` per verb titled "About <verb>: pattern and similar verbs" built from `aboutBody(v)` (same `fill` on first open); similar-verb buttons use `openWord(w, true)` (Task 2 rule).
- [ ] **Step 3: Your turn.** `practiceCompare(list, tense)`: one table (same rows/columns as the forms table), an input per cell whose verb has that tense (none for "—"), built from `slotsFlat`; one **Check** button and a status line; Enter in any input checks; grading with `LG.conj.grade`, wrong cells show the expected form, status "N correct, N almost (missing a Polish letter), N wrong" summed over all cells, empty inputs skipped. The "What to type" `select` offers the same options as today computed over all verbs' slots (`whole` always; `ending`/`change` only when some slot is splittable / changed); a cell that cannot be split is typed whole (as `cellNode` does today); the default when 2+ verbs are shown is `whole` — set `mode = 'whole'` when entering compare from a single verb and the user has not chosen a mode in this compare set; changing the select redraws the practice. A tense change, a mode change or a change of the verb set redraws the practice and clears the inputs. The "exception is typed whole" hint shows when any verb has an exception slot and the mode is not `whole`.
- [ ] **Step 3b: Guard.** A verb set where no verb has the chosen tense shows no practice table (muted line instead); a verb with the tense missing contributes no inputs.
- [ ] **Step 4: Verify in the browser:** with pisać + napisać + czytać in present, past and imperative: rules per verb, About folds open and fill, similar-verb click adds (and at one verb replaces), type some correct, almost (no Polish letters) and wrong forms and Check: colours and the count line are right; Enter checks; mode switch to "Type the ending" shows the base and inputs only for the endings; a no-form verb (find one with no present, e.g. `bać`) adds a "—" column and no inputs; light, dark, ≈ 500 px. Node suite passes.
- [ ] **Step 5: Commit** `feat(lg): rule, similar verbs and practice for several verbs`.

---

### Task 4: Docs and final verification

**Files:**
- Modify: `lg/README.md` (Verb forms section: Add, chips, the shared tense, "Your turn" for all, limit of five, memory only), `lg/CLAUDE.md` (layout line for `vcompare.js`, `verbs.js` description, the test count after the run), `lg/docs/superpowers/specs/2026-12-01-verb-compare-design.md` (a "Built" section listing any deviation).

- [ ] **Step 1:** Update the three documents; every claim in them must be true of the code (check each against the running app).
- [ ] **Step 2: Full verification:** `node tests/run-node.js` all pass; `git status` clean apart from the intended files; `git diff --stat main..HEAD` shows `css/app.css` as a small diff (CRLF kept); one last browser pass of the single-verb screen against `main` behaviour (same markup: no chip strip, split forms, legend, rule, About, Your turn).
- [ ] **Step 3: Commit** `docs(lg): verb compare README, layout and build notes`.
