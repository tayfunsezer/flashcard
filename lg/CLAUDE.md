# Language Game (`lg/`) — developer introduction

The repo-level overview and the shared quiz-JSON format with the root flashcard app are in `../CLAUDE.md`. User-facing docs: `README.md`. Design history (the reasons behind decisions): `docs/superpowers/specs/2026-10-26-language-game-design.md` (v1) and `2026-11-16-whole-expression-marks-refresh-design.md` (whole expression, ☆ marks, refresh file). Implementation plans are in `docs/superpowers/plans/`.

## Hard constraints
- The app is served over HTTP (the owner always uses a local Python server or GitHub Pages). **`file://` is optional**: the existing screens still work when `index.html` is double-clicked (Edge/Chrome; Firefox falls back to the file picker for Refresh), and don't break that without a reason, but a new feature does not have to run from `file://` and may fetch its own data files (for example JSON) over HTTP. Decided 2026-11-28 for the verb conjugation feature.
- **Keep it plain: classic `<script>` tags only**: no ES modules, no CDN, no build, no npm, no Node needed to run the app. (The old `file://` rule existed to enforce this.) SheetJS is vendored in `lib/xlsx.full.min.js`.
- Each file is an IIFE: `(function (LG) { … LG.name = { … }; })(globalThis.LG = globalThis.LG || {});`.
- **Script order matters.** `index.html` and `tests/manifest.js` must list core files in the same dependency order. `run-node.js` fails the build if they drift. A new core file goes into both, plus its test file into `manifest.tests`.
- Look: calm and "not childish": neutral palette, one accent, no emoji or mascots in UI chrome, minimal effects. Dark mode is first-class. Tokens are in `css/app.css` `:root`, overridden under `@media (prefers-color-scheme: dark) :root:not([data-theme="light"])` and `:root[data-theme="dark"]`.

- **Line endings are mixed**: many files are CRLF (e.g. `css/app.css`, `answer.js`, `words.js`), some LF, a few both (`tests/words.test.js`). Preserve each file's endings; scripted edits must read/write with `newline=''` (Python) or the diff balloons. Check with `git diff --stat`.

## Layout

