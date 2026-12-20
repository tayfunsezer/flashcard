# Listen in Verb forms (Look up tab): design

Date: 2026-12-20. Status: draft for approval. Nothing is built.

## Intent
The user wants to hear the verbs in Verb forms. For now: the first tab, "Look up a verb", only.

## What the user decided
- A small speaker icon next to the infinitive in the result.
- A small speaker icon next to each verb form in the forms tables: present (or future), past and imperative.

## My calls
- One icon per form, so the past table has one for the masculine and one for the feminine form.
- The compare view (2 to 5 verbs) gets the same icons: next to each verb heading and each form.
- "Your turn" gets no icons, because they would give away the answers.
- Each icon reads only the word shown, without the person (ja, ty…).
- The voice is always Polish (`pl`), not the loaded list's language: this page opens without a list.
  It uses the saved voice and speed from Settings. No Polish voice on the device: no icons.

## Non-goals
Other Verb forms tabs, "Play all", new settings.

## Approaches considered
- A. Icon beside every word (picked by the user): obvious what is tappable, slightly busier table.
- B. Tap the word itself, no icons: cleaner, but hidden.
- C. Infinitive only: smallest, but the endings cannot be heard.

## How
- `js/ui/speech.js`: a small icon button that speaks a given text in a given language, with an accessible name ("Listen: piszę").
- `js/ui/screens/verbs.js`: add it in the result heading, `formsBody`, `viewHeader` and `compareForms`.
- `css`: icon size that keeps the table usable at phone width, both themes.

## Verification
`node lg/tests/run-node.js` still passes. In the browser: single and compare views, all three tenses, both themes, phone width.
