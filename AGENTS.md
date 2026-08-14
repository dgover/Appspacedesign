# AGENTS.md

## Cursor Cloud specific instructions

### What this repo is

This repo contains a single software product: a **Figma/FigJam widget** ("Appspace Design Skills Chart") that lives in `SkillChart/`. It uses the Figma Widget API (`figma.widget`), TypeScript (`.tsx`), and esbuild. There is **no server, API, or database** — widget state is stored in the FigJam document via `useSyncedState` / `useSyncedMap`. The repo root also has static Notion HTML exports (`Index.html`, `Product Design Ladder .../`) that are reference material only, with no build step.

### Working directory

All npm commands must run inside `SkillChart/` (that is where `package.json`, `tsconfig.json`, and the source live), not the repo root.

### Build / lint / test / run

There is no test suite and no dedicated lint script. Commands (run from `SkillChart/`):

- Build (bundle `code.tsx` -> `code.js`): `npm run build` (esbuild). This is the only defined npm script and is the real build; it is a one-shot bundler, not a dev server. For watch mode append `--watch` to the esbuild command.
- Type-check (acts as lint): `npx tsc --noEmit` — **run it with no file arguments** so it picks up `tsconfig.json`. Passing files explicitly (e.g. `tsc code.tsx`) bypasses the config and produces spurious JSX/`figma` errors; that is expected, not a real failure.

### Running / testing end-to-end (important caveat)

The widget only runs **inside the Figma desktop app** (import via `SkillChart/manifest.json`), which cannot run headlessly in this VM. There is no local web server or port. To verify the widget actually executes without Figma, stub the `figma.widget` runtime in Node (implement `h`, `Fragment`, the built-in components, `useSyncedState`, `useSyncedMap`, `usePropertyMenu`, and `register`), `require('./code.js')`, then call the registered component to render/exercise its tree. This is the practical way to prove the widget's render + interaction logic works in-VM.
