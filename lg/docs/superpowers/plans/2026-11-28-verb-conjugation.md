# Verb Conjugation Study Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Verb forms" study area in `lg/`: look a Polish verb up, see its forms split into base and ending, learn the rules by infinitive ending, practise by typing, with a live Wiktionary fallback.

**Architecture:** A Python tool turns SJP's hunspell dictionary into `lg/data/verbs.json` (verb flags plus suffix rules, no pre-generated forms). A small pure rule engine (`LG.morph`) generates present, past and imperative forms in the browser. Pure modules classify each verb into a named pattern (`LG.conj`, `LG.rules`) and parse live Wiktionary pages (`LG.wikt`). Four screens (lookup, rules by ending, letter changes, past tense) sit behind one Home tile.

**Tech Stack:** Classic `<script>` IIFE modules on `window.LG`, the repo's `tests/runner.js` (`T.test/T.eq/T.ok`), Python 3 standard library for the data tool.

**Spec:** `lg/docs/superpowers/specs/2026-11-28-verb-conjugation-design.md`. UI reference (layout, Turkish texts, pattern copy, letter-change examples): `lg/docs/superpowers/specs/2026-11-28-verb-conjugation-mockup.html`. Read both first. Where the mockup's `CLS` table uses Wiktionary Roman numerals, do not show them in the UI.

## Global Constraints

- Served over HTTP; `file://` is not required for this feature. Keep classic `<script>` tags only: no ES modules, no build step, no npm, no Node needed to run the app.
- Each file is an IIFE: `(function (LG) { … LG.name = { … }; })(globalThis.LG = globalThis.LG || {});`.
- New core files go into BOTH `index.html` and `tests/manifest.js` (`src`), in the same dependency order; each test file into `manifest.tests`. `node tests/run-node.js` fails when the orders drift.
- Preserve each file's line endings (`css/app.css` is CRLF; check `git diff --stat` stays small). New files use LF.
- Tests first, in `tests/*.test.js`; run `node tests/run-node.js` (265 passing before this plan; on this Mac Node comes from nvm, never Homebrew).
- No AI attribution in commit messages (no `Co-Authored-By`).
- Not in this feature: Ask Claude hand-off, verb meanings or translations, the user's word-list as a data source (except reading aspect pairs through `LG.aspect.parse`), Turkish translation of buttons and labels (only rule explanations get a "Türkçe" toggle), scoring or spaced repetition.
- Attribution: the generated file header and an About line on the verbs screen name "SJP.PL, CC BY 4.0"; live data links to the Wiktionary page it came from.
- UI wording: descriptive pattern names grouped by ending, never Roman numerals or the word "stem" ("the base", and concrete changes such as s becomes sz, changed letters underlined). Every box is collapsed by default. In the Rules cards the rule (endings with person labels ja, ty, on, my, wy, oni) is the headline and one example verb is secondary.
- Dark mode is first-class: colours only from the tokens in `css/app.css`.
- Data facts to rely on (measured 2026-11-28): flag roles by form count: 6 = present/future (first form ending in -że = imperative), 26 = past + conditionals (first 13 are the past: -łem, -łam, -łeś, -łaś, -ł, -ła, -ło, -liśmy, -łyśmy, -liście, -łyście, -li, -ły), 11/10/8/1 = participles, gerund, impersonal (dropped). Imperative order from the rules: ty+że, ty, my+ż, my, wy+cież, wy.

## Review Focus

1. Messy typed input (`  PISAC `, capitals, missing accents) finds the verb. Test in Task 3.
2. Reflexive input (`bać się`, `się bać`) finds the verb without "się". Test in Task 3.
3. Empty text, a non-verb (`kot`) or an unknown word: a clear "not found" and the live button, never an exception. Tests in Tasks 3 and 6; check in Task 11.
4. Wiktionary failing (no page, HTTP 429, no network): a readable message and a retry, local data keeps working. Tests in Task 6 with a fake `fetch`.
5. Verbs with no present group (być), two present groups, or no flags at all (iść, absent from the verb list): no false split, badge "Learn whole", no crash. Tests in Tasks 2 and 4; check in Task 8.

