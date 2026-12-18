import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { recordEdits, setField, MERGE_MS } from "../src/history.ts";
import { runChecks } from "../src/app/model.ts";
import { partOutputs } from "../src/app/spec.ts";
import { gasCvRequired, PATM } from "../src/coldflow.ts";
import { gasCvCalc } from "../src/app/calc.ts";

const board = () => JSON.parse(readFileSync(new URL("../seed/feed-build-2026-12-16.json", import.meta.url), "utf8"));

test("edit history logs a value change and rolls it back", () => {
  const a = board(), b = structuredClone(a);
  const r1 = b.parts.find((p: any) => p.id === "r1");
  r1.hyd.setP = 990;
  recordEdits(a, b, 1000);
  assert.deepEqual(r1.hist, [{ t: 1000, f: "hyd.setP", from: 991, to: 990 }]);
  // typing more in the same field soon after updates the same entry
  const c = structuredClone(b); c.parts.find((p: any) => p.id === "r1").hyd.setP = 995;
  recordEdits(b, c, 1000 + MERGE_MS - 1);
  const h = c.parts.find((p: any) => p.id === "r1").hist;
  assert.equal(h.length, 1); assert.equal(h[0].to, 995); assert.equal(h[0].from, 991);
  // roll back
  const d = structuredClone(c), q = d.parts.find((p: any) => p.id === "r1");
  setField(q, h[0].f, h[0].from);
  recordEdits(c, d, 1000 + 2 * MERGE_MS);
  assert.equal(q.hyd.setP, 991);
  assert.equal(q.hist.length, 2);
});

test("edit history: positions are not logged, ports and tubes are", () => {
  const a = board(), b = structuredClone(a);
  b.parts[0].x += 50;
  b.parts[1].ports[1].size = "1/8";
  b.links[5].tube = { ...(b.links[5].tube ?? {}), len: 2 };
  recordEdits(a, b, 5);
  assert.equal(b.parts[0].hist, undefined);
  assert.equal(b.parts[1].hist[0].f, `port.${b.parts[1].ports[1].id}.size`);
  assert.ok(b.links[5].hist.some((e: any) => e.f === "tube.len"));
  setField(b.parts[1], b.parts[1].hist[0].f, "1/4");
  assert.equal(b.parts[1].ports[1].size, "1/4");
});

test("v2 board: wired, only the open R2 outlet adapter is red, both legs solve", () => {
  const B = board(), C = runChecks(B);
  const bad = [...C.parts.values(), ...[...C.links.values()].map((x) => x.flags)].flat().filter((f) => f.level === "bad");
  // R2 (Smith 30-150-580) has a 5/8-18 UNF outlet and no adapter picked yet: the user wants this flag kept until one is
  assert.deepEqual(bad.map((f) => f.msg), ["UNF straight thread does not mate with SAE 45° flare. Use an adapter between the two standards."]);
  assert.equal(B.parts.length, 100);
  assert.ok(C.cold!.legs.ox.ok && C.cold!.legs.fuel.ok);
});

test("hand calc: every calculated output row carries a calc, and drop calcs match the solver", () => {
  const B = board(), C = runChecks(B);
  let n = 0;
  for (const p of B.parts) for (const [k, v, c] of partOutputs(B, C.sys, p)) {
    if (v === "—" || k === "Usable pressure band" || k === "Velocity") continue;
    assert.ok(c, `${p.name}: ${k} has no hand calc`);
    if (k === "Pressure drop, flowing" && /ΔP = /.test(c!.result)) {
      const shown = parseFloat(v.replace(/,/g, "")), calc = parseFloat(c!.result.replace(/^.*= /, "").replace(/,/g, ""));
      assert.ok(Math.abs(shown - calc) <= 0.11, `${p.name}: row ${shown} vs calc ${calc}`);
    }
    n++;
  }
  assert.ok(n > 300);
});

test("hand calc: regulator Cv calc gives the same number as the check", () => {
  const c = gasCvCalc("x", 29.2, "entered", 1600, 966);
  assert.equal(c.result, `Cv = ${Number(gasCvRequired(29.2, 1600 + PATM, 966 + PATM).toPrecision(3))}`);
});
