import { test } from "node:test";
import assert from "node:assert/strict";
import { solveSystem, systemFlags, barlow } from "../src/system.ts";

const close = (a: number, b: number, rel = 0.02) => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${a} vs ${b}`);
const part = (o: any) => ({ tags: [], material: "ss316", seal: "none", pRating: 3000, tMin: null, tMax: null, ports: [], x: 0, y: 0, ...o });
const ln = (a: string, c: string, tube?: any) => ({ id: a + "-" + c, a: { part: a, port: "x" }, b: { part: c, port: "y" }, tube });

function board() {
  const b: any = { name: "t", ox: "n2o", fuel: "ethanol", press: "gn2", meop: 1000, sf: 1.5, parts: [
    part({ id: "cyl", name: "N2", category: "Tank", service: "press", hyd: { P: 2640, Pmin: 1600 } }),
    part({ id: "r", name: "R2", category: "Regulator", service: "press", hyd: { setP: 400, lockup: 420, feeds: "fuel" } }),
    part({ id: "rv", name: "RV", category: "Relief / burst", service: "press", hyd: { setP: 2000 } }),
    part({ id: "t", name: "Fuel tank", category: "Tank", service: "fuel" }),
    part({ id: "v", name: "Valve", category: "Valve", service: "fuel", hyd: { Cv: 1.2 } }),
    part({ id: "pt", name: "PT", category: "Sensor", service: "fuel", hyd: { range: 300 } }),
    part({ id: "inj", name: "Inj", category: "Injector", service: "fuel", hyd: { n: 8, d: 0.04, Cd: 0.7 } }),
  ], links: [] };
  // written against the flow on purpose for one link: direction comes from the wiring
  b.links = [ln("cyl", "r"), ln("rv", "cyl"), ln("r", "t"), ln("t", "v", { od: 0.25, wall: 0.035, len: 3, material: "ss316" }), ln("v", "inj"), ln("v", "pt")];
  return b;
}

test("Barlow rating of 1/4 x 0.035 316 tube", () => close(barlow(20000, 0.035, 0.25), 5600, 1e-9));

test("static and flowing pressures follow the wiring", () => {
  const b = board(), R = solveSystem(b);
  assert.equal(R.parts.get("r")!.sIn, 2640);
  assert.equal(R.parts.get("r")!.sOut, 420); // lock-up when static
  assert.equal(R.parts.get("r")!.fOut, 400); // set point when flowing
  assert.equal(R.parts.get("rv")!.sIn, 2640);
  assert.equal(R.links.get("rv-cyl")!.up, "cyl");
  assert.equal(R.parts.get("t")!.sIn, 420);
  // the liquid leg pulls the valve inlet below tank pressure because of the tube
  const v = R.parts.get("v")!;
  assert.ok(v.fIn! < 400 && v.fIn! > 300, String(v.fIn));
  assert.ok(v.fOut! < v.fIn!);
  const tube = R.links.get("t-v")!;
  close(tube.fIn!, 400, 1e-6);
  assert.ok(tube.fOut! < tube.fIn! && tube.vFts! > 0);
  close(tube.rating!, 5600, 1e-9);
  assert.equal(tube.meop, 420);
  assert.match(tube.flags.map((f) => f.level).join(), /ok/);
});

test("system flags: over-ranged sensor and relief below static pressure", () => {
  const b = board();
  b.parts.find((p: any) => p.id === "rv").hyd.setP = 2500;
  const f = systemFlags(b, solveSystem(b));
  assert.match(f.get("rv")!.map((x) => x.level + x.msg).join(), /^bad/);
  assert.match(f.get("pt")!.map((x) => x.level + x.msg).join(), /^bad.*over-ranged/);
});

test("tube bends merge into one drop for that tube", () => {
  const b = board();
  b.links.find((l: any) => l.id === "t-v").tube.bends = 3;
  const L = solveSystem(b).cold.legs.fuel;
  assert.equal(L.drops!.filter((d) => d.id === "t-v").length, 1);
  assert.match(L.drops![0].label, /^Tube: /);
});