---

### Task 1: Data tool and `lg/data/verbs.json`

**Files:**
- Create: `tools/sjp_verbs.py`, `tools/test_sjp_verbs.py`, `lg/data/verbs.json` (generated, committed)

**Interfaces:**
- Produces (JSON): `{ "source": "SJP.PL hunspell 2026-11-01, CC BY 4.0", "rules": { "<flag>": [[strip, add, cond], …] }, "roles": { "<flag>": "present"|"imperative"|"past" }, "verbs": ["pisać/BGHJ", …] }`. `strip` and `add` use `""` for hunspell's `0`; `cond` is a regex source applied as `cond + "$"`. Rules keep the order of the `.aff` file (the order is the person order). Only flags with a role are kept; participle, gerund and impersonal flags and prefix rules are dropped.
- Produces (Python): `read_aff(path) -> dict[str, list[tuple[str, str, str]]]`, `apply_flag(rules, word, flag) -> list[str]`, `flag_role(forms: list[str]) -> str | None`, `build(dic_path, aff_path) -> dict`. CLI: `python3 tools/sjp_verbs.py <pl_PL.dic> <pl_PL.aff> <out.json>`; prints the verb count, the file size, and how many verbs have no present group.

- [ ] **Step 1: Download the dictionary into a fresh scratch directory.** `curl -O https://sjp.pl/sl/ort/sjp-hunspell-pl-20261101.zip`, unzip it (inner `pl_PL.zip` holds `pl_PL.dic` and `pl_PL.aff`, ISO-8859-2). Never run Python from inside that directory; pass paths as arguments and run with `python3 -I`.
- [ ] **Step 2: Write `tools/test_sjp_verbs.py` (unittest, small inline fixture of .aff lines and .dic lines).** Tests: `test_apply_flag_present_order` (fixture rules for `pisać/J` give `['piszę','piszesz','pisze','piszemy','piszecie','piszą']`), `test_flag_role_by_count` (6 forms → `present`; 6 forms whose first ends in `że` → `imperative`; 26 → `past`; 8 → `None`), `test_build_keeps_only_verb_flags` (a noun entry is dropped; `pisać/BGHJej` becomes `pisać/BHJ`), `test_build_rules_only_for_kept_flags`.
- [ ] **Step 3: Run `python3 -I -m unittest tools/test_sjp_verbs.py`; expect FAIL (module missing).**
- [ ] **Step 4: Implement the four functions.** A headword is a verb when one of its flags yields 26 forms. Roles per flag are the majority role over the verbs using it. Condition strings are valid JS regex (hunspell character classes already are).
- [ ] **Step 5: Run the tests again; expect PASS.** Then run the CLI on the real files, writing `lg/data/verbs.json`.
- [ ] **Step 6: Check the output.** About 26,600 verbs (26,646 measured); file under 1 MB. Keep the printed counts (verbs, no-present-group count of about 238) for the Task 12 notes.
- [ ] **Step 7: Commit** `tools/sjp_verbs.py`, `tools/test_sjp_verbs.py`, `lg/data/verbs.json` with message `feat(lg): SJP verb data tool and verbs.json`.

### Task 2: Rule engine `LG.morph`

**Files:**
- Create: `lg/js/core/morph.js`, `lg/tests/morph.test.js`
- Modify: `lg/index.html`, `lg/tests/manifest.js` (add after `voice.js` / `voice.test.js`)

