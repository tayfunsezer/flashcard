# Find the root of a word: Look up fallback and a Find root tool

Date: 2026-12-21. Status: approved 2026-12-21, built on branch `word-root-lookup`. Size: a project (two parts, one shared module).

## Intent

Owner's words, in order: "my friend gave me an idea for the game app. Lemmatizitaion"; "we can focus on verbs"; "I actually need just finding root. would be good if we can also get this some of via api if our verbs json not covering them"; "go with option 2, Look up only for now. This should work in Verbs page not in Game mode"; then, after jMorfeusz came up: "if we can get all roots by implemeting morfeusz in Polish I would want to have that we can combine all three on a new menu then"; "I like this shard.polymorph approach, but in this new UI I would want to give people to pick ability so it's like SGJP plus offline or Morfeusz and as a fallback Wiktionary ... it's not an option, it is a fallback"; "licence text is part of design".

A friend suggested lemmatization (finding a word's root, the dictionary form). The owner wants to type any Polish word form and get its root, without the game screens being involved. Two parts:

- **Part A, Look up (Verb forms tab).** Type any verb form; find the infinitive in the local SJP verb data, else ask en.wiktionary, then show the usual verb result. Approved on 2026-12-21 as "option 2".
- **Part B, a new Find root tool.** A separate screen (a Home tile and a Load link, opened in a new tab like Translate and Verb forms) that finds the root of any word of any class. The owner picks the main source: **SGJP verbs** (the local `verbs.json`) or **Morfeusz data** (PoliMorf, offline, sharded files loaded on demand). **en.wiktionary always runs as the fallback** when the picked source finds nothing, and the screen says so.

## Goals

- Part A and Part B share one module for root lookups (`lemma.js`), so the SJP search, the en.wiktionary fallback and its cache exist once.
- Part B covers all word classes (nouns, adjectives, verbs with participles and gerunds, adverbs and so on) from PoliMorf, offline once a shard has been used.
- Where the data has it, show the grammar of the typed form ("1st person singular, masculine, past").
- Several possible roots are shown together (about 128k PoliMorf forms have more than one).
- A root that is a verb gets a way to open it in Verb forms.
- The data licence and credit are part of the feature (see Licence).

## Non-goals

- No change to any game (Cloze, Flashcards, Multiple Choice, Pair Match, Daily, Aspect pairs). No tap-a-word, sentence parsing, weak-word grouping or grammar diagnosis in games.
- No guessing of unknown words: a word not in the data and not on Wiktionary is "not found".
- No "download everything for offline" button now. Shards are saved when first used.
- No source choice for the fallback and no second fallback. en.wiktionary only.
- Running Morfeusz or jMorfeusz itself: Java/C++ cannot run in the browser, and the source builds are ruled out by the owner's global rules. Only the PoliMorf data is used.

## Anti-goals

- A page that is slow or heavy. The first idea for Part A (index all ~586k generated SJP forms) costs ~2.5 s and a large Map on the owner's Mac, so Part A searches a candidate subset instead. Part B never loads the whole PoliMorf table.
- A surprise network call. The en.wiktionary fallback runs only after the owner presses Find (or Add) and the picked source found nothing.
- Hand-written legal text, or a build that drops the licence file.

## Constraints

- Classic scripts, an IIFE on `LG`, no build step in the app, no npm. New core files go into `index.html` and `tests/manifest.js` in the same order, plus their tests in `manifest.tests`.
- `fetch` (and the gunzip function) are injected in tests, as in `wikt.js`.
- New features may fetch data files over HTTP and need not run from `file://` (decided 2026-11-28).
- The Find root screen follows the Translate pattern: a Home tile and a Load link as `<a target="_blank" href="?screen=root">`, opens with or without a word file, not in `app.GAMES`.
- Data build tool: Python 3 standard library only, in `tools/`, with a unit test next to it (like `tools/sjp_verbs.py` and `tools/test_sjp_verbs.py`). The PoliMorf input is a prebuilt download, not a source build.
- Caches are separate localStorage keys, capped, never part of `lg.state`.

## Facts measured on 2026-12-21

PoliMorf 0.6.7 (`PoliMorf-0.6.7.tab.gz`, 37.4 MB, tab-separated: form, root, tag, qualifier): 6.58M lines, 6.51M distinct (form, root, tag), 3.84M distinct forms, 574 distinct tags, 127,808 forms with more than one root. Classes by rows: noun 2.56M, adjective 1.93M, passive participle 0.72M, active participle 0.46M, gerund 0.25M, finite verb 0.19M, past 0.15M, imperative 0.09M, infinitive 30k.

Sharded by the folded first letters, with each root stored as an edit of the form and tags as ids, one line per form, then gzipped:

| Shard key | Files | Total gzip | Median | 90th percentile | Largest |
|---|---|---|---|---|---|
| first 2 letters | 528 | 16.8 MB | 2 KB | 52 KB | 5.6 MB (`ni`) |
| first 3 letters | 4,779 | 17.9 MB | 1 KB | 6 KB | 5.6 MB (`nie`) |

The two oversized shards come from negation (*nie-* + adjective or verb), so shards are split adaptively (see Design). Raw size is 92 MB, so the repo must store the shards already gzipped (about 17 MB), not raw.

## Approaches considered

1. **Look up only, SJP then en.wiktionary (Part A alone).** The approved first step. Misses everything outside SJP verbs unless the fallback knows it.
2. **A new tool backed by sharded PoliMorf data, loaded on demand (chosen for Part B).** All word classes, offline after first use, no per-word update. Costs about 17 MB of data files in the repo and again for each regeneration.
3. **A small file of only the sheet's forms, built offline.** Small, but it goes stale as the sheet grows. This was the parked Morfeusz idea. Rejected for now.
4. **Run Morfeusz/jMorfeusz.** Not possible in the browser; source builds are ruled out.
5. **Online only.** Needs a connection for every word and has no grammar for most forms.

The owner chose 1 first, then 2 (and with it the two-source picker plus an always-on fallback).

## Design

### Shared module `js/core/lemma.js` (pure, tested)

- `localRoots(idx, text)`: SJP verb roots. Fold the text, strip a leading or trailing `się`, take the verbs whose folded headword shares the first 3 letters (stems keep their start), run `LG.morph.forms` for each, and scan present, past, imperative and `alt`. Return `[{ word, label }]` with a grammar label built from tense and slot. Accent-exact matches rank before accent-folded ones. An irregular verb whose stem changes at the start (idę → iść) is not found here; the fallback covers it.
- `parseEn(wikitext)`: read the `==Polish==` section of an en.wiktionary page. Roots come from `{{inflection of|pl|ROOT||…}}` (tags give person, number, tense) and from `{{pl-head|verb form|ROOT}}` (root only). Return `{ roots: [{ word, label|null }] }` or null.
- `fetchRoots(title, fetchFn)`: same error words as `wikt.fetchVerb` (`notfound`, `network`, `ratelimit`), never rejects. Uses en.wiktionary with `origin=*`.
- Cache: `lg.lemmacache`, `{ [foldedForm]: { roots } }`, at most 400 keys, validated on read (a bad entry is a miss), via `LG.storage.loadLemmaCache/saveLemmaCache`. Only online answers are cached.

### Part A: Look up (`js/ui/screens/verbs.js`, `find`)

After the existing infinitive match finds nothing:
1. `localRoots`. One root: open it with the line "typed form: form of root (grammar)". Several: reuse the "More than one verb matches" chooser with the grammar on each button. Roots from the owner's loaded word rows (`aspectFor`) come first.
2. Nothing local: show "Looking it up online…", check the cache, then `fetchRoots`. A root in SJP goes through `open`, any other root through `live(root)`. Guard stale answers with `reqToken`.
3. Nothing, offline or rate limit: the existing "Not found" line, the pl.wiktionary button and the existing network and rate-limit notes.

### Part B: PoliMorf data

**Build tool `tools/polimorf_shards.py`** (input: the path of `PoliMorf-0.6.7.tab.gz`; output: `lg/data/polimorf/`; measured run time about 3 minutes):
- Reads form, root, tag; drops duplicate rows; groups by form.
- One line per form: `form<TAB>root-edit~tagids;root-edit~tagids`. A root is stored as "strip N characters from the form, then append the rest" (`3ć` style), tags as ids into `tags.json`.
- Shard key = the folded lowercase form's first 2 letters. A shard whose gzip size is over about 300 KB is split by the next letter, recursively, to a depth cap (the `ni`/`nie` case). Shorter forms use a padding character as in the measurement script.
- The fold in the tool must match `LG.text.fold` (accents plus the ł/ß/ı table); a fixture test compares both on a word list.
- Writes `index.json` (the shard keys that exist, which the loader uses to find the longest matching prefix), `tags.json` (id → tag string), `<key>.txt.gz` shards, and `LICENSE.txt` (see Licence).

**Loader and decoder `js/core/polimorf.js`** (pure; `fetch` and `gunzip` injected):
- `shardKey(index, folded)`: longest key in the index that prefixes the folded form.
- `parseShard(text)` and `lookup(shardText, form)`: lines matching the folded form, then exact-accent matches first. Decode each root edit and tag ids.
- `labelOf(tag)`: a readable grammar label from a PoliMorf tag (`subst:sg:loc:f` → noun, singular, locative, feminine), with a plain-English table for the classes (subst, adj, fin, praet, impt, inf, ppas, pact, ger, adv and the rest of the 574 tags the table does not know fall back to the raw tag).
- Shards are fetched with `fetch` and decompressed with `DecompressionStream('gzip')`, because GitHub Pages serves a `.gz` file as plain bytes, not as `Content-Encoding: gzip`. Decoded shards are kept in a session Map. `sw.js` already saves every other local file when first used, so used shards work offline.

**Screen `js/ui/screens/root.js`** (`LG.screens.root`):
- Title "Find the root". A text input and Find, like Look up.
- A source picker with two options: **SGJP verbs (offline)** and **Morfeusz data / PoliMorf (offline)**. The choice is remembered in localStorage (`lg.root`, `{ source }`), default PoliMorf (all word classes).
- Result: each root with its grammar labels (one line per root; several tags of the same root are joined), roots from the loaded sheet first. A root whose tag class is a verb gets "Open in Verb forms" (opens `?screen=verbs&verb=<root>` in a new tab; Verb forms Look up opens a `verb` parameter's verb if present).
- Fallback: when the picked source finds nothing, the screen says "Not found offline, asking Wiktionary…" and runs `fetchRoots`. Errors: the same network and rate-limit notes as Look up. If a shard cannot be fetched and is not cached, say that the word needs a connection once.
- A small muted credit footer (see Licence).

### Licence and credit (a requirement, not an extra)

PoliMorf and SGJP are 2-clause BSD. The licence requires the copyright notice and conditions to stay with redistributed copies, and the shards in the repo are redistributed copies.

- `lg/data/polimorf/LICENSE.txt` holds the full BSD 2-clause text for both parts of PoliMorf. The build tool copies it from a committed source file, `tools/polimorf_LICENSE.txt`, next to the shards each time, so the two cannot drift apart.
- The wording was checked on 2026-12-21 against the official page https://morfeusz.sgjp.pl/doc/license/en and Apache Solr's copy of the Morfologik licence. The page states: the copyright holder of Morfeusz 2 and of the Polimorf inflectional data is the Institute of Computer Science PAS (IPI PAN); the authors and copyright holders of the SGJP inflectional data are Zygmunt Saloni, Włodzimierz Gruszczyński, Marcin Woliński, Robert Wołosz and Danuta Skowrońska; all under the 2-clause BSD licence. The Morfologik part is `Copyright (c) 2016, Marcin Miłkowski`, same licence. A ready draft of the file (the official English text plus the Morfologik notice) is in the session scratchpad, `licences/LICENSE.draft.txt`; the builder copies it to `tools/polimorf_LICENSE.txt` and re-checks the two source pages at that time.
- The Find root screen shows a muted line naming PoliMorf (IPI PAN, BSD 2-clause) with a link, plus SGJP.PL and en.wiktionary, as Verb forms does for SJP (`verbs.js:684`).
- `README.md` "Data:" gains PoliMorf and the tool; `lg/CLAUDE.md` layout list gains the new files and keys.
- Test: the tool's unit test fails if `LICENSE.txt` is missing or empty after a build, and `tests/run-node.js` (node only) checks that `data/polimorf/LICENSE.txt` exists and is not empty.

## Tests

- `tests/lemma.test.js`: `localRoots` (`zapiąłem`, `pisałam`, `byłem`, accent-free `pisac`, a form shared by two verbs, `się` stripping, no match); `parseEn` on saved page text (`idę` inflection-of, `zapiąłem` pl-head only, no Polish section); `fetchRoots` with a fake fetch for each error; cache validation and cap.
- `tests/polimorf.test.js`: `shardKey` with a small index, `parseShard`/`lookup` on a fixture shard (exact before folded, several roots), root-edit decoding, `labelOf` on a few tags and an unknown one, loader with fake fetch and gunzip (success, missing shard, offline).
- `tools/test_polimorf_shards.py`: a tiny PoliMorf-style input; checks grouping, edit encoding, the adaptive split with a low threshold, the fold fixture against `LG.text.fold` results, and the licence file.
- A UI check in the browser at phone width in both themes: Look up with `zapiąłem`, `pisac` and `idę`; Find root with a noun form, a participle, a shared form and a word that only Wiktionary knows; offline after a first lookup; a typed infinitive in Look up unchanged; the games unchanged.

## Left to the builder

- The exact split threshold and depth cap (aim: every shard under about 300 KB gzip, total under 20 MB; measure on the real file), and whether the padding character handles one-letter forms.
- Re-reading the two licence pages before writing `tools/polimorf_LICENSE.txt`, and keeping the wording verbatim.
- Wording of the grammar labels, as long as they match the tense and person names the Verb forms tab uses, and the `verb` query parameter handling in `boot` and the verbs screen.
- A speed check for `localRoots` (aim: well under 100 ms with the real data) and whether the prefix length of 3 needs changing.
- Whether Part A should later reuse the PoliMorf shards too (not now).

## Calls I made (for the owner to check)

- Part A keeps its approved shape (SJP, then en.wiktionary), and Part B's SGJP option uses the same `localRoots`.
- The fallback runs only when the picked source finds nothing, not alongside it.
- PoliMorf is the default source on the new screen.
- Shards are stored pre-gzipped and decoded with `DecompressionStream` (modern Chrome, Edge, Safari 16.4+, Firefox 113+); otherwise the repo would hold about 92 MB raw.
- The repo grows by about 17 MB on first commit and by the same again for each regeneration from a new PoliMorf version.
- The Find root screen sits in a new tab as `?screen=root`, like Translate.
- The `verb` query parameter on `?screen=verbs` is new.

## Changes found while building (2026-12-21)

- **PoliMorf has no 1st/2nd person past as one word.** `zapiąłem`, `pisałam`, `zrobiliśmy` are not in it: it lists `zapiął` and the ending `em` (tag `aglt`) separately. `LG.polimorf` therefore splits a typed form into past form + ending when the direct lookup finds nothing (`agglutinated`, `pastWithEnding`) and writes the person itself. The online fallback also covers conditionals (`zrobiłbym`).
- **Cache key keeps accents** (`LG.wikt.title`), not the folded form, because en.wiktionary has `zapiąłem` and no `zapialem`.
- **Lookup ordering in PoliMorf:** a typed form that matches a line exactly (accents and all) hides the accent-folded lines; a lowercase root comes before a capitalised one (kot before the surname Kot) when a lowercase form was typed. `m1.m2.m3` is shown as "masculine".
- **Measured result of the data build** (PoliMorf 0.6.7, `tools/polimorf_shards.py`, about 90 s): 884 shards, 17.3 MB gzipped, largest 299 KB, maximum depth 7 (the `nie` group splits down to 7 letters).
- **Look up:** the `?verb=<headword>` parameter opens that verb once (local data, else the pl.wiktionary table).
