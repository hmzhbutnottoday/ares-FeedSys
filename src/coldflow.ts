// Cold-flow mode: gas-side regulator/orifice sizing and liquid legs along the wired path.
// Board units: psig, inches, feet, scfm (70 F standard). Physics core is SI.
import { FLUIDS, solveMdot, analyzeChain, PSI, type Component } from "./physics.ts";
import { type Board, type Part, type Flag, type Link } from "./compat.ts";

export const PATM = 14.696;
export const N2_CONST = 22.67, GG_N2 = 0.967, T1_R = 530;

/** Gas flow through a Cv (ISA-style, as used in the build chat). P in psia, q in scfm. */
export function gasFlowScfm(Cv: number, P1: number, P2: number, Gg = GG_N2, T1 = T1_R) {
  const dP = Math.max(0, P1 - P2), x = Math.min(dP / P1, 0.5);
  return N2_CONST * Cv * P1 * (1 - (2 * x) / 3) * Math.sqrt(x / (Gg * T1));
}
export function gasCvRequired(q: number, P1: number, P2: number, Gg = GG_N2, T1 = T1_R) {
  const unit = gasFlowScfm(1, P1, P2, Gg, T1);
  return unit > 0 ? q / unit : Infinity;
}
/** Choked sharp-edge orifice, N2: q = 13.6 d^2 P1 (scfm, in, psia). */
export const chokedOrificeScfm = (d: number, P1: number, K = 13.6) => K * d * d * P1;
/** Pressurant needed to displace liquid at tank pressure (ideal gas, isothermal). */
export function requiredGasScfm(mdotKgS: number, rho: number, pTankPsig: number) {
  const ft3min = (mdotKgS / rho) * 35.3147 * 60;
  return ft3min * (pTankPsig + PATM) / PATM;
}

export const HYD: Record<string, [string, string][]> = {
  Tank: [["P", "Pressure now / full (psig)"], ["Pmin", "Lowest usable, swap (psig)"]],
  Regulator: [["setP", "Set, flowing (psig)"], ["lockup", "Lock-up (psig)"], ["outMax", "Outlet range top (psig)"], ["Cv", "Cv"], ["flow", "Rated flow (scfm)"], ["need", "Needed flow if legs unsolved (scfm)"]],
  Orifice: [["d", "Bore (in)"]],
  "Relief / burst": [["setP", "Set pressure (psig)"], ["cap", "Relief capacity (scfm)"]],
  Valve: [["Cv", "Cv"]], "Check valve": [["Cv", "Cv"]], Filter: [["Cv", "Cv"]], "Quick disconnect": [["Cv", "Cv"]],
  Tube: [["id", "Inner diameter (in)"], ["len", "Length (ft)"]], Hose: [["id", "Inner diameter (in)"], ["len", "Length (ft)"]],
  Fitting: [["K", "K factor"]], Adapter: [["K", "K factor"]],
  Venturi: [["d", "Throat (in)"], ["Cd", "Cd"]],
  Injector: [["n", "Holes"], ["d", "Hole diameter (in)"], ["Cd", "Cd"]],
};
const h = (p: Part, k: string): number | undefined => { const v = (p as any).hyd?.[k]; return typeof v === "number" && isFinite(v) ? v : undefined; };

/** Shortest chain of parts between two parts, through links, with the link used for each step. */
export function route(b: Board, from: string, to: string): { parts: Part[]; links: Link[] } | null {
  const adj = new Map<string, [string, Link][]>();
  for (const l of b.links) {
    adj.set(l.a.part, [...(adj.get(l.a.part) ?? []), [l.b.part, l]]);
    adj.set(l.b.part, [...(adj.get(l.b.part) ?? []), [l.a.part, l]]);
  }
  const prev = new Map<string, [string, Link | null]>([[from, ["", null]]]), q = [from];
  while (q.length) {
    const c = q.shift()!;
    if (c === to) break;
    for (const [n, l] of adj.get(c) ?? []) if (!prev.has(n)) { prev.set(n, [c, l]); q.push(n); }
  }
  if (!prev.has(to)) return null;
  const ids: string[] = [], links: Link[] = [];
  for (let c = to; c; c = prev.get(c)![0]) { ids.unshift(c); const l = prev.get(c)![1]; if (l) links.unshift(l); }
  const byId = new Map(b.parts.map((p) => [p.id, p]));
  return { parts: ids.map((i) => byId.get(i)!), links };
}
/** Shortest chain of parts between two parts, through links. */
export function path(b: Board, from: string, to: string): Part[] | null {
  return route(b, from, to)?.parts ?? null;
}
/** Tube inner diameter in inches, or undefined if OD or wall is missing. */
export const tubeId = (l: Link) => (l.tube?.od && l.tube?.wall !== undefined ? l.tube.od - 2 * l.tube.wall : undefined);

