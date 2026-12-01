# Verb forms: several verbs at once (compare) — design

Date: 2026-12-01. Builds on `2026-11-28-verb-conjugation-design.md` (the Look up tab in `js/ui/screens/verbs.js`).

## Intent

The user asked: "can we bring functionality of comparing two verbs here? It will be quite useful, especially for aspect pairs, but I don't necessarily want imperfective and perfective pairs to be shown together. I would like to be able to just add one more verbs there. It could be even maybe 3 or 4 or 5, right?"

Asked what they want to notice when two verbs sit side by side: "whole forms next to each other." Then: "I should be able to answer those together as well in that screen. So basically I want the existing screen supporting multiple verbs for whatever it is doing right now."

So: the Look up screen (rule, forms, similar verbs, "Your turn" practice) works with up to five verbs at once. It is not a separate compare view. The reason: learning aspect pairs and look-alike verbs by seeing, and typing, their whole forms next to each other.

## Goals

- Add verbs one at a time next to the one shown (2 to 5 in total). The user chooses each verb; the app never adds an aspect partner by itself.
- Every part of Look up handles several verbs: the tense switch, the rule, the forms table, the similar-verbs fold and "Your turn".
- Forms are compared as plain whole forms (no base/ending split, no highlight) when 2+ verbs are shown.
- "Your turn" lets the user type the forms of all shown verbs in one table and check them with one button.
- Works for local (SJP) verbs and Wiktionary (live) verbs, mixed.

## Non-goals

- No saving of the shown set between visits (memory only, like `lastWord` today, which already survives an in-session screen refresh).
- No automatic pairing of aspect partners, no "compare with partner" shortcut.
- No change to the other three tabs (Rules by ending, Letter changes, Past tense), to the data files or to `lg.state` (no VERSION bump).
- No new data, no shareable links.

## Anti-goals (a failure even if it "works")

- With one verb the screen must look and behave as it does today (same markup, same tests).
- The page must not scroll sideways as a whole at phone width: only the table scrolls, as now.
- Typing must stay smooth (the similar-verbs scan stays chunked; nothing heavier runs per keystroke).

## Constraints

- Plain classic scripts, IIFE modules on `window.LG`, no build, no npm (`lg/CLAUDE.md`).
- Pure logic in `js/core` with tests first; UI in `js/ui/screens/verbs.js`. A new core file goes into `index.html` and `tests/manifest.js` in the same order, plus its test file.
- Preserve each file's line endings (`css/app.css` is CRLF). No AI attribution in commits.
- Feedback to the user through the existing message areas, never `alert`.

## Approaches considered

- **A. One screen with a verb strip and shared parts (chosen by the user).** One tense switch, one forms table with a column per verb, a rule block and an About fold per verb, one practice table. One verb looks like today.
- **B. Stack a full result box per verb plus a comparison table.** Less rework, but practice stays per verb, so the user cannot answer the verbs together. Rejected.
- Rejected earlier in the conversation: a separate Compare tab (retyping verbs) and one input taking "pisać, pisywać" (awkward for ambiguous matches and for adding one at a time).

## The design (decided with the user)

**Verb strip.** Above the result, one chip per shown verb (`pisać ×`). × removes it; removing the last one clears the result. The input row gets two buttons: **Find** (replaces everything with that one verb, as today) and **Add** (puts the verb next to the others). The "Try:" chips behave like Find. Order of the columns = order added. Up to 5 verbs. Adding a verb that is already shown does nothing but say so; adding a 6th says to remove one first.

**Add resolves like Find does today:** accent-insensitive match; several matches → the same "Choose one" list (picking adds); not found → the same message with the Wiktionary button, whose result is added instead of replacing. A late answer is dropped (the `reqToken` rule stays).

**Tense.** One switch for all verbs, built from the tenses at least one shown verb has (present, past, imperative). A verb lacking the chosen tense shows "—" in its column and has no input in "Your turn". The first tense of the first verb is the default. Perfective verbs call the present "Future" (`LG.conj.tenseLabel`): when the shown verbs mix aspects the switch says "Present / Future", and each column header shows the verb with its own label (Present or Future) under it.

