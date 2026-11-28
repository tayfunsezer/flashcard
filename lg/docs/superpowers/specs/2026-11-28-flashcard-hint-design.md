# Flashcards: a personal memory hint per word

Date: 2026-11-28. A small change in `lg/` only (`fc/` untouched). Approved by the learner in chat, with the extra requirement "make sure that it needs to be mobile friendly too".

## Intent

The learner's words: "a very simple UI ... both desktop and mobile friendly, that is allowing me to associate that specific word in the flashcard with a concept ... some kind of free text area that I could keep it saved for the word ... edit and remove it ... stored in the cookies and local storage, I don't mind ... a hint to me when seeing a word for the first time ... visible by default ... for example, earlier I was trying to learn zabujic ... related to words with burza, which is storm."

## Goals

1. On the Flashcards screen, each word can have a free-text **hint** that the learner adds, edits and removes.
2. It is **visible by default**: shown under the card on the front (before flipping) and after flipping, in both directions (the hint belongs to the word, not the direction).
3. No hint: a small **+ Add hint** button. A hint: its text and an **Edit** button. Editing: a text box with **Save**, **Cancel** and **Remove**. Saving empty text removes the hint.
4. Stored on the word's progress entry (`progress[id].hint`, a trimmed string, at most 500 characters). It therefore lives in `lg.state` (localStorage), is part of the progress backup, and follows a word when a corrected row is carried over by Refresh file.
5. **Mobile friendly**: touch targets at least 44px, the editor is full width and stacked on a narrow screen, the text box does not zoom the page on iOS (font size 16px), and the soft keyboard never triggers game shortcuts.

## Non-goals / anti-goals

- No hints in other games (Cloze, Multiple Choice, Pair Match, Aspect pairs): Flashcards only, for now. No auto-generated hints, no images, no rich text.
- No change to scoring, Leitner boxes or XP: saving a hint must not alter `box`, `seen` or `due`.
- Typing in the hint box must not flip the card or grade it (Space, 1, 2 and arrows are ignored while a text field has focus; the existing keydown handler already skips text fields).

## Approaches

- **A. `progress[id].hint` plus pure `LG.play.setHint` / `hintOf` (picked):** one store, travels with the backup and with edited rows, validated in `withDefaults`.
- B. A separate hints store (like Claude notes): not part of the progress backup, needs its own carry-over on refresh.

## Design

- `play.js`: `MAX_HINT = 500`; `hintOf(entry) → string` ('' when none); `setHint(state, itemId, text) → state`: trims, caps at `MAX_HINT`, empty or whitespace-only removes the `hint` key (no entry yet and empty text returns the same state); other fields (`star`, `pin`, `box`, `seen`) are untouched; immutable.
- `state.js` `withDefaults`: keep `hint` only when it is a non-empty string (trimmed, capped at 500).
- `flashcards.js`: a `hintBox(id)` block placed **outside** `.fc-area` (so native Space on its buttons works) between the card area and the nav row, redrawn when the shown word changes.
- `css/app.css`: tokens only, dark mode inherits, phone width rules (CRLF file).

## Left to the builder

Exact copy and spacing of the hint block, and whether the editor autofocuses (it should, on Edit/Add).