```
js/core/      pure logic, no DOM; unit-tested
  text.js        normalizeCell (trim/NFC/collapse), lower(lang), fold (accents + ı/ł/ß… table), tokenize (Intl.Segmenter)
  rng.js         cyrb53 hash, seeded PRNG, shuffle
  dates.js       parseDate (DD-MM-YYYY, DD.MM.YYYY, DD/MM/YYYY, YYYY-MM-DD, Excel dates), formatDate, todayISO
  importer.js    readFile → rows/json, encoding sniff (UTF-8 / UTF-16 / win-1254 vs win-1250), rowsToDataset, jsonToDataset, itemId
  remote.js      parseUrl, fileNameFor, fetchFile (download a published table link into a file-like `{ name, arrayBuffer }` for readFile; `fetch` is injected for tests)
  words.js       kindOf (sentence ≥ 4 tokens, else term), rarity table, cloze candidates/blank picking, pins, hints, filterItems, activeFilters/withoutFilter/withDateFrom (filter chips, single resets, End follows Start), categories, weakBlanks (blank descriptors for a focus round), focusVerdict (sentence verdict from the gap results)
  answer.js      checkAnswer (one word), checkWhole (token-wise) → 'correct' | 'almost' | 'wrong'; diffWords (typed vs expected, per word: ok/almost/wrong + missing, for the Cloze feedback line), missedWords (expected words a typed sentence got wrong, accent slips and left-out words included; feeds `weak`)
  schedule.js    Leitner boxes 0–5, INTERVAL_DAYS [0,1,3,7,14,30], applyResult, buildReviewRound (due → unseen → rest), revengeIds
  leitner.js     board/dueIds/idsInBox for the Leitner screen (due = by end of local day)
  study.js       study sets (by category/date; misses go back to the queue end)
  round.js       in-round relearning queue (missed item re-asked ≤ MAX_REPEATS=3; only the FIRST answer counts, unless `reanswer` replaces it after the learner went Back; `defer` = Skip, `remap` = refresh)
  trail.js       Back/forward history of the words a game screen has shown (Flashcards, Multiple Choice)
  rewards.js     XP per prompt, combo ×1.5/×2, level = floor(sqrt(xp/50))+1, streak, medals
  distractors.js pickDistractors (same category first, closest length)
  daily.js       Wordle-style daily word (deterministic per day, whole dataset)
  state.js       State shape, withDefaults (validation + v1→v2 migration), progress export/import
  play.js        state transitions used by screens: answerPrompt, matchBoard, completeRound, stars/pins, eligibleIds, mcEligibleIds, addWeak/clearWeak/weakIds (missed words per sentence, see Missed-words focus rounds)
  picked.js      Row picker (pure): search, toggle/setAll/prune on a Set of ids, quiz (via marked.quizEntries), fileName (`picked-<name>-date.json`), gameIds (picked ids a game can play + the reason when not); independent of marks
  marked.js      quizEntries (shared builder), markedQuiz (starred items → quiz JSON), markedItems (starred items in file order), export file name
  dayexport.js   datesIn (dated items by day), relPath (`october-2026/marked-words/marked_words-26.json`), dayQuiz (one day as quiz entries), writeToRepo (check-then-write into a directory handle; 'written' | 'exists'), repoCandidates/findInRepo (a date + 'marked'|'special' → candidate paths with both `-`/`_` spellings, first existing file in the repo folder, used by Load → Repeat words)
  claude.js      Ask Claude file hand-off, one format per use case (endings quiz, example sentences): buildRequest, parseQuiz, parseResponse, selectItems, notes (mergeNotes/carryNotes); formats in docs/ask-claude-format.md
  aspect.js      Aspect pairs: parse (`X (impf.) & Y (pf.) extras`, either order), pairIds, directions (Random = half each way), card (no aspect label in Random), answers/grade (partner verb, extras optional), reveal
  voice.js       TTS voice choice (pure): rank (Premium 3 > Enhanced 2 > on-device 1 > online 0), forLang (primary-subtag match, best first), pick (saved voice if it still exists, else best), label
  reload.js      reparse/diff/bannerText for Refresh file; carryOver (edited rows: same source or same target, unique pairs only) + carryState (moves progress to the corrected row)
  morph.js       Verb forms (spec 2026-11-28-verb-conjugation-design.md): forms(data, entry) = present/alt/past/imperative built from the compact SJP rules in data/verbs.json
  verbs.js       index(data) (accent-insensitive lookup; also returns `data`), find, entry, aspectFor (aspect from the loaded word rows), load (fetch + index, cached). verbs.json is fetched lazily over HTTP, never on file://
  rules.js       PATTERNS (21 ending patterns, badge regular|change|whole), GROUPS, LETTER_CHANGES, tierFor, pastPredicted / pastFollowsRule (the past rule; Look up states it only when all 13 forms follow it), evidence (n, fit = no exception slot and not 'whole' by tierFor; floored %, capped at 99 unless every verb fits)
  conj.js        analyse(word, present, patterns) -> pattern + base/ending split + letter changes, pastRows/tenseLabel, answer checking for the practice
  vcompare.js    Verb forms, several verbs at once (pure): MAX = 5, add/remove (duplicate by word, cap), tenseOptions (union; present label by aspect, presentLabel: Future / Present / Present / Future when unknown), who(tense), cells(view, tense) (aligned whole forms, null where a verb has no such tense; past interleaves m/f)
  wikt.js        pl.wiktionary.org live lookup: parses a page into an entry shaped like morph.forms (+ word, perfective, partner, source, url); title(text) = the page title and cache key (NFC, lowercase, trailing punctuation dropped, accents kept); ty/my/wy derived from the 3rd person; `fetch` injected for tests
js/store/storage.js  localStorage 'lg.state'; IndexedDB db 'lg' store 'dataset' keys 'current' (dataset), 'handle' (FileSystemFileHandle) and 'repoDir' (repeated-words FileSystemDirectoryHandle, Export a day) and 'repoReadDir' (the Load screen's Repeat words folder) and 'notes' (Claude answers, `LG.claude.normaliseNotes`); also localStorage 'lg.verbcache' (loadVerbCache/saveVerbCache: Wiktionary entries, capped at 400 keys, never part of 'lg.state')
js/ui/dom.js         h(tag, attrs, ...children) element builder, clear, download, pickFile, pickFileWithHandle, withTimeout, fold (collapsible `<details class="fold">` box)
js/ui/speech.js      LG.speech: speechSynthesis wrapper (cached async voice list, `speak(text, lang)` cancels the previous one, `button(getText)` = Listen button hidden when no voice); only the learned language is spoken
js/ui/app.js         LG.app: state holder, router go(name, params), banners, ctx, filters, refreshFile, boot
js/ui/catpicker.js, sample.js (built-in Polish/English sample rows)
js/ui/screens/       load, home, settings, askclaude (request file out; words from Home filters or picked; answer file in, checked and previewed), marked (Manage marked: tick several, unmark via play.clearStars), clozefocus (Cloze missed-words round: sentence with right words filled in, one inline input per missed word; `mode: 'focus'`), picker (Pick words: rows of the Home-filtered list, tick, Export picked as JSON, Study these; sets `app.picked`), exportday (pick a date → quiz file into the repeated-words folder or a download), summary, cloze, aspect (Aspect pairs: practice-only, `LG.play.practiceAnswer`; NOT in `app.GAMES`, which drives revenge/Leitner/`?screen=`; its Home tile is `aspectTile`), mc, match, flashcards, daily, map, leitner, verbs (Verb forms: Look up a verb + the tab bar, Wiktionary button + cache; `app.go` lets 'verbs' open with no file loaded), verbrules (Rules by ending tab; runs the pattern-evidence scan, paused when the tab is left), verbletters (Letter changes), verbpast (Past tense). Look up keeps a `shown` list of verb views: one = the single `resultBox`, 2 to 5 = chips + `compareBox` (one tense, plain whole-forms table, rule and About per verb, one practice table). Script order in index.html: morph, verbs, rules, conj, wikt, vcompare, then the four screens
tests/               *.test.js (core only), runner.js (T.test/T.eq/T.ok/T.throws), manifest.js, run-node.js
tests/dev/           headless-Edge CDP scripts for screenshots/UI checks (cdp.js hard-codes a Windows Edge path)
                      also measure-patterns.js (pattern counts + drill check) and verbs-data-check.js (facts about data/verbs.json), both plain node
tests/{morph,verbs,rules,conj,wikt}.test.js  verb-forms core tests
data/verbs.json        ~600 KB, generated by ../tools/sjp_verbs.py (unit tests: ../tools/test_sjp_verbs.py); SJP.PL hunspell, CC BY 4.0
```

