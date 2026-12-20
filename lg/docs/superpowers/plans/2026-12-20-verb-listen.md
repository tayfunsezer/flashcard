# Listen in Verb forms Implementation Plan

**Goal:** Speaker icons next to the infinitive and each form on the "Look up a verb" tab.
**Spec:** ../specs/2026-12-20-verb-listen-design.md
**Execution:** inline (user: "go ahead and build it").

UI only, no new pure logic, so it is verified in the browser plus the existing tests.

## Task 1: icon button
- `js/ui/speech.js`: `LG.speech.icon(text, lang)` returns `button.say` (speaker SVG, `aria-label`/`title` "Listen: <text>").
  Click: `preventDefault` (it can sit inside a `<summary>`), then `speak(text, lang)`.
  Visibility: one shared voices listener toggles `html.voice-<lang>`; no listener per icon.
- `css`: `.say` hidden unless `html.voice-pl`; small, muted, accent on hover and focus.

## Task 2: place the icons (`js/ui/screens/verbs.js`)
- `say(text)` = `LG.speech.icon(text, 'pl')`.
- `bigVerb` (single result), `viewHeader` (compare), `formsBody` cells, `compareForms` cells. Not in practice tables.
- Update `lg/CLAUDE.md` speech.js line.

## Review focus
- Page opened with no list loaded: icons work, no error.
- Clicking the infinitive icon does not fold the result.
- Tense switch redraws keep the icons.
- Phone width: tables scroll inside `.vscroll`, page does not.
