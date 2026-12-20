# Keep the Home filters across page loads — design (2026-12-20)

Small change. No file-format change.

## Intent
> "I need home filter to persist itself. So that it wouldn't change between page loads or when I close and open the page. Of course, it should change if I am loading a new file from any menu."

## Goals
- Date from, date to and categories survive a reload and closing the page.
- Loading a new word list (file, link, sample) still clears them, on screen and in storage.

## Non-goals
- Refresh file and re-choosing languages keep the filters (same list).
- No other Home setting changes; nothing new in the progress export.

## Approaches
1. Own `localStorage` key `lg.filters` (chosen).
2. Inside `lg.state`: rejected, the filter would travel in Export progress and Import would overwrite it.
3. Inside the dataset record in IndexedDB: rejected, Refresh file replaces that record, so it would need carrying over.

## Design
- `LG.storage.loadFilters()` / `saveFilters(filters)`; a missing, unreadable or wrong-shaped value loads as no filters.
- `app.saveFilters()` writes `app.filters`. Called on every change: the Home filters card (inputs, chips, Reset all), the Category Map, and inside `app.resetFilters()`.
- `app.boot()` restores into `app.filters` in place (screens hold the reference).
- A page opened with no stored list clears the saved filters when a list is then loaded (the normal load path).

## Verification
Unit tests for load/save; browser: set a filter, reload, still there; load a new file, gone and stays gone after reload; Refresh file keeps it.