**Interfaces:**
- Produces:
  - `LG.morph.apply(rules: Array<[string,string,string]>, word: string): string[]` (every rule whose `strip` is a suffix of `word` and whose `cond` matches, in order).
  - `LG.morph.forms(data, entry): { present: string[] | null, alt: string[][], past: string[] | null, imperative: string[] | null }` where `data` is the parsed `verbs.json` and `entry = { word: string, flags: string }`. `present` = the 6 forms of the first present flag (ja, ty, on, my, wy, oni); `alt` = the 6 forms of any further present flags; `past` = the first 13 forms of the past flag; `imperative` = `[ty, my, wy]` taken from indices 1, 3, 5 of the imperative flag. A role with no flag gives `null`.

- [ ] **Step 1: Write failing tests** with fixture rules copied from the real `.aff` for these flags (trim each to the lines the fixture words need): `pisać` present is `['piszę','piszesz','pisze','piszemy','piszecie','piszą']`; `pisać` past starts `['pisałem','pisałam','pisałeś','pisałaś','pisał']`; `pisać` imperative `['pisz','piszmy','piszcie']`; `prosić` (flag I) present starts `['proszę','prosisz','prosi']`; `robić` imperative `['rób','róbmy','róbcie']`; `dać` (flag h) present ends `'dadzą'`; `być` has `present: null`; a headword with two present flags fills `alt`.
- [ ] **Step 2: Run `node tests/run-node.js`; expect the new tests FAIL.**
- [ ] **Step 3: Implement `apply` and `forms`** (roles read from `data.roles`; compile each condition to a `RegExp` once and cache it).
- [ ] **Step 4: Run `node tests/run-node.js`; expect all pass.**
- [ ] **Step 5: Real-data check, dev only.** Create `tests/dev/verbs-data-check.js` (Node, `fs` + `vm`, loads `data/verbs.json` and `js/core/text.js`, `morph.js`) asserting the eight facts above on the real file; run it and expect no failure output.
- [ ] **Step 6: Commit** `feat(lg): morph rule engine for SJP verb forms`.

### Task 3: Verb lookup `LG.verbs`

**Files:**
- Create: `lg/js/core/verbs.js`, `lg/tests/verbs.test.js`
- Modify: `lg/index.html`, `lg/tests/manifest.js` (after `morph.js`)

**Interfaces:**
- Consumes: `LG.text.normalizeCell`, `LG.text.lower`, `LG.text.fold`, `LG.aspect.parse`, `LG.morph.forms`.
- Produces:
  - `LG.verbs.index(data): Index` (map of word → flags and a folded-word lookup).
  - `LG.verbs.find(index, query: string): string[]` (headwords whose folded form equals the folded query; trims, lower-cases, drops a leading or trailing `się`; empty query gives `[]`).
  - `LG.verbs.entry(index, word): { word, flags } | null`.
  - `LG.verbs.load(fetchFn = fetch, url = 'data/verbs.json'): Promise<Index>` (fetches once, caches the promise).
  - `LG.verbs.aspectFor(items: Item[], word: string): { aspect: 'impf'|'pf', partner: string } | null` (finds a loaded row whose `LG.aspect.parse(item.target)` has `word` on either side, accent-insensitive).

- [ ] **Step 1: Write failing tests:** `find` returns `['pisać']` for `'pisać'`, `'pisac'`, `'  PISAC '`; `['bać']` for `'bać się'` and `'się bać'`; `[]` for `''`, `'   '`, `'kot'`; `aspectFor` returns `{ aspect: 'impf', partner: 'zrobić' }` for `robić` and `{ aspect: 'pf', partner: 'robić' }` for `zrobić` with the row `'robić (impf.) & zrobić (pf.)'`, and `null` when no row matches; `load` calls the injected fetch once for two calls.
- [ ] **Step 2: Run `node tests/run-node.js`; expect FAIL.**
- [ ] **Step 3: Implement the four functions.**
- [ ] **Step 4: Run `node tests/run-node.js`; expect all pass.**
- [ ] **Step 5: Commit** `feat(lg): verb lookup, aspect from loaded rows`.

### Task 4: Pattern analysis `LG.conj`

**Files:**
- Create: `lg/js/core/conj.js`, `lg/tests/conj.test.js`
- Modify: `lg/index.html`, `lg/tests/manifest.js` (after `verbs.js`)

