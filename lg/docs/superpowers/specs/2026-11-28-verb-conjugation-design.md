# Verb conjugation study: design

Date: 2026-11-28. Status: draft for approval. Nothing is built.

## Intent and why

The user is a Polish learner (Turkish speaker). Verb forms are the hardest part for them: letter changes before the endings, many patterns per infinitive ending, and the past tense. They want a study area in `lg/` that teaches the RULES, not only a lookup table:

- look a verb up by typing it, see all its forms split into base and ending, then type the forms from memory;
- study the rules by infinitive ending, with exceptions ("very well-known rules and tons of exceptions");
- cover present, past, future of perfective verbs, imperative, person, number and gender, and aspect pairs (imperfective / perfective).

The user's words: "IDEA 1: Verb conjugation study system", then "this is also gonna be an education ... I would also want to know the rules based on the root verb endings. So there are very well-known rules for it, and then of course there are tons of exceptions to it." On the source: "Use SJP as the main source, skip the re-fetch."

A throwaway UI mockup (published as an artifact, file `conjugation-mockup.html` in the session scratchpad) shows the agreed look. It is a communication tool, not code to keep.

## Goals

1. Look up any Polish verb by its infinitive, accents optional ("pisac" finds "pisać"). Show it with its aspect partner when known.
2. A forms table per tense with the base in normal text, the ending in the accent colour and changed letters underlined. Exceptions to a pattern are marked.
3. A "type the form" practice: ending only, changed letters plus ending, or the whole form. Missing Polish letters count as "almost".
4. Rules as a first-class area:
   - Rules by ending: grouped by infinitive ending (-ać, -eć, -ić / -yć, -ować / -ywać, -nąć, -ć / -ąć), a "Start here" group with the four most common patterns.
   - Letter changes: a cheat sheet and a drill, using very common verbs.
   - Past tense: one rule table and a quiz.
5. Honest labelling. Each verb and pattern carries one of three badges: Regular, Regular + letter change, Learn whole. No false rules for irregular verbs.
6. Rule explanations in English, with a "Türkçe" expand/collapse button on each.
7. A **live dictionary button** ("Look it up on Wiktionary"). When a verb is missing from the local data, or the user wants the dictionary's own page, the app fetches it live from pl.wiktionary.org and shows the same full page: forms by person, class, aspect and partner. A fetched verb is saved in the browser, so it is fetched once.
8. Aspect and partner come from what the app already does: `LG.aspect.parse` on the loaded word list (rows like `X (impf.) & Y (pf.)`). If the typed verb has no equivalent there, they come from Wiktionary (`dokonany`, and the partner link on the page).

## Non-goals

- No use of the user's Google Sheet or Excel for this feature.
- No backend, no accounts.
- No building a complete morphology engine for all of Polish. Only verbs.
- No Ask Claude hand-off in this feature (the user said to leave it out). No meanings or translations of verbs, since nothing in the sources provides them.
- No scoring or spaced repetition in v1 (a later link to the existing games is possible).
- No translation of buttons and labels into Turkish in v1 (only the rule explanations).

## Anti-goals (failure even if it works)

- Showing a rule for a verb the rule does not fit.
- Roman-numeral or dictionary-internal class names in the headline. The rule (ending pattern) is the headline, the example verb is secondary.
- The word "stem" in the interface. Write "the base" and the concrete change (s becomes sz).
- Walls of text: every box is collapsed by default, big level first, drill down on demand.

## Constraints

- Static site on GitHub Pages, served over HTTP (the user always runs it through a local Python server). **`file://` is not a requirement for this feature** (user, 2026-11-28: the rule in `lg/CLAUDE.md` exists to keep agents from using ES modules or Node, not because they open files by double-click). The spirit stays: classic `<script>` tags, no ES modules, no build step, no npm. The verb data may therefore be a JSON file fetched on demand.
- No new build step in the repo. A one-off tool in `tools/` may generate the data file; the generated file is committed.
- Follow `lg/CLAUDE.md`, except the `file://` rule above: ~20 IIFE modules on `window.LG`, pure logic in `lg/js/core` with tests first, UI in `lg/js/ui/screens`. New core files go in both `index.html` and `tests/manifest.js` in dependency order. Preserve each file's CRLF/LF.
- Dated spec and plan under `lg/docs/superpowers/`.
- This Mac is Intel macOS: no source builds, no `brew install`, prebuilt downloads only. Python standard library is enough for the data tool.
- Size: the shipped data must stay modest (target a few MB raw, well under 1 MB gzip).

## Approaches considered

