import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../src/compat.ts";

const port = (std: string, size: string, gender: C.Gender): C.Port => ({ id: "p", name: "p", std, size, gender });
const part = (o: Partial<C.Part> = {}): C.Part => ({ id: "x", name: "x", category: "Valve", tags: ["O2 clean"], material: "ss316", seal: "ptfe", pRating: 3000, tMin: -200, tMax: 100, service: "ox", ports: [], x: 0, y: 0, ...o });
const board = (o: Partial<C.Board> = {}): C.Board => ({ name: "b", ox: "n2o", fuel: "ethanol", press: "gn2", meop: 800, sf: 1.5, parts: [], links: [], ...o });
const lvl = (r: { flags: C.Flag[] }) => C.worst(r.flags);

test("matching NPT male/female is ok", () => {
  assert.equal(lvl(C.linkCheck(part(), port("npt", "1/4", "male"), part(), port("npt", "1/4", "female"), board())), "ok");
});
test("NPT into AN, size mismatch, same gender, 37 vs 45 are bad", () => {
  const b = board();
  assert.equal(lvl(C.linkCheck(part(), port("npt", "1/4", "male"), part(), port("an", "-4", "female"), b)), "bad");
  assert.equal(lvl(C.linkCheck(part(), port("npt", "1/4", "male"), part(), port("npt", "1/8", "female"), b)), "bad");
  assert.equal(lvl(C.linkCheck(part(), port("npt", "1/4", "male"), part(), port("npt", "1/4", "male"), b)), "bad");
  const r = C.linkCheck(part(), port("an", "-4", "male"), part(), port("sae45", "-4", "female"), b);
  assert.ok(r.flags[0].msg.includes("37°"));
});
test("compression tube end into compression port is ok, flared tube onto AN male is ok", () => {
  assert.equal(lvl(C.linkCheck(part(), port("comp", "1/4", "tube"), part(), port("comp", "1/4", "female"), board())), "ok");
  assert.equal(lvl(C.linkCheck(part(), port("an", "-4", "tube"), part(), port("an", "-4", "male"), board())), "ok");
});
test("oxidizer NPT procedure swaps in O2-clean tape", () => {
  const r = C.linkCheck(part(), port("npt", "1/4", "male"), part(), port("npt", "1/4", "female"), board());
  assert.ok(r.procedure.some((s) => s.includes("O2-clean PTFE")));
  assert.ok(!r.procedure.some((s) => s.startsWith("Wrap PTFE")));
});
test("part flags: pressure, LOX temp, seals, O2 clean tag", () => {
  const linked = new Set<string>();
  const f = (p: C.Part, b = board()) => C.partFlags(p, b, linked).map((x) => x.level + ":" + x.msg).join("\n");
  assert.match(f(part({ pRating: 500 })), /bad:Rated 500 psi, below MEOP/);
  assert.match(f(part({ pRating: 1000 })), /warn:Rated 1000 psi, below MEOP × 1.5/);
  assert.match(f(part({ tMin: -40 }), board({ ox: "lox" })), /bad:LOX at -183/);
  assert.match(f(part({ seal: "buna" })), /bad:Buna-N \(NBR\) seal/);
  assert.match(f(part({ tags: [] })), /O2 clean/);
  assert.match(f(part({ service: "fuel", seal: "epdm" }), board({ fuel: "rp1" })), /bad:EPDM/);
});
test("checkBoard wires it together", () => {
  const a = part({ id: "a", ports: [{ id: "o", name: "out", std: "npt", size: "1/4", gender: "male" }] });
  const b2 = part({ id: "b", ports: [{ id: "i", name: "in", std: "npt", size: "1/4", gender: "female" }, { id: "o", name: "out", std: "npt", size: "1/4", gender: "female" }] });
  const r = C.checkBoard(board({ parts: [a, b2], links: [{ id: "l", a: { part: "a", port: "o" }, b: { part: "b", port: "i" } }] }));
  assert.equal(C.worst(r.links.get("l")!.flags), "ok");
  assert.ok(r.parts.get("b")!.some((f) => f.msg.includes('"out" is open')));
  assert.ok(!r.parts.get("a")!.some((f) => f.msg.includes("is open")));
});