**Interfaces:**
- Consumes: `LG.answer.checkAnswer(input, expected, lang)` and an injected pattern list `Pattern[]` (defined in Task 5): `Pattern = { id: string, group: string, ending: string /* infinitive ending, e.g. 'ować' */, endings: string[6] }`.
- Produces:
  - `LG.conj.analyse(word: string, present: string[] | null, patterns: Pattern[]): Analysis` with `Analysis = { patternId: string | null, tier: 'regular'|'change'|'whole', slots: Slot[6] | null, changes: string[], exceptions: number[] }` and `Slot = { base: string, ending: string, changed: string | null }`. The base before the ending is `form` minus the pattern ending; `changed` is the tail of that base that differs from the infinitive's base (pisać: slots base `pisz`, changed `sz`; puścić: slots 0 and 5 changed `szcz`, others `null`). `changes` lists unique labels like `'s → sz'`. A verb matching 5 of 6 slots keeps the pattern and lists the odd slot in `exceptions` (dać: `[5]`). The longest matching infinitive ending wins; no match or `present === null` gives `tier: 'whole'`, `patternId: null`, `slots: null`.
  - `LG.conj.promptFor(slot: Slot, mode: 'ending'|'change'|'whole'): { shown: string, expected: string }` (ending: shown = the base, expected = the ending; change: shown = the base without the changed tail, expected = changed tail plus ending; whole: shown `''`, expected the full form).
  - `LG.conj.grade(typed: string, expected: string): 'correct'|'almost'|'wrong'` (delegates to `LG.answer.checkAnswer(typed, expected, 'pl')`).

- [ ] **Step 1: Write failing tests** with a three-pattern fixture list (`-ać` with `am asz a amy acie ają`, `-ać` with `ę esz e emy ecie ą`, `-ować` with `uję ujesz uje ujemy ujecie ują`): `czytać` regular with no changes; `pisać` tier `change`, `changes` `['s → sz']`, slot 0 `{ base: 'pisz', ending: 'ę', changed: 'sz' }`; `malować` regular; `dać` pattern `-ać` regular with `exceptions: [5]`; `być` with `present: null` gives `whole`; `promptFor` three modes for `pisać` slot 0 (`{ shown: 'pi', expected: 'szę' }` for `change`); `grade('pisze','piszę')` is `'almost'`, `grade('piszę','piszę')` `'correct'`, `grade('','piszę')` `'wrong'`.
- [ ] **Step 2: Run `node tests/run-node.js`; expect FAIL.**
- [ ] **Step 3: Implement the three functions.**
- [ ] **Step 4: Run `node tests/run-node.js`; expect all pass.**
- [ ] **Step 5: Commit** `feat(lg): conjugation pattern analysis`.

### Task 5: Rules content `LG.rules` (patterns, evidence, letter changes, past rule)

**Files:**
- Create: `lg/js/core/rules.js`, `lg/tests/rules.test.js`, `tests/dev/measure-patterns.js`
- Modify: `lg/index.html`, `lg/tests/manifest.js` (BEFORE `conj.js`, after `verbs.js`: `conj.js` receives patterns as an argument, so `rules.js` only needs `text.js`)

**Interfaces:**
- Produces:
  - `LG.rules.PATTERNS: Pattern[]` (see Task 4) plus per pattern: `label: string` (descriptive headline such as `-ować verbs`), `badge: 'regular'|'change'|'whole'`, `example: string`, `past: string`, `imperative: string`, `explainEn: string`, `explainTr: string`, `exceptions: string`.
  - `LG.rules.GROUPS: string[]` = `['Start here', '-ać', '-eć', '-ić / -yć', '-ować / -ywać', '-nąć', '-ć / -ąć']`; `LG.rules.START: string[]` (pattern ids).
  - `LG.rules.LETTER_CHANGES: Array<{ change: string, endsIn: string, examples: string }>` and `LG.rules.DRILL: Array<[infinitive, jaForm, change]>`, with the common-verb examples from the mockup (pisać, prosić, pokazać, wozić, skakać, płakać, szeptać, dawać, wstawać, zabrać, puścić, jeździć).
  - `LG.rules.pastPredicted(word: string, patternId: string): string[]` (13 forms) and `LG.rules.evidence(rows: Array<{ word: string, analysis: Analysis, past: string[] | null }>): Map<string, { n: number, presentPct: number, pastPct: number }>`.

