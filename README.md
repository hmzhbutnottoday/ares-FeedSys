# Ares feed system builder

A browser tool for planning a liquid rocket feed system. Its main page is a component board: you place parts (tanks, regulators, valves, adapters, orifices, reliefs), wire their ports together, and the app flags fitting, material, pressure and seal problems on each connection. A cold-flow mode estimates gas and liquid pressure drops along the wired path. A separate page does a steady pressure budget for a single line.

There are no dependencies. Everything is plain TypeScript and HTML that Node strips and inlines into single-file pages.

## Layout

| Path | What it is |
| --- | --- |
| `src/physics.ts` | Fluids, pressure drop, orifice and venturi equations (SI units) |
| `src/compat.ts` | Part and port model, connection compatibility checks, red flags |
| `src/coldflow.ts` | Cold-flow mode: gas Cv, choked orifice, N2 demand, liquid legs |
| `web/board.html` | Component board page template |
| `web/template.html` | Pressure budget page template |
| `build.mjs` | Inlines the `src/` modules into the templates and writes `dist/` |
| `seed/` | Seed board for the N2O/ethanol cold-flow build (`make-seed.mjs` writes `my-build.json`) |
| `test/` | `node:test` tests for each module |

## Requirements

Node 22.18 or newer. Those versions run `.ts` files directly by stripping types, so there is no compiler or `npm install`.

## Build

```sh
npm run build        # or: node build.mjs
```

This writes `dist/board/index.html` and `dist/budget/index.html`. Each is a self-contained page you can open in a browser. `dist/` is not committed.

## Test

```sh
npm test             # or: node --test test/*.test.ts
```

## Seed data

```sh
node seed/make-seed.mjs > seed/my-build.json
```

Unknown values in the seed are left blank on purpose so the board flags them.
