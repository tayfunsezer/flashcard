# English Wiktionary Forms Fallback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the forms of a verb such as `rozejść się` from English Wiktionary when the local data and Polish Wiktionary have none.

**Architecture:** `js/core/wikt.js` gets a pure parser for the English page's rendered conjugation table and one `fetchForms` chain (Polish, then English). The Verbs screen calls that chain everywhere it called `fetchVerb`.

**Tech Stack:** Classic-script IIFE on `LG`, in-repo test runner. No DOMParser, no npm.

**Spec:** `lg/docs/superpowers/specs/2026-12-26-en-wiktionary-forms-fallback-design.md`

## Global Constraints

- Paths are relative to `lg/`. Tests: `node tests/run-node.js` (baseline: 470 passed, 0 failed).
- Never guess a form: a missing or unreadable cell makes that whole tense `null`.
- Entry shape: `{ word, perfective, reflexive, present, alt: [], past, imperative, partner: null, source: 'en-wiktionary', url }`; `present` 6, `past` 13 (`LG.morph` slot order), `imperative` 3 (ty, my, wy).
- Network and rate-limit errors stop the chain.
- Commits carry no AI attribution (`lg/CLAUDE.md`). Keep each file's line endings.

## Review Focus

- `stać` has two tables: the first one is used whole, never mixed.
- Imperfective pages have a compound future (`będę szedł`): it must not reach `present`.
- Another language on the same page with its own table: only the Polish section is read.
- A network error on Polish Wiktionary: English is not asked, the "No connection" message stays.
- A cached English result: its "Wiktionary page" link and "from English Wiktionary" note still show.

---

### Task 1: Parser and lookup chain

**Files:**
- Modify: `js/core/wikt.js`
- Test: `tests/wikt.test.js`

**Interfaces (produces):**
- `LG.wikt.parseEnForms(html, title)` → `{ perfective, reflexive, present, past, imperative }` or `null`
- `LG.wikt.fetchEnVerb(title, fetchFn)` → `Promise<{ entry } | { error: 'notfound'|'network'|'ratelimit' }>`
- `LG.wikt.fetchForms(title, fetchFn)` → same result shape, the whole chain

- [ ] **Step 1: Write the failing tests.** Fixtures are cut from the real `action=parse` HTML (fetched 2026-12-26): the `Polish` h2, the meaning `<ol>`, and the conjugation `<table>` rows `infinitive`, present/future, past and imperative, with the real tags and `-(e)m` / `<sup>` markup. Fixtures: `ROZEJSC` (perfective, all meanings reflexive), `ISC` (imperfective, includes the compound future rows), `PISAC` (some meanings reflexive).

```js
T.test('en: rozejść, all forms', () => {
  const r = W.parseEnForms(ROZEJSC, 'rozejść');
  T.eq(r.perfective, true);
  T.eq(r.reflexive, true);
  T.eq(r.present, ['rozejdę', 'rozejdziesz', 'rozejdzie', 'rozejdziemy', 'rozejdziecie', 'rozejdą']);
  T.eq(r.past, ['rozszedłem', 'rozeszłam', 'rozszedłeś', 'rozeszłaś', 'rozszedł', 'rozeszła', 'rozeszło',
    'rozeszliśmy', 'rozeszłyśmy', 'rozeszliście', 'rozeszłyście', 'rozeszli', 'rozeszły']);
  T.eq(r.imperative, ['rozejdź', 'rozejdźmy', 'rozejdźcie']);
});
T.test('en: iść is imperfective and the compound future is ignored', () => {
  const r = W.parseEnForms(ISC, 'iść');
  T.eq(r.perfective, false);
  T.eq(r.reflexive, false);
  T.eq(r.present, ['idę', 'idziesz', 'idzie', 'idziemy', 'idziecie', 'idą']);
  T.eq(r.past[0], 'szedłem');
});
T.test('en: a verb with only some reflexive meanings is not reflexive', () => {
  T.eq(W.parseEnForms(PISAC_EN, 'pisać').reflexive, false);
});
T.test('en: wrong infinitive, no Polish section, or no table gives null', () => {
  T.eq(W.parseEnForms(ROZEJSC, 'zejść'), null);
  T.eq(W.parseEnForms(ROZEJSC.replace('id="Polish"', 'id="Silesian"'), 'rozejść'), null);
  T.eq(W.parseEnForms('', 'rozejść'), null);
});
T.test('en: two tables, the first is used; a broken cell nulls only its tense', () => {
  const two = ROZEJSC + ROZEJSC.slice(ROZEJSC.indexOf('<table')).replace(/rozejdę/g, 'inne');
  T.eq(W.parseEnForms(two, 'rozejść').present[0], 'rozejdę');
  const broken = W.parseEnForms(ROZEJSC.replace(/rozeszły(?![a-ząćęłńóśźż])/g, '—'), 'rozejść');
  T.eq(broken.past, null);
  T.eq(broken.imperative.length, 3);
});
```

