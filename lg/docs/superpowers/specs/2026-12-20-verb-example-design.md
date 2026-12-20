# Example sentence in Verb forms (Look up tab): design

Date: 2026-12-20. Status: approved and built.

## Intent
"I want to see the verb used in a Polish sentence, and I want to see their translations in Turkish and English. Because sometimes seeing the verb itself do not give you the full meaning ... I don't need to be conjugated for every version. I'm okay with what is given from Tatoeba."

## What the user decided
- One Polish sentence showing the verb in real use, with its Turkish and English translations.
- Source: Tatoeba. No sentence per conjugated form.

## My calls
- Loaded after Find without another click.
- The sentence may use any form of the verb (czytam, czytał…), 4 to 12 words, so it says more than "Umiesz czytać?".
- "Another example" steps through the sentences already fetched (up to 8), then starts over.
- A speaker icon reads the Polish sentence.
- Compare view: each verb gets its own sentence.
- Both translations required; if there is none, one with English only; if still none, "No example sentence found."
- Offline or service error: a quiet line, the rest of the page is unaffected.
- A "Tatoeba, CC BY 2.0 FR" link to the sentence.
- Answers are kept in memory for the visit only.

## UI (described to the user and approved)
- A box with a thin accent bar, just below the clickable heading (not inside it, so tapping it never folds the result).
  In compare view: one box per verb, named, at the top of the box's body.
- Polish sentence first and largest, the verb form in the accent colour; EN and TR smaller, shown straight away.
- "Another example" on the left, the Tatoeba link on the right. "Looking for an example…" while loading.

## Non-goals
Your own sentences, machine translation, sentences on other tabs, saving sentences.

## Approaches considered
- A. Tatoeba (picked): Polish with contributor-written English and Turkish; needs a connection.
- B. Wiktionary examples: often good, but no translations.
- C. Wiktionary example plus machine translation: wider choice for some verbs, weaker Turkish, uses the daily translation limit.

## Known limits
- Rare verbs may have no sentence.
- Some forms are also other words (piła is also "a saw"), so an example can occasionally miss the verb.
- Some Turkish translations were made through another language and are looser.
- The API path is marked "unstable" by Tatoeba and could change.

## How
- `js/core/tatoeba.js` (pure, `fetch` injected, tested first): build the query from the verb's forms, parse the response into {id, pl, en, tr}, never reject.
  `GET https://api.tatoeba.org/unstable/sentences?lang=pol&sort=relevance&limit=8&word_count=4-12&q==czytać|=czytam|…&trans:1:lang=eng&trans:2:lang=tur&showtrans:lang=eng,tur`
- `js/ui/`: an example block next to `LG.meaning.block`, used by the single and compare headings. Only the verb's forms are sent.

## Verification
Core tests; in the browser: a common verb, a rare verb, offline, compare view, both themes, phone width.