**Forms table (2+ verbs).** Rows are persons, columns are verbs: present 6 rows, imperative 3 rows, past 12 rows (`ja (m)`, `ja (f)`, ...) so there is still one narrow column per verb. Whole forms as plain text; an exception slot or a whole-tier verb is just text too. No split, no legend. The person column stays visible when the table scrolls sideways. One verb: unchanged (today's layout, split and legend).

**Rule.** One block per verb, labelled with the verb (bold), each with its own Türkçe toggle. The pattern badge and aspect pill stay with the verb header. One verb: unchanged.

**About / similar verbs.** One fold per verb, titled with the verb. Clicking a similar verb adds it as another column when there is room, and replaces the verb when only one is shown (today's behaviour). At 5 verbs it says to remove one first.

**Your turn.** One table, same rows and columns as the forms table, an input in every cell, one **Check**. Pressing Enter in any input checks. The "What to type" choice (whole / ending only / changed letters) applies to all verbs; a cell that cannot be split is typed whole, as now. The default is "whole form" when 2+ verbs are shown (the user wants whole forms), and the existing default when one is shown. The count line sums all cells ("N correct, N almost, N wrong"); a wrong cell shows its expected form, as now. Changing the tense, the mode or the set of verbs redraws and clears the inputs (as a tense change does today).

**Verb header.** One verb: today's big verb with badge, aspect and Wiktionary notes. 2+ verbs: each chip carries the verb; the badge, aspect pill, "aspect partner: …" text and the Wiktionary link/"reflexive" note remain visible per verb in a compact header block per verb (the builder chooses the layout; no information shown today is lost).

## Left to the builder

- Where the pure parts live (suggested: a small core module, for example `LG.vcompare`, with: add/remove with the cap and de-duplication, the union of tenses, and aligning the rows of several verbs for a tense into person rows). `rowsFor`, `tensesOf`, `WHO` and `PAST_TAILS` in `verbs.js` are the starting point; moving them is fine.
- How `resultBox` is generalised (one function taking a list is the likely shape), keeping the one-verb output identical.
- Module state: replace `lastWord` with the list of shown local headwords so it survives `app.refresh()` as today; live entries need not survive.
- CSS for the chip strip and the sticky person column (tokens only, both themes).
- Tests: the core part test-first; a jsdom or browser check of the UI.

## Verification

Node suite green and extended; browser check in light and dark and at about 500 px width with 5 verbs, in present, past and imperative; one verb unchanged; mixed local and Wiktionary verbs; aspect-mixed set (pisać + napisać) header; Add of a duplicate, of a 6th, of a not-found word; Check with typing in several columns.

## Docs to update

`lg/README.md` (Verb forms section), `lg/CLAUDE.md` (layout line, test count), this spec gets a "Built" section when done.

## Built

Built 2026-12-01 on `feat/verb-compare` following `docs/superpowers/plans/2026-12-01-verb-compare.md`: `LG.vcompare` (core, 5 tests) and the compare box in `js/ui/screens/verbs.js`. Checked in the browser (dark and light, about 500 px wide, five verbs, present/past/imperative, Check, mode change, similar-verb add, duplicate and sixth-verb messages, a verb with no present).

Deviations and calls:

- The compare practice has its own mode (`cmpMode`, default whole) that stays chosen across compare sets until the page reloads; the single-verb mode is separate.
- A verb without the chosen tense shows "No forms of this tense for this verb." in the rule block instead of the pattern text.
- The compare box has no per-verb "Look it up on Wiktionary" button; a verb with no forms shows a note and can be removed.
- Adding a live Wiktionary verb next to others uses the same code path as a local one; it was not tried against the real site.
- The chip strip appears only with two or more verbs, so the single-verb screen stays exactly as it was. The last verb is therefore replaced with Find, not removed with a chip (this narrows "removing the last one clears the result" in the design to the cases that can occur).
- A new compare set (going from one verb to two or more) starts on its first tense; the tense is kept while verbs are added or removed inside a set.
- A refusal message ("already shown", "five verbs") is scrolled into view, because the click can come from a fold far down the page.
- Verbs of unknown aspect label the present "Present / Future" (short), in the tense switch and in the column header when aspects are mixed.