## Core data

```js
// Dataset (IndexedDB 'current')
{ items: Item[], fileName, importedAt, encoding, learnColumn?, sourceUrl? /* set when loaded from a link */ }
Item = { id: 'i…' /* cyrb53(normSource \u0001 normTarget) */, source, target, date: 'YYYY-MM-DD'|null, categories: string[], options?: string[] /* JSON imports */ }
// target = the language being learned (column chosen at import); source = its translation

// State (localStorage 'lg.state', VERSION 2)
{ version, settings: { theme: 'system'|'light'|'dark', langSource, langTarget, direction: 's2t'|'t2s', learnColumn: 1|2, ask: 'word'|'whole', voices: { [lang]: voiceName }, speakMatch: boolean /* default true: Pair Match reads learned-language tiles; the checkbox is on the Pair Match screen, not in Settings */, speechRate: 0.5..1.5 /* default 0.85, clamped in withDefaults */ },
  progress: { [id]: { box 0-5, due ms, seen, revenge, pin: string[]|null, rot, star?, hint? /* personal Flashcards memory hint, <=500 chars, LG.play.setHint/hintOf; validated in withDefaults */, weak?: string[] /* missed word keys (lowercased, sentence order) of a whole-mode Cloze answer; validated in withDefaults */ } },
  xp, streak: { current, best, lastDay }, daily: { date, guesses, done, won }, studySet: { by, value, game, queue, done, total }|null, lastExport }
```