**Rules.**
- A. Pattern table only: one table per pattern, no per-verb data. Cheap, but wrong for verbs with letter changes and silent about exceptions.
- B. Lookup only: whole forms per verb, no rules. Accurate, but teaches nothing, which is the user's main ask.
- C (picked, recommended): pattern table for regular verbs, letter changes derived from the data, irregular verbs marked "learn whole" and shown with whole forms. Rules are tested against the data, and the evidence is shown ("1,557 verbs, past holds for 99%").

**Data source.**
- Wiktionary (pl.wiktionary.org). Has aspect, partner and a class per verb, but the harvest covered only about 55% of the verbs, it is rate limited, and a complete re-fetch means 20-30 minutes of requests.
- SJP (sjp.pl), picked by the user. Its spell-checker dictionary (hunspell `.dic` + `.aff`, 1.3 MB zip) lists every verb with flags, and the `.aff` rules generate the forms in person order. Complete, offline, open licences, no rate limit. Weakness: no aspect, no partner, no meanings, no class names.
- Live fetch from the browser: only Wiktionary allows it (open CORS). SJP does not. The user wants this as a button in v1.

Picked: **SJP as the main source.** The user decided this on 2026-11-28 and cancelled the planned Wiktionary re-fetch.

## Decisions by the user

- Look-up first, typing practice second.
- Accents optional when typing.
- Rules browsable by infinitive ending, with exceptions.
- Turkish behind a "Türkçe" button.
- SJP is the main source; the Wiktionary re-fetch is skipped.
- Descriptive pattern names grouped by ending, not Roman numerals. Source numbers only as a small grey note.
- The infinitive ("root verb") is prominent in the verb view. In the Rules cards the rule is the headline, with each ending labelled by person (ja, ty, on, my, wy, oni) and one example verb.
- "The base" wording, changed letters underlined.
- Letter-change examples are very common verbs.
- Every main box collapsed by default.
- Lookup order: local SJP data first. If the verb is not there, or the user presses the dictionary button, a live Wiktionary fetch. Aspect and partner: the loaded word list first, Wiktionary when it has no equivalent.
- Live dictionary button is in v1 "with the whole functionality we discussed". Ask Claude hand-off is out.

## Data design (my proposal, builder may refine)

- A generator tool (`tools/sjp_verbs.py`, Python standard library) reads `pl_PL.dic` and `pl_PL.aff` (ISO-8859-2) and writes one committed JSON file, `lg/data/verbs.json`, with (1) the verb headwords with only the verb flags, for example `pisać/BGHJ`, and (2) the suffix rules of those flags. It does **not** store the forms. Pre-generating every form for about 26,600 verbs would be roughly 13 MB, while the flags plus rules are well under 1 MB. A small rule engine in the app (`LG.morph`) generates the forms in the browser. Decided while writing the plan.
- Flag roles come from the number of forms a flag generates, measured, not guessed (tested on 26,646 verbs with a past flag): 6 forms ending in a person pattern = present (future for perfective verbs); 6 forms whose first form ends in -że = imperative (order: ty+że, ty, my+ż, my, wy+cież, wy); 26 = past with conditionals (the first 13 are the past: -łem, -łam, -łeś, -łaś, -ł, -ła, -ło, -liśmy, -łyśmy, -liście, -łyście, -li, -ły); 11, 10, 8 and 1 = participles, gerund and impersonal forms, which are dropped.
- Tested facts: `pisać` J gives piszę ... piszą; `prosić`, `puścić`, `robić`, `wziąć`, `ciągnąć` use flag I; `dać`, `widzieć`, `umieć` use flag h (so `dadzą` is a real form); `lać` J gives leję; measured again with `LG.morph.forms` after the morph fix (2026-11-29): 26,061 of the 26,646 verbs have exactly one present group, 550 have two (variants, `alt`), 35 have none.
- Irregular verbs such as `iść` are stored as bare headwords with no flags (the forms `idę`, `idziesz`, `szedł` are separate entries). Their labelled forms are not in this data, so the page says "forms not in the local data" and offers the live Wiktionary button. The generator prints how many such verbs there are.
- Attribution to SJP.PL (CC BY 4.0, one of its offered licences) goes in the app's About line and in the generated file header.

## Rules design

- Patterns are identified from the SJP forms alone, not from Wiktionary classes: a pattern is the infinitive ending plus the six present endings left after the common base is removed (czytać: -ać with -am, -asz, -a, -amy, -acie, -ają). A verb that matches five of six slots shows the sixth as an exception cell (dać: dadzą).
- For each infinitive ending, a small set of such patterns. A pattern is accepted only if it predicts the SJP forms for most of the verbs it claims. The measured share is shown in the UI.
- A verb whose forms do not match any accepted pattern is badged "Learn whole".
- Letter changes (s to sz, z to ż, k to cz, t to cz, w to j, r to ior, ść to szcz, źdz to żdż) come from comparing the base with the present base in the data, not from a hand-written list. The rare r to rz is left out.
- Earlier measurements on the Wiktionary harvest (5,705 verbs) remain a reference for expected coverage: -ować 99%, -ać regular 95%, the weak spots are -nąć sub-patterns and -ć / -ąć verbs. The SJP data will be measured again.

