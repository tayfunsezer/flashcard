# Cloze: keep "Show answer" apart from "Hint" — Implementation Plan

**Spec:** `lg/docs/superpowers/specs/2026-12-01-cloze-show-answer-apart-design.md`

One task, no testable pure logic (layout only), so verification is in the browser.

- [ ] In `lg/js/ui/screens/cloze.js` give the Show answer button the extra class `cloze-giveup` (`btn btn-link cloze-giveup`).
- [ ] In `lg/css/app.css` (CRLF) add `.cloze-giveup { margin-left: auto; }` next to the other `.cloze` rules, edited with Python `newline=''`.
- [ ] Browser check as in the spec (desktop, about 500 px, both themes); run `node tests/run-node.js` (347 passed expected).
- [ ] Commit `fix(lg): Cloze keeps Show answer apart from Hint` (no AI attribution).
