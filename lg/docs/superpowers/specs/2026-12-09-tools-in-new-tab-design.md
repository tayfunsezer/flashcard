# Translate and Verb forms open in a new browser tab (design)

Date: 2026-12-09. Status: requested by the user 2026-12-09 (clear request, so the design is the request). Size: a small change (two tiles, two links, one boot rule).

## Intent
The user said: "Can we make this translate button to open it on a new tab so that my current tab would stay as is? Also do the same for Verbs tab. I usually work on multiple tabs with those."

## Design
- The Home tiles **Translate** and **Verb forms**, and the same two links on the Load screen, become real links (`<a href="?screen=translate|verbs" target="_blank" rel="noopener">`). A plain click opens a new tab; the current tab stays on its screen. Because they are links, middle-click and Cmd/Ctrl-click work too. The relative `?screen=` URL keeps working at `/lg/`, `/lg/index.html` and from `file://`.
- `app.boot` accepts `?screen=verbs` and `?screen=translate` as standalone screens: they open directly, with or without a loaded word file (before, a missing file sent boot to the Load screen first). Other `?screen=` values behave as before.
- Back in the new tab goes Home (or Load) in that tab, as before. Both tools keep their data in their own localStorage keys, so tabs do not clash; the game progress (`lg.state`) is only written when it changes, as with any two open tabs.

## Non-goals
No change to the tools themselves, to other tiles, or to how games open.
