# Load screen shows three ways to add words — design (2026-12-22)

## Intent
> "when someone enters this page for the first time, they don't seem to understand that there are 3 different ways to upload file."
>
> (on Repeat words) "based on button, it is obvious that file has to be loaded from disk, but still maybe we can have the communication clearer."

## Design
- Under the title: "Pick one of three ways." and **Try with sample data**.
- Three titled cards, in this order: **1 · From a file** (drop area; the format table in a closed box "How should the file look?"),
  **2 · From a link**, **3 · Repeat a past day** (closed box "What should the folder look like?").
- With a saved link, card 2 holds **Load my sheet** and **Change link**, which opens the link input.
  (Revised: it first sat above the cards. User: "the position or like place of the load my sheet button is a bit weird".)
- The folder box shows `to-be-repeated-words/`, the month folder and both file paths for the chosen date; the chosen type is highlighted.
  An empty date shows today's. It notes that files are `.json` quiz files and that Home → Export a day can create the marked-words ones.
- No change to how anything is loaded.

## Approaches
- **Three stacked cards** (picked): every way is visible.
- Three tabs: shorter, but hides two ways until clicked.

## Plan
1. Test, then `LG.dayexport.repoExample(date, type)` -> `[{ depth, name, picked }]`, built from `repoCandidates(...)[0]`.
2. `load.js`, `app.css`, `README.md`; browser check (desktop, 375px, light, dark, with and without a saved link).

## Revision: link note
> "the refresh icon is a bit confusing for the person who enters this web page for the first time"

The note names "Refresh file on the Home screen" instead of showing the ↻ icon.