- [ ] **Step 1: Measure before naming.** Write `tests/dev/measure-patterns.js` (Node; loads `data/verbs.json`, `text.js`, `morph.js`, `verbs.js`, `conj.js`): for every verb group by infinitive ending and the six present endings left after the common base, print the 30 most common signatures per ending with counts. Run it; commit its output summary into the Task 12 notes. Use the result to choose the pattern list: the mockup's 17 patterns are the starting guess (czytać, pisać, lać, umieć, tanieć, widzieć, leżeć, puścić/robić, wierzyć, malować, odczytywać, ciągnąć, płynąć, gasnąć, pić, wziąć, wieźć), but a pattern exists only if the data shows it. Patterns that fit fewer than half their verbs become badge `whole`.
- [ ] **Step 2: Write failing tests:** every `PATTERNS[i].endings` has 6 entries; every pattern id is unique and its `group` is in `GROUPS`; every `START` id exists; `pastPredicted('pisać', …)` first five forms are `pisałem pisałam pisałeś pisałaś pisał`; `pastPredicted('widzieć', …)` has `widziałem` first and `widzieli` for the plural-masculine slots; `pastPredicted('ciągnąć', …)` has `ciągnąłem` and `ciągnęła`; `evidence` over a three-row fixture returns the right counts and percentages; no `label` matches `/^[IVX]+[ab]?\b/`.
- [ ] **Step 3: Run `node tests/run-node.js`; expect FAIL.**
- [ ] **Step 4: Implement `rules.js`.** Copy the Turkish and English explanation texts, example verbs and the exceptions copy from the mockup's `CTR`, `CLS`, `GNOTE` and `LCH`, dropping Roman numerals. The past rule per ending: default drop `-ć` and add `łem łam łeś łaś ł ła ło liśmy łyśmy liście łyście li ły`; `-eć`: `-ał…` but `-eli…` for the plural-masculine slots (`liśmy`, `liście`, `li`); `-nąć`: `-nął…` for the masculine singular, `-nęła…` for feminine and `-nęli` for plural-masculine; `-ić/-yć/-ować`: the default with the vowel kept (`-ił`, `-ył`, `-ował`).
- [ ] **Step 5: Run `node tests/run-node.js`; expect all pass.**
- [ ] **Step 6: Check the evidence on real data** by extending `tests/dev/measure-patterns.js` to print `LG.rules.evidence` for all verbs. Every pattern must have a nonzero count; fix or drop any pattern with none. Evidence percentages are computed at runtime and never typed into the file.
- [ ] **Step 7: Commit** `feat(lg): verb pattern table, letter changes, past rule, evidence`.

### Task 6: Live Wiktionary `LG.wikt`

**Files:**
- Create: `lg/js/core/wikt.js`, `lg/tests/wikt.test.js`
- Modify: `lg/js/store/storage.js` (add `loadVerbCache(store)` and `saveVerbCache(cache, store)`, localStorage key `lg.verbcache`, wrapped in try/catch like its neighbours), `lg/index.html`, `lg/tests/manifest.js` (after `conj.js`)

