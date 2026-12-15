// System solver: pressure at every part and tube from how the board is wired.
// Static = no flow, regulators at lock-up. Flowing = regulators at set point, liquid legs from the cold-flow solve.
// Board units: psig, inches, feet. General guidance only.
import { MAT, MATERIALS, BOARD_FLUIDS, fluidFor, type Board, type Part, type Link, type Flag, type Service } from "./compat.ts";
import { coldFlow, tubeId } from "./coldflow.ts";

/** Approximate allowable stress for tube rating (psi): tensile strength over about 3 to 4, room temperature. */
export const ALLOW: Record<string, number> = {
  ss316: 20000, ss304: 20000, ss303: 18700, al6061: 10500, brass: 8000, carbon: 15700, monel: 18700, inconel: 23300, copper: 6000,
  nylon: 470, // SAE J844 nylon air-brake tube: about 150 psig working for 1/4 x 0.040 at room temperature
};
/** Barlow's formula P = 2 S t / OD. */
export const barlow = (S: number, wall: number, od: number) => (od > 0 ? (2 * S * wall) / od : 0);
export const VMAX_FTS = 32.8; // about 10 m/s
/** Port names that mean an actuator or pilot connection, not the flow path. */
export const ACT = /actuat|pilot port|control port/i;

export interface PartP { sIn?: number; sOut?: number; fIn?: number; fOut?: number; leg?: "ox" | "fuel" }
export interface LinkP {
  up: string; down: string; side: Service;
  sP?: number; fIn?: number; fOut?: number; vFts?: number;
  id?: number; area?: number; vol?: number; rating?: number; meop?: number; flags: Flag[];
}
export interface SystemResult { parts: Map<string, PartP>; links: Map<string, LinkP>; cold: ReturnType<typeof coldFlow> }

const num = (p: Part, k: string): number | undefined => { const v = (p as any).hyd?.[k]; return typeof v === "number" && isFinite(v) ? v : undefined; };

/** Pressure out of a part given the pressure at its inlet. undefined = does not pass pressure on. */
function transfer(p: Part, pin: number, mode: "static" | "flow", pBack: number): number | undefined {
  switch (p.category) {
    case "Regulator": {
      const set = num(p, "setP"), lock = num(p, "lockup") ?? set;
      const v = mode === "static" ? lock : set;
      return v === undefined ? undefined : Math.min(pin, v);
    }
    case "Relief / burst": return undefined;
    case "Check valve": return Math.max(0, pin - (num(p, "crack") ?? 0));
    case "Injector": return pBack;
    default: return pin;
  }
}

/** Walk out from the pressure sources through the links. */
function propagate(b: Board, mode: "static" | "flow") {
  const pBack = (b as any).pBack ?? 0;
  const inP = new Map<string, number>(), outP = new Map<string, number>(), up = new Map<string, string>(), seen = new Set<string>();
  const adj = new Map<string, Link[]>();
  for (const l of b.links) for (const e of [l.a.part, l.b.part]) adj.set(e, [...(adj.get(e) ?? []), l]);
  // A valve's actuator port is its own pressure space: body pressure doesn't reach it, and actuation gas doesn't reach the body.
  const byId = new Map(b.parts.map((p) => [p.id, p]));
  const dom = (part: string, port: string) => (ACT.test(byId.get(part)?.ports.find((x) => x.id === port)?.name ?? "") ? "#act" : "");
  const walk = (seeds: Part[]) => {
    const q: string[] = [];
    for (const s of seeds) { const P = num(s, "P")!; seen.add(s.id); outP.set(s.id, P); inP.set(s.id, P); q.push(s.id); }
    while (q.length) {
      const uk = q.shift()!, u = uk.split("#")[0], ud = uk.slice(u.length), pu = outP.get(uk)!;
      for (const l of adj.get(u) ?? []) {
        if (up.has(l.id)) continue;
        const mine = l.a.part === u ? l.a : l.b, other = l.a.part === u ? l.b : l.a;
        if (dom(u, mine.port) !== ud) continue;
        const vk = other.part + dom(other.part, other.port);
        if (seen.has(vk)) continue;
        up.set(l.id, u); seen.add(vk); inP.set(vk, pu);
        const part = byId.get(other.part); if (!part) continue;
        const o = vk.endsWith("#act") ? pu : transfer(part, pu, mode, pBack);
        if (o !== undefined) { outP.set(vk, o); q.push(vk); }
      }
    }
  };
  // pressurant first; then any propellant tank that has its own pressure and wasn't reached (e.g. self-pressurized N2O)
  walk(b.parts.filter((p) => p.category === "Tank" && p.service === "press" && num(p, "P") !== undefined));
  walk(b.parts.filter((p) => p.category === "Tank" && p.service !== "press" && num(p, "P") !== undefined && !seen.has(p.id)));
  // a part only reached through its actuator port reports the actuation pressure
  for (const k of [...inP.keys()]) if (k.endsWith("#act")) { const id = k.slice(0, -4); if (!inP.has(id)) { inP.set(id, inP.get(k)!); outP.set(id, outP.get(k)!); } }
  return { inP, outP, up };
}

