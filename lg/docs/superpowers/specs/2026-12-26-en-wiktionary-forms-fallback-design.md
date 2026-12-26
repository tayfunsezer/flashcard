# Verb forms from English Wiktionary when Polish Wiktionary has none

Date: 2026-12-26. Status: approved in conversation. Size: a small change.

## Intent
Owner's words: "wjy we dont have conjugation of rozejść in sjp or wiktironary"; "cant we query en wiktionary via api then?"; "yep".

Verbs cannot show `rozejść się`: the converter drops it from the SJP data, and the Polish Wiktionary page has an
empty conjugation section. It is an everyday verb. English Wiktionary has the full table.
Success: typing `rozejść` or `rozejść się` and pressing Find shows future, past (13) and imperative.

## Approaches
1. **English Wiktionary fallback (chosen).** Covers any verb with an English table. Needs network the first time.
2. Generate the iść family in the app: offline, but only that family, with hand-written forms.
3. Keep these verbs in `tools/sjp_verbs.py`: offline SJP data, but the past forms need a hand-written link.

## Design
- One lookup, used by Look up and Drill: Polish Wiktionary `title`, then `title się`, then English Wiktionary
  `title` without się. Network or rate-limit errors stop the chain and are reported as today.
- English page: `action=parse&prop=text` (the wikitext holds only `{{pl-conj}}`), parsed as a string so it runs in
  the Node tests. No DOMParser.
- Polish section only; the first table whose infinitive cell equals the title.
- First tense block gives the 6 present/future forms; its heading gives the aspect (future = perfective). The later
  compound future is ignored.
- Past: 13 forms in `LG.morph` slot order. Imperative: ty, my, wy. Each cell keeps its first form; `-(e)m ...`
  alternatives and footnote numbers are dropped.
- Reflexive only when every verb meaning is marked "reflexive with się" (`pisać` marks only some).
- Any expected cell missing or unreadable: that tense is null. No forms are guessed.
- Same entry shape and cache as the Polish result; `source: 'en-wiktionary'`, link to the English page.
- The result says "from English Wiktionary".
- Find: when the typed text is neither local nor a known inflected form, the forms lookup now runs by itself
  instead of waiting for the Wiktionary button.

## Non-goals
Changing the SJP data; aspect partner from the English page; merging partial Polish and English tables; choosing
between two verbs spelt alike (`stać`: the first table, and `stać` is in the local data anyway).
