# Pair Match Audio Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Change reading settings during a Pair Match round without leaving it.

**Architecture:** A native modal `<dialog>` in `match.js` reusing the Settings voice card. All writes go through `app.setSettings`.

**Tech Stack:** Vanilla JS IIFE modules, no build.

**Spec:** `lg/docs/superpowers/specs/2026-12-19-pair-audio-panel-design.md`

## Global Constraints

- `lg/` only, no state shape change, global settings (`speakMatch`, `voices`, `speechRate`).
- Button label `Audio`, checkbox label `Read tiles aloud`, close button `Close`.
- Colours from CSS variables only.

## Review Focus

- Panel open mid-board, then closed: timer excludes the open time; selection and matches unchanged.
- Panel opened before the first tap: timer stays at 0:00 and starts on the first tap.
- Enter on the slider or select between boards: board does not advance.
- Esc closes the panel: same as Close (timer resumes, dialog removed).
- Phone width (375px): header and panel fit without sideways scroll.

The repo has no DOM test harness (`tests/` covers `js/core` only), so these are checked in the browser in step 4.

---

### Task 1: Audio panel

**Files:** `lg/js/ui/screens/settings.js`, `lg/js/ui/screens/match.js`, `lg/css/app.css`, `lg/README.md`, `lg/CLAUDE.md`

**Interfaces:** Produces `LG.screens.settings.voiceCard(): HTMLElement | null`.

- [ ] **Step 1:** `settings.js`: add `voiceCard` to the `LG.screens.settings` object.
- [ ] **Step 2:** `match.js`: add `audioButton()` used in both headers (board and between) and `openAudio()`, which appends `dialog.audio-panel` (checkbox, voice card, Close) to `screen`, calls `showModal()`, and on the `close` event removes it. A `pauseClock()` hook set by `playBoard` (cleared in `boardDone`) stops the interval and returns a resume function that shifts `board.startedAt` by the paused time. `keydown` returns early while `screen.querySelector('dialog[open]')`. Remove the checkbox from the board.
- [ ] **Step 3:** `app.css`: `.audio-panel` using `--surface`, `--text`, `--border`; update the README and CLAUDE.md sentences about where the checkbox lives.
- [ ] **Step 4:** Run `node lg/tests/run-node.js` (0 failed), then check each Review Focus line at `/lg/?sample=1` in Chrome, light and dark.
- [ ] **Step 5:** Commit `feat(lg): audio panel over a running Pair Match board`.
