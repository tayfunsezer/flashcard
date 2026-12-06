# Home: Cloze options in one fold (design)

Date: 2026-12-06. Status: approved by the user 2026-12-06 (chose idea A; asked that "Retry misses as" stay visible and not move to Settings). Size: a small layout change.

## Intent
The user found the Play card header "very crowded" (Ask for, Retry misses as, Missed words only and Direction in one row). Ideas offered: A (one collapsed "Cloze options" line), B (controls on the Cloze tile), C (split), D (Retry in Settings). The user chose A and said Retry must not live in Settings ("it would never be turned off"), so the closed fold's line always shows the current choices.

## Design
- Play card header keeps only **Ask for** and **Direction**.
- Under it, when `settings.ask === 'whole'` and mode is not Study, one `<details class="fold cloze-options">` (`LG.dom.fold`), closed by default. Its summary reads `Cloze options` plus a muted state, e.g. `Retry as missed words` or `Retry as full sentence · Missed words only (N)` (the second part only while that toggle is on).
- Body holds the existing two controls unchanged: the "Retry misses as" switch and the "Missed words only (N)" toggle.
- Open/closed state is session-only (`ui.clozeOpen`), survives the card's re-render, never persisted.
- No behaviour change: same params, same defaults.
