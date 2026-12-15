// Integrated spec sheet: the inputs each component family carries, and the outputs worked out from the wiring.
// Inputs live in part.hyd (numbers or text). Keys marked "calc" feed the solvers.
import { FLUIDS } from "../physics.ts";
import { fluidFor, type Service } from "../compat.ts";
import { gasCvRequired, chokedOrificeScfm, PATM } from "../coldflow.ts";
import type { SystemResult } from "../system.ts";
import type { AppBoard, AppPart } from "./model.ts";

export interface Field { k: string; label: string; unit?: string; opts?: Record<string, string>; text?: boolean; calc?: boolean }
const N = (k: string, label: string, unit?: string, calc?: boolean): Field => ({ k, label, unit, calc });
const T = (k: string, label: string): Field => ({ k, label, text: true });
const S = (k: string, label: string, opts: Record<string, string>, calc?: boolean): Field => ({ k, label, opts, calc });

/** Every part: sourcing and test values. */
export const GENERAL: Field[] = [
  T("maker", "Manufacturer"), T("pn", "Part number"),
  S("status", "Status", { "": "Not set", idea: "Considering", quoted: "Quoted", ordered: "Ordered", received: "Received", tested: "Arrival tested", installed: "Installed" }),
  N("price", "Price", "$"), T("seller", "Seller"), N("lead", "Lead time", "days"),
  N("proof", "Proof pressure", "psig"), N("burst", "Burst pressure", "psig"),
  T("lube", "Lubricant"), N("mass", "Mass", "lb"), N("ivol", "Internal volume", "in³"),
];
const CV = N("Cv", "Flow coefficient Cv", "", true);

/** Family-specific inputs. */
export const FAMILY: Record<string, Field[]> = {
  Tank: [N("P", "Pressure, full or now", "psig", true), N("Pmin", "Lowest usable (swap)", "psig", true), N("vol", "Volume", "L"),
    N("fill", "Fill level", "%"), N("ullage", "Ullage", "%"), S("dip", "Dip tube", { "": "Not set", yes: "Yes", no: "No" }), T("spec", "Spec / DOT rating")],
  Regulator: [N("setP", "Set pressure, flowing", "psig", true), N("lockup", "Lock-up", "psig", true), N("outMax", "Outlet range top", "psig", true),
    CV, N("flow", "Rated flow", "scfm", true), N("need", "Needed flow if legs unsolved", "scfm", true),
    S("feeds", "Feeds tank", { "": "Not set", ox: "Oxidizer tank", fuel: "Fuel tank", both: "Both tanks" }, true),
    N("droop", "Droop at rated flow", "psi"), N("spe", "Supply pressure effect", "psi per 100 psi"), N("creep", "Creep", "psi/min"),
    S("vent", "Venting", { "": "Not set", self: "Self-venting", non: "Non-venting" }), S("stages", "Stages", { "": "Not set", "1": "Single", "2": "Dual" })],
  Valve: [CV, S("act", "Actuation", { "": "Not set", manual: "Manual", solenoid: "Solenoid", pneumatic: "Pneumatic", motor: "Motor / servo" }),
    S("normal", "Normal position", { "": "Not set", nc: "Normally closed", no: "Normally open" }), N("volt", "Coil voltage", "V"), N("pAct", "Actuation pressure", "psig"),
    N("resp", "Response time", "ms"), N("bore", "Bore", "in"), T("leak", "Seat leakage class"), N("cycles", "Rated cycles")],
  "Check valve": [CV, N("crack", "Cracking pressure", "psi", true), N("reseat", "Reseal pressure", "psi"), N("bore", "Bore", "in")],
  "Relief / burst": [N("setP", "Set / burst pressure", "psig", true), N("cap", "Relief capacity", "scfm", true), N("reseat", "Reseat pressure", "psig"),
    N("blowdown", "Blowdown", "%"), T("ventTo", "Vents to")],
  Orifice: [N("d", "Bore", "in", true), N("Cd", "Discharge coefficient Cd", "", true), N("thk", "Plate thickness", "in")],
  Sensor: [S("kind", "Measures", { "": "Pressure", T: "Temperature", F: "Flow", L: "Level" }), N("range", "Range top", "psig"), N("acc", "Accuracy", "% FS"),
    S("out", "Output", { "": "Not set", v45: "0.5–4.5 V", ma: "4–20 mA", mv: "mV/V bridge", v5: "0–5 V", tc: "Thermocouple" }), N("resp", "Response time", "ms"), N("exc", "Excitation", "V")],
  Tube: [N("id", "Inner diameter", "in", true), N("len", "Length", "ft", true), N("od", "Outer diameter", "in"), N("wall", "Wall", "in"), N("bendR", "Min bend radius", "in")],
  Hose: [N("id", "Inner diameter", "in", true), N("len", "Length", "ft", true), T("liner", "Liner"), N("bendR", "Min bend radius", "in")],
  Fitting: [N("K", "Loss coefficient K", "", true), CV],
  Adapter: [N("K", "Loss coefficient K", "", true), CV],
  Venturi: [N("d", "Throat", "in", true), N("Cd", "Discharge coefficient Cd", "", true), N("dIn", "Inlet bore", "in"), N("rec", "Pressure recovery", "%")],
  Injector: [N("n", "Holes", "", true), N("d", "Hole diameter", "in", true), N("Cd", "Discharge coefficient Cd", "", true), T("element", "Element type"), N("Ld", "Hole L/d")],
  Filter: [CV, N("micron", "Rating", "µm"), N("dpClean", "ΔP clean at rated flow", "psi"), N("dpDirty", "Replace at ΔP", "psi"), T("element", "Element material")],
  "Quick disconnect": [CV, S("valved", "Shut-off", { "": "Not set", both: "Both halves", one: "One half", none: "Straight-through" }), T("lock", "Locking type")],
  Other: [CV],
};
export const fieldsFor = (cat: string) => FAMILY[cat] ?? FAMILY.Other;

