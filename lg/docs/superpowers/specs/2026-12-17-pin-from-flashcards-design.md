# Pin words from Flashcards, drill them in Cloze (design)

Date: 2026-12-17. Status: approved by the user 2026-12-17. Size: a small project (a few core functions, one menu item, one Home mode, one list screen, tests).

## Intent and why
The user's request, verbatim:

> Okay, I need a new feature that would expand the capability of the clause mode. For example, sometimes I study full sentence in flashcard mode, but I just want to, study one word from that sentence, okay, later in clause mode. So I need a feature that would allow me to right click to word or word group and then mark it for that sentence and then they should be collected somewhere and then when I exit that mode, in any way, I should have a button somewhere that would allow me to just focus on those marked sentences. So it's like first flashcard mode, study, mark some words there or word groups, so like per sentence, and then allow me to work on those marked part of the sentences in clause mode, okay?

And on clearing: "give me an ability to clear themselves. I want to clear them when I want."

("Clause mode" is Cloze.) Cloze already has pins: click words in an answered sentence and the item blanks exactly those words from then on (`progress[id].pin`, sentence order, pinning also stars). What is missing is pinning from Flashcards and a way to drill only the pinned sentences.

## Goals
- Pin a word or a word group of a sentence from the Flashcards screen, with the right-click / long-press menu.
- Collect pinned sentences and drill only them in Cloze, from Home and from the Flashcards summary.
- Clear pins whenever the learner wants, one, several or all.

## Non-goals / anti-goals
- No second kind of mark: Flashcards pins and Cloze pins are the same `pin` data.
- Pins never clear by themselves, not even after right answers.
- No new buttons on the Flashcards card; clicks keep their meaning (no accidental flip or pin).
- The app never picks words (see the user's study routine).

## Constraints
- lg conventions: IIFE modules on `window.LG`, pure core with tests first, UI in `js/ui/screens`, new core or test files go into `index.html` and `tests/manifest.js`, CRLF files keep CRLF, tokens only in CSS, no AI attribution in commits.
- The copy menu is shared by all games; the pin item must appear only where a screen marks a text with `data-pin`.

## Approaches considered
1. **Pin item in the existing right-click / long-press menu (chosen).** Nothing added to the card, reuses the selection and word-under-pointer logic. Less discoverable than a button.
2. A pin button on the card. Discoverable, but clutters the card and fights the flip click.
3. A separate "pin" list that is not the Cloze pin. Two sources of truth; Flashcards pins would not show up when blanking in Cloze.

## Design
**Pinning (Flashcards).** The learned-language text of the card (front or back, depending on direction) carries `data-pin="<item id>"` and shows pinned words with the existing `.word-pinned` underline. The menu, for any text of two or more words (first built as sentences of 4+ words only; the user's 3-word sentence "Ani posmakował makowiec." showed no item, fixed 2026-12-17), starts with `Pin "x" for Cloze` where x is the dragged selection (all its words, one group) or else the word under the pointer. When every word of that target is already pinned the item reads `Unpin "x"`. Pinning also stars (as in Cloze); unpinning leaves the star. A pin works by word text, as in Cloze (the first unused occurrence in the sentence).

**Pinned mode.** New round mode `pinned` for Cloze: practice-only like `picked` (no box, XP, combo, streak), sentences with a non-empty `pin`, honouring the Home filters like Marked words. It always blanks the pinned words, even when Home is set to "Whole expression" (the pinned words are what the learner wants to drill).
- Home: Mode radio "Pinned words"; note "Pinned words: sentences with words you pinned — N right now." Only the Cloze tile is enabled (other tiles: "Pinned words are drilled in Cloze"); empty state "No pinned words yet. Right-click a word in Flashcards." Below the note: button "Manage pinned (N)".
- Flashcards summary: button "Drill pinned words (N)" (hidden when 0) starting Cloze in `pinned` mode.

**Clearing.** New screen `pinned` (like Manage marked): each row shows the sentence and its pinned words; tick rows, Select all / none, "Clear selected (N)", "Clear all". Clearing removes `pin` only and keeps the star. Cloze's existing ✕ for one sentence stays.

**Core.** `LG.play.addPins`, `removePins`, `pinnedIds`, `clearPins`; `LG.copymenu.items` gets `pinnable` and `pinned` options. Spec for state: no new fields, so no `state.VERSION` bump.

## Left to the builder
Menu label wording for long groups (truncate), underline redraw without resetting the flip state, button placement on Home and Summary, phone-width layout of the list screen.
