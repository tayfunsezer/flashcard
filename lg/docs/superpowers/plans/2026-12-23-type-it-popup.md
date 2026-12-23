# Type it pop-up Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Type a hard word or word group from a flashcard in a pop-up, without leaving the card.
**Architecture:** pure `LG.typeit` (which tokens are blanked, what is expected), a `type` item in the copy menu, a `<dialog>` in `js/ui/typeit.js`.
**Spec:** `docs/superpowers/specs/2026-12-23-type-it-popup-design.md`

## Global Constraints
- Classic scripts only; core files go in `index.html` and `tests/manifest.js` in the same order.
- No state writes: no box, XP, streak, combo, pin; no flip, grade or skip from keys in the pop-up.

## Review Focus
- Card text stays readable behind the dialog → backdrop is solid.
- Space / 1 / 2 / arrows on a dialog button reach the flashcard → ignored while a dialog is open.
- A part-word drag → whole word blanked (test).
- A repeated word: the one pointed at is blanked, not the first (test).
- Selection ending inside brackets → `(` stays balanced in the expected text (test).

### Task 1: Core
**Files:** create `js/core/typeit.js`, `tests/typeit.test.js`; modify `js/core/copymenu.js`, `tests/copymenu.test.js`, `tests/manifest.js`, `index.html`.
**Produces:** `LG.typeit.target(text, start, end, lang) -> { tokens, expected } | null` (tokens overlapping `[start,end)`);
`LG.copymenu.items({ typeable })` adds `{ id: 'type', label: 'Type "…"' }` first, when a word is under the pointer, something is selected, or the text is one word.
- [ ] Failing tests, run `node tests/run-node.js`
- [ ] Implement, tests pass, commit

### Task 2: Pop-up
**Files:** create `js/ui/typeit.js`; modify `js/ui/copymenu.js`, `js/ui/screens/flashcards.js`, `css/app.css`, `index.html`, `README.md`, `CLAUDE.md`.
**Produces:** `LG.typeitui.open({ text, clue, target, lang, clueLang })`.
- [ ] Implement; verify in a browser (menu, check, keys, card unchanged, dark and light); commit
