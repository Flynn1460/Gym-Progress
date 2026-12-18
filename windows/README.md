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
- `notes/client.js`: Notes UI and interactions (titles, bold, italic, underline, the format tray, and the `/wko-upload ** ... **` and `/wko-backups` commands that replaced the Upload tab). Commands are shaded dark teal in the editor, warnings under them dark yellow and problems dark red (live editor only, nothing is saved in the note). Sync uses the shared `/api/sync` API.
- `work/client.js`: Work Tracker UI and interactions, and the Work card on Home (its graph, totals and averages). Entries are one per day, stored as decimal hours. "Log entry" opens a table of days (yesterday first, Enter adds the day before, Finish saves them all) with hour and minute boxes. When both series are shown they share one graph scale. Sync uses the shared `/api/sync` API.
- `workout/index.html`: Workout page and workout tabs (Dashboard, Progress, Session). In a session, holding an exercise name opens a menu with Change name and Add note (the note shows in blue beside the name and is remembered per exercise in the browser).
- `workout/client.js`: Workout calendar, measurements, exercise renaming everywhere (hold a name in Progress, or double-click it), the "same exercise?" warning, and related client behavior.
- `workout/api.js`: Workout-specific data, backup, and session API dispatch.

For a window-specific change, include that window's folder and the shared root files above. Include `assets/` or `data/` only if the change depends on those files. Home is in `main.js`, not a window folder.
