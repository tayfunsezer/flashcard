# Translate and Verb forms in a new tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Home tiles and Load links for Translate and Verb forms open in a new browser tab.
**Spec:** `docs/superpowers/specs/2026-12-09-tools-in-new-tab-design.md`

## Global Constraints
Classic scripts only. No AI attribution in commits. Line endings: the touched files are LF. UI only: no unit-testable core, so the check is in the browser.

## Review Focus
- `?screen=verbs` / `?screen=translate` with no word file loaded must open the tool, not the Load screen.
- An unknown or game `?screen=` value behaves exactly as before.

### Task 1
**Files:** `js/ui/app.js` (boot), `js/ui/screens/home.js` (`verbsTile`, `translateTile`), `js/ui/screens/load.js` (two links), `README.md`, `CLAUDE.md`.
- [ ] In `boot`, read `screen` early; with no dataset, `go(screen)` when it is `verbs` or `translate`, otherwise `go('load')` as before; with a dataset, open those two screens right after `setDataset`.
- [ ] Turn the two Home tiles and the two Load links into `<a>` elements (`href: '?screen=<name>'`, `target: '_blank'`, `rel: 'noopener'`), same classes.
- [ ] Browser check: tile click opens a second tab on the tool while the first tab stays; with the dataset cleared, `?screen=translate` opens Translate; `node tests/run-node.js` stays green.
- [ ] README and CLAUDE.md lines, commit.