export interface Leg {
  service: "ox" | "fuel"; ok: boolean; why?: string;
  tank?: Part; injector?: Part; regulator?: Part;
  pTank?: number; mdot?: number; perPsi?: number; scfm?: number;
  drops?: { id: string; kind: "part" | "tube"; label: string; dpPsi: number; pIn: number; pOut: number; vFts?: number; comps: Component[] }[]; skipped?: string[];
}

export function liquidLeg(b: Board, service: "ox" | "fuel"): Leg {
  const fid = service === "ox" ? b.ox : b.fuel, f = FLUIDS[fid];
  const tank = b.parts.find((p) => p.category === "Tank" && p.service === service);
  const inj = b.parts.find((p) => p.category === "Injector" && p.service === service);
  const reg = b.parts.find((p) => p.category === "Regulator" && (p as any).hyd?.feeds === service);
  const L: Leg = { service, ok: false, tank, injector: inj, regulator: reg };
  if (!f) return { ...L, why: "Pick a liquid for this leg." };
  if (!tank) return { ...L, why: `Add a Tank part with ${service} service.` };
  if (!inj) return { ...L, why: `Add an Injector part with ${service} service.` };
  const pTank = reg ? h(reg, "setP") : h(tank, "P");
  if (pTank === undefined) return { ...L, why: `Enter the set pressure on the regulator that feeds the ${service} tank (or the tank pressure).` };
  const r = route(b, tank.id, inj.id);
  if (!r) return { ...L, pTank, why: "The tank and injector are not connected on the board yet." };
  const comps: Component[] = [], skipped: string[] = [];
  const names = new Map<string, [string, "part" | "tube"]>();
  const byId = new Map(b.parts.map((p) => [p.id, p]));
  r.parts.slice(1).forEach((p, i) => {
    // the tube that leads into this part
    const l = r.links[i], id = tubeId(l), len = l.tube?.len;
    const tlab = `Tube: ${byId.get(r.parts[i].id)?.name} → ${p.name}`;
    names.set("tube:" + l.id, [tlab, "tube"]);
    if (id && id > 0 && len) {
      comps.push({ kind: "line", label: "tube:" + l.id, d: id * 0.0254, L: len * 0.3048, roughness: (l.tube?.rough ?? 1.5) * 1e-6 });
      if (l.tube?.bends) comps.push({ kind: "fitting", label: "tube:" + l.id + ":bends", d: id * 0.0254, K: 0.3 * l.tube.bends });
    } else if (l.tube) skipped.push(tlab);
    const lab = p.id; names.set(lab, [p.name, "part"]);
    switch (p.category) {
      case "Tube": case "Hose": { const id = h(p, "id"), len = h(p, "len"); if (id && len) comps.push({ kind: "line", label: lab, d: id * 0.0254, L: len * 0.3048 }); else skipped.push(p.name); break; }
      case "Valve": case "Check valve": case "Filter": case "Quick disconnect": { const cv = h(p, "Cv"); if (cv) comps.push({ kind: "valve", label: lab, Cv: cv }); else skipped.push(p.name); break; }
      case "Fitting": case "Adapter": { const K = h(p, "K"), cv = h(p, "Cv"); if (K) comps.push({ kind: "fitting", label: lab, d: 0.18 * 0.0254, K }); else if (cv) comps.push({ kind: "valve", label: lab, Cv: cv }); break; }
      case "Venturi": { const d = h(p, "d"); if (d) comps.push({ kind: "venturi", label: lab, dThroat: d * 0.0254, Cd: h(p, "Cd") ?? 0.95 }); else skipped.push(p.name); break; }
      case "Orifice": { const d = h(p, "d"); if (d) comps.push({ kind: "orifice", label: lab, d: d * 0.0254, Cd: h(p, "Cd") ?? 0.62 }); else skipped.push(p.name); break; }
      case "Injector": { const d = h(p, "d"), n = h(p, "n"); if (d && n) comps.push({ kind: "orifice", label: lab, d: d * 0.0254, n, Cd: h(p, "Cd") ?? 0.7 }); else return; break; }
      case "Tank": case "Regulator": case "Relief / burst": case "Sensor": break;
      default: { const cv = h(p, "Cv"); if (cv) comps.push({ kind: "valve", label: lab, Cv: cv }); }
    }
  });
  const injHoles = h(inj, "d") && h(inj, "n");
  if (!injHoles) return { ...L, pTank, why: "Enter the injector's hole count and diameter." };
  const pUp = (pTank + PATM) * PSI, pBack = (((b as any).pBack ?? 0) + PATM) * PSI;
  const mdot = solveMdot(comps, f, pUp, pBack);
  const m2 = solveMdot(comps, f, pUp + PSI, pBack);
  const a = analyzeChain(comps, f, mdot, pBack);
  // merge bend losses into their tube
  const drops: NonNullable<Leg["drops"]> = [];
  let lastKey = "";
  a.drops.forEach((d, i) => {
    const key = d.label.replace(/:bends$/, "");
    const last = drops[drops.length - 1];
    const g = (pa: number) => pa / PSI - PATM;
    if (last && lastKey === key) { last.dpPsi += d.dp / PSI; last.pOut = g(d.pOut); last.comps.push(comps[i]); return; }
    lastKey = key;
    const [label, kind] = names.get(key) ?? [key, "part"];
    drops.push({ id: key.replace(/^tube:/, ""), kind, label, dpPsi: d.dp / PSI, pIn: g(d.pIn), pOut: g(d.pOut), vFts: d.velocity !== undefined ? d.velocity / 0.3048 : undefined, comps: [comps[i]] });
  });
  return { ...L, ok: true, pTank, mdot, perPsi: mdot > 0 ? (m2 - mdot) / mdot : 0, scfm: requiredGasScfm(mdot, f.rho, pTank), drops, skipped };
}

