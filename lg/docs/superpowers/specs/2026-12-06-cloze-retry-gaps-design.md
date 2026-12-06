# Cloze: missed sentences come back as the gap drill (design)

Date: 2026-12-06. Status: approved by the user 2026-12-06. Size: a small change on top of `2026-12-06-cloze-missed-words-design.md`.

## Intent
The user tried the missed-words feature and found that in Cloze mode "the again option ... still forces me to type entire sentences". Brainstormed ideas; the user chose A and B together:

- **A.** In a whole-expression round, a missed sentence's "Again" repeat shows the sentence with the right words filled in and a box only for the words missed in that answer (the focus drill's gap screen).
- **B.** A per-round choice on Home: **Retry misses as: Missed words / Full sentence**, default Missed words.

## Goals
- Whole-expression rounds (normal rounds only: review, revenge, marked, leitner, picked): the in-round repeat of a missed sentence uses the gap screen when the first answer produced missed words.
- Home switch "Retry misses as" visible when `settings.ask === 'whole'`; `ui.retry` is `'gaps'` (default) or `'whole'`, per round, not saved, passed to the Cloze screen as `params.retry`.
- Play again from the round summary keeps the round's choice.

## Non-goals / anti-goals
- No change to word mode, focus rounds (already gap drills), scoring, XP, Leitner boxes or the weak list rules.
- A repeat never clears `weak`: otherwise "Missed words only" rounds would be empty because every word is fixed seconds after the miss. Words leave `weak` only in a real focus round, as before.
- Repeats stay uncounted (only the first answer of a word counts, as `LG.round` already does).

## Decisions (my calls, shown to the user)
- Gaps come from the words missed in that first answer (kept in a per-round Map), not the whole `weak` list.
- Show answer (give up) as the first answer, or an answer with no missed words (e.g. only an extra word): the repeat stays a full sentence.
- A wrong repeat is re-queued by the existing `LG.round` rules (up to MAX_REPEATS).
- Refresh file: the per-round Map is remapped like the other per-round tallies; an edited sentence drops its entry (its repeat becomes a full sentence).

## Design
- `clozefocus.js` exposes `LG.screens.clozefocus.drill(opts)`: the gap screen (inputs, hints, special letters, per-gap feedback) as a reusable piece. The focus screen uses it unchanged in behaviour; Cloze uses it for repeats.
- `cloze.js` keeps `firstMiss: Map<id, string[]>` (set when a typed whole answer is not correct, from `LG.answer.missedWords`). In `prompt()`, for `whole && repeat && retry === 'gaps'`, gaps = `LG.words.weakBlanks(item.target, firstMiss.get(id), lang)`; if there are gaps, render the drill, else the normal prompt.
- `home.js`: `ui.retry`, a two-button switch beside the Ask / Missed-words controls; `start()` passes `retry` to Cloze rounds.
