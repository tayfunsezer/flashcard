# Aspect guess about the answer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** The "Random + guess aspect" dropdown refers to the typed answer.
**Architecture:** `gradeGuess` compares with `answerAspect`; the screen wording follows.
**Spec:** `lg/docs/superpowers/specs/2026-11-28-aspect-guess-answer-design.md`

## Global Constraints
- `lg/` only; no commit attribution; update README.md.

## Review Focus
1. Both directions (shown impf. and shown pf.) grade the answer's aspect.
2. A wrong partner stays Wrong whatever is picked; accent-only partner stays Almost.
3. Show answer (no pick) still reveals the aspect.

### Task 1
- [ ] Update `tests/aspect.test.js` (pick = answer's aspect, both directions, the Rozważyć case); run `node tests/run-node.js`: they fail.
- [ ] Change `gradeGuess` in `js/core/aspect.js`; change the dropdown wording and reveal line in `js/ui/screens/aspect.js`; README. Suite green.
- [ ] Verify on the real screen, then commit `fix(lg): Random + guess aspect asks about the typed answer`.