// ---------- outputs ----------
export type Row = [string, string];
export const f0 = (v: number | undefined, unit = "", d = 0) => (v === undefined || !isFinite(v) ? "—" : `${v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d })}${unit ? " " + unit : ""}`);
const n = (p: AppPart, k: string) => { const v = p.hyd?.[k]; return typeof v === "number" && isFinite(v) ? v : undefined; };
const LBM = 2.20462;
/** Water-equivalent Cv of a sharp orifice: Q[gpm] = 38.0 Cd A[in²] √ΔP. */
export const orificeCv = (Cd: number, d: number, nHoles = 1) => 38.0 * Cd * (Math.PI / 4) * d * d * nHoles;

export function partOutputs(B: AppBoard, R: SystemResult | null, p: AppPart): Row[] {
  const s = R?.parts.get(p.id) ?? {}, rows: Row[] = [];
  const legName = s.leg === "ox" ? "Oxidizer leg" : s.leg === "fuel" ? "Fuel leg" : "";
  rows.push(["Inlet, static (lock-up)", f0(s.sIn, "psig")], ["Outlet, static", f0(s.sOut, "psig")]);
  rows.push(["Inlet, flowing", f0(s.fIn, "psig")], ["Outlet, flowing", f0(s.fOut, "psig")]);
  if (s.fIn !== undefined && s.fOut !== undefined && p.category !== "Tank") rows.push(["Pressure drop, flowing", f0(s.fIn - s.fOut, "psi", 1)]);
  const L = s.leg && R ? R.cold.legs[s.leg] : null;
  if (L?.ok) rows.push(["Flow through it", `${f0(L.mdot! * LBM, "lbm/s", 2)} (${legName})`]);
  const known = s.sIn !== undefined || s.sOut !== undefined;
  const meop = known ? Math.max(s.sIn ?? 0, s.sOut ?? 0) : B.meopBy?.[p.service as Service] ?? B.meop;
  rows.push([known ? "MEOP here (from wiring)" : "MEOP (board default)", f0(meop, "psig")], ["Needed rating (MEOP × SF)", f0(meop * B.sf, "psi")]);
  if (p.pRating) rows.push(["Rating margin", `${(p.pRating / meop).toFixed(2)}× MEOP`]);
  const burst = n(p, "burst"); if (burst) rows.push(["Burst margin", `${(burst / meop).toFixed(1)}× MEOP`]);
  const fid = fluidFor(B as any, p.service as Service), fl = fid ? FLUIDS[fid] : undefined;

  switch (p.category) {
    case "Regulator": {
      const set = n(p, "setP"), top = n(p, "outMax"), lock = n(p, "lockup");
      if (set && top) rows.push(["Set point in range", `${Math.round((100 * set) / top)}%`]);
      if (set && lock) rows.push(["Lock-up rise", f0(lock - set, "psi")]);
      const feeds = p.hyd?.feeds as string | undefined, legs = R?.cold.legs;
      const q = legs && feeds ? (feeds === "both" ? (legs.ox.scfm ?? 0) + (legs.fuel.scfm ?? 0) : legs[feeds as "ox" | "fuel"]?.scfm) || n(p, "need") : n(p, "need");
      if (q) rows.push(["Gas flow needed", f0(q, "scfm", 1)]);
      const sw = R?.cold.pSwap;
      if (q && set && sw && isFinite(sw)) rows.push(["Cv needed at swap", f0(gasCvRequired(q, sw + PATM, set + PATM), "", 3)]);
      break;
    }
    case "Orifice": case "Venturi": {
      const d = n(p, "d"); if (!d) break;
      rows.push(["Bore area", f0((Math.PI / 4) * d * d, "in²", 5)], ["Equivalent Cv (liquid)", f0(orificeCv(n(p, "Cd") ?? (p.category === "Venturi" ? 0.95 : 0.62), d), "", 3)]);
      if (p.service === "press" && s.sIn !== undefined) rows.push(["Choked N2 flow at inlet P", f0(chokedOrificeScfm(d, s.sIn + PATM), "scfm")]);
      break;
    }
    case "Injector": {
      const d = n(p, "d"), k = n(p, "n");
      if (d && k) rows.push(["Total hole area", f0(k * (Math.PI / 4) * d * d, "in²", 5)], ["Equivalent Cv", f0(orificeCv(n(p, "Cd") ?? 0.7, d, k), "", 3)]);
      if (s.fIn !== undefined && L?.pTank) rows.push(["Injector ΔP / tank pressure", `${Math.round((100 * (s.fIn - (B.pBack ?? 0))) / L.pTank)}%`]);
      break;
    }
    case "Tank": {
      const v = n(p, "vol"), fill = n(p, "fill");
      if (v && fill && fl) {
        const kg = (fl.rho * v * fill) / 100 / 1000;
        rows.push(["Propellant loaded", `${f0(kg * LBM, "lbm", 2)} (${f0(kg, "kg", 2)})`]);
        if (L?.ok && L.mdot) rows.push(["Run time at this flow", f0(kg / L.mdot, "s", 1)]);
      }
      if (p.service === "press" && n(p, "P") && n(p, "Pmin")) rows.push(["Usable pressure band", `${n(p, "Pmin")} to ${n(p, "P")} psig`]);
      break;
    }
    case "Sensor": {
      const r = n(p, "range");
      if (r && s.sIn !== undefined) rows.push(["Reading at static P", `${Math.round((100 * s.sIn) / r)}% of range`]);
      break;
    }
    case "Relief / burst": {
      const set = n(p, "setP");
      if (set && s.sIn !== undefined) rows.push(["Margin over static P", f0(set - s.sIn, "psi")]);
      break;
    }
    case "Tube": case "Hose": {
      const id = n(p, "id"), len = n(p, "len");
      if (id) rows.push(["Flow area", f0((Math.PI / 4) * id * id, "in²", 4)]);
      if (id && len) rows.push(["Internal volume", f0((Math.PI / 4) * id * id * len * 12, "in³", 2)]);
      const d = L?.drops?.find((x) => x.id === p.id);
      if (d?.vFts) rows.push(["Velocity", f0(d.vFts, "ft/s", 1)]);
      break;
    }
  }
  return rows;
}