`LG.app.ctx` (rebuilt when the dataset, languages or `ask` change) = `{ items, langSource, langTarget, rarity, kinds, itemsById, mcIds }`.

## How things flow
- **Boot** (`app.boot`): load state → load the dataset from IndexedDB → `go('load')` when there is none (or no target language yet) → else `go('home')`. URL params: `?sample=1` (load the sample when empty), `?theme=light|dark`, `?screen=<name>` and `&ids=a,b` (jump straight into a game; used by dev scripts).
- **State updates are immutable**: core functions return a new state, and the screen calls `app.setState(next)`, which saves to localStorage. Never mutate `app.state` in place.
- **Screens**: `LG.screens.<name>.render(root, params)`. A game gets `{ ids, mode }` with mode `review | revenge | study | marked | leitner | picked | focus` (`focus` is practice-only like `picked`; the Cloze screen hands it to `clozefocus`). It uses the shared helpers on `LG.screens.cloze` (`gameHeader`, `roundTracker`, `againTag`, `starButton`, `sentence`). At the end it calls `app.go('summary', { game, mode, xp, correct, almost, wrong, moved, missed, marked, seen, again })`. Keyboard handlers attach to `document` and detach themselves once `screen.isConnected` is false.
- **Answer → progress**: `LG.play.answerPrompt(state, id, result, { hints }, now, combo)` applies the Leitner result, XP and combo, and records study-set progress. Only call it when `track.counts(id)` is true, so repeats inside a round don't move boxes.
- **Rounds** have no size cap and always start shuffled (`LG.play.startRound`). Review = every filtered eligible item, due first. MC eligibility comes from `mcIds`.
- **Picked rounds** (Pick words): `app.picked` is an in-memory `Set` of ids (pruned in `rebuildCtx`, never saved). Mode `'picked'` is practice-only: `roundTracker(...).practice` is the gate, and in that mode `answerWord`, the Cloze answer path, each game's `finish` and Pair Match's board save skip `answerPrompt`/`reanswerPrompt`/`matchBoard`/`completeRound`/`advanceRotation` (stars, pins and hints still work). `app.roundIds(game, 'picked')` ignores the Home filter. Spec `docs/superpowers/specs/2026-11-28-row-picker-design.md`.
- **Missed-words focus rounds** (Cloze, whole expression only): a normal whole Cloze answer that is not correct writes `progress[id].weak` (`LG.answer.missedWords` → `LG.play.addWeak`); Show answer records nothing. A focus round (`mode: 'focus'`, practice-only: no box, XP, combo or streak) shows the sentence with right words filled in and one input per `weak` word; gaps typed right are removed with `LG.play.clearWeak`, wrong ones stay. Show answer there marks every gap wrong. An 'almost' sentence does not return later in the same round (LG.round semantics) and stays in `weak`. Start: Home toggle `ui.focus` ("Missed words only (N)", session-only, off by default) or the Summary button "Missed words only (N)" (a focus round's own Summary offers only "Missed words again (N)" while any remain). `weak` is kept until a new word file replaces the sentences (new id, old entry orphaned). Spec `docs/superpowers/specs/2026-12-06-cloze-missed-words-design.md`.
- **Marks** = `progress[id].star === true`. Pinning a Cloze word also stars. Unstarring keeps pins.
- **Navigation and re-answers** (`flashcards.js`, `mc.js`): a `LG.trail` per screen plus a `views` Map per word. `LG.screens.cloze.answerWord` scores an answer: first answer counts; a revisited answered word is a re-answer (`LG.play.reanswerPrompt` recomputes the box from the progress entry saved before the first answer, no XP, study set via `LG.study.rerecord`); the automatic "Again" repeat does not count.
- **Refresh in a game**: Cloze, MC, Flashcards and Pair Match set `app.activeRound = { screen, onDataset(map, removed) }`; `finishRefresh` calls it instead of going Home, after `carryState` moved progress. Pair Match patches the board on screen (tiles renamed in place, gone pairs dropped, timer and matches kept; `LG.play.remapBoards` for later boards). Daily and Aspect pairs have none, so they keep the confirm-and-end behaviour.
- **Refresh file**: uses the stored FileSystemFileHandle, with permission requested inside the click gesture. Without one, a banner asks the user to pick the file again. The same file name re-parses silently with the stored `learnColumn`; a different name goes through the full load screen. Progress is kept by id; an edited row whose source or target is unchanged is carried over by `reload.carryOver` (a row with both sides changed counts as one item gone plus one new).
- **Download from a link**: the Load screen's link row (`linkRow` in `load.js`) calls `LG.remote.fetchFile` and feeds `readAndShow(root, file, null, url)`; the saved dataset keeps `sourceUrl`. `refreshFile` re-downloads from `sourceUrl` (file name reused, no handle, no picker) and keeps it on the new dataset. Verified 2026-11-21: works from http(s) origins (localhost, GitHub Pages), **fails from `file://`** (origin `null`: Google's 307 hop from docs.google.com sends no CORS header there), so the error says to open the app from its web address.
- **Progress backup**: Home/Settings Export progress → `language-game-progress-YYYY-MM-DD.json` (`{ format, version, exportedAt, state }`). Import replaces the state but keeps the current languages when the file has none.

