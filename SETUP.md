# Setup

Standalone form builder extracted from `gradian-app` (which is left untouched).
Designer, renderer, list/detail pages and submit run against an in-app mock of the Genora API.

## Run

```powershell
cd C:\Users\Ekhteraeia\GRADIAN_PROJECTS\gradian-form-builder
npm install        # or see "Offline install" below
npm run dev        # http://localhost:3000
```

- Schemas: `/builder/schemas` and `/builder/schemas/<schema-id>`
- Data: `/page/<schema-id>` (list + create form) and `/page/<schema-id>/<data-id>` (detail)
- Role switcher (Schema Admin / Contributor / Viewer) is in the header.

## Environment (`.env.local`)

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_DEMO_MODE=true` | Demo behaviour throughout `gradian-ui` |
| `NEXT_PUBLIC_SCHEMA_API_BASE=/api/schemas` | Schema API served by the mock |
| `NEXT_PUBLIC_ENCRYPTION_KEY` | Demo-only key for encrypted client storage. Generated for this app; do not reuse a real key. |

`NEXT_PUBLIC_*` values are inlined at build time: restart `next dev` (or rebuild) after changing them.

## Mock data

- Seeds live in `data/` (schemas + flat data rows).
- Writes (schema saves, create/update/delete records) persist to `data/.mock-state.json` (git-ignored).
- Reset to seeds: stop the server, delete `data/.mock-state.json`, start again.

## Offline install

If `npm install` cannot reach the registry but HTTPS to `registry.npmjs.org` works:

```powershell
node scripts/fetch-npm-tarball.mjs <name>@<version> [<name>@<version> ...]
```

Downloads each tarball and extracts it into `node_modules/<name>`.

## Stand-ins

Third-app modules (AI, analytics, layout extras, process-flow, chat, printout, ...) are replaced by
files marked `AUTO-GENERATED stand-in` at their original paths.

| Script | What it does |
| --- | --- |
| `node scripts/write-local-stubs.mjs` | Stubs for heavy packages that are not installed (echarts, recharts, ...) |
| `node scripts/find-restorable-stubs.mjs [--safe] [--restore]` | Lists stand-ins whose original only needs real files/packages; `--restore` copies the originals back. Do not pipe its output into `Select-Object -First` (PowerShell stops the script before it copies). |
| `node scripts/patch-hook-stubs.mjs` | Gives hook / helper stand-ins a return value shaped like the real one (process flow, bookmarks, feature flags off) so callers don't crash on `null` |

After restoring files while `next dev` is running, Turbopack can cache a "file in use" read error.
Stop the server, delete `.next`, start again.

## Re-copy from gradian-app

```powershell
npm run extract
npm run extract:globals
```

Then re-run `write-local-stubs`, `find-restorable-stubs --safe --restore` and `patch-hook-stubs`.
