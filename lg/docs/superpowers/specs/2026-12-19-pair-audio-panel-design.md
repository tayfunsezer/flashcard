# Pair Match: audio panel over the running board

Date: 2026-12-19. A small change in `lg/` only (`fc/` untouched). Approved by the learner in chat ("B1 is good").

## Intent

While playing Pair Match, a sentence is sometimes read too fast. Changing the pace means quitting the game for Settings. The learner wants to change it during the round, without cluttering the game screen, and: "that option should change global settings ... It shouldn't be only local. For pair mode."

## Goals

1. An **Audio** button in the Pair Match header (every board and the between-boards step) opens a panel over the game. Closing it returns to exactly the same state: tiles, selection, matches, misses.
2. The panel holds **Read tiles aloud**, the voice choice, **Test voice** and **Speed**.
3. All of them write the same saved settings as Settings → Voice (`speakMatch`, `voices`, `speechRate`), so they apply everywhere and persist. Releasing the speed slider says a sample at the new speed (existing behaviour).
4. The board timer does not run while the panel is open (time affects XP).
5. Enter inside the panel never advances the game.
6. The **Read tiles aloud** checkbox moves off the board into the panel.

## Non-goals

- No other settings (theme, languages, progress export/import/reset) in the panel.
- No panel in other games. No change to the state shape.

## Approaches

- A. Speed slider on the game screen: smallest, but the learner found it would make the screen look odd.
- **B1. Audio panel over the board (picked).**
- B2. All of Settings over the board: at least twice the work; resetting or importing progress mid-round could break the summary.

## Design

- `settings.js`: export the existing voice card as `LG.screens.settings.voiceCard()`; the Settings page is unchanged.
- `match.js`: a native modal `<dialog>` holding the checkbox, the voice card and a Close button. Removed from the page when closed (Close or Esc). Built on each open, so it shows current values.
- With no voice support the card is absent; the checkbox and Close remain.

## Left to the builder

Button placement, panel styling, phone width.
