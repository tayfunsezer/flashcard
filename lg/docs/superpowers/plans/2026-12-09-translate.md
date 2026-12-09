# Translate screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Translate screen in `lg/` that translates typed text between Polish, English and Turkish (any direction) through MyMemory, free and with no key.

**Architecture:** A pure core file `js/core/translate.js` (URL building, response parsing, validation, `lookup` with `fetch` injected, cache helpers), modelled on `wikt.js`. Persistence of the last language pair and a capped cache goes in its own localStorage key `lg.translate` (never in `lg.state`). A screen `js/ui/screens/translate.js` follows the Verb forms screen shape (topbar with Back) and opens even with no file loaded.

**Tech Stack:** Classic `<script>` IIFEs on `window.LG`, no modules, no build. Tests: `node tests/run-node.js` (361 passing before this work).

**Spec:** `docs/superpowers/specs/2026-12-09-translate-design.md`

## Global Constraints

- Classic `<script>` tags only: no ES modules, no CDN, no build, no npm. Each file is `(function (LG) { … LG.name = { … }; })(globalThis.LG = globalThis.LG || {});`.
- Provider is MyMemory only: `https://api.mymemory.translated.net/get?q=<text>&langpair=<from>|<to>`. Never send an email (`de=` is not used) or any personal data. No key, no secret.
- Languages: Polish `pl`, English `en`, Turkish `tr`. Default pair Polish → Turkish.
- Query limit 500 UTF-8 bytes (Polish and Turkish letters count 2 bytes). Confidence levels from `match`: `high` ≥ 0.85, `ok` ≥ 0.7, `check` below.
- Listen button only for Polish or English output. The Google Translate link is `https://translate.google.com/?sl=<from>&tl=<to>&text=<text>&op=translate`.
- Persistence: localStorage key `lg.translate` only; cache capped at 200 entries; nothing goes into `lg.state`, progress, XP, marks or `app.GAMES`.
- Messages via `app.banner` or inline text, never `alert`. Neutral palette, no emoji in UI chrome, dark mode through the existing CSS tokens.
- `core` files and `tests/manifest.js` list the new file in the same order as `index.html` (`run-node.js` fails otherwise). Add the test file to `manifest.tests`.
- Line endings: `css/app.css` is CRLF (edit with `newline=''` Python or an exact-match tool, check `git diff --stat`); the other files touched are LF.
- Commits carry no AI attribution (no `Co-Authored-By`). Work on branch `feat/translate`. Update `README.md` and `CLAUDE.md` (layout list, test count).

## Review Focus

- MyMemory returns `responseStatus` as a number (`200`) or a string (`"403"`, `"429"`): both forms must be read; a string `"200"` is success. Pinned in Task 1 (`parse`).
- Quota used up: `quotaFinished: true`, status 429, or a `translatedText` starting with `MYMEMORY WARNING` is `reason: 'quota'`, never shown as a translation. Task 1 (`parse`).
- Same language in both menus (MyMemory answers `"PLEASE SELECT TWO DISTINCT LANGUAGES"`, status `"403"`): rejected before any request (`reason: 'same'`). Task 1 (`lookup`); the menus also never allow it. Task 3.
- Text over 500 bytes, counted in UTF-8 (250 `ł` pass, 251 fail) and empty or whitespace-only text: rejected with no request. Task 1 (`lookup`).
- A late answer for an old text or pair, after the user edited, swapped or left the screen, must not overwrite the current result; a rejected fetch (offline) is `reason: 'offline'`, not an exception. Task 1 (`lookup` never throws) and Task 3 (request token).

---

### Task 1: Core `LG.translate`

**Files:**
- Create: `js/core/translate.js`
- Create: `tests/translate.test.js`
- Modify: `index.html` (add `<script src="js/core/translate.js"></script>` right after `wikt.js`/`vcompare.js` line, i.e. last core file, before `js/ui/dom.js`)
- Modify: `tests/manifest.js` (append `'js/core/translate.js'` to `src` after `'js/core/vcompare.js'`, and `'tests/translate.test.js'` to `tests` after `'tests/vcompare.test.js'`)