/** Parts downstream of a part: walk away from the pressurant source (by link distance from it). */
export function downstream(b: Board, id: string): Set<string> {
  const adj = new Map<string, string[]>();
  for (const l of b.links) { adj.set(l.a.part, [...(adj.get(l.a.part) ?? []), l.b.part]); adj.set(l.b.part, [...(adj.get(l.b.part) ?? []), l.a.part]); }
  const dist = new Map<string, number>(), q: string[] = [];
  for (const p of b.parts) if (p.category === "Tank" && p.service === "press") { dist.set(p.id, 0); q.push(p.id); }
  while (q.length) { const u = q.shift()!; for (const v of adj.get(u) ?? []) if (!dist.has(v)) { dist.set(v, dist.get(u)! + 1); q.push(v); } }
  const out = new Set<string>(), st = [id];
  while (st.length) { const u = st.pop()!; for (const v of adj.get(u) ?? []) if (!out.has(v) && (dist.get(v) ?? Infinity) > (dist.get(u) ?? -1)) { out.add(v); st.push(v); } }
  return out;
}

/** Gas flow a regulator must pass (scfm): the entered "need" wins (a design value, e.g. while N2O is solved single-phase), else the solved leg(s). */
export function gasNeed(p: Part, legs: { ox: Leg; fuel: Leg }): { q?: number; from: "entered" | "leg" | "none" } {
  const entered = h(p, "need");
  if (entered) return { q: entered, from: "entered" };
  const fe = (p as any).hyd?.feeds as string | undefined;
  const q = fe === "both" ? (legs.ox.scfm ?? 0) + (legs.fuel.scfm ?? 0) : fe === "ox" || fe === "fuel" ? legs[fe].scfm : undefined;
  return q ? { q, from: "leg" } : { from: "none" };
}

