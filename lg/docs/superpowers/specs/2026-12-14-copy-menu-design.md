# Copy menu in the games: design

## Intent
The user: "I need a very easy copy paste engine experience there. Most of the time I would have to just right click and inspect, or in other cases I try to select texts, but it selects the whole table instead of just one text. [...] focus especially on the main game modes. I don't necessarily need copy paste from translations or verb conjugations." Then: "yep add open in makes sense".

Then, on the design: "what if in a sentence I just want to pick certain area". Approved: "yes add it and build it".

The game texts are inside buttons and a clickable card, so they cannot be drag-selected reliably.

## Goals
- Copy any word, tile, option or sentence in Pair Match, Multiple Choice, Cloze and Flashcards in one or two actions.
- Send it to another tool without pasting ("Open in").

Non-goals: Verb forms, Translate, Daily word, list screens. Anti-goals: new buttons on the game screens; changing what a click does; revealing an answer.

## Approaches
1. **Own context menu (picked).** Nothing added to the screen; clicks unchanged. Less discoverable.
2. Copy icon on every tile and card. Discoverable, but cluttered and too small on tiles.
3. Make the text selectable. Natural, but drags on a tile or card pick or flip it.

## Design
- **Trigger:** right-click, or long-press (about 500 ms) on touch; the click that follows a long-press is swallowed. Shift + right-click, and right-click anywhere without game text, give the browser's own menu.
- **Items:**
  - Copy "word": the word under the pointer (shown only when the text has more than one word).
  - Copy text / Copy sentence: the whole tile, option, card side or sentence.
  - Copy with translation: `text - translation`, only where both are already on screen (a flipped card, an answered question).
  - Open in Google Translate: from the text's language to the other language of the loaded pair.
  - Open in Wiktionary: single Polish word only.
  - Open in Claude: a new chat at claude.ai with "Explain this Polish word/sentence: ..." filled in.
- **Cmd/Ctrl + C:** with no text selected, copies the whole text under the mouse.
- **Part of a sentence:** game texts can be drag-selected, and the selection stays inside that one text (everything around it is not selectable). With a selection, Cmd/Ctrl + C copies it, and the menu shows Copy selection and Open in... for those words. A drag never counts as a click: it does not flip the card, choose an option or pin a word. On touch there is no custom range: long-press opens the menu (word or whole text).
- **Visible only:** the menu is built from what is on screen. An unanswered Cloze sentence copies with its blank.
- **Closing:** Esc, click outside, scroll, or a screen change. While open, game keys (1 to 4, Enter, Space) do nothing.
- **Feedback:** a short "Copied" note; if the clipboard is refused, a banner says so.
- **Code:** `js/core/copymenu.js` (pure: which items, their text and links; tests in `tests/copymenu.test.js`) and `js/ui/copymenu.js` (one delegated listener; screens only mark their text elements with data attributes).

## Left to the builder
Menu placement and styling (existing tokens, both themes), how the word under the pointer is found.
