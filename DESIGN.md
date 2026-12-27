# Design rules

Read this before adding or changing anything. New features should look, move and behave like what is already there. If a rule changes, update this file in the same change.

## Ground rules

- Plain JavaScript, HTML and CSS. No frameworks or libraries.
- No comments in code.
- Keep each file's existing line endings (most are CRLF).
- Deliver the whole project, untouched files included.
- Every feature works on both phone and desktop.
- British English, short plain labels, sentence case.

## Structure

- `apps.js` loads `app-shell.js`, the window clients, then `main.js`. They share globals, so keep that order.
- `app-shell.js`: shared styles, Alt commands, settings, version label, rolling numbers, desktop scaling.
- `main.js`: Home, routing (`location.hash`, `body[data-app]`), sync, shared motion.
- `windows/<app>/`: one folder per window. `windows/README.md` has the detail.
- The workout page is `index.html` (markup), `styles.css` and plain scripts loaded in this order: `core.js`, `dashboard.js`, `progress.js`, `data.js`, `session.js`, `tabs.js`. They share one scope, so anything run at load time must already be declared. A new file also goes in `server.js` and `netlify.toml`.
- Home is a set of `.pane` cards (Workout, Today's tasks, Notes, Work). Each opens its window.
- The back arrow is pinned top left above everything. In the workout app it goes to Home, never to the previous tab.
- A day opened from the gym calendar has its own "Calendar" button back to the months, as the back arrow is hidden there.

## To-do and projects

- The to-do window is two panes: To-do, then Projects. Side by side on desktop, stacked on phones.
- Projects live in the to-do records with `pj:1`, so they sync with no server change. An older one-off task with subtasks counts as a project.
- Projects have a description and subtasks, and never repeat. To-dos repeat and have neither. A repeating task that already had subtasks can still tick and remove them, but not add more.
- Subtasks are a name and a tick, with no date of their own. There are no checklists: old checklist items are folded into subtasks (`fold()`).
- A project's date is always a deadline and it always goes overdue, so it has no Deadline or Overdue toggle. Its Upcoming view lists projects due later.
- A to-do's Overdue toggle (`carry`) is on by default. Off, it shows as missed after its date.
- Old to-do notes stay in the data and are not shown. A project made from such a task uses them as its description.
- Repeat days show only for Daily, Every weekday and Weekly. Daily starts with every day, and `rep.on` holds the days if some are off. One day left makes it Weekly. Weekly starts on Monday and has exactly one day, so picking another replaces it. An older weekly task with several days opens as Daily on those days.
- Days of the week run Monday to Sunday.
- Repeats have no interval and no end date.
- Monthly has a day of month box (default 1). Yearly has mm / dd boxes (default 01 / 01). The due date is kept on the next matching date, and a day past the end of a month uses its last day.
- Home's tasks card splits into Today's tasks and Projects only while a project is open.

## Colour

| Use | Value |
| --- | --- |
| Page background | `--bg` #0c1812 with soft purple glows |
| Surfaces | gradient `--t1` #173426 to `--t2` #10241a, 1px #ffffff14 border |
| Text, muted text | `--ink` #f3f6f2, `--mute` #91a997 |
| Positive, selected | `--mint` #58e0b0 |
| Links and focus | `--sky` #66cdb1 |
| Primary button | `--amber` #cde58a |
| Negative | `--coral` #e98e73 |
| Extra accent | `--lilac` #92d3af |
| Graphs: absolute, relative, percentile | #a3d96b, #5aa9ff, #d96cf2 |

Use the variables, not new hex values. Grey (`--mute`) text for a session name means "not today".

## Type

- `"SF Pro Display","Inter","Segoe UI",system-ui`, 15px body.
- Big figures use `.big` (bold, tight tracking, tabular figures) with a small muted unit in `<small>`.
- Secondary text uses `.sub` (13px muted). Alternatives and hints that are optional are italic.
- Inputs are at least 16px so iOS does not zoom.

## Components

Reuse these before making a new one.

- Card: `.pane` on Home and in windows, `.tile` on the dashboard (28px radius, 22px on phones).
- Buttons: `.btn` (main), `.btn.alt` (secondary), `.btn.good` (save or confirm), `.lk` (text link). Touch targets are about 44px or more.
- Fields: `.fi` (12px radius, mint focus ring).
- One of several: pill buttons in `.range` or `.chips`.
- On or off: the `.tg` pill toggle, never a bare checkbox for a setting.
- Choosing from a list: a button that opens a menu (`.pw-sel` with `.pw-menu`, or `.xmenu` for options). Opening it must not raise the keyboard. Free text is behind a "Custom" entry.
- Dialogs: `<dialog>` with a 24px radius. Settings closes on an outside tap and keeps changes.
- Session editing: the `#sheet` bottom sheet (centred on desktop).
- Messages: `toast()`, `.note`, `success()`, `confetti()` only for finishing something.

## Layout

- Phone: up to 800px. Extra tight: up to 380px. Phone on its side: `orientation:landscape` and `max-height:520px`.
- Respect `env(safe-area-inset-*)` and keep content clear of the bottom nav and the session island (`#isle`).
- Charts redraw when their box changes size. Phones have no per-session dots. Tapping outside a chart closes its popup, and the popup stays small enough not to hide the chart.
- A single large number must stay on one line.

## Motion

Subtle and springy, never changing the visual identity.

- Timings: `--t-fast` .08s, `--t-mid` .14s, `--t-slow` .25s.
- Easing: `--e-out` cubic-bezier(.2,.8,.2,1) (also `MO_EASE`), `--e-spring` cubic-bezier(.3,1.4,.5,1).
- Screen entry: `rise()` (240ms, 12px up, 25ms stagger). Add a new window to `MO_VIEW`.
- Dashboard tiles enter only when scrolled into view (`tileShow()`): they glide in from their side of the grid, centre and full-width ones from below or above, 63ms apart. The glide replays after a tile has fully left the screen. Its numbers and fills (`tileFill()`) play once per visit, so put new ones there.
- The Percentile tab's panes enter and replay like dashboard tiles (`calcEnter()`), and `PCT.fill()` plays their bars, track, figures and curve once per visit.
- Graph lines fall with their points (`fallLines()`), starting at once with no delay. `fallLines()` moves the points itself, so each animated circle needs `data-l` set to the index of its line. Dots can be turned off per device (`liftlog.dots.v1`, never synced); give new dots the `sd` or `pd` class.
- Animate `transform`, `translate`, `scale` or `opacity`; avoid `backdrop-filter`, large blurs and animated `clip-path`.
- Never hold an animation back behind a fixed delay; only stagger. No blur filters in animations.
- Grow bars and fills with `transform` or `translate`, not `height`, `width` or `flex-basis`. Heat map squares pop by week column (`.hw`).
- Graph points drop into place left to right (`dropAt()` with the `.dt` or `.pd` class and `an`). On phones they fade once landed.
- Opening from a card or row grows from it (`grow()`).
- Menus pop from their corner (`mo-pop`). Add new menu classes to that rule.
- Press: scale to about .97. Desktop cards tilt slightly under the mouse.
- Errors `shake()`. Icon changes use `iconSwap()`.
- Use `anim()` for script animation. Everything stops for reduced motion (`R` and `prefers-reduced-motion`).
- Settings has four animation switches, saved per device and never synced (`liftlog.still.v1`): Rolling numbers, Graph draw-in, Card entrances, Glow and tilt. New heavy motion must check `motionOn('roll'|'graph'|'enter'|'glow')` or sit under the matching `body.still-*` class.

## Numbers

- Any number that changes rolls like an odometer (CSS keyframes, so no layout is forced per digit). Add its selector to `RULES` in `app-shell.js`; for inputs changed by buttons or sliders call `ODO.input(field, old)`.
- Never count a number up by rewriting its text each frame. It fights the odometer and shows the wrong decimals. (The dashboard's `count()` is replaced by the odometer in `main.js`.)
- The rep slider rolls more gently (`.rsn od-c::after`).
- Two decimal places everywhere it can have decimals, and all percentages (`toFixed(2)`, `fNum(n,2)`, `pcs()`, which adds the sign).
- Whole numbers: reps, counts, total weight lifted, consistency percentages, heaviest lift, average session weight.
- Durations are written like 1d 02h 03m.

## Dashboard values

- `dashHtml()` works out every widget once. The result is kept in `liftlog.dash.v1` (this device only) and reused until the workout data changes, a base machine weight changes, the day changes or the dashboard code changes. It is shown on opening, before the data has arrived.
- A new helper that `dashHtml()` depends on goes in the code list in `dashStamp()`. A new setting that it reads goes in the stamp too.
- Both consistency figures count from 2 Nov 2026 or three months before today, whichever is later.

## Data and sync

- Settings live in `localStorage` under `liftlog.*.v1` and sync as hidden `cfg-` records in notes.
- To sync a new one: add its key to `CFG_KEYS`, add it in `cfgLocal()`, apply it in `cfgApply()`.
- Show removal as a value such as 0 rather than deleting the key. A device on older code sends an empty value for settings it does not know.
- Things tied to an exercise name (link, note, machine weight) must move when the exercise is renamed.

## Archive

- An exercise not done for 183 days before the latest logged workout moves out of the main workbook on the next save or rename, and moves back when it is done again. Both live in `src/archive.cjs`.
- Each archive is a new file in `data/archive/` (workbook plus its values as JSON). The main workbook names the one that belongs to it in its keywords property, so one write switches both, and backups and restores stay matched.
- Never edit or delete archive files. Older backups still point to them.
- Archived rows are still sent to the app (marked with a sixth value), so totals, graphs and the calendar do not change.

## Opening the app

- The last workout data is kept in `liftlog.data.v1` on the device and shown at once, then refreshed. Nothing may wait for the server before the first screen.
- Anything that reads `rows` must cope with it not being there yet.

## Strength figures

- 1-rep max uses the Wathan formula, `e1rm()`.
- Use `e1x(name, weight, reps)` for anything shown as a 1-rep max: it adds the base machine weight, calculates, then takes it off.
- Sets, progress and saved data keep the weight that was entered.
- Percentiles use the entered weight only, without the machine.
- A percentile is compared with lifters, everyone, or both (`liftlog.pctmode.v1`, this device only, never synced). Show one with `PCT.label()` so all three work; both reads [lifters/general]th. Levels such as Novice always come from the lifter figure.
- General = 0.25 x lifter percentile + 0.75 x the normal curve at (lifter z-score + 1.35), in `general()` in `percentile-model.js`. It is an estimate: about 1 in 4 men lift weights, and a man who does not is taken to be about 65% as strong as the middle lifter.

## Shortcuts

`ALT_DEFS` in `app-shell.js`. Scope `all`, `notes`, or `away` (everywhere except Notes). A letter may be shared only between `notes` and `away`.
