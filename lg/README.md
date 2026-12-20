# Language Game

A small browser game for learning vocabulary from your own word list. It runs entirely in the browser: no server, no install, no account.

## Use it

1. Double-click `index.html` (Edge or Chrome; Firefox untested).
2. Load your word list (`.xlsx`, `.csv`, `.tsv`, tab-separated `.txt` or a `.json` quiz file). The built-in sample data is Polish with English translations.
3. Check which column is the language you are learning: column 1 by default, and you can switch to column 2 with the mapping control (a preview shows the result). Then choose the two languages. Your column choice is remembered for the next upload; the languages can be changed later in Settings.
4. Play Cloze, Multiple Choice, Pair Match, Flashcards or Aspect pairs, the Daily Word, or browse the Category Map.

### Flashcards and Leitner boxes

Flashcards show one side of a card; flip it (click, Space or Show answer) and say whether you knew it (1 = Didn't know, 2 = Knew it). They work with every item, words and sentences alike, and the direction toggle decides which side comes first.

**Memory hint.** Under the card, Flashcards shows your own hint for the word: press **+ Add hint**, type anything (for example "related to burza, storm"), **Save**. It is visible by default, before and after you flip, in both directions. **Edit** changes it, and **Remove** (or saving empty text) deletes it. A hint holds up to 500 characters, is saved in this browser with your progress (so it is in the progress backup and follows a word when you correct its row and refresh), and never changes your boxes or XP. Only Flashcards shows hints for now.

Every game shares one Leitner schedule: a right answer moves a card to the next box, a wrong answer sends it back to Box 0. Boxes 0–5 are due again after 0, 1, 3, 7, 14 and 30 days. The Leitner boxes screen (button on Home) shows how many cards sit in each box and how many are due today, using the Home filters. Study due cards runs a Flashcards round of every due card; click a box to study it with any game.

Rounds have no size limit: a Review round takes every word that matches your filters (due words first), a Revenge round the whole revenge pile, and a study set is walked in one go. Every round starts in a fresh random order, so you cannot learn the order by heart. Cloze and Pair Match work with every item, single words and sentences alike: a one-word item is blanked whole with the translation as the clue. Pair Match plays boards of up to six pairs, one after another, and needs only one item.

Aspect pairs: rows written as `verb (impf.) & verb (pf.)` (optionally followed by shared extras such as `pas` or `kogoś`) become a game on Home. You see one verb with its English meaning, and type its partner; after each answer the whole pair is shown. Pick the direction when you start: impf. → pf., pf. → impf., or Random (half each way, and the card shows no aspect label, so you must tell which aspect it is). A fourth start button, Random + guess aspect, also asks which aspect your answer has: the dropdown "My answer is…" next to the typing field is about the partner verb you type (not the verb on the card). A right partner with the wrong aspect counts as Almost, and the reveal says which aspect the answer was. Missing accents count as Almost, typing the extras after the verb is fine, and a missed pair comes back later in the round. It is practice only: XP, combo and streak count, but the Leitner boxes do not move. ☆ marking works, Home filters apply, and the tile is greyed out when the file has no verb pairs; it is not available in Revenge pile or Study set mode. A Refresh during an Aspect round asks to end the round, like the Daily Word.

Voice and listening: Settings has a Voice card for the language you are learning. "Automatic" uses the best voice on your device (Premium, then Enhanced, then standard voices, and online voices such as Google polski last); pick another one from the list and press Test voice to hear it (it reads the first sentence of your file). The Speed slider sets how fast it speaks, from 0.5× to 1.5× (it starts at 0.85×), and saying the sample after you let go of the slider lets you hear the new speed. The choice is remembered for that language. After you answer, a Listen button in Cloze, Flashcards and Aspect pairs reads the answer aloud, and in Pair Match tapping a tile in the language you are learning reads it (the Audio button on the Pair Match screen opens "Read tiles aloud", the voice, and the speed over the board, with the timer paused; they are the same saved settings as in Settings). Nothing is ever spoken automatically. Only the language you are learning is spoken. Better macOS voices are free: System Settings, Accessibility, Spoken Content, System Voice, Manage Voices, then restart the browser so it sees them.

Marking words: after an answer in Cloze, click words in the answer sentence to mark them; the item then blanks those words every time. The round summary offers to practise the words you missed plus the ones you marked in that round. The Marked words mode on Home plays every marked item (under your filters) in any game, and ☆/★ marks or unmarks an item. ✕ on the pin row clears its pinned words only.

Pinning words from Flashcards: right-click (or long-press on a touch screen) a word of the sentence on the Flashcards card and choose Pin for Cloze. Drag across several words first to pin them as one group. The words show a dotted underline, and the sentence is starred. Choosing it again on a pinned word unpins it. Pinned words are the same pins you make in Cloze. On Home, the Pinned words mode plays Cloze on only the sentences that have pins (it follows the Home filters, blanks just the pinned words even when Ask for is Whole expression, and counts nothing: no boxes, XP or streak). The Flashcards round summary has a Drill pinned words button too. Pins stay until you clear them: Manage pinned (on Home in Pinned words mode) lists every pinned sentence, with Clear selected and Clear all. Clearing keeps the star.

Filters (below the games on Home) limit Review, Marked words and the Leitner screen by date range and category. Active filters show as chips under the Filters heading even when the panel is closed: ✕ on a chip removes just that filter, each date field has its own Clear, and Reset all clears every filter at once. Picking a Date from while Date to is empty fills Date to with the same day, so its calendar opens on that month and year; changing Date from again moves Date to along with it. The category list follows the date range: set a From and/or To date and it shows only the categories that have words in that range (counts are for that range; a word in several categories counts under each). A category you already ticked stays, shown as (0), until you untick it. The dates never depend on the categories. The filters are remembered in this browser, through reloads and closing the page, until you load a new word list (↻ Refresh file keeps them).

Words you miss come back at the end of the round until you get them right (only your first answer moves the word between boxes). After a round you can practise just the words you missed, in the same game or as Flashcards.

In Flashcards and Multiple Choice you can move around without answering: Back and Skip (also the left and right arrow keys) step through the words you have seen, a skipped word comes back later in the round, and ☆ Mark works on any of them. Going back to a word you already answered lets you answer it again; the new answer replaces the old one, so the Leitner box ends up as if you had answered only once, with your latest answer (re-answers give no extra XP).

### Ask for, stars and refreshing the file

The direction toggle on Home applies to Cloze too: Source → Target shows the translation and you type the learned language; Target → Source shows the learned-language sentence in full and you type the missing translation word (or the whole translation). Your answer has to match the word in your file. Pinned words and Missed words only rounds always ask for the learned language, and a Target → Source round records neither.

Ask for (on Home) sets what Cloze and Multiple Choice quiz: One word blanks a single word of a sentence, Whole expression asks for the full item. When a Cloze answer is wrong, the "You typed" line marks only the words that are wrong (wavy underline), words that are right except for accents (dotted underline), and shows words you left out in ‹brackets›. When typing a Cloze answer, words in brackets are optional (`bać się` is right for `bać się (czegoś)`, and typing them is right too), and commas or symbols like `&` between words can be left out. Words in brackets are never picked as the blank unless you pin them. In Whole expression mode, Cloze remembers which words you missed in each sentence. Home then shows a "Cloze options" box (closed, with your current choices on its line; tap it to open) holding a toggle "Missed words only (N)" (always shown in this mode, off until you switch it on, and disabled with "No missed words yet" at 0), and the round summary of a Whole expression Cloze round has a "Practice your misses" group with "Fix the missed words (N)", "Retype the N sentences you missed" (a normal Cloze round on those sentences) and "Review them as Flashcards", then a "Next" group ("New round", "Home" and so on). "Fix the missed words" starts a round that shows the sentence with the words you got right already filled in and one box per missed word, so you fix only those gaps instead of typing the whole sentence. It is practice only (no box moves, no XP, no streak). Words you now type right are forgotten, the others stay; the memory lasts until a new word file replaces the sentences. In a normal Whole expression round, a sentence you miss comes back later in the round ("Again") showing only the words you missed as boxes, with the right words filled in; Home's "Retry misses as:" switch (Missed words, the default, or Full sentence) chooses this for the round, and the choice is not saved. That repeat never removes a word from the memory, only a Missed words only round does. Star an item with ☆ in any game to keep it; the Marked words mode plays every starred item, Export marked saves them as a `.json` quiz file you can load again, Clear all marks removes every star, and Manage marked (in Marked words mode) opens a list where you tick several words and unmark just those, without playing a game.

Export a day (Home) turns every word of one date in the loaded file into a quiz `.json` file named `marked_words-<day>.json`: the question is the translation and the options are the language you are learning. Choose your repeated-words folder once (Chrome or Edge) and the file is written to `<month>-<year>/marked-words/` inside it, creating the month folder when needed; if that file already exists you pick Overwrite, Download a copy or Cancel. Without folder access the file is downloaded and the screen tells you where to put it.

After editing your word list, click ↻ Refresh file next to the file name on Home (or ↻ in a game header) to re-read it without going through the import again: your progress is kept and a banner shows how many items are new or gone. In Cloze, Multiple Choice, Flashcards and Pair Match the round keeps running where it was (the word on screen is redrawn only if you edited or deleted it; in Pair Match edited tiles change text in place, deleted pairs leave the board, and matches and the timer stay). A row you corrected, where either the translation or the learned text stayed the same, keeps its box and mark instead of counting as a new word; the Daily Word still ends the round. Edge and Chrome remember the file and only ask for permission to read it again; Safari and Firefox open the file picker, and you pick the same file. Picking a file with a different name starts a normal import. Notices at the top of the page (like this one) hide by themselves after 2.5 seconds; warnings, errors and the ones with a button stay until you dismiss them.

### Pick words (practice a hand-picked group)

Home → **Pick words** (bottom buttons) lists the words that pass your Home filter (with no filter: every word). Tick the ones you want, search to narrow the list, **Select all shown** / **Select none** act on the listed words only, **Clear** empties your picks. Then:

- **Export picked as JSON** saves them as a quiz `.json` (`picked-<name>-<date>.json`) that Load, and the flashcard app, read like a marked-words export.
- **Study these** starts Cloze, Multiple Choice, Pair Match or Flashcards on exactly those words (Multiple Choice needs at least 4). It is practice only: answers move no box, give no XP and do not touch your streak. The round summary offers Play again, practise the missed ones (also practice only), and Back to picker.

Picks are not marks (they never touch ☆) and are not saved: reloading the page forgets them. If you change the Home filter after picking, your picks stay, and the picker says how many are outside the current filter.

### Quick load

**Load new file** (Home) goes straight to the Load screen with no confirmation; the current list is replaced and progress is kept for words that are also in the new file. At the top of that screen:

- **Load my sheet** appears once you have downloaded a link before: one click downloads it again (the link is kept in this browser only). **Change link** next to it opens the link box below to paste a different one. With no saved link, only the link box and its Download button are shown.
- **Repeat words**: pick a date, choose **Marked words** or **Special attention**, press **Load**. The date is remembered (in this browser) as the last one you picked, so it is still there next time; switching between Marked words and Special attention never changes it. Only the very first time does it start at today. The game works out the file in your repeated-words folder, for example 30 October 2026 gives `october-2026/marked-words/marked_words-30.json` or `october-2026/special-attention/special-attention-30.json`. Hyphen or underscore is accepted in both folder and file names, and the first marked-words file of a month may have no number. If the computed file does not exist, an error says which day and month folder. Choose the top-level `to-be-repeated-words` folder once (Chrome or Edge only); this card remembers its own folder, separate from the one Export a day uses, and **Change folder** changes only this one. It reads your local copy, so `git pull` after you upload files on GitHub. `final-boss` files are not covered.

### Download from a link

On the Load screen you can paste a link to a published table (a `.tsv` or `.csv`, for example a Google Sheets "Publish to the web" link with `output=tsv`) and press Download. It then continues like a picked file: choose the column and languages, check the summary, Start. The link is remembered in this browser (local storage, never in the code or in the progress backup) and shows up in the box next time, so ↻ Refresh downloads the list again with no file picker, which is the easy way to update on a phone.

- The host must allow downloads from a web page. Google Sheets published links do; a sheet's normal `/edit` link does not work.
- Use the app from its web address. When `index.html` is opened as a local file, Google blocks the download and the app says so; pick the file instead.
- Clearing the site data in your browser forgets the link.

### Verb forms (Polish conjugation)

Home → **Verb forms** (or the **Verb forms** link on the Load screen, which works before you load any file) opens, in a new browser tab so your current tab stays as it is, a Polish verb helper with five tabs:

- **Look up a verb**: type an infinitive (accents and capitals are optional, so `pisac` finds `pisać`; `bać się` works too). You see the present, past and imperative forms with the base and the ending shown apart, the rule that fits the verb, and a badge: Regular, Regular + letter change, or Learn whole (the verbs a rule does not explain well). A small speaker icon next to the infinitive and next to each form reads that word aloud with your Polish voice and speed from Settings (the icons are hidden if the device has no Polish voice). At the top of the result, one Polish sentence shows the verb in real use, with English and Turkish, taken live from [Tatoeba](https://tatoeba.org) (CC BY 2.0 FR); **Another example** steps through up to eight. It needs a connection, rare verbs may have none, and only the verb's forms are sent. Under the forms you can practise: type the ending, the changed letters plus the ending, or the whole form. When a verb's past does not follow its pattern's rule (rosnąć → rósł, biegnąć → biegł), the page says so and shows the past whole. Similar verbs with the same pattern are listed below, and one click opens them.
  - **Several verbs at once.** Press **Add** (next to Find) to put a second verb next to the first, up to five. One chip per verb (tap × to remove it), one tense switch for all, and one table with a column per verb showing the whole forms side by side. The rule and the similar verbs are shown per verb, and **Your turn** has an input for every verb in one table with a single Check (it starts on "Type the whole form"). A verb that has no form for the chosen tense shows "—". Clicking a similar verb adds it when two or more verbs are shown, and replaces the verb when only one is. Nothing is added by itself, so aspect partners are your choice. The verbs you compare are not saved.
- **Drill**: learn forms by heart. Type up to five infinitives yourself (nothing comes from your word file or the Home filters), tick Present / Future, Past and Imperative, and press Start. You get one form at a time (for example `robić · past · ona`) and type it. Each form must be typed right twice, with other questions in between. A miss, including a missing Polish letter, shows the answer, starts that form again from zero and brings it back after three other questions. **Show answer** counts as a miss. All forms are asked: 6 present or future, 12 past (masculine and feminine) and 3 imperative, so one verb is 21 forms. "Future" means the one-word future of perfective verbs, not `będę robić`. The end screen lists what you missed and can drill only those. Forms missing from the local data (for example `iść`, `być`) are taken from Wiktionary, so the first time needs a connection. Only your verb list and tense boxes are remembered.
- **Rules by ending**: the verb endings grouped into patterns, each with an example, a cheat sheet and how many verbs of the 26,000 or so in the data follow it (a verb counts as fitting the present only when Look up does not mark it Learn whole, and a percentage never reads 100 unless every verb fits).
- **Letter changes**: the base changes such as k → cz and w → j, with a short drill.
- **Past tense**: how the past tense is built from the infinitive, with a practice quiz.

Explanations are in English. The **Türkçe** button on a box shows the same explanation in Turkish (**Türkçe (gizle)** hides it again). Boxes start collapsed.

If a verb is not in the local data, press **Look it up on Wiktionary**: the app asks pl.wiktionary.org live, shows the forms it finds with a link to the page, and keeps the answer in this browser (local storage, up to about 200 verbs), so a verb you looked up once works again without the connection. Wiktionary needs the Polish letters (`iść`, not `isc`). Some pages (for example `kapać`) have no conjugation table; the app then says so instead of showing forms. The local verbs always work offline after one online visit. The forms table is read from `data/verbs.json`, which is loaded when you open Verb forms, so use the app from its web address: from a local `index.html` (`file://`) the browser blocks that file.

Data: Verb forms: SJP.PL, CC BY 4.0 (the hunspell dictionary at sjp.pl, turned into `data/verbs.json` by `tools/sjp_verbs.py`). Wiktionary entries come from pl.wiktionary.org live. Verb forms are practice only: no XP, no Leitner boxes, nothing is saved with your progress.

### Translate (Polish, English, Turkish)

Home → **Translate** (or the **Translate** link on the Load screen, which works before you load any file) opens in a new browser tab, so your current tab stays as it is, and translates a word or a short sentence in any direction between Polish, English and Turkish, so you do not have to switch to Google Translate. Type the text, pick **From** and **To** (the arrows button swaps them; choosing a language that is already in the other menu swaps the two), then press **Translate** or Enter (Shift+Enter starts a new line). The result shows a note on how sure the service is ("Check this: low confidence" for a weak match), a **Listen** button for Polish or English results when your device has a voice, and an **Open in Google Translate** link for several meanings, examples and pronunciation.

The translations come from MyMemory (api.mymemory.translated.net): free, no account or key, nothing about you is sent, only the text and the two languages. Limits: about 500 bytes per lookup (roughly 250 Polish letters) and a daily quota for anonymous use (a few thousand characters); when it runs out the screen says so and the Google link still works. It does not translate while you type, so the quota is spent only when you press Translate. Your last language pair and up to 200 recent lookups are kept in this browser (local storage key `lg.translate`, not in the progress backup), so a repeated lookup is instant and uses no quota. Translate is practice-only: no XP, boxes or marks. Quality is best for common words and short phrases.

### Copy text from a game
In Pair Match, Multiple Choice, Cloze and Flashcards, **right-click** (long-press on a phone) a word, tile, option or sentence: copy the word, the whole text, or the text with its translation (once both are on screen), or open it in Google Translate, Wiktionary or Claude. **Drag** across part of a sentence to copy only that part. **Cmd/Ctrl + C** with nothing selected copies the text under the mouse. Shift + right-click gives the browser's own menu.

### File format

Columns are read by position, the header row is ignored:

1. The language you are learning (default; switch to column 2 when you load a file)
2. Its translation
3. Date
4. Category (a line can belong to several categories: separate them with `|`, e.g. `Food|Travel`)

A `.json` quiz file is a list of entries like `{ "question": "it does not bother me", "options": ["...", "...", "...", "..."], "correctIndex": 1 }` (or an object with a single array property such as `{ "items": [...] }`). `question` is the translation and `options[correctIndex]` is the word or sentence you are learning. The file name (without extension) becomes the category, there is no date, and every entry is loaded. The other options are kept and used as the wrong answers in Multiple Choice (Learning to Translation); entries that are not valid are skipped and counted in the import summary.

Dates are written `DD-MM-YYYY`; `DD.MM.YYYY` and `DD/MM/YYYY` also work. CSV/TSV files saved by Excel in a legacy encoding (for example Turkish or Polish Windows code pages) are detected and decoded correctly; the import summary shows the encoding used.

## Offline / install as an app

Opened from its web address (GitHub Pages), the game works without internet after one online visit: `sw.js` keeps a copy of every file. On iPhone, open it in Safari → Share → **Add to Home Screen**; on desktop Chrome/Edge use the install icon in the address bar. When online it always loads the newest files; offline it uses the saved copy. The Home Screen app keeps its own progress, separate from Safari's, so move progress over with the backup below if needed. Downloading a word list from a link still needs internet. From `file://` nothing changes (no service worker there).

## Back up your progress

Progress is stored in the browser. On `file://` pages that storage can be cleared by the browser, so use Export progress on the Home screen regularly and keep the `.json` file. Import progress restores it.

## Tests

- Open `tests.html` in a browser, or
- run `node tests/run-node.js` if Node is installed (no packages needed).

UI checks (development only): `tests/dev/cdp.js` drives headless Edge for screenshots.

## Layout

`index.html` loads plain scripts sharing one `LG` namespace. `js/core/` holds the logic (import, scheduling, scoring, answer checking), `js/store/` the browser storage, `js/ui/` the app shell and screens, `css/app.css` the styles, `lib/` the bundled spreadsheet reader, and `tests/` the test suite.

**Ask Claude (file hand-off).** Home → Ask Claude writes a request file for the words of your Home filters (a whole date, a whole category) or for words you pick one by one, you give it to Claude (Claude Code, claude.ai, any assistant that can read and write files), and you load Claude's answer back. Use case 1, **case endings quiz**: Claude picks the word whose ending matters in each sentence and writes a multiple-choice quiz (4 forms, 1 correct) in the standard quiz file format; the app checks it and saves a cleaned quiz file you load like any quiz. Use case 2, **example sentences**: kept in the app and shown on the Flashcards answer side. No server, no key, no network, one documented file format per use case: `docs/ask-claude-format.md`.
