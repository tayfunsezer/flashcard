# Load Format Guide Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the file format as a small table on the Load screen and make Aspect pairs playable with the sample data.

**Architecture:** Sample rows are data in `js/ui/sample.js`; adding it to the test manifest lets the existing runner check it. The table is static markup built with `h()` in `js/ui/screens/load.js`.

**Tech Stack:** Plain `<script>` files, in-repo test runner (`node tests/run-node.js`, 462 passing before this change).

**Spec:** `docs/superpowers/specs/2026-12-22-load-format-guide-design.md`

## Global Constraints
- Classic scripts only: no modules, build, CDN or npm.
- Calm look: tokens from `css/app.css`, no emoji; works in light and dark.
- Preserve each file's line endings (CRLF/LF); check with `git diff --stat`.
- Commit messages carry no AI attribution (repo rule).
- Work on a branch `feat/load-format-guide`, not on `main`; no push.

## Review Focus
- Phone width (375px): the table scrolls inside the drop area; the page does not.
- Dark mode: table borders and muted text stay readable.
- `|` and `&` appear literally in the table and notes.
- A file dropped onto the table itself still loads.
- A file with a header and no date column still imports the header as a word; the note must not promise otherwise.

---

### Task 1: Verb pairs in the sample data

**Files:**
- Modify: `js/ui/sample.js`, `tests/manifest.js`
- Create: `tests/sample.test.js`

**Interfaces:**
- Consumes: `LG.sampleRows`, `LG.importer.rowsToDataset(rows, { learnColumn: 1 })`, `LG.aspect.pairIds(items)`, `LG.aspect.parse(target)`
- Produces: no new names

- [ ] **Step 1: Write the failing test.** Append `'js/ui/sample.js'` to `src` and `'tests/sample.test.js'` to `tests` in the manifest. Create the test:

```js
T.test('sample data has six aspect pairs in Verbs', () => {
  const { items } = LG.importer.rowsToDataset(LG.sampleRows, { learnColumn: 1 });
  const ids = new Set(LG.aspect.pairIds(items));
  T.eq(ids.size, 6);
  T.ok(items.filter((it) => ids.has(it.id)).every((it) => it.categories.join() === 'Verbs'));
  T.eq(LG.aspect.parse('pytać (impf.) & zapytać (pf.) o coś').extras, 'o coś');
});
```

- [ ] **Step 2:** Run `node tests/run-node.js`. Expected: 1 failure (0 pairs).
- [ ] **Step 3: Add the rows** to `LG.sampleRows`, using the existing `D1`–`D3` dates and category `Verbs`, and update the file's top comment:
  - `robić (impf.) & zrobić (pf.)` / `to do`
  - `pisać (impf.) & napisać (pf.)` / `to write`
  - `czytać (impf.) & przeczytać (pf.)` / `to read`
  - `kupować (impf.) & kupić (pf.)` / `to buy`
  - `otwierać (impf.) & otworzyć (pf.)` / `to open`
  - `pytać (impf.) & zapytać (pf.) o coś` / `to ask about something`
- [ ] **Step 4:** Run `node tests/run-node.js`. Expected: 463 passed, 0 failed.
- [ ] **Step 5: Commit** `feat(lg): add aspect pairs to the sample data`, including the spec and this plan.

### Task 2: Format table on the Load screen

**Files:**
- Modify: `js/ui/screens/load.js` (`renderPick`), `css/app.css` (near `.dropzone`), `README.md`

**Interfaces:**
- Produces: `formatGuide()` in `load.js`, returning the element that replaces the "Columns: ..." paragraph; CSS classes `.format-guide`, `.format-table`

- [ ] **Step 1: Build `formatGuide()`** with the header cells, three rows, four notes and `.json` sentence exactly as in the spec. Text is left-aligned; wrap the table in an `overflow-x: auto` box.
- [ ] **Step 2: Style it** with existing tokens (`--border`, `--text-muted`), with cell borders like a spreadsheet.
- [ ] **Step 3: Update `README.md`:** the sample description under "Use it" mentions the verb pairs; "File format" gains the aspect pair line and the header note.
- [ ] **Step 4: Check in the browser** over a local server: Load screen at desktop and 375px, light and dark; drop or choose a file; "Try with sample data" → Start → Aspect pairs is enabled and a round can be answered. Check every Review Focus line.
- [ ] **Step 5:** Run `node tests/run-node.js` (463 passed) and `git diff --stat` (small diffs only).
- [ ] **Step 6: Commit** `feat(lg): show the file format as a table on Load`.