export function solveSystem(b: Board): SystemResult {
  const cold = coldFlow(b);
  const S = propagate(b, "static"), F = propagate(b, "flow");
  const parts = new Map<string, PartP>();
  for (const p of b.parts) parts.set(p.id, { sIn: S.inP.get(p.id), sOut: S.outP.get(p.id), fIn: F.inP.get(p.id), fOut: F.outP.get(p.id) });
  const tubeDrop = new Map<string, { pIn: number; pOut: number; vFts?: number }>();
  for (const k of ["ox", "fuel"] as const) {
    const L = cold.legs[k];
    if (!L.ok) continue;
    if (L.tank) { const t = parts.get(L.tank.id)!; t.fOut = L.pTank; t.leg = k; }
    for (const d of L.drops ?? []) {
      if (d.kind === "tube") tubeDrop.set(d.id, d);
      else { const q = parts.get(d.id); if (q) { q.fIn = d.pIn; q.fOut = d.pOut; q.leg = k; } }
    }
  }
  const byId = new Map(b.parts.map((p) => [p.id, p]));
  const links = new Map<string, LinkP>();
  for (const l of b.links) {
    const u = S.up.get(l.id) ?? F.up.get(l.id) ?? l.a.part, d = u === l.a.part ? l.b.part : l.a.part;
    const pu = byId.get(u), pd = byId.get(d);
    const side: Service = pu?.service && pu.service !== "none" ? pu.service : pd?.service ?? "none";
    const R: LinkP = { up: u, down: d, side, flags: [], sP: S.up.has(l.id) ? S.outP.get(u) : undefined };
    const td = tubeDrop.get(l.id);
    if (td) { R.fIn = td.pIn; R.fOut = td.pOut; R.vFts = td.vFts; }
    else if (F.up.has(l.id) || parts.get(u)?.leg) { const o = parts.get(u)?.fOut; R.fIn = o; R.fOut = o; }
    const t = l.tube;
    if (t) {
      const id = tubeId(l);
      if (id !== undefined && id > 0) { R.id = id; R.area = (Math.PI / 4) * id * id; if (t.len) R.vol = R.area * t.len * 12; }
      R.meop = R.sP ?? b.meopBy?.[side] ?? b.meop;
      if (!t.od || t.wall === undefined) R.flags.push({ level: "warn", msg: "Enter the tube OD and wall to rate it." });
      else if (id !== undefined && id <= 0) R.flags.push({ level: "bad", msg: "Wall is too thick for this OD." });
      else {
        const Sa = ALLOW[t.material ?? "ss316"] ?? 0;
        R.rating = barlow(Sa, t.wall, t.od);
        const need = R.meop * b.sf, mat = MATERIALS[t.material ?? "ss316"] ?? t.material;
        if (!Sa) R.flags.push({ level: "bad", msg: `${mat} tubing has no pressure rating here: use metal tube or a rated hose.` });
        else if (t.material === "nylon" && R.meop > 150) R.flags.push({ level: "bad", msg: `Nylon tube sees ${Math.round(R.meop)} psi: plastic air-brake tube is for about 150 psig and below. Use metal tube.` });
        else if (R.rating < R.meop) R.flags.push({ level: "bad", msg: `Tube rated about ${Math.round(R.rating)} psi (Barlow), below the ${Math.round(R.meop)} psi it sees.` });
        else if (R.rating < need) R.flags.push({ level: "warn", msg: `Tube rated about ${Math.round(R.rating)} psi (Barlow), below MEOP × ${b.sf} = ${Math.round(need)} psi.` });
        else R.flags.push({ level: "ok", msg: `Tube rated about ${Math.round(R.rating)} psi (Barlow, ${mat}), ${(R.rating / R.meop).toFixed(1)}× the ${Math.round(R.meop)} psi it sees.` });
      }
      if (!t.len) R.flags.push({ level: "warn", msg: "Enter the tube length to include it in the pressure drop." });
      const fid = fluidFor(b, side), m = fid ? MAT[fid]?.[t.material ?? "ss316"] : undefined;
      if (m) R.flags.push({ level: m[0], msg: `${MATERIALS[t.material ?? "ss316"]} tube: ${m[1]}` });
      if (R.vFts !== undefined && R.vFts > VMAX_FTS && BOARD_FLUIDS[fid ?? ""])
        R.flags.push({ level: "warn", msg: `Liquid moves at ${R.vFts.toFixed(0)} ft/s here (over about 33 ft/s): big friction losses and water hammer when a valve shuts. Go up a tube size.` });
    }
    links.set(l.id, R);
  }
  return { parts, links, cold };
}

