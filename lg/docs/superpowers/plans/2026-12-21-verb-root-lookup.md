# Plan: word root lookup (Look up fallback + Find root tool)

Spec: `lg/docs/superpowers/specs/2026-12-21-verb-root-lookup-design.md` (approved). Test first at each step. No `Co-Authored-By` in commits (`lg/CLAUDE.md`). Work on branch `word-root-lookup`; the new data files stay out of `main` until you approve.

## Setup
1. Create the branch. Copy this plan to `lg/docs/superpowers/plans/2026-12-21-verb-root-lookup.md` and commit it with the spec.
2. Save en.wiktionary page texts as test fixtures: `idę` (inflection of), `zapiąłem` (pl-head only), and a page with no Polish section.

## Part A: shared module and Look up
3. Write `tests/lemma.test.js` for `localRoots`: `zapiąłem`, `pisałam`, `byłem`, `pisac`, a shared form, `się` stripping, no match. Then implement it in `js/core/lemma.js`.
4. Measure one `localRoots` lookup on the real `verbs.json` (target under 100 ms) and adjust the prefix length if needed.
5. Tests, then code: `parseEn`, `fetchRoots` (success, notfound, network, ratelimit), and the cache with `loadLemmaCache` and `saveLemmaCache` in `storage.js` (400-key cap, bad entries dropped).
6. Register `lemma.js` in `index.html` and `tests/manifest.js`, test file included. Run `node tests/run-node.js`; the order check must pass.
7. Wire `find` in `js/ui/screens/verbs.js`: local roots, then the chooser for several roots, then the online step, then the existing "Not found" line. Guard stale answers with `reqToken`.

## Part B: data tool
8. Write `tools/test_polimorf_shards.py` with a tiny PoliMorf-style input. It checks grouping, root-edit encoding, the adaptive split at a low threshold, the fold against `LG.text.fold` on a word list, and that `LICENSE.txt` is written and not empty.
9. Implement `tools/polimorf_shards.py` (standard library only): `index.json`, `tags.json`, gzipped shards, and `LICENSE.txt`, copied from a committed `tools/polimorf_LICENSE.txt`. That file is the official text, already checked on 2026-12-21 (IPI PAN, the five SGJP authors, and Miłkowski for Morfologik). Re-read the two source pages before committing it.
10. Run it on the real 37 MB file (about 3 minutes). Check every shard is under about 300 KB, the total is under 20 MB, and the licence file is present. Report the real numbers to you before committing the data.

## Part B: loader and screen
11. Write `tests/polimorf.test.js`: `shardKey`, `parseShard` and `lookup` on a fixture shard, root-edit decoding, `labelOf` (known and unknown tags), and the loader with fake fetch and gunzip (success, missing shard, offline). Then implement `js/core/polimorf.js` with `DecompressionStream`.
12. Register `polimorf.js` in `index.html` and `tests/manifest.js`. Add a node-only check in `run-node.js` that `data/polimorf/LICENSE.txt` exists.
13. Build `js/ui/screens/root.js`: input, source picker (SGJP verbs or PoliMorf, saved in `lg.root`, default PoliMorf), grouped results with grammar, the always-on Wiktionary fallback with its message, "Open in Verb forms", and the credit line.
14. Add the Home tile and Load link (`?screen=root`, new tab, no word file needed, not in `app.GAMES`). Add the `verb` parameter to `boot` and Look up.

## Check and finish
15. Check in the browser (served on :8080, both themes, phone width): the Look up cases from the spec, Find root with a noun, a participle, a shared form and a Wiktionary-only word, offline after a first lookup, and that the games are unchanged.
16. Update `README.md` (Data and Verb forms sections) and the `lg/CLAUDE.md` layout list.
17. Run the whole suite and verification-before-completion. Then ask you to approve before the usual drill: ff-merge to main, push, delete the branch, stop the server, check Pages.
