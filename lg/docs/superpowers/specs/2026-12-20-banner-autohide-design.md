# Notices hide by themselves — design (2026-12-20)

## Intent
> "The top bar menu that shows the update results of a file [...] appears on many occasions. But it just doesn't go off. [...] Introduce a feature that would just hide that message box after 5 seconds or something."

## Design
- An `info` banner removes itself after 5 seconds. **Dismiss** still works.
- `warn` and `error` banners stay: they need reading time and some carry a button.
- "Pick the file again to refresh it." (`info`, with a Choose file button) stays: `banner(text, 'info', { sticky: true })`.
- The same text shown again while visible restarts the 5 seconds (still one banner).

## Approaches
One sensible way: a timer in `app.banner`, the single place banners are made.

## Verification
Browser check on a fresh origin (the in-repo runner has no DOM): info gone after 5 s; warn, error and sticky stay; a repeat restarts the timer.

## Revision (2026-12-20)
> "make it 2500 ms"

The wait is 2.5 seconds instead of 5.
