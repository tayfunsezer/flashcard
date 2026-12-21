# File format table on Load, aspect pairs in the sample — design (2026-12-22)

## Intent
> "there is a test mode, but that test mode actually doesn't cover aspect pairs. So if a brand new person opens this page, he doesn't know how to use aspect pair, he doesn't know our format."
>
> "fix that part, make it look like an Excel column, but nothing fancy. It could be an HTML table. We can emphasize that aspect pair format can be like this, and we support multiple filter by pipe"

## Design

### Load screen
The column sentence inside the drop area becomes a plain HTML table:

| A: Word you're learning | B: Translation | C: Date | D: Category |
|---|---|---|---|
| chleb | bread | 13-10-2026 | Food |
| kuchnia | kitchen | 20-10-2026 | Home\|Food |
| robić (impf.) & zrobić (pf.) | to do | 24-10-2026 | Verbs |

Under it:

- **Several categories:** separate them with `|`, like `Home|Food`.
- **Aspect pairs:** write `verb (impf.) & verb (pf.)` in the column you're learning.
- **Column order:** you can swap A and B on the next screen.
- **Header row:** optional. If you add one, give column C a heading such as `Date`.

The `.json` sentence stays below. The table scrolls sideways when the screen is too narrow.

### Sample data
Six verb pairs in a new `Verbs` category, so Aspect pairs is playable from "Try with sample data":
robić/zrobić, pisać/napisać, czytać/przeczytać, kupować/kupić, otwierać/otworzyć, pytać/zapytać (extras `o coś`).

### README
The File format and "built-in sample data" text mention the above.

## Non-goals
A downloadable template file, a separate help page, any change to how files are parsed.

## Approaches
- **Table on the Load screen** (picked): seen before a file is chosen.
- A note by the Aspect pairs tile on Home: seen only after loading something.
- A separate help page: one more page to keep up to date.

## Note
A sample already saved in a browser keeps its old rows until "Try with sample data" is pressed again.