**Interfaces:**
- Produces:
  - `LG.wikt.url(title: string): string` (the `pl.wiktionary.org/w/api.php` URL: `action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&origin=*&titles=<title>`).
  - `LG.wikt.parse(wikitext: string): { word: string, perfective: boolean | null, present: string[] | null, past: string[] | null, imperative: string[] | null, partner: string | null } | null` (reads the `{{odmiana-czasownik-polski | … }}` template; `perfective` from `dokonany=tak|nie`; `present` is the six forms of `robię … robią` (`zrobię …` for perfective); `past` is the 13 forms built from the masculine, feminine and plural forms with the personal endings; `imperative` is `[ty, my, wy]`).
  - `LG.wikt.fetchVerb(title: string, fetchFn = fetch): Promise<{ entry } | { error: 'notfound' | 'ratelimit' | 'network' }>` (HTTP 429 gives `ratelimit`; a missing page or a page without the template gives `notfound`; a thrown fetch gives `network`; never throws).

- [ ] **Step 1: Save real fixtures.** Fetch the wikitext of `pisać`, `napisać`, `dać`, `iść` with the API URL (one request each, a few seconds apart) and paste them as string constants into the test. Open `pisać` and `napisać` and find where the aspect partner appears in the page; if there is no reliable field, `partner` stays `null` for this release and Task 8 says "partner not given by Wiktionary".
- [ ] **Step 2: Write failing tests** against the fixtures: `parse(pisać)` has `perfective === false`, `present` equal to `['piszę','piszesz','pisze','piszemy','piszecie','piszą']`, first past form `pisałem`, imperative `['pisz','piszmy','piszcie']`; `parse(napisać).perfective === true` with `present[0] === 'napiszę'`; `parse(dać).present[5] === 'dadzą'`; `parse('{{nie szablon}}')` is `null`; `fetchVerb` with fakes: a 429 response gives `{ error: 'ratelimit' }`, a rejected promise gives `{ error: 'network' }`, a response with no page gives `{ error: 'notfound' }`, a good response gives `{ entry }`.
- [ ] **Step 3: Run `node tests/run-node.js`; expect FAIL.**
- [ ] **Step 4: Implement `wikt.js` and the two cache functions.**
- [ ] **Step 5: Run `node tests/run-node.js`; expect all pass.**
- [ ] **Step 6: Live check, once.** From a browser console on localhost, call `LG.wikt.fetchVerb('pisać')` and expect an `entry`; this confirms CORS works from this origin.
- [ ] **Step 7: Commit** `feat(lg): Wiktionary parser and live fetch`.

### Task 7: Collapsible box and shared styles

**Files:**
- Modify: `lg/js/ui/dom.js` (add `fold`, export it on `LG.dom`), `lg/css/app.css` (CRLF; add styles under the existing tokens, plus a dark-mode check)

**Interfaces:**
- Produces: `LG.dom.fold(title: string | Node, body: Node | Node[], opts?: { open?: boolean, className?: string }): HTMLDetailsElement` (a `<details>` with a `<summary>` showing a + or − marker, closed unless `opts.open`). CSS classes: `.fold`, `.fold-body`, `.vstem` (base), `.vend` (ending, accent colour), `.vchg` (changed letters, underlined), `.vexc` (exception cell, dotted red), `.vbadge` with `-regular`, `-change`, `-whole`, `.vtr` (Türkçe panel), `.endcell` (person label above an ending).

- [ ] **Step 1: Add `fold` and the CSS**, taking the look from the mockup's `<style>` block but using the app's own tokens (`--accent`, `--bg`, `--surface` or their actual names in `css/app.css`; read them first). Dark-mode colours go under the existing dark selectors.
- [ ] **Step 2: Verify.** Run `node tests/run-node.js` (unchanged pass count) and `git diff --stat` (small diff; CRLF kept in `app.css`).
- [ ] **Step 3: Commit** `feat(lg): collapsible box and verb styles`.

### Task 8: Verbs screen: lookup, result, practice

**Files:**
- Create: `lg/js/ui/screens/verbs.js`
- Modify: `lg/index.html` (script after `screens/aspect.js`), `lg/js/ui/app.js` (add `verbs: 'Verb forms'` to `TITLES`), `lg/js/ui/screens/home.js` (a "Verb forms" tile next to `aspectTile`, not in `app.GAMES`), `lg/js/ui/screens/load.js` (a small "Verb forms" link so the screen works before any file is loaded)

