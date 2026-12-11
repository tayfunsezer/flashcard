# Verb drill: type single verb forms from memory until they stick (design)

Date: 2026-12-11. Status: approved by the user 2026-12-11. Size: a small project (one new core file, one new screen as a tab in Verb forms).

## Intent
The user said: "I need a game mode that would constantly force me to guess the correct version of a conjugation of a verb in present/future form past form, and imperative form. We have verb mode in the system, but that is just asking me things as whole, and it doesn't force me to be repetitive."
On the answer style: "I would want typing. I don't want to pick, because when I pick, it resembles an idea in my mind ... I have to call it from my memory."
On the verbs: "I would like to type the root verb myself. It shouldn't come from home filter. So I want to be able to independently study any verb I want."

## Findings
- Verb forms already builds present/future, past and imperative from `data/verbs.json`, with a Wiktionary lookup as fallback. Its "Your turn" fills a whole table and never repeats.
- Some common verbs are incomplete locally: `iść` is missing, `być` and `mieć` have no present. Those need Wiktionary (online once, then cached).

## Goals
- Type 1 to 5 infinitives, then answer one form at a time by typing.
- A form keeps coming back until it has been typed right twice.

## Non-goals
- No picking from options, no hints before answering.
- No verbs from the Home filters or the loaded word file; the app never chooses verbs.
- No compound future (`będę robić`): "future" means the one-word future of perfective verbs.
- No XP, Leitner boxes, streak or saved progress.

## Approaches considered
1. **Typing only (chosen).** Recall from memory. Slower, and hard on unknown verbs.
2. Pick the correct form. Fast, but only recognition: rejected by the user.
3. Pick first, then type. Rejected for the same reason: seeing a form gives the answer away.

## Design
**Where:** a fifth tab, "Drill", in Verb forms. It works with no word file loaded.

**Setup**
- A text box with Add. Accents optional, as in Look up; if several verbs match, choose one. Added verbs are chips with ×, up to 5.
- A verb that is not local, or lacks a tense locally, is completed from Wiktionary (same cache as Look up). Offline: the available forms are drilled and a line says what is missing.
- Checkboxes Present/Future, Past, Imperative (all on). The number of forms is shown before Start.
- The verb list and checkboxes are remembered (localStorage `lg.drill`).

**Forms (all of them for each verb):** present/future 6 persons; past 12 (ja, ty, on, ona, my, wy, oni, one, with masculine and feminine for ja, ty, my, wy; no neuter `ono`); imperative ty, my, wy. One verb with all tenses is 21 forms, so 42 right answers.

**A question:** `robić · past · ona` and an empty box. The present is labelled "present" or "future" when the aspect is known, else "present / future". Enter checks.
- Right: short confirmation, next question.
- Wrong, or a Polish letter missing: the correct form is shown; Enter continues. Its count goes back to zero and it returns after 3 other questions.
- A form is finished after 2 right answers, separated by at least 3 other questions (fewer only when not enough forms are left). No limit on repeats.
- Where two forms are valid, either is accepted. For reflexive verbs `się` is optional.
- Order is mixed across verbs and tenses. A progress line shows finished / total forms. Stop ends at any time.

**End:** the forms you missed, most missed first, and buttons "Drill the missed ones", "Same verbs again", "Change verbs".

**Code:** `js/core/drill.js` (pure: build the forms, queue and answer rules, injected `rand`) with `tests/drill.test.js`; `js/ui/screens/verbdrill.js`; the verb lookup + Wiktionary helper in `screens/verbs.js` is shared, not copied. README and `lg/CLAUDE.md` updated.

## Found while building
- Wiktionary's `być` page writes `jestem / -(e)m`, which the parser rejected, so Look up had no present for it either. Fixed in `wikt.js`; an entry cached without it is fetched again.
- Reflexive-only verbs (`bać się`) have their page under the title with `się`; the drill tries it.

## Left to the builder
Wording, spacing and CSS (neutral palette, dark mode via tokens).
