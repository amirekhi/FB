# agent-tools

Used by agents (and humans doing maintenance) to keep this app in sync with `gradian-app`.
**Not needed to run the app.** Nothing in `src/` imports these files.

All scripts run from the repo root and assume `gradian-app` sits at `../../gradian-app/gradian-app`
(pass another path as the first argument where supported).

| File | Purpose |
| --- | --- |
| `extract-form-builder.mjs` | Copies the form-builder import closure from gradian-app; writes stand-ins for deny-listed modules (`npm run extract`). |
| `extract-report.json` | Output of the last extraction (copied files, stand-ins). |
| `copy-globals.mjs` | Copies gradian-app's `globals.css`, minus the intro-page import (`npm run extract:globals`). |
| `find-restorable-stubs.mjs` | Lists stand-ins whose original now only needs files/packages that exist here. `--safe --restore` copies those originals back. Don't pipe its output into `Select-Object -First` (PowerShell stops the script before it copies). |
| `patch-hook-stubs.mjs` | Gives hook / helper stand-ins return values shaped like the real ones so callers don't crash on `null`. Idempotent. |
| `align-deps-with-gradian-app.mjs` | Pins every shared dependency to gradian-app's locked version, copies its `overrides`, and seeds `package-lock.json` from gradian-app's. Run `npm install` afterwards. |
| `fetch-npm-tarball.mjs` | Fallback when `npm install` can't reach the registry but HTTPS can: downloads `name@version` tarballs into `node_modules`. |

## Re-sync order

1. `npm run extract`
2. `npm run extract:globals`
3. `node agent-tools/find-restorable-stubs.mjs --safe --restore`
4. `node agent-tools/patch-hook-stubs.mjs`
5. `node agent-tools/align-deps-with-gradian-app.mjs` then `npm install`
6. Stop `next dev`, delete `.next`, start again (Turbopack can cache "file in use" read errors after bulk copies).