**Interfaces:**
- Produces (all on `LG.translate`):
  - `LANGS: { id: 'pl'|'en'|'tr', name: 'Polish'|'English'|'Turkish' }[]` in that order; `MAX_BYTES = 500`; `CACHE_MAX = 200`
  - `normalise(text: string): string` (NFC, trim, collapse whitespace runs to one space; non-string → `''`)
  - `bytes(text: string): number` (UTF-8 length via `TextEncoder`)
  - `url(text, from, to): string`, `googleUrl(text, from, to): string`
  - `level(match: number): 'high'|'ok'|'check'` (non-number → `'check'`)
  - `parse(json): { ok: true, text, match, level } | { ok: false, reason: 'quota'|'bad'|'empty' }`
  - `cacheKey(text, from, to): string` = `from + '|' + to + '|' + normalise(text)`
  - `remember(cache: object, key: string, entry: { text, match }, max = CACHE_MAX): object` (new object, key newest, oldest dropped beyond `max`; does not mutate)
  - `withDefaults(raw: any): { from, to, cache }` (invalid, equal or unknown languages → `pl`/`tr`; cache kept only for entries with string `text` and numeric `match`, capped at `CACHE_MAX`)
  - `lookup(fetchFn, text, from, to): Promise<{ ok: true, text, match, level } | { ok: false, reason: 'empty'|'same'|'long'|'quota'|'bad'|'offline' }>`; never rejects; `fetchFn` defaults to `globalThis.fetch`

- [ ] **Step 1: Write the failing tests** in `tests/translate.test.js` (IIFE like `tests/wikt.test.js`, `const X = LG.translate;`, tests with `T.test`/`T.eq`/`T.ok`). Add `js/core/translate.js` and the test file to the manifest and `index.html` first so the runner loads them. Tests, with these assertions:
  - `url`: `X.url('zapomnieć', 'pl', 'tr') === 'https://api.mymemory.translated.net/get?q=zapomnie%C4%87&langpair=pl%7Ctr'`; `&`, `#` and spaces in the text are encoded.
  - `googleUrl('zapomnieć','pl','en') === 'https://translate.google.com/?sl=pl&tl=en&text=zapomnie%C4%87&op=translate'`.
  - `normalise('  Nie   przeszkadza\n mi ')` is `'Nie przeszkadza mi'`; `'é'` becomes `'é'`; `normalise(null)` is `''`.
  - `bytes('ł')` is 2, `bytes('a')` is 1.
  - `level`: 1 and 0.85 → `high`; 0.84 and 0.7 → `ok`; 0.69, 0 and `undefined` → `check`.
  - `parse`, using real shapes seen 2026-12-09: `{responseData:{translatedText:'unutmak',match:1},quotaFinished:false,responseStatus:200}` → `{ok:true,text:'unutmak',match:1,level:'high'}`; the same with `responseStatus:'200'` is ok; `responseStatus:'403'` with text `'PLEASE SELECT TWO DISTINCT LANGUAGES'` → `{ok:false,reason:'bad'}`; `quotaFinished:true` → `quota`; `responseStatus:429` → `quota`; text `'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY…'` with status 200 → `quota`; empty `translatedText` → `empty`; `null`, `{}` and a non-object → `bad`.
  - `remember`: adds newest last, does not mutate its input, re-adding an existing key moves it last, with `max = 2` the oldest of three is dropped.
  - `withDefaults`: `undefined`, `{from:'xx',to:'tr'}`, `{from:'pl',to:'pl'}` give `{from:'pl',to:'tr',cache:{}}`; `{from:'tr',to:'en',cache:{'tr|en|x':{text:'y',match:0.9}}}` is kept; cache entries without string `text` are dropped; a cache of 250 valid entries keeps the newest 200.
  - `lookup` with a fake fetch `(u) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) })`: success returns the parsed result and the fake saw `X.url(...)` of the normalised text; `'   '` → `empty` and fetch never called; `('a','pl','pl')` → `same`, fetch not called; 250 × `'ł'` is allowed, 251 → `long`, fetch not called for `long`; quota body → `quota`; fetch rejecting → `offline`; `{ ok: false, status: 500 }` → `offline`; `json()` rejecting → `bad`.
