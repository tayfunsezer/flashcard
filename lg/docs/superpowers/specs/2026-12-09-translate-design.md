# Translate screen: Polish, English and Turkish lookups without leaving the app (design)

Date: 2026-12-09. Status: approved by the user 2026-12-09. Size: a small change (one new core file, one new screen, one Home tile).

## Intent
The user said: "I'm sick of jumping between Google Translate and my system. So would it be possible to integrate my system with Google Translate? But I need it to be free, and a JavaScript-based solution without any secret." Needs: "Polish to English and Polish to Turkish and vice versa." After being asked what they do with a result: "I don't want to do anything. I'm willing to just type the words into text box myself. I don't plan to do anything with the translation result. I just want to use it for translation."

## Findings (checked 2026-12-09)
- Google Translate has no free, keyless, supported browser API. The official Cloud Translation API needs a key and billing. The undocumented `translate.googleapis.com/translate_a/single?client=gtx` endpoint answered HTTP 400, then 429 ("automated queries") from the dev machine, so it is not used.
- MyMemory (`https://api.mymemory.translated.net/get?q=<text>&langpair=pl|tr`) needs no key, sends `access-control-allow-origin: *`, and worked in all four tested directions (pl→tr, pl→en, tr→pl, en→pl). Response: `responseData.translatedText`, `responseData.match` (0–1), `quotaFinished`, `responseStatus`.

## Goals
- A Translate screen: text box, From and To menus (Polish, English, Turkish), a swap button, a Translate button (Enter also works).
- Free, no key, no secret, plain classic script (no module, no CDN, no build).
- Works from `file://` as well (MyMemory allows any origin).

## Non-goals and anti-goals
- No writing to the sheet or dataset, no copy button, no XP, progress or marks. The screen stays out of `app.GAMES` and `lg.state`.
- No translate-as-you-type (it would burn the anonymous daily quota).
- No several-meanings, examples or dictionary view (that is what the Google link is for).
- Never send the user's email or any personal data (the MyMemory `de=` email parameter is not used).

## Approaches considered
1. **MyMemory behind a small adapter + Google Translate link as extra (chosen).** Free, keyless, all directions, CORS open. Cost: anonymous daily quota (about 5000 characters), about 500 bytes per query, uneven quality on rare words.
2. Chrome's built-in on-device Translator API. Free and offline, but recent desktop Chrome only (not Safari, not the phone) and Polish↔Turkish support unverified.
3. Google's keyless `gtx` endpoint. Best quality, but blocked in testing and undocumented: it could vanish at any time.
Placement: its own screen like Verb forms (chosen) rather than a box inside games, which would clutter them.

## Design
- `js/core/translate.js` (pure, `fetch` injected like `wikt.js`): `LANGS` (`pl`, `en`, `tr` with names), `url(text, from, to)` (MyMemory URL, text encoded), `parse(json)` → `{ ok, text, match, level }` or `{ ok: false, reason: 'quota' | 'empty' | 'bad' }`, `level` = `high` (match ≥ 0.85) | `ok` (≥ 0.7) | `check` (below), `googleUrl(text, from, to)` (`https://translate.google.com/?sl=..&tl=..&text=..&op=translate`), `normalise(text)` (NFC, trim, collapse spaces) and `cacheKey`, `lookup(fetch, text, from, to)` (validates: non-empty, from ≠ to, ≤ 500 UTF-8 bytes; returns the parsed result), a small cache helper (capped, newest kept).
- `js/ui/screens/translate.js` (`LG.screens.translate.render`): the form, the result (translation, confidence note "check this" when `level === 'check'`, Listen button via `LG.speech` for Polish or English output only, "Open in Google Translate" link). Messages inline or via `app.banner`, never `alert`: quota used up (names the Google link), offline, text too long, same language.
- Language pair remembered in its own localStorage key `lg.translate` (last pair and a cache of recent lookups, capped at 200 entries), not in `lg.state`, so no state migration. Default pair Polish → Turkish.
- Home gets a tile, opening even with no file loaded (like `verbs` in `app.go`).
- Spec, plan and README updated; `index.html` and `tests/manifest.js` list the new core file in the same order; its test file goes into `manifest.tests`. Commits carry no AI attribution (lg plans).

## Left to the builder
Exact Home tile position and wording, CSS details (neutral palette, dark mode via tokens), whether the Listen button needs a voice check beyond what `LG.speech.button` does.
