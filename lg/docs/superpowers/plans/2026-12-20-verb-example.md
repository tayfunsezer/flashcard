# Example sentence in Verb forms Implementation Plan

**Goal:** One Tatoeba sentence with English and Turkish for each verb shown on "Look up a verb".
**Spec:** ../specs/2026-12-20-verb-example-design.md
**Execution:** inline (user: "build it that way").

## Task 1: core `js/core/tatoeba.js` (tests first, `tests/tatoeba.test.js`)
`LG.tatoeba`: `forms(view)` -> unique lowercase one-word forms (" się" removed);
`url(forms, langs)`; `parse(json)` -> `[{id, pl, en, tr}]` (direct translation preferred, unapproved dropped);
`mark(text, forms)` -> `[{text, hit}]`; `find(fetchFn, forms)` -> `{ok, list}` | `{ok:false, reason:'none'|'offline'|'bad'}`,
both languages first, then English only; never rejects.
Register in `index.html` and `tests/manifest.js`.

## Task 2: UI
`js/ui/example.js`: `LG.example.block(view)`; answers kept in a Map for the visit; 20 s timeout (lookups measured at 3 to 7 s).
`verbs.js`: top of `resultBox` body (also when there are no forms) and of `compareBox` body. CSS `.vex`. README, CLAUDE.md.

## Review focus
- Verb with no sentence; offline; reflexive verb; verb with no forms; tapping the box does not fold the result.
