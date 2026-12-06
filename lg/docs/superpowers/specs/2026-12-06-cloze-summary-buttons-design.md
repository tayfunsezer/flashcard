# Cloze summary: clearer button names and a heading (design)

Date: 2026-12-06. Status: approved by the user 2026-12-06. Size: a small change (copy and layout of one screen).

## Intent
After testing, the user found the buttons on the Cloze round summary confusing ("the button names after the cloze round ends is a bit confusing"). The cause: "Missed words only (N)" (gap drill) and "Practice the N words you missed" (full-sentence round) read almost the same, and "Play again" is not a retry of the misses. The user chose idea A (name each button by what you do) plus the heading from idea C.

## Scope
Summary screen of a Cloze round in Whole expression mode (`p.game === 'cloze'` and `settings.ask === 'whole'`), normal rounds and focus rounds. Other games and One-word Cloze keep their current labels (they are not confusing and README documents them).

## Design
Two groups of buttons, each with a small muted heading:
- **"Practice your misses"** (shown only when the group has a button): `Fix the missed words (N)` (the gap drill, was "Missed words only (N)"); `Retype the N sentences you missed` (full-sentence round, was "Practice the N words you missed"; with marks: `Retype N sentences: x missed, y marked`; only marks: `Retype the N sentences you marked`); `Review them as Flashcards` (was "Practice them as Flashcards").
- **"Next"**: `New round` (was "Play again"), `Play all marked (n)`, Back to picker / Back to Leitner boxes / Continue set where they exist, `Home`.
- Focus-round summary: its button reads `Fix the missed words again (N)` (was "Missed words again (N)"), under "Practice your misses"; "All missed words cleared." stays.
- The primary (accent) button is unchanged in meaning: the first button of the first group when present; otherwise the first of "Next". Exactly one primary.

`LG.play.practiceLabel(missedCount, markedCount, total, retype)` gets an optional 4th argument; when true it returns the "Retype ..." wording (singular/plural handled, unit-tested). Existing calls are unchanged.

## Non-goals
No behaviour change: same buttons, same actions, same practice-only rules. Home toggle "Missed words only (N)" keeps its name (it is a filter, not a summary action).