**Interfaces:**
- Consumes: `LG.verbs.load/find/entry/aspectFor`, `LG.morph.forms`, `LG.conj.analyse/promptFor/grade`, `LG.rules.PATTERNS`, `LG.dom.fold`, `LG.wikt` (live button wired in Task 11).
- Produces: `LG.screens.verbs.render(root, params)` with four tabs (Look up a verb, Rules by ending, Letter changes, Past tense) and the shared `LG.screens.verbs.tabs` hook the other screens use to mount into the content area. Follow `screens/aspect.js` for the header, back button and `app.banner` use.

- [ ] **Step 1: Build the Look up tab** per the mockup: input plus Find, quick-try chips, result box collapsed with the large infinitive (base in text colour, ending in accent), badge, aspect tag and partner (`aspectFor(app.ctx.items, word)` first; otherwise "aspect not known"), tense chips, then three collapsed folds: The rule, The forms, About this pattern and similar verbs; the forms table has columns by tense (present: 6 rows; past: masculine and feminine; imperative: ty, my, wy). A perfective verb's present group is labelled "Future"; when aspect is unknown the label is "Present (future for perfective verbs)".
- [ ] **Step 2: Build the practice box** ("Your turn"): table of inputs, mode checkbox (ending only, changed letters plus ending, whole form), Check button, per-cell `correct`/`almost`/`wrong`, summary line. Cells in `exceptions` and `whole` verbs are always whole-form.
- [ ] **Step 3: Handle every state.** Not found: message plus the live button placeholder (disabled until Task 11); found but `analysis.tier === 'whole'`: whole forms without a split and "Learn whole" badge; `present === null` (być, iść): show past and imperative if present, otherwise "forms not in the local data".
- [ ] **Step 4: Wire the Home tile and the Load link; add the script tag.** Run `node tests/run-node.js` (drift check) and expect all pass.
- [ ] **Step 5: Verify in the browser** (`python3 -m http.server 8080`, open `/lg/?sample=1`): Home shows the tile; `pisać` shows the underlined `sz`; `dać` shows `dadzą` as an exception; `być` and `kot` show the right messages; both themes; phone width 375 px with no horizontal page scroll.
- [ ] **Step 6: Commit** `feat(lg): Verb forms screen with lookup and practice`.

### Task 9: Rules by ending tab

**Files:**
- Create: `lg/js/ui/screens/verbrules.js`
- Modify: `lg/index.html` (after `verbs.js`)

**Interfaces:**
- Consumes: `LG.rules.PATTERNS/GROUPS/START/evidence`, `LG.verbs`, `LG.morph.forms`, `LG.conj.analyse`, `LG.dom.fold`.
- Produces: `LG.screens.verbrules.render(host: HTMLElement): void`.

- [ ] **Step 1: Render** the group chips and the group note, then one collapsed box per pattern: closed headline = the endings with person labels plus an "e.g. verb → first three forms" line plus the badge; open body = evidence line, "The rule at a glance", "How to build the present" (three steps: drop the ending, apply the letter change, add the endings), Exceptions, a Türkçe toggle and "Practice this pattern" (opens the Look up tab with the example verb). Evidence numbers come from `LG.rules.evidence`, computed once on first open of this tab over the whole verb list and cached; show "counting…" until done.
- [ ] **Step 2: Verify in the browser:** every card collapsed on arrival; counts non-zero and plausible next to the Task 5 measurement; opening a card shows all folds closed; Türkçe toggles; no Roman numerals anywhere; first paint of the tab under one second.
- [ ] **Step 3: Commit** `feat(lg): Rules by ending tab`.

### Task 10: Letter changes and Past tense tabs