/** Checks that need the pressures from the wiring. */
export function systemFlags(b: Board, R: SystemResult) {
  const out = new Map<string, Flag[]>();
  const add = (id: string, f: Flag) => out.set(id, [...(out.get(id) ?? []), f]);
  for (const p of b.parts) {
    const s = R.parts.get(p.id)!, pin = s.sIn;
    if (pin === undefined) continue;
    if (p.category === "Sensor") {
      const r = num(p, "range");
      if (r !== undefined) {
        if (r < pin) add(p.id, { level: "bad", msg: `Range ${r} psig is below the ${Math.round(pin)} psig it sees: it will be over-ranged.` });
        else if (r > 4 * pin) add(p.id, { level: "warn", msg: `Range ${r} psig is over 4× the ${Math.round(pin)} psig it reads: poor resolution.` });
        else add(p.id, { level: "ok", msg: `Range ${r} psig covers the ${Math.round(pin)} psig it reads.` });
      }
    }
    if (p.category === "Relief / burst") {
      const set = num(p, "setP");
      if (set !== undefined) {
        if (set <= pin) add(p.id, { level: "bad", msg: `Set at ${set} psig but sees ${Math.round(pin)} psig static: it will open during normal running.` });
        else if (set < pin * 1.1) add(p.id, { level: "warn", msg: `Set ${set} psig is within 10% of the ${Math.round(pin)} psig it sees: it may weep.` });
        else add(p.id, { level: "ok", msg: `Set ${set} psig, above the ${Math.round(pin)} psig static here.` });
      }
    }
    const proof = num(p, "proof");
    if (proof !== undefined) {
      const meop = Math.max(pin, s.sOut ?? 0);
      if (proof < 1.5 * meop) add(p.id, { level: "warn", msg: `Proof ${proof} psig is below 1.5 × ${Math.round(meop)} psig: proof test the system to 1.5 × MEOP.` });
    }
  }
  return out;
}
