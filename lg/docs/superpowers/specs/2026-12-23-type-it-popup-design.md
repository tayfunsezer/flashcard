# Type it: typing pop-up from Flashcards

Approved 2026-12-23.

## Intent
While reviewing flashcards, drill the typing of one hard word or word group, then carry on with the same card.

## Goals
- Flashcards copy menu (right-click, long-press) on the learned-language sentence offers `Type "…"` for the word under the pointer or the dragged words.
- A modal pop-up over Flashcards: translation as clue, the sentence with those words blanked, one input, special letters, Check (Enter), Show answer, Try again, Close (Esc).
- Same matching rules and wrong/accent-only marking as Cloze.

- After Check, Enter closes when the answer is correct and retries otherwise (accent-only and Show answer included). Added 2026-12-24.

## Non-goals
Hints, scoring, pins, navigation to Cloze, offering it outside Flashcards.

## Anti-goals
Changing the card or round: no box, XP, streak, combo or saved-state change; no flip, grade or skip from keys pressed in the pop-up.

## Approaches
1. Own small pop-up reusing `LG.answer` (picked): small, no round or scoring logic.
2. Embed the Cloze screen: brings rounds and scoring that are not wanted.

## Decided
- Words are hidden in the pop-up (typed from memory); a partial drag blanks the whole word.
- A one-word card offers it too.

## Left to the builder
Module layout, styling.