/** Cold-flow flags per part id, plus leg results. */
export function coldFlow(b: Board) {
  const flags = new Map<string, Flag[]>();
  const add = (id: string, f: Flag) => flags.set(id, [...(flags.get(id) ?? []), f]);
  const legs = { ox: liquidLeg(b, "ox"), fuel: liquidLeg(b, "fuel") };
  const src = b.parts.filter((p) => p.category === "Tank" && p.service === "press");
  const pFull = Math.max(0, ...src.map((p) => h(p, "P") ?? 0));
  const pSwap = src.length ? Math.min(...src.map((p) => h(p, "Pmin") ?? h(p, "P") ?? Infinity)) : 0;

  for (const p of b.parts) {
    if (p.category === "Regulator") {
      const set = h(p, "setP"), top = h(p, "outMax"), lock = h(p, "lockup"), cv = h(p, "Cv"), flow = h(p, "flow");
      const feeds = (p as any).hyd?.feeds as string | undefined;
      if (set === undefined) { add(p.id, { level: "warn", msg: "Enter the flowing set pressure to check this regulator." }); continue; }
      if (top) {
        const r = set / top;
        if (r > 0.85) add(p.id, { level: "bad", msg: `Set point is ${Math.round(r * 100)}% of the ${top} psig range: too close to the top. Pick a higher range.` });
        else if (r < 0.25) add(p.id, { level: "warn", msg: `Set point is ${Math.round(r * 100)}% of the ${top} psig range: the knob will be coarse.` });
        else add(p.id, { level: "ok", msg: `Set point is ${Math.round(r * 100)}% of the outlet range.` });
      } else add(p.id, { level: "warn", msg: "Enter the outlet range top to check the set point." });
      if (lock !== undefined && top && lock > top) add(p.id, { level: "bad", msg: "Lock-up is above the outlet range." });
      if (pFull && p.pRating && p.pRating < pFull) add(p.id, { level: "bad", msg: `Inlet rating ${p.pRating} psig is below the full source pressure ${pFull} psig.` });
      if (!feeds) { add(p.id, { level: "warn", msg: "Set which tank this regulator feeds (ox or fuel) to size it." }); continue; }
      const q = gasNeed(p, legs).q;
      if (!q) { add(p.id, { level: "warn", msg: `The ${feeds} leg isn't solved yet, so the needed gas flow is unknown. Enter it under "Needed flow".` }); continue; }
      if (pSwap && isFinite(pSwap)) {
        const need = gasCvRequired(q, pSwap + PATM, set + PATM);
        if (cv !== undefined) add(p.id, cv >= need ? { level: "ok", msg: `Cv ${cv} ≥ ${need.toFixed(2)} needed for ${q.toFixed(1)} scfm at the ${pSwap} psig swap point.` }
          : { level: "bad", msg: `Cv ${cv} is below the ${need.toFixed(2)} needed for ${q.toFixed(1)} scfm at the ${pSwap} psig swap point.` });
        else if (flow !== undefined) add(p.id, flow >= q ? { level: "ok", msg: `Rated ${flow} scfm ≥ ${q.toFixed(1)} scfm needed. No Cv published: do a flow test on arrival.` }
          : { level: "bad", msg: `Rated ${flow} scfm is below the ${q.toFixed(1)} scfm needed.` });
        else add(p.id, { level: "warn", msg: `Needs about Cv ${need.toFixed(2)} (${q.toFixed(1)} scfm). Enter its Cv or rated flow.` });
      } else add(p.id, { level: "warn", msg: "Add a pressurant Tank with its swap pressure to size this regulator." });
    }
    if (p.category === "Orifice" && p.service === "press") {
      const d = h(p, "d");
      if (!d) { add(p.id, { level: "warn", msg: "Enter the orifice bore to get its fail-open flow." }); continue; }
      const hi = chokedOrificeScfm(d, pFull + PATM), lo = chokedOrificeScfm(d, (isFinite(pSwap) ? pSwap : pFull) + PATM);
      add(p.id, { level: "ok", msg: `Choked flow ${lo.toFixed(0)} to ${hi.toFixed(0)} scfm between swap and full cylinder.` });
      const down = downstream(b, p.id);
      const need = Math.max(0, ...b.parts.filter((r) => r.category === "Regulator" && down.has(r.id)).map((r) => gasNeed(r, legs).q ?? 0));
      if (need && lo < need) add(p.id, { level: "bad", msg: `At the swap point it passes only ${lo.toFixed(1)} scfm but the run needs ${need.toFixed(1)}: it will starve the regulator.` });
      for (const r of b.parts.filter((x) => x.category === "Relief / burst" && x.service === "press" && down.has(x.id))) {
        const cap = h(r, "cap");
        if (cap === undefined) add(r.id, { level: "warn", msg: `Enter relief capacity: it must pass the ${hi.toFixed(0)} scfm fail-open flow.` });
        else if (cap < hi) add(r.id, { level: "bad", msg: `Relief capacity ${cap} scfm is below the ${hi.toFixed(0)} scfm fail-open flow through ${p.name}.` });
        else add(r.id, { level: "ok", msg: `Relief capacity ${cap} scfm covers the ${hi.toFixed(0)} scfm fail-open flow.` });
      }
    }
  }
  return { flags, legs, pFull, pSwap };
}
