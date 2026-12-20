# Gradian Form Builder

Standalone Next.js app extracted from `gradian-app` — schema designer, form renderer, instance list/detail, with a mocked Genora BFF.

## Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000/builder/schemas](http://localhost:3000/builder/schemas).

## Notes

- Source `gradian-app` is not modified.
- Third apps (AI, analytics, layout, process-flow, chat, …) are path stand-ins.
- Seed data lives under `data/` (curated slice of schemas/instances).
- Role switcher in the header posts to `/api/auth/roles`.

## Re-extract

```bash
npm run extract
npm run extract:globals
```
