# Cloze follows the direction toggle (design)

Date: 2026-12-20. Status: approved by the user 2026-12-20. Size: a small change.

## Intent and why
The user reported that in Cloze, choosing Target → Source changes nothing. That was the v1 design (the toggle only drove Multiple Choice, Pair Match and Flashcards); the user expects Cloze to follow it too.

## Approaches
- **Mirror image (chosen by the user).** Target → Source shows the Polish in full and blanks the translation.
- Type the whole translation every time. Rejected: exact matching on a full sentence refuses many good answers.

## Behaviour
- Source → Target: unchanged.
- Target → Source: the clue is the target text, the blank is in the source text. Blank choice, rotation, hints and special letters work on the source column. "Whole expression" asks for the whole translation; "Retry misses as" applies as before.
- Answers count as usual (Leitner box, XP, revenge, study set, mark).
- The speak button still reads the target language.
- Applies to Review, Revenge, Study set, Marked and picked rounds, and to the practice rounds started from their summary.
- **Pinned words** and **Missed words only** are saved as target words, so they stay target-typing. A Target → Source round neither uses nor records pins or missed words, and hides "click a word to blank it".
- The direction is read when the round starts.
- Home: the toggle's label and the Cloze tile say what Cloze will ask.

## Non-goals
Accepting synonyms; separate pins or missed words for the translation side; Daily Word.

## Left to the builder
How to swap the sides (intended: hand the Cloze screen a flipped copy of each item, same id, so progress stays one per word).
