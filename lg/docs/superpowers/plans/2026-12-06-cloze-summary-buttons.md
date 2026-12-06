# Cloze Summary Buttons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Clearer button names and two headed groups on the whole-expression Cloze summary.
**Architecture:** One optional parameter on `LG.play.practiceLabel` (tested), then label and layout changes in `summary.js`, docs.
**Spec:** `lg/docs/superpowers/specs/2026-12-06-cloze-summary-buttons-design.md`

## Global Constraints
- No behaviour change; only labels and grouping. Whole-expression Cloze only; other games unchanged.
- Preserve line endings (summary.js is CRLF); no Co-Authored-By in commits.

## Review Focus
- Exactly one primary button in every summary variant (normal with/without misses, focus with/without weak left, marked-only).
- A group heading never shows without a button under it.
- Singular/plural: "1 sentence", "2 sentences".

### Task 1: practiceLabel retype wording (core, tests first)
- [ ] Tests in `tests/play.test.js`: `practiceLabel(1,0,1,true)` = `Retype the 1 sentence you missed`; `(0,2,2,true)` = `Retype the 2 sentences you marked`; `(3,2,4,true)` = `Retype 4 sentences: 3 missed, 2 marked`; existing 3-argument results unchanged. Run, see fail, implement in `js/core/play.js`, run, pass. Commit `feat(lg): practiceLabel can say Retype for whole-expression Cloze`.

### Task 2: summary labels and headings
- [ ] In `js/ui/screens/summary.js`: define `const whole = p.game === 'cloze' && app.state.settings.ask === 'whole'`; apply the spec's labels and the two headed groups (`h('p', { class: 'muted small summary-heading' }, ...)`, small CSS rule in `css/app.css` if needed, CRLF). Verify in the browser on an isolated origin (own server on :8081, `?sample=1`): normal whole round with misses, with misses and marks, no misses, focus round with and without weak left, word mode unchanged, light/dark, 375px. Commit `feat(lg): clearer Cloze summary buttons with headings`.

### Task 3: docs
- [ ] README and CLAUDE.md wording for the new names; run the suite; commit `docs(lg): Cloze summary button names`.
