# Cloze: keep "Show answer" apart from "Hint" — design

Date: 2026-12-01. Small change, same branch as the verb compare work (`feat/verb-compare`) at the user's request.

## Intent

The user said: "In cloze mode show hint button is very next to show answer so I often click show hint mistakenly".

In `js/ui/screens/cloze.js` the controls row is **Submit**, **Hint (n left)** and **Show answer** (a link-style button), all in one `.btn-row` with an 8px gap; on a phone the row can wrap and put them even closer.

## Goals / non-goals

- Goal: a deliberate distance between **Hint** and **Show answer**, so a tap meant for one cannot land on the other.
- Non-goals: no confirmation dialog on Show answer (it would slow every legitimate use); no change to what either button does, to labels, or to the Submit button.

## Approaches

- **A (chosen).** Push **Show answer** to the far right of the row (`margin-left: auto` on a new class `cloze-giveup`). Submit and Hint stay together on the left. When the row wraps, Show answer stays right-aligned.
- B. Swap the order so Hint is on the far side. Rejected: Hint is the frequent action and belongs next to Submit.
- C. A confirm on Show answer. Rejected above.

## Verification

Browser: open a Cloze round, check the row at desktop width and at about 500 px, in both themes: Show answer is at the right edge, apart from Hint, and still works. `css/app.css` stays CRLF.
