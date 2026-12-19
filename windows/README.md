# App windows

The root `apps.js` loader starts the shared shell, the window clients, and then `main.js`. Keep that order: the clients share the existing browser runtime.

## Shared root files

- `server.js`: local server, authentication, shared APIs, and static-file routes.
- `apps.js`: loads the shell and window clients in order.
- `app-shell.js`: shared styles, window containers, and common client state.
- `main.js`: Home, navigation, shared sync, and common interactions.
- `netlify.toml`: static deploy copies for the same entry points and window files.
- `package.json` and `package-lock.json`: root npm manifest and lockfile. On Windows PowerShell, run `npm.cmd ci` to install and `npm.cmd start` to start the local app.
- `assets/` and `data/`: global assets (including `apple-touch-icon.png`, the home screen icon), workout data, and synced notes/tasks (`data/notes.json`, `data/todos.json`).

## Window folders

- `todo/client.js`: To-do UI and interactions. Sync uses the shared `/api/sync` API.
- `notes/client.js`: Notes UI and interactions (titles, bold, italic, underline, a vertical format tray, bullet and numbered lines, dividers, Alt-key shortcuts, and the `\div`, `\wko-upload ** ... **` and `\wko-backups` commands; the upload commands replaced the Upload tab). Typing `- ` at the start of a line makes a bullet and `1. ` a numbered line; Enter carries the list on. A command starts with a backslash: while it is being typed it is shaded dark teal, a valid one turns green, and Enter on a green command runs it (check mark, then the command disappears; `\div` becomes a divider). Text after a backslash that is not a command (like `\hello`) is ordinary text. The shading starts where the command starts and stops at the closing `**`; lines wholly inside a command are shaded across the line, warnings under it are dark yellow and problems dark red (live editor only, nothing is saved in the note). Alt shortcuts: Alt+N new note, Alt+A all notes, Alt+X delete, Alt+S search, Alt+T title, Alt+P normal text, Alt+M format menu, Alt+H home. Sync uses the shared `/api/sync` API.
- `work/client.js`: Work Tracker UI and interactions. Sync uses the shared `/api/sync` API.
- `workout/index.html`: Workout page and workout tabs (Dashboard, Progress, Session). In a session, holding an exercise name opens a menu with Change name and Add note (the note shows in blue beside the name and is remembered per exercise in the browser).
- `workout/client.js`: Workout calendar, measurements, exercise renaming everywhere (double-click a name in Progress, or use Change name in its menu), the "same exercise?" warning, the Absolute / Relative / Percentile buttons, and related client behavior.
- `workout/percentile.js`, `workout/percentile-model.js`, `workout/percentile-age.js`: percentile scoring in Progress (from the bench-press-percentile mini app). Right-click (or hold) an exercise name for Change name / Add percentile scoring / Add note. Percentile scoring takes a Strength Level link (`https://strengthlevel.com/strength-standards/<exercise>/kg`), checks it through `GET /api/standards` (in `workout/api.js`), and saves the standards in this browser (`liftlog.pct.v1`, together with the date of birth used for age). Once linked, a Percentile button joins Absolute and Relative (each on its own coloured axis), and hovering a point shows body weight, height, age and a small distribution graph. `percentile-model.js` is the mini app's `script.js` plus a fitted shift so standards that reach zero or below (assisted pull-ups, dips) work; `percentile-age.js` is its age data. A rename carries the link with it. Tests: `test/percentile.test.cjs`.
- `workout/api.js`: Workout-specific data, backup, and session API dispatch, plus `GET /api/standards` (fetches a Strength Level standards page for percentile scoring; only `https://strengthlevel.com/strength-standards/<exercise>/kg` is ever requested).

For a window-specific change, include that window's folder and the shared root files above. Include `assets/` or `data/` only if the change depends on those files. Home is in `main.js`, not a window folder.
