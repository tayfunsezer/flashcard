# Clear all pins from Home

## Intent
Clearing pins took two extra clicks (Manage pinned, then Clear all). Do it from Home.

## Goals
- A "Clear all pins" button next to "Manage pinned (N)" in Pinned words mode; disabled at 0.

## Non-goals
- No change to the Manage pinned screen. Stars and progress are untouched.

## Design
`clearPins` in `js/ui/screens/home.js` reuses `LG.play.pinnedIds` / `LG.play.clearPins`, refreshes and shows the same banner as Manage pinned.

## Builder calls
- No confirm dialog (it would bring back the second click). Scope is every pinned sentence in the file, ignoring filters, matching the count on Manage pinned.

## Also fixed
Home showed "null" under "Play" when Cloze options were hidden: `card.append` is the native DOM append, which prints `null` as text.
