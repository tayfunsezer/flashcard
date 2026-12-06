# Home Cloze Options Fold Implementation Plan

**Goal:** Declutter the Home Play card by folding the two Cloze controls into one fold whose closed line shows the current choices.
**Spec:** `lg/docs/superpowers/specs/2026-12-06-home-cloze-options-fold-design.md`
**Constraints:** no behaviour change; home.js is LF, app.css is CRLF; no Co-Authored-By; suite stays green (361).
**Review Focus:** fold keeps its open state when the card re-renders after a click; summary text matches the live choices; fold hidden in word mode and Study; narrow width wraps.

- [ ] In `js/ui/screens/home.js`: `ui.clozeOpen`, `clozeOptions(n, render)`, header row reduced to Ask for + Direction, fold inserted before the Mode fieldset; small `.fold-state` rule in `css/app.css`.
- [ ] Verify in the browser on an isolated origin (own server on :8081, `?sample=1`): word mode and Study (hidden), whole mode (closed, summary text right), click a control inside (fold stays open, text updates), light/dark, 375px.
- [ ] Docs: README sentence about where the controls live; commit `feat(lg): Cloze options in one fold on Home`.
