# Netlify Blobs storage

## Architecture

The local Node server uses the filesystem storage adapter rooted at the project directory. It continues reading and writing `data/` and the existing root-level sync files without contacting Netlify.

The production Netlify Function uses the site-wide Blobs store named `gym-progress-data` with strong consistency. Its keys preserve file paths, including `data/WKO_Consistent.xlsx`, `data/notes.json`, `data/todos.json`, and `data/backups/...`. The existing root-level sync files use `body.json` and `work.json` keys. Excel workbooks remain binary buffers. Archived exercises are under `data/archive/`, which must be moved or copied together with the main workbook. `system/workout-cache.json` is a rebuildable copy of the parsed rows.

Deploy previews and branch deploys use the separate `gym-progress-data-preview` store. They cannot write to the production store. The build publishes only the app shell and static assets; it does not copy local data files into the published directory. New deployments therefore do not replace stored production files.

## Netlify configuration

1. Link the repository to the intended Netlify site and deploy its production branch.
2. Set `LIFT_LOG_PASSWORD` in the Netlify site’s environment variables for the production deploy context. Use the same password as the existing application. Do not add a Blobs token: Netlify injects Blobs credentials into Functions.
3. Keep the site’s function runtime at Node.js 24 or newer. `netlify.toml` sets Node.js 24 and points Netlify to `netlify/functions`.
4. Do not copy `data/` into `dist/` or publish it as a static directory.

The app's `/api/*` routes are handled by `netlify/functions/api.mjs`. Requests for workout data, sync data, session drafts, backups, and restores require the existing password-based login. The login cookie is HTTP-only, secure, and same-site. The function stores session records, login rate-limit state, and trusted-device records server-side; no Blobs credential is sent to the browser.

## One-time migration

Run the migration from the project root using a production Netlify URL. Stop the local app and close the workbook in Excel first so local files do not change during the copy. The script reads the local `.env` password without printing it, or uses `LIFT_LOG_PASSWORD` from the process environment.

First do a dry run:

```powershell
npm.cmd run migrate:netlify -- --url https://YOUR-SITE.netlify.app --dry-run
```

Review the report. `would-upload` means the file is absent in production; `already-verified` means the remote file has the same size and SHA-256; `conflict` means production already has different contents and was not changed. The migration never overwrites an existing blob. If the report has conflicts, investigate those files before proceeding.

Then upload and verify:

```powershell
npm.cmd run migrate:netlify -- --url https://YOUR-SITE.netlify.app
```

The tool recursively uploads regular files from `data/` and also migrates the existing root-level `body.json` and `work.json` sync files when present. It verifies every upload by reading the stored bytes back and comparing size and SHA-256. It prints a per-file report. To save that report outside `data/`, add `--report migration-report.json`.

The process is resumable: rerun the same command after an interruption. Matching remote files are verified and skipped; different remote contents are reported as conflicts and left untouched. Files larger than 4 MiB are not uploaded because of the synchronous Function request limit.

Run the migration script before opening the production site in a browser or signing in there. Initial unauthenticated app requests and failed sign-ins can create a production `Access_Log.xlsx`, which would conflict with the local log being migrated. The script's successful sign-in and migration file checks are excluded from access logging; failed sign-ins remain logged. Normal app requests are logged after migration.

The migration does not delete or alter local files. It does not run during builds or deployments.

## Validation and cutover

After migration reports all files as uploaded or already verified:

1. Open the production site and sign in.
2. Confirm workout history loads, then check notes and tasks across a reload.
3. Save a draft session and confirm it resumes after reload.
4. Create a test workout entry and verify a new backup appears; test restore only with a backup you intend to restore.
5. Confirm an unauthenticated API request returns `401`.
6. Confirm the production store contains `data/` paths in Netlify’s Blobs UI.
7. Deploy a later change and verify the data remains.
8. Test a deploy preview separately; it uses `gym-progress-data-preview`, not the production store.

Only after these live checks pass should you stop tracking data files in Git. Review `git status` first, then use:

```powershell
git rm -r --cached data
```

Add `/data/` to `.gitignore` only at that point. The `--cached` option preserves local files. Do not commit or push this change until you have reviewed it.

## Local development

Install dependencies and run the local filesystem-backed server from the root:

```powershell
npm.cmd ci
npm.cmd start
```

Netlify Blobs is not used by the local server. Local changes remain in the local files and are independent of the production store.