**Files:**
- Create: `lg/js/ui/screens/verbletters.js`, `lg/js/ui/screens/verbpast.js`
- Modify: `lg/index.html` (after `verbrules.js`)

**Interfaces:**
- Consumes: `LG.rules.LETTER_CHANGES/DRILL/pastPredicted`, `LG.conj.grade`, `LG.dom.fold`.
- Produces: `LG.screens.verbletters.render(host)`, `LG.screens.verbpast.render(host)`.

- [ ] **Step 1: Letter changes tab:** a table (change, verbs ending in, example) and a drill (random order, type the "ja" form, `almost` for a missing accent, shows the change, running score, Again).
- [ ] **Step 2: Past tense tab:** one rule box, verb chips (czytać, robić, malować, pisać, widzieć, ciągnąć) with a table whose changed letters are underlined, a "Where the rule bends" list, and a one-form quiz. All forms come from `LG.rules.pastPredicted` or the real data, with no hard-coded forms beyond the chip list.
- [ ] **Step 3: Verify in the browser:** the drill accepts `piszę` and calls `pisze` almost; the past table for `ciągnąć` underlines `ę`; boxes collapsed; both themes.
- [ ] **Step 4: Commit** `feat(lg): Letter changes and Past tense tabs`.

### Task 11: Live Wiktionary button

**Files:**
- Modify: `lg/js/ui/screens/verbs.js`

**Interfaces:**
- Consumes: `LG.wikt.fetchVerb`, `LG.store.loadVerbCache/saveVerbCache`, the `Analysis` and forms shapes from Tasks 2 and 4.

- [ ] **Step 1: Add the button** "Look it up on Wiktionary", shown when the local data has no result or its forms are incomplete, and as a link on every local result ("check the dictionary page"). On click: disable, show "fetching…", then render the same result view from the fetched entry (forms by person, aspect from `perfective`, partner if given), mark it "from Wiktionary" with a link to the page, and store it in the verb cache. A cached verb loads instantly without a request.
- [ ] **Step 2: Show the errors** from `fetchVerb`: `notfound` → "Wiktionary has no verb page for this word"; `ratelimit` → "Wiktionary asked us to slow down. Try again in a few seconds." with a Retry button; `network` → "No connection. The local verbs still work."
- [ ] **Step 3: Verify in the browser:** type `iść` → not complete locally → press the button → full table with `szedł`; reload → it opens from the cache with no network request (check the Network panel); go offline in dev tools → a verb from the local list still works, the button shows the network message; a nonsense word gives the not-found message.
- [ ] **Step 4: Commit** `feat(lg): live Wiktionary lookup with cache`.

### Task 12: Docs, final checks, offline

**Files:**
- Modify: `lg/README.md`, `lg/CLAUDE.md` (Layout list: the new core files, `data/verbs.json`, the four screens, `tools/sjp_verbs.py`), `lg/docs/superpowers/specs/2026-11-28-verb-conjugation-design.md` (a "Built" note with the measured counts from Tasks 1 and 5, and any deviation)

- [ ] **Step 1: Update README** (user-facing: how to use Verb forms, the Wiktionary button, data source and licence line) and `lg/CLAUDE.md` Layout.
- [ ] **Step 2: Run the whole suite:** `node tests/run-node.js` expect the earlier 265 plus the new tests, no failures; `python3 -I -m unittest tools/test_sjp_verbs.py` passes.
- [ ] **Step 3: Offline check:** with the service worker active (served over `http://localhost:8080/lg/`), open Verb forms once, go offline, reload, look up `pisać`; it must work (data cached on first use).
- [ ] **Step 4: Browser pass of the whole feature** in both themes and at 375 px width: every tab, every box collapsed on arrival, the Review Focus cases 1 to 5 by hand.
- [ ] **Step 5: Commit** `docs(lg): verb conjugation README, layout and build notes`. Then stop: the user approves, then the usual drill (fast-forward merge to main, push, delete the branch, stop :8080, verify Pages).