- **Quick load** (`quickRow` in `load.js`): Home → Load new file has no confirm. The Load screen shows **Load my sheet** (only when a link is saved; shares `downloadLink` with the link row) and a **Repeat words** card (date + Marked words / Special attention → `LG.dayexport.findInRepo` on its own stored `repoReadDir` handle (read-only; never Export a day's `repoDir`), read permission asked in the click; missing file → error banner naming month folder and day). Spec `docs/superpowers/specs/2026-11-28-quick-load-design.md`.

- **Export a day**: Home → Export a day lists the file's dates; Export writes every word of that date as quiz JSON (question = source, answer = target, direction follows the loaded `learnColumn`) to `<month>-<year>/marked-words/marked_words-<day>.json` inside the folder chosen once with `showDirectoryPicker` (handle kept in IndexedDB `repoDir`). `writeToRepo` looks first; an existing file shows Overwrite / Download a copy / Cancel. No folder, no API or any write error → download with the target path in a banner. Verified with a fake folder handle in tests and the browser; the real picker from `file://` is the learner's check.

## Working on lg
1. Put logic in `js/core` as pure functions taking `(state, …, nowMs, rand)`; inject time and randomness so tests are deterministic (`LG.rng.seeded(n)`).
2. Write or extend `tests/<module>.test.js` first. Run `tests.html` in the browser or `node tests/run-node.js` (360 passing as of 2026-12-06; `T.run()` is async, so tests may be `async`). On this Mac, Node comes from nvm (`nvm install <major>`), not Homebrew.
3. Wire the UI in `js/ui/screens/*` with `h()`. Use `app.banner(text, kind)` for messages, never `alert`; a `window.confirm` is used only for destructive actions.
4. Changing the State shape: bump `LG.state.VERSION` when the change needs a migration (done in `withDefaults`, which also covers imported progress files). An additive optional field (like `hint`, `weak`) needs only validation in `withDefaults` plus a state test.
5. Changing the import/export JSON: keep it readable by the `fc/` app or document the break (see `../CLAUDE.md`). Keep `markedQuiz` → `jsonToDataset` ids round-tripping (`marked.test.js`).
6. **Every feature or revision, even a small one, goes through superpowers** (brainstorming → writing-plans → test-driven-development → verification-before-completion). It leaves a dated spec `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md` and a plan `docs/superpowers/plans/YYYY-MM-DD-<topic>.md`, which are the history of changes. Quote the user's request in the spec's Intent, write it before the code, and update `README.md` for user-visible behaviour. Existing plans forbid AI attribution in commits (no `Co-Authored-By`); follow that.
