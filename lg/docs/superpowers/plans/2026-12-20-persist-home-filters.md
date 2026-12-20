# Keep the Home Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans or superpowers:subagent-driven-development.

**Goal:** Home date and category filters survive page loads; a new word list clears them.

**Architecture:** Own `localStorage` key beside the other helpers in `js/store/storage.js`; `app` writes it at the few places the filters change and restores it in `boot`.

**Tech Stack:** classic scripts, in-repo test runner (`node tests/run-node.js`, from `lg/`).

**Spec:** `docs/superpowers/specs/2026-12-20-persist-home-filters-design.md`

## Global Constraints
- Key `lg.filters`; never part of `lg.state` or the progress export.
- Refresh file and re-choosing languages keep the filters.

## Review Focus
- Corrupt or old-shaped stored value → no filters, app opens (Task 1 test).
- Blocked or full storage → filters still work for this page (Task 1 test).
- Sample loaded at boot (`?sample=1`) after an earlier list → filters cleared (Task 2).
- Category Map choice not saved → must survive reload (Task 2 browser check).
- Stored category no longer in the list → chip stays removable (existing `categoryOptions` behaviour; Task 2 browser check).

---

### Task 1: Storage
**Files:** Modify `js/store/storage.js`; Test `tests/state.test.js`
**Produces:** `LG.storage.FILTERS_KEY = 'lg.filters'`, `loadFilters(store?) -> {dateFrom, dateTo, categories}`, `saveFilters(filters, store?) -> boolean`

- [ ] Add failing tests next to the Repeat words date tests, with the same `mem` / `boom` stubs:
  - empty store loads `{ dateFrom: '', dateTo: '', categories: [] }`
  - save then load round-trips `{ dateFrom: '2026-11-01', dateTo: '2026-11-30', categories: ['Food'] }`; `'lg.state'` not written
  - `'not json'`, `'null'`, `'[]'` load as empty; `{"dateFrom":"yesterday","dateTo":5,"categories":["a",1,""]}` loads `{ dateFrom: '', dateTo: '', categories: ['a'] }`
  - throwing store: load empty, save `false`
- [ ] Run `node tests/run-node.js`, expect FAIL.
- [ ] Implement; dates must match `^\d{4}-\d{2}-\d{2}$`, categories keep non-empty strings.
- [ ] Run tests, expect PASS. Commit `feat(lg): store the Home filters`.

### Task 2: Wire into the app
**Files:** Modify `js/ui/app.js`, `js/ui/screens/home.js`, `js/ui/screens/map.js`, `README.md`
**Consumes:** Task 1.
**Produces:** `app.saveFilters()`

- [ ] `app.js`: add `saveFilters()` (calls `LG.storage.saveFilters(app.filters)`), export it; `resetFilters()` calls it.
- [ ] `boot()`: `Object.assign(app.filters, LG.storage.loadFilters())` before the first `go`; in the `sample=1` branch call `resetFilters()`.
- [ ] `home.js`: in `render`, the `filtersCard` callback calls `app.saveFilters()` (it already fires for inputs, chips, Clear and Reset all).
- [ ] `map.js`: call `app.saveFilters()` after setting the category.
- [ ] README filters paragraph: "They are remembered in this browser until you load a new word list."
- [ ] Run tests; browser check at `?sample=1`: set date and category → reload → chips still there; Category Map choice → reload → kept; Reset all → reload → none; load a new file → none after reload; Refresh keeps them.
- [ ] Commit `feat(lg): keep the Home filters across page loads`.