Chain tests use a fake `fetch` that records URLs and answers by host:

```js
T.test('fetchForms: pl, pl with się, then en without się', async () => {
  const f = fake({ pl: { missing: true }, en: ROZEJSC });
  const r = await W.fetchForms('rozejść się', f);
  T.eq(f.asked, ['pl:rozejść się', 'en:rozejść']);
  T.eq(r.entry.word, 'rozejść');
  T.eq(r.entry.source, 'en-wiktionary');
  T.eq(r.entry.url, 'https://en.wiktionary.org/wiki/' + encodeURIComponent('rozejść'));
  const g = fake({ pl: { missing: true }, en: ROZEJSC });
  await W.fetchForms('rozejść', g);
  T.eq(g.asked, ['pl:rozejść', 'pl:rozejść się', 'en:rozejść']);
});
T.test('fetchForms: a network or rate-limit error stops the chain', async () => {
  for (const [status, error] of [[429, 'ratelimit'], [500, 'network']]) {
    const f = fake({ status });
    T.eq((await W.fetchForms('rozejść', f)).error, error);
    T.eq(f.asked.length, 1);
  }
});
T.test('fetchForms: a Polish table wins and English is not asked', async () => {
  const f = fake({ pl: { text: PISAC } });
  T.eq((await W.fetchForms('pisać', f)).entry.present[0], 'piszę');
  T.eq(f.asked, ['pl:pisać']);
});
```

- [ ] **Step 2: Run** `node tests/run-node.js`. Expected: FAIL, `W.parseEnForms is not a function`.

- [ ] **Step 3: Implement.** English URL: `https://en.wiktionary.org/w/api.php?action=parse&prop=text&format=json&formatversion=2&origin=*&page=<title>`; HTML is `json.parse.text`; an `error` in the JSON is `notfound`.
  - Section: from `id="Polish"` to the next `<h2`.
  - Table: the first whose `infinitive` cell equals `title`.
  - Rows: cell text is tags stripped, entities decoded, `<sup>` removed, cut at the first comma. A form must match `/^\p{L}+$/u`.
  - Tense block: rows after a `present tense` or `future tense` row label, persons `1 st`, `2 nd`, `3 rd`; only the first such block for `present`. `perfective` is true for `future tense`.
  - `past tense` rows have 5 form cells (m, f, n, virile, nonvirile) per person; reorder to `LG.morph` slots.
  - `imperative`: row `1 st` plural, row `2 nd` singular and plural → `[ty, my, wy]`. In row `1 st` the singular is `niech …` and is skipped.
  - `reflexive`: there is at least one `<li>` in the Polish `<ol>` before the table, and every one contains `#reflexive` markup with `się`.
  - Return `null` when all three tenses are null.

- [ ] **Step 4: Run** `node tests/run-node.js`. Expected: 0 failed.

- [ ] **Step 5: Commit** `feat(lg): read verb forms from English Wiktionary`

### Task 2: Verbs screen

**Files:**
- Modify: `js/ui/screens/verbs.js`

**Interfaces (consumes):** `LG.wikt.fetchForms(title)`.

- [ ] **Step 1:** In `resolve()` replace the `fetchVerb` call and its `się` retry, and in `live()` the `fetchVerb` call, with `fetchForms(title)`.
- [ ] **Step 2:** `metaOf`: note is `from English Wiktionary` when `e.source === 'en-wiktionary'`, else `from Wiktionary`; the link is allowed for the `https://en.wiktionary.org/wiki/` prefix too.
- [ ] **Step 3:** `findRoot`: where it calls `notFound(text, add, error)` with no key or with `error === 'notfound'`, call `notFound` and then `live(text, add)`, so the forms lookup runs without a button press.
- [ ] **Step 4: Run** `node tests/run-node.js` (0 failed), then serve `lg/` and check in Chrome: Find `rozejść` and `rozejść się` show 6 future, 13 past, 3 imperative with "from English Wiktionary"; Find `zapiąłem` still finds its root; Find `xyzzy` says it is not found; Drill accepts `rozejść`; no console errors; phone width.
- [ ] **Step 5:** In `README.md`, where Verb forms is described, say that forms missing from the local data and Polish Wiktionary come from English Wiktionary (network needed the first time).
- [ ] **Step 6: Commit** `feat(lg): show forms from English Wiktionary in Verbs`