## Open items (the builder and the user decide)

Mine to settle in the plan:
- the exact data file shape (the flag roles are settled above, from form counts);
- the pattern list per ending and its exceptions, from measuring against the data;
- reflexive verbs ("się"): proposal is to look them up without "się" and show "się" as a note;
- prefixed verbs (napisać): derived from the base verb's pattern with the prefix stripped, to be tested.

Settled by the user on 2026-11-28:
- Aspect and partner: reuse the existing aspect functionality on the loaded word list; when it has no equivalent, take them from Wiktionary live.
- Meanings: none. Ask Claude hand-off: not in this implementation.
- Live Wiktionary fetch: in v1.

For the builder (my calls, flagged):
- The earlier Wiktionary harvest (5,705 verbs) is scratch data and is **not shipped**. Live fetch replaces it.
- Live fetch uses one request per click (the rate limit seen was about 9 in a row). Show a retry message on 429 or no network. The fetched page is parsed with the same code that reads the `{{odmiana-czasownik-polski}}` template fields; forms land in the same shape as the SJP entries.
- Wiktionary allows cross-origin requests (`access-control-allow-origin: *`), so live fetch works from http origins. Verify from localhost and Pages.
- `sw.js` saves any other same-origin file when it is first used, so `data/verbs.json` is cached after the first visit. Verify offline once.
- Fetched data shows a "from Wiktionary" link to the page it came from.
- Turkish labels: only the rule explanations in v1. My lean: leave labels in English.

## Verification

- Core logic (form generation, pattern matching, letter-change detection, accent-insensitive lookup, answer checking) has tests first, in the in-repo runner, and `node lg/tests/run-node.js` passes.
- Generator output is checked against known verbs: pisać, napisać, malować, dać, iść, być, mieć, robić, puścić.
- The rule coverage numbers shown in the UI come from the same data via a script, not typed by hand.
- UI checked in the browser in both themes and at phone width, from `http://localhost` and the GitHub Pages address.

## What is left to the builder

Module split and names, the screens' exact markup, test fixtures, the generator's command line, the collapsed-box component, and the choice of which verbs go in "Start here" beyond the four measured patterns (-ować, -ać regular, -ić, -yć).

## Built (2026-11-29)

Measured with `node lg/tests/dev/measure-patterns.js` and the generator output at the end of the build:

- `data/verbs.json`: 26,646 verbs, 604,662 bytes, source line "SJP.PL hunspell 2026-11-01, CC BY 4.0". 26,611 have a present; 35 have none (bać, być, mieć, spać, ciąć, ...).
- 21 patterns. 26,122 of the 26,611 verbs with a present match one; 489 do not (families with a changing base: -ść, -źć, -c, -rzeć ...) and are learned whole.
- The `zaczac` pattern (-ąć → -nę, 75 verbs) is badged Learn whole: only 24 of its verbs have no base change, and those 24 are shown as Learn whole as well.
- Tests: 339 in `node lg/tests/run-node.js`, plus `tools/test_sjp_verbs.py` (4 tests).

Deviations from the design:

- `LG.verbs.index` also returns `data`.
- `app.go` lets 'verbs' open without a loaded file.
- The Rules tab evidence floors the percentage and caps it at 99 unless every verb fits; a whole pattern shows a count only. A verb fits the present only when it has no exception slot and `LG.rules.tierFor` does not call it whole (the badge Look up shows), so `ac-pisac` reads 554 verbs, 90% (53 are Learn whole: jechać, dostać ...); Start here counts the same fitting verbs (74%).
- Look up states the pattern's past rule only when all 13 past forms equal `LG.rules.pastPredicted` (`pastFollowsRule`); otherwise (205 verbs, e.g. biegnąć → biegł, rosnąć → rósł, oprzeć → oparł) it says the past does not follow the rule and shows the past whole, as the Past tab does.
- The Wiktionary cache key is `LG.wikt.title` (accents kept), and a hit for a local headword must have that same `word`, so kąpać and kapać never share an entry.
- Similar verbs are shown in alphabetical data order, so they can be obscure.
- Second present variants (550 verbs) are not shown.
- Wiktionary gives ja/on/oni present and the imperative ty; ty/my/wy are derived from the 3rd person.
- The Wiktionary cache is `lg.verbcache` in localStorage, capped at 400 keys (about 200 verbs; an entry sits under the typed key and the headword key).
