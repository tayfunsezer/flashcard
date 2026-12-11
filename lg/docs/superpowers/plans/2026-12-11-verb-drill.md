# Verb drill Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A Drill tab in Verb forms: type 1 to 5 verbs, then type single forms from memory until each was right twice.

**Architecture:** Pure queue and grading rules in `js/core/drill.js`; UI in `js/ui/screens/verbdrill.js`; verb lookup (local data + Wiktionary) is exposed by `screens/verbs.js`, not copied.

**Tech Stack:** Classic scripts, `LG.*` IIFEs, in-repo test runner (`node tests/run-node.js`).

**Spec:** `docs/superpowers/specs/2026-12-11-verb-drill-design.md`

## Global Constraints
- No ES modules, no CDN, no build; `h()` for DOM, text nodes only.
- New core file goes into `index.html` and `tests/manifest.js` in the same order.
- Keep each edited file's line endings. No AI attribution in commits.
- Practice only: never touch `lg.state`. Own key `lg.drill`.

## Review Focus
- Reflexive verbs: `się` typed or left out, either is right (Task 1 test).
- Corrupt or hand-edited `lg.drill` gives defaults, not a crash (Task 1 test).
- A word with no forms at all (a noun, a typo) is not added; a message says so (Task 2 browser check).
- A held or double Enter must not skip the correction (`e.repeat` ignored; Task 2 browser check).
- Offline with `być`/`iść`: drill what exists and name what is missing (Task 2 browser check).

### Task 1: Core rules

**Files:** Create `js/core/drill.js`, `tests/drill.test.js`; modify `js/store/storage.js`, `index.html`, `tests/manifest.js`.

**Produces (`LG.drill`):**
- `GAP = 3`, `NEEDED = 2`, `TENSES = ['present','past','imperative']`
- `label(tense, perfective)` → `'future' | 'present' | 'present / future' | 'past' | 'imperative'`
- `build(view, tenses)` → `[{ key, word, tense, who, label, accept: string[] }]`, `view = { word, perfective, forms: { present, alt, past, imperative } }`, `tenses = { present, past, imperative }` booleans
- `create(items, rand)` → state; `current(state)` → item | null; `answer(state, ok)` → new state; `progress(state)` → `{ done, total }`; `missed(state)` → `[{ item, misses }]`, most missed first
- `grade(typed, item)` → `'correct' | 'almost' | 'wrong'`
- `merge(a, b)` → forms with `a`'s tenses, gaps filled from `b`; `missing(forms)` → tense ids
- `withDefaults(raw)` → `{ verbs: string[] (max 5), tenses }`
- `LG.storage.loadDrill()` / `saveDrill(value)`, key `lg.drill`

- [ ] **Step 1:** Write `tests/drill.test.js`: counts 6 / 12 / 3 and 21 total; past `who` list `ja (m), ja (f), ty (m), ty (f), on, ona, my (m), my (f), wy (m), wy (f), oni, one` with no `ono` form; alt present forms accepted; `się` optional both ways; missing Polish letter is `almost`; one right answer keeps the form, the second removes it; a form returns after exactly 3 others; a miss resets the count and is listed in `missed`; a single remaining form repeats; labels; `merge`/`missing`; `withDefaults` on `null`, junk and all-false tenses.
- [ ] **Step 2:** Add to manifest and `index.html` (after `translate.js`); run `node tests/run-node.js`, expect FAIL.
- [ ] **Step 3:** Implement `drill.js` and the storage pair.
- [ ] **Step 4:** Run tests, expect 0 failed.
- [ ] **Step 5:** Commit `feat(lg): verb drill core rules`.

### Task 2: Drill tab

**Files:** Create `js/ui/screens/verbdrill.js`; modify `js/ui/screens/verbs.js`, `css/app.css`, `index.html`.

**Consumes:** Task 1; `LG.vcompare.add/remove` (duplicates, cap of 5); `LG.verbs.find`; `LG.wikt`.

**Produces:** `LG.screens.verbs.hits(text)` → local headwords; `LG.screens.verbs.resolve(word)` → `Promise<{ view | null, error | null }>` (local first, Wiktionary + cache when a tense is missing or the word is unknown).

- [ ] **Step 1:** Add tab `{ id: 'drill', label: 'Drill', screen: 'verbdrill' }`, `hits`, `resolve`.
- [ ] **Step 2:** Screen, three phases kept in module state: setup (input + Add, chooser, chips, three checkboxes, form count, Start disabled at 0), question (`word · label · who`, progress `done / total`, Check, Show answer = miss, Stop; after a miss the form is shown and Enter continues), end (missed list; Drill the missed ones, Same verbs again, Change verbs).
- [ ] **Step 3:** Browser check over `python3 -m http.server`: full round with one verb, miss and return, `być`, `iść`, a noun, held Enter, remembered verbs after reload, Look up still works, phone width, dark theme, console clean.
- [ ] **Step 4:** Run tests; commit `feat(lg): Drill tab in Verb forms`.

### Task 3: Docs

- [ ] **Step 1:** `README.md` (Verb forms: five tabs, Drill rules), `CLAUDE.md` (layout lines), spec status "approved".
- [ ] **Step 2:** Commit `docs(lg): verb drill`.
