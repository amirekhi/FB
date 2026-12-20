# Gradian Form Builder

Standalone Next.js app extracted from `gradian-app`: schema designer, form renderer, and instance
list/detail pages, running against an in-app mock of the Genora API. `gradian-app` itself is not modified.

## Run

```powershell
npm install
npm run dev        # http://localhost:3000
```

The first visit to each route compiles for a few minutes in dev.

- Schema builder: `/builder/schemas` and `/builder/schemas/<schema-id>`
- Data: `/page/<schema-id>` (list + create) and `/page/<schema-id>/<data-id>` (detail)
- The sidebar lists schemas with "Show in Navigation" on (gradian-app's `SidebarNavigationDynamic`), plus a Schema Builder link.
- The role switcher (Schema Admin / Contributor / Viewer) is at the bottom of the sidebar.
- UI defaults to Persian (RTL), like gradian-app. Set `NEXT_PUBLIC_DEFAULT_LANGUAGE` to change it.

## Environment (`.env.local`, not committed)

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_DEMO_MODE=true` | Demo behaviour throughout `gradian-ui` |
| `NEXT_PUBLIC_SCHEMA_API_BASE=/api/schemas` | Schema API served by the mock |
| `NEXT_PUBLIC_ENCRYPTION_KEY` | Demo-only key for encrypted client storage. Generate your own; do not reuse a real key. |

`NEXT_PUBLIC_*` values are inlined at build time: restart `next dev` (or rebuild) after changing them.

## Mock data

- There is no database. `src/lib/mock-store.ts` serves the API from the seed files in `data/`
  (`all-schemas.json`, `all-data.json`, `all-data-relations.json`, copied from gradian-app).
- Writes (schema saves, record create/update/delete) persist to `data/.mock-state.json` (git-ignored).
- Reset to seeds: stop the server, delete `data/.mock-state.json`, start again.

## Stand-ins

Modules from other gradian-app areas (AI, analytics, process flow, chat, printout, auth guards, ...)
are replaced by files marked `AUTO-GENERATED stand-in` at their original paths, so shared
`gradian-ui` code stays byte-identical to gradian-app. Host-only stand-ins live in
`src/components/app-shell/` and `src/components/auth/HostSessionBootstrap.tsx`.

## Troubleshooting

- Endless reloads or "file in use" (os error 32) read errors after bulk file changes: stop the
  server, delete `.next`, start again.

## Maintenance

Re-sync and dependency tooling used by agents lives in [`agent-tools/`](agent-tools/README.md).
Dependency versions are pinned to gradian-app's lockfile.
