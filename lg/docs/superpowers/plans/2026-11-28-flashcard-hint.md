# Flashcards hint Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** A personal, editable text hint per word on the Flashcards screen.
**Architecture:** Pure `LG.play.setHint`/`hintOf` on `progress[id].hint`, validated in `withDefaults`; a hint block in `flashcards.js`.
**Tech Stack:** Classic scripts, in-repo runner.
**Spec:** `lg/docs/superpowers/specs/2026-11-28-flashcard-hint-design.md`

## Global Constraints
- `lg/` only; no state version bump; `state.js`, `play.js` and `css/app.css` are CRLF (preserve); commits carry no AI attribution; update README.md and CLAUDE.md.

## Review Focus
1. Whitespace-only text removes the hint; trimming and the 500-character cap.
2. Saving or removing a hint never changes `box`, `seen`, `due`, `star` or `pin`.
3. Old saved states and backups without hints load; a bad `hint` (number, empty) is dropped.
4. Typing Space, 1, 2 or arrows in the hint box does not flip or grade the card.
5. Narrow screen (about 360px): no horizontal scroll, buttons at least 44px high, text box 16px font.

### Task 1: Hint data
**Files:** Modify `js/core/play.js`, `js/core/state.js`; Test `tests/play.test.js`, `tests/state.test.js`, `tests/reload.test.js`.
**Produces:** `LG.play.setHint(state, id, text)`, `LG.play.hintOf(entry)`, `LG.play.MAX_HINT`.
- [ ] Write failing tests: set trims and stores; keeps star/pin/box/seen; whitespace-only removes; unknown id plus empty returns the same state; cap at 500; immutable; `withDefaults` keeps a valid hint and drops empty or non-string ones and caps long ones; `carryState` carries the hint to the corrected row. Run `node tests/run-node.js`: they fail.
- [ ] Implement; run the suite: green. Commit `feat(lg): per-word hint data`.

### Task 2: Hint block on Flashcards
**Files:** Modify `js/ui/screens/flashcards.js`, `css/app.css`, `README.md`, `CLAUDE.md`.
- [ ] `hintBox(id)`: view mode (text plus Edit, or + Add hint) and edit mode (textarea, Save, Cancel, Remove); saving calls `app.setState(LG.play.setHint(...))`. Placed outside `.fc-area`, rebuilt on each `show`.
- [ ] CSS: block, textarea 16px font, buttons min-height 44px, stacked full-width under 480px.
- [ ] Verify in the browser (light and dark, phone width via a 375px viewport): add, edit, remove, reload keeps it, Space inside the box types a space and does not flip, hint visible on front and after flip, both directions. Suite green. Commit `feat(lg): memory hint on Flashcards`.
