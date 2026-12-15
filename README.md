# Ares feed system builder

A browser tool for planning a liquid rocket feed system. Its main page is a component board: you place parts (tanks, regulators, valves, adapters, orifices, reliefs), wire their ports together, and the app flags fitting, material, pressure and seal problems on each connection. A cold-flow mode estimates gas and liquid pressure drops along the wired path. A separate page does a steady pressure budget for a single line.

The board is a React app built on [React Flow](https://reactflow.dev) (`@xyflow/react` v12) and bundled by Vite into one self-contained HTML file. The engineering logic (`src/*.ts`) is plain TypeScript with no dependencies, tested with Node's built-in test runner.

## Layout

| Path | What it is |
| --- | --- |
| `src/physics.ts` | Fluids, pressure drop, orifice and venturi equations (SI units) |
| `src/compat.ts` | Part and port model, connection compatibility checks, red flags |
| `src/coldflow.ts` | Cold-flow mode: gas Cv, choked orifice, N2 demand, liquid legs (tubes included) |
| `src/system.ts` | System solver: static and flowing pressure at every part and tube from the wiring, tube ratings (Barlow), sensor and relief checks |
| `src/app/` | React board: `App.tsx` (canvas, state, undo, saving), `PartNode.tsx` (P&ID icon node with port handles), `icons.ts` (icon set and port placement), `TubeEdge.tsx` (right-angle tube line with flow arrow), `spec.ts` (Integrated spec sheet inputs per family and computed outputs), `Sheet.tsx` (hover card), `Panel.tsx` (flags, add, Integrated spec sheet, cold flow, file), `ai.ts` (spec lookup from a link) |
| `index.html`, `vite.config.ts` | Vite entry and config (single-file output in `dist/app/`) |
| `web/board.html` | Previous plain-JS board, kept until the React board replaces it everywhere |
| `web/template.html` | Pressure budget page template |
| `build.mjs` | Inlines the `src/` modules into the templates and writes `dist/` |
| `seed/` | Seed board for the N2O/ethanol cold-flow build (`make-seed.mjs` writes `my-build.json`) |
| `test/` | `node:test` tests for each module |

## Requirements

Node 22.18 or newer (the tests run `.ts` files directly by stripping types).

## Run and build

```sh
npm install
npm run dev          # local dev server with hot reload
npm run build        # dist/app/index.html, one self-contained page
npm run typecheck
npm run build:legacy # old plain-JS pages: dist/board/ and dist/budget/
```

`dist/` is not committed. The single-file build runs from any static host, or published as a claude.ai Artifact. On claude.ai the page saves the board to the account and can look up specs with AI; elsewhere it saves in the browser and the AI lookup is off.

## Test

```sh
npm test             # or: node --test test/*.test.ts
```

## Seed data

```sh
node seed/make-seed.mjs > seed/my-build.json
```

Unknown values in the seed are left blank on purpose so the board flags them.
