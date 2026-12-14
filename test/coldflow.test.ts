import { test } from "node:test";
import assert from "node:assert/strict";
import * as G from "../src/coldflow.ts";

const close = (a: number, b: number, rel = 0.05) => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${a} vs ${b}`);

test("gas Cv equation: hand-checked point and inverse", () => {
  // 22.67*0.2*1614.7*(1-2*21/(3*1614.7))*sqrt(21/(1614.7*0.967*530)) = 36.56 scfm
  close(G.gasFlowScfm(0.2, 1614.7, 1593.7), 36.56, 0.002);
  close(G.gasCvRequired(29.2, 1614.7, 1614.7 - 13.3), 0.2, 0.01);
  // choked cap: beyond dP/P1 = 0.5 flow stops rising
  close(G.gasFlowScfm(1, 1000, 100), G.gasFlowScfm(1, 1000, 500), 1e-9);
});
test("choked orifice: 0.047 in at 981 psia gives ~29 scfm", () => {
  close(G.chokedOrificeScfm(0.047, 981), 29.5, 0.03);
});
test("required pressurant scales with tank pressure", () => {
  const q = G.requiredGasScfm(1, 786, 966);
  close(q, (1 / 786) * 35.3147 * 60 * ((966 + 14.696) / 14.696), 1e-9);
});
const part = (o: any) => ({ tags: [], material: "ss316", seal: "none", pRating: 3000, tMin: null, tMax: null, ports: [], x: 0, y: 0, ...o });
test("liquid leg solves along the wired path and sizes the regulator", () => {
  const b: any = { name: "t", ox: "n2o", fuel: "ethanol", press: "gn2", meop: 1000, sf: 1.5, links: [], parts: [
    part({ id: "cyl", name: "N2", category: "Tank", service: "press", hyd: { P: 2640, Pmin: 1600 } }),
    part({ id: "r1", name: "R2", category: "Regulator", service: "press", hyd: { setP: 400, outMax: 600, Cv: 0.06, feeds: "fuel" } }),
    part({ id: "t", name: "Fuel tank", category: "Tank", service: "fuel" }),
    part({ id: "tube", name: "Tube", category: "Tube", service: "fuel", hyd: { id: 0.18, len: 3 } }),
    part({ id: "v", name: "Valve", category: "Valve", service: "fuel", hyd: { Cv: 1.2 } }),
    part({ id: "inj", name: "Inj", category: "Injector", service: "fuel", hyd: { n: 8, d: 0.04, Cd: 0.7 } }),
  ] };
  const ln = (a: string, c: string) => ({ id: a + c, a: { part: a, port: "x" }, b: { part: c, port: "y" } });
  b.links = [ln("t", "tube"), ln("tube", "v"), ln("v", "inj")];
  const r = G.coldFlow(b);
  const L = r.legs.fuel;
  assert.ok(L.ok, L.why);
  assert.ok(L.mdot! > 0.05 && L.mdot! < 2, String(L.mdot));
  assert.ok(L.perPsi! > 0.0005 && L.perPsi! < 0.003, String(L.perPsi)); // ~0.1%/psi at 400 psi
  const rf = r.flags.get("r1")!.map((f) => f.level + ":" + f.msg).join("\n");
  assert.match(rf, /ok:Set point is 67%/);
  assert.match(rf, /Cv 0.06 (≥|is below)/);
});