- [ ] **Step 2: Run** `node tests/run-node.js`. Expected: FAIL (`LG.translate` is undefined; the new file does not exist yet).
- [ ] **Step 3: Implement** `js/core/translate.js` with the exact interfaces above. `parse` reads the status with `Number(json.responseStatus)`; quota wins over bad; a missing or blank `translatedText` after a good status is `empty`. `lookup` normalises, checks empty, same, long in that order, then fetches, maps a thrown error or a non-`ok` HTTP response to `offline`, a failing `json()` to `bad`, and otherwise returns `parse(json)`.
- [ ] **Step 4: Run** `node tests/run-node.js`. Expected: `361 + N passed, 0 failed` (N = the new tests; includes the script-order check for `index.html`).
- [ ] **Step 5: Commit** — `git add js/core/translate.js tests/translate.test.js tests/manifest.js index.html && git commit -m "feat(lg): translate core (MyMemory lookup, parse, cache helpers)"`

### Task 2: Storage for the pair and the cache

**Files:**
- Modify: `js/store/storage.js` (new functions next to `loadVerbCache`/`saveVerbCache`, same try/catch and injectable `store` pattern; add them to the `LG.storage = { … }` export line)
- Modify: `tests/translate.test.js` (storage tests at the end, with a fake store like `fakeStore` in `tests/wikt.test.js`)

**Interfaces:**
- Consumes: `LG.translate.withDefaults(raw)` from Task 1 (called at run time, so file order does not matter).
- Produces: `LG.storage.TRANSLATE_KEY = 'lg.translate'`; `loadTranslate(store?): { from, to, cache }` (always valid: missing, corrupt or throwing storage gives the defaults); `saveTranslate(obj, store?): boolean`.

- [ ] **Step 1: Write the failing tests**: missing key, `'{oops'`, `'[1]'` and a store whose `getItem` throws all give `{ from: 'pl', to: 'tr', cache: {} }`; save then load round-trips `{ from: 'en', to: 'pl', cache: { 'en|pl|forget': { text: 'zapomnieć', match: 1 } } }`; a store whose `setItem` throws makes `saveTranslate` return `false`.
- [ ] **Step 2: Run** `node tests/run-node.js`. Expected: FAIL (`loadTranslate` is not a function).
- [ ] **Step 3: Implement** `loadTranslate` and `saveTranslate` in `storage.js` and export them with `TRANSLATE_KEY`.
- [ ] **Step 4: Run** `node tests/run-node.js`. Expected: all pass, 0 failed.
- [ ] **Step 5: Commit** — `git add js/store/storage.js tests/translate.test.js && git commit -m "feat(lg): remember the Translate language pair and recent lookups"`

### Task 3: Screen, Home tile, Load link, docs

**Files:**
- Create: `js/ui/screens/translate.js`
- Modify: `index.html` (add `<script src="js/ui/screens/translate.js"></script>` after the `verbpast.js` line)
- Modify: `js/ui/app.js` (`TITLES` gets `translate: 'Translate'`; in `go`, the no-dataset check also lets `'translate'` through, next to `'verbs'`)
- Modify: `js/ui/screens/home.js` (new `translateTile()` placed right after `verbsTile()` in the list at the line with `[verbsTile()]`; same markup as `verbsTile`: strong "Translate", muted "Polish, English, Turkish", btn-like "Open Translate")
- Modify: `js/ui/screens/load.js` (a `Translate` `btn btn-link` next to the `Verb forms` one near line 197, calling `app.go('translate')`)
- Modify: `css/app.css` (a few `.tr-*` rules, CRLF; reuse `.field`, `.segmented`, `.banner` and the tokens; nothing outside the tokens)
- Modify: `README.md` (a "Translate" section after Verb forms: how to use, MyMemory, quota about 5000 characters a day, 500-byte limit, Google link, cache in this browser, practice-only), `CLAUDE.md` (layout list: `translate.js` core line and `screens/translate`; test count)
- Create: none else.

