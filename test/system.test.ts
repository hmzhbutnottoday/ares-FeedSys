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

import { linkCheck, sizeIn } from "../src/compat.ts";
import { coldFlow } from "../src/coldflow.ts";
test("tubing between two compression ports is a good joint; tube into an NPT port is not", () => {
  const P = (std: string, size: string, gender: any) => ({ id: "p", name: "Port", std, size, gender });
  const pa: any = part({ id: "a", name: "A", service: "press" }), pb: any = part({ id: "b", name: "B", service: "press" });
  const b: any = { ox: "n2o", fuel: "ethanol", press: "gn2", meop: 100, sf: 1.5, parts: [], links: [] };
  const t = { od: 0.25, wall: 0.035 };
  assert.equal(linkCheck(pa, P("comp", "1/4", "female"), pb, P("comp", "1/4", "female"), b, t).flags[0].level, "ok");
  assert.equal(linkCheck(pa, P("push", "1/4", "female"), pb, P("push", "1/4", "female"), b, t).flags[0].level, "ok");
  assert.equal(linkCheck(pa, P("comp", "1/4", "female"), pb, P("npt", "1/4", "female"), b, t).flags[0].level, "bad");
  assert.equal(linkCheck(pa, P("comp", "3/8", "female"), pb, P("comp", "1/4", "female"), b, t).flags[0].level, "bad");
  assert.equal(sizeIn("-4"), 0.25);
});
test("an orifice is checked against the regulator downstream of it only", () => {
  const b: any = { name: "t", ox: "n2o", fuel: "ethanol", press: "gn2", meop: 1000, sf: 1.5, parts: [
    part({ id: "cyl", name: "N2", category: "Tank", service: "press", hyd: { P: 2640, Pmin: 1600 } }),
    part({ id: "x", name: "Cross", category: "Fitting", service: "press" }),
    part({ id: "ro1", name: "RO-1", category: "Orifice", service: "press", hyd: { d: 0.04 } }),
    part({ id: "ro2", name: "RO-2", category: "Orifice", service: "press", hyd: { d: 0.016 } }),
    part({ id: "r1", name: "R1", category: "Regulator", service: "press", hyd: { setP: 966, need: 29.2, feeds: "ox" } }),
    part({ id: "r2", name: "R2", category: "Regulator", service: "press", hyd: { setP: 112, need: 1, feeds: "fuel" } }),
  ], links: [ln("cyl", "x"), ln("x", "ro1"), ln("x", "ro2"), ln("ro1", "r1"), ln("ro2", "r2")] };
  const f = coldFlow(b).flags;
  assert.doesNotMatch(f.get("ro2")!.map((x) => x.level).join(), /bad/);
  assert.doesNotMatch(f.get("ro1")!.map((x) => x.level).join(), /bad/);
});

test("valve body pressure does not reach the actuator port", () => {
  const b: any = { name: "t", ox: "n2o", fuel: "ethanol", press: "gn2", meop: 1000, sf: 1.5, parts: [
    part({ id: "cyl", name: "N2", category: "Tank", service: "press", hyd: { P: 2000 }, ports: [{ id: "o", name: "Out" }] }),
    part({ id: "r", name: "R", category: "Regulator", service: "press", hyd: { setP: 900 }, ports: [{ id: "i", name: "In" }, { id: "o", name: "Out" }] }),
    part({ id: "v", name: "V", category: "Valve", service: "press", ports: [{ id: "i", name: "Inlet" }, { id: "o", name: "Outlet" }, { id: "act", name: "Actuator port" }] }),
    part({ id: "pc", name: "Push", category: "Adapter", service: "press", ports: [{ id: "t", name: "Thread" }] }),
  ], links: [
    { id: "1", a: { part: "cyl", port: "o" }, b: { part: "r", port: "i" } },
    { id: "2", a: { part: "r", port: "o" }, b: { part: "v", port: "i" } },
    { id: "3", a: { part: "v", port: "act" }, b: { part: "pc", port: "t" } },
  ] };
  const R = solveSystem(b);
  assert.equal(R.parts.get("v")!.sIn, 900);
  assert.equal(R.parts.get("pc")!.sIn, undefined);
});
