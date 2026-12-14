import { test } from "node:test";
import assert from "node:assert/strict";
import * as P from "../src/physics.ts";

const close = (a: number, b: number, rel = 0.02) =>
  assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${a} not within ${rel * 100}% of ${b}`);

test("Colebrook matches Moody chart points", () => {
  close(P.frictionFactor(1e5, 0), 0.0180, 0.02);       // smooth pipe
  close(P.frictionFactor(1e6, 1e-3), 0.0199, 0.02);    // rough
  close(P.frictionFactor(1000, 0), 0.064, 1e-9);       // laminar
});

test("orifice sizing round-trips through componentDrop", () => {
  const f = P.FLUIDS.water, mdot = 0.5, dp = 5e5, Cd = 0.7;
  const d = P.sizeOrificeDiameter(mdot, f, dp, Cd, 8);
  const back = P.componentDrop({ kind: "orifice", d, n: 8, Cd }, f, mdot).dp;
  close(back, dp, 1e-9);
});

test("valve Cv: water 1 gpm through Cv=1 gives 1 psi", () => {
  const f = { ...P.FLUIDS.water, rho: 999 };
  const dp = P.componentDrop({ kind: "valve", Cv: 1 }, f, P.GPM * 999).dp;
  close(dp, P.PSI, 1e-9);
});

test("chain analysis and solveMdot are inverses", () => {
  const f = P.FLUIDS.ethanol;
  const chain: P.Component[] = [
    { kind: "line", d: 0.0095, L: 2 },
    { kind: "fitting", d: 0.0095, K: 1.5, label: "elbows" },
    { kind: "valve", Cv: 3, label: "main valve" },
    { kind: "orifice", d: 0.001, n: 12, Cd: 0.7, label: "injector" },
  ];
  const pc = 2e6, mdot = 0.4;
  const { pUpstream, drops } = P.analyzeChain(chain, f, mdot, pc);
  assert.ok(pUpstream > pc);
  close(drops.reduce((s, d) => s + d.dp, 0), pUpstream - pc, 1e-9);
  close(P.solveMdot(chain, f, pUpstream, pc), mdot, 1e-6);
});

test("cavitating venturi holds mdot and flags unchoked", () => {
  const f = P.FLUIDS.water, mdot = 0.3, pUp = 4e6;
  const dt = P.sizeVenturiThroat(mdot, f, pUp);
  const ok = P.analyzeChain([{ kind: "venturi", dThroat: dt, Cd: 0.95 }], f, mdot, 2e6);
  close(ok.pUpstream, pUp, 1e-9);
  assert.equal(ok.drops[0].warnings.length, 0);
  const bad = P.analyzeChain([{ kind: "venturi", dThroat: dt, Cd: 0.95 }], f, mdot, 3.8e6);
  assert.ok(bad.drops[0].warnings[0].includes("unchoked"));
});

test("O/F split", () => {
  const s = P.splitMdot(1, 4);
  close(s.fuel, 0.2, 1e-12); close(s.ox, 0.8, 1e-12);
});

test("vapor margin flags N2O but not ethanol", () => {
  const chain: P.Component[] = [
    { kind: "line", d: 0.01, L: 1 },
    { kind: "orifice", d: 0.0015, n: 10, Cd: 0.7 },
  ];
  assert.ok(P.analyzeChain(chain, P.FLUIDS.ethanol, 0.2, 2e6).vaporMargin > 0);
  assert.ok(P.analyzeChain(chain, P.FLUIDS.n2o, 0.2, 2e6).vaporMargin < 0);
});