**Interfaces:**
- Consumes: `LG.translate.*` (Task 1), `LG.storage.loadTranslate/saveTranslate` (Task 2), `LG.dom.h/clear`, `LG.speech.speak(text, lang)` and `LG.speech.hasVoice(lang)`, `LG.app.go/dataset/banner`.
- Produces: `LG.screens.translate.render(root)`.

- [ ] **Step 1: Build the screen** (`render(root)`, same skeleton as `verbs.js`: `.screen`, `.topbar` with `h1` "Translate" and a Back button going to `app.dataset ? 'home' : 'load'`):
  - A `<textarea>` (rows 3, aria-label "Text to translate"); **Enter** translates, **Shift+Enter** inserts a line break.
  - "From" and "To" `<select>`s from `LANGS`, plus a swap button (aria-label "Swap languages"). Picking a language already chosen in the other menu swaps the two (my call: this keeps the pair always valid, so `same` never reaches the user). A primary **Translate** button.
  - Result box (`aria-live="polite"`): the translation, a muted confidence line (`high` "Confident match", `ok` "Probably right", `check` "Check this: low confidence"), a **Listen** button only when `to` is `pl` or `en` and `LG.speech.hasVoice(to)` (use `LG.speech.speak(result.text, to)`), and an "Open in Google Translate" link (`target="_blank"`, `rel="noopener"`, from `googleUrl`) shown after any lookup attempt that had text, including errors.
  - Messages by `reason` (inline in the result box): `empty` "Type something to translate.", `long` "That is too long: the limit is about 500 bytes (roughly 250 Polish letters). Try a shorter piece.", `quota` "The free daily limit of the translation service is used up. Try again tomorrow, or open it in Google Translate.", `offline` "No connection to the translation service.", `bad` "The translation service gave an answer the app could not read.".
  - Flow: check `cache[cacheKey(...)]` first (hit: show it with `level(entry.match)`, no request); otherwise show "Translating…", call `lookup`; on success `remember` + `saveTranslate`. A request counter drops a late answer when the text or pair changed, or the screen is no longer connected. The pair is saved whenever it changes.
- [ ] **Step 2: Wire it**: `index.html`, `app.js` (`TITLES`, `go`), Home tile, Load link as listed above.
- [ ] **Step 3: Run** `node tests/run-node.js`. Expected: all pass, 0 failed (no new tests here; UI is checked in step 4).
- [ ] **Step 4: Check in the browser** (serve with `python3 -m http.server 8080` from the repo root, open `/lg/index.html?sample=1`; Claude in Chrome): Home → Translate; pl→tr `zapomnieć` shows `unutmak`; swap, then `forget` en→pl shows `zapomnieć`; `pl→en` of `Nie przeszkadza mi to` shows a sentence; picking the same language in both menus swaps them; 251 `ł` shows the "too long" message and sends no request (network panel); a repeat lookup makes no request; with the network blocked the offline message shows; the Google link opens the right URL; Back returns to Home; reload keeps the pair; check light and dark and a phone width (about 375 px); the Load screen link opens Translate with no file loaded. Stop the server afterwards.
- [ ] **Step 5: Commit** — `git add -A js css index.html README.md CLAUDE.md && git commit -m "feat(lg): Translate screen (Polish, English, Turkish via MyMemory)"` and check `git diff --stat` shows no whole-file CRLF churn in `css/app.css`.
