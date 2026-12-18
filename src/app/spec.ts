// Integrated spec sheet: the inputs each component family carries, and the outputs worked out from the wiring.
// Inputs live in part.hyd (numbers or text). Keys marked "calc" feed the solvers.
import { FLUIDS } from "../physics.ts";
import { fluidFor, type Service } from "../compat.ts";
import { gasCvRequired, chokedOrificeScfm, gasNeed, PATM } from "../coldflow.ts";
import type { SystemResult } from "../system.ts";
import type { AppBoard, AppPart } from "./model.ts";
import { calc, sig, dropCalc, legMdotCalc, gasScfmCalc, gasCvCalc, type Calc } from "./calc.ts";

export interface Field { k: string; label: string; unit?: string; opts?: Record<string, string>; text?: boolean; calc?: boolean }
const N = (k: string, label: string, unit?: string, calc?: boolean): Field => ({ k, label, unit, calc });
const T = (k: string, label: string): Field => ({ k, label, text: true });
const S = (k: string, label: string, opts: Record<string, string>, calc?: boolean): Field => ({ k, label, opts, calc });

/** Every part: sourcing and test values. */
export const GENERAL: Field[] = [
  T("tag", "Tag"), T("ref", "Sheet ref"),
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
    CV, N("flow", "Rated flow", "scfm", true), N("need", "Needed flow (overrides the leg solve)", "scfm", true),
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
  Sensor: [S("kind", "Measures", { "": "Pressure", T: "Temperature", F: "Flow", L: "Level", W: "Weight (load cell)" }), N("range", "Range top", "psig"), N("acc", "Accuracy", "% FS"),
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
export type Row = [string, string, Calc?];
export const f0 = (v: number | undefined, unit = "", d = 0) => (v === undefined || !isFinite(v) ? "—" : `${v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d })}${unit ? " " + unit : ""}`);
const n = (p: AppPart, k: string) => { const v = p.hyd?.[k]; return typeof v === "number" && isFinite(v) ? v : undefined; };
const LBM = 2.20462;
/** Water-equivalent Cv of a sharp orifice: Q[gpm] = 38.0 Cd A[in²] √ΔP. */
export const orificeCv = (Cd: number, d: number, nHoles = 1) => 38.0 * Cd * (Math.PI / 4) * d * d * nHoles;

const STATIC = (id: string) => calc(id, "Static pressure (no flow)",
  "P_static = pressure carried from each source along the wiring with nothing flowing:\n  cylinder → full pressure, regulator outlet → its lock-up (or set point if no lock-up),\n  orifices, valves, fittings and tubes → no drop. Where sources meet, the higher one wins.",
  [], "", "This is what a part sits at with the run valves shut: the basis for MEOP and ratings.");

export function partOutputs(B: AppBoard, R: SystemResult | null, p: AppPart): Row[] {
  const s = R?.parts.get(p.id) ?? {}, rows: Row[] = [], K = (k: string) => `part:${p.id}:${k}`, nm = p.name;
  const legName = s.leg === "ox" ? "Oxidizer leg" : s.leg === "fuel" ? "Fuel leg" : "";
  const st = { ...STATIC(K("static")), title: `${nm} · static pressure`, result: `In ${f0(s.sIn, "psig")}, out ${f0(s.sOut, "psig")}` };
  rows.push(["Inlet, static (lock-up)", f0(s.sIn, "psig"), st], ["Outlet, static", f0(s.sOut, "psig"), st]);
  const L = s.leg && R ? R.cold.legs[s.leg] : null;
  const fidL = s.leg ? (s.leg === "ox" ? B.ox : B.fuel) : null, fL = fidL ? FLUIDS[fidL] : undefined;
  const drop = L?.drops?.find((x) => x.id === p.id);
  const up = drop && L?.pTank !== undefined ? L.pTank - drop.pIn : undefined;
  const flowC = drop ? calc(K("flow"), `${nm} · flowing pressure`, "P_in = P_tank − Σ ΔP of everything upstream on this leg\nP_out = P_in − ΔP_here",
    [["P_tank", f0(L!.pTank, "psig"), "tank pressure (regulator set point)"], ["Σ ΔP upstream", f0(up, "psi", 1), "parts and tubes between the tank and here"], ["ΔP_here", f0(drop.dpPsi, "psi", 2), "see Pressure drop"]],
    `P_in = ${f0(drop.pIn, "psig", 1)}, P_out = ${f0(drop.pOut, "psig", 1)}`)
    : calc(K("flow"), `${nm} · flowing pressure`, "Gas side: regulators hold their set point; drops in gas lines are not modeled yet.\nLiquid side: from the leg solve (see the leg mass flow).",
      [["P_in", f0(s.fIn, "psig"), ""], ["P_out", f0(s.fOut, "psig"), ""]], `P_in = ${f0(s.fIn, "psig")}, P_out = ${f0(s.fOut, "psig")}`);
  rows.push(["Inlet, flowing", f0(s.fIn, "psig"), flowC], ["Outlet, flowing", f0(s.fOut, "psig"), flowC]);
  if (s.fIn !== undefined && s.fOut !== undefined && p.category !== "Tank") {
    const c = drop && fL && L?.mdot ? dropCalc(K("dp"), `${nm} · pressure drop`, drop, fL, L.mdot)
      : calc(K("dp"), `${nm} · pressure drop`, "ΔP = P_in − P_out", [["P_in", f0(s.fIn, "psig"), "flowing"], ["P_out", f0(s.fOut, "psig"), "flowing"]], `ΔP = ${f0(s.fIn - s.fOut, "psi", 1)}`,
        p.category === "Regulator" ? "Regulator: the drop is inlet pressure minus its set point." : undefined);
    rows.push(["Pressure drop, flowing", f0(s.fIn - s.fOut, "psi", 1), c]);
  }
  if (L?.ok && fidL) rows.push(["Flow through it", `${f0(L.mdot! * LBM, "lbm/s", 2)} (${legName})`, legMdotCalc(`leg:${s.leg}:mdot`, L, B.pBack ?? 0, fidL)]);
  const known = s.sIn !== undefined || s.sOut !== undefined;
  const meop = known ? Math.max(s.sIn ?? 0, s.sOut ?? 0) : B.meopBy?.[p.service as Service] ?? B.meop;
  const meopC = calc(K("meop"), `${nm} · MEOP`, known ? "MEOP = max(P_static,in , P_static,out)" : "MEOP = board MEOP for this service (not wired to a source)",
    known ? [["P_static,in", f0(s.sIn, "psig"), ""], ["P_static,out", f0(s.sOut, "psig"), ""]] : [["MEOP", f0(meop, "psig"), "board setting"]], `MEOP = ${f0(meop, "psig")}`);
  rows.push([known ? "MEOP here (from wiring)" : "MEOP (board default)", f0(meop, "psig"), meopC]);
  rows.push(["Needed rating (MEOP × SF)", f0(meop * B.sf, "psi"), calc(K("need"), `${nm} · needed rating`, "P_needed = MEOP · SF", [["MEOP", f0(meop, "psig"), ""], ["SF", String(B.sf), "safety factor (board)"]], `P_needed = ${f0(meop * B.sf, "psi")}`)]);
  if (p.pRating) rows.push(["Rating margin", `${(p.pRating / meop).toFixed(2)}× MEOP`, calc(K("margin"), `${nm} · rating margin`, "margin = P_rated / MEOP",
    [["P_rated", f0(p.pRating, "psi"), "entered rating"], ["MEOP", f0(meop, "psig"), ""]], `margin = ${(p.pRating / meop).toFixed(2)}×`, `Needs at least ${B.sf}× (the safety factor).`)]);
  const burst = n(p, "burst"); if (burst) rows.push(["Burst margin", `${(burst / meop).toFixed(1)}× MEOP`, calc(K("burst"), `${nm} · burst margin`, "margin = P_burst / MEOP",
    [["P_burst", f0(burst, "psig"), ""], ["MEOP", f0(meop, "psig"), ""]], `${(burst / meop).toFixed(1)}×`)]);
  const fid = fluidFor(B as any, p.service as Service), fl = fid ? FLUIDS[fid] : undefined;

  switch (p.category) {
    case "Regulator": {
      const set = n(p, "setP"), top = n(p, "outMax"), lock = n(p, "lockup");
      if (set && top) rows.push(["Set point in range", `${Math.round((100 * set) / top)}%`, calc(K("range"), `${nm} · set point in range`, "r = P_set / P_range,top",
        [["P_set", f0(set, "psig"), ""], ["P_range,top", f0(top, "psig"), "outlet range top"]], `r = ${Math.round((100 * set) / top)}%`, "25-85% of the range is good; below is coarse, above is too close to the top.")]);
      if (set && lock) rows.push(["Lock-up rise", f0(lock - set, "psi"), calc(K("lock"), `${nm} · lock-up rise`, "rise = P_lock-up − P_set", [["P_lock-up", f0(lock, "psig"), ""], ["P_set", f0(set, "psig"), ""]], `rise = ${f0(lock - set, "psi")}`)]);
      const g = R ? gasNeed(p, R.cold.legs) : { q: n(p, "need"), from: n(p, "need") ? "entered" : "none" };
      const q = g.q, fe = p.hyd?.feeds as string | undefined;
      const legQ = R && (fe === "ox" || fe === "fuel") ? R.cold.legs[fe] : null;
      if (q) rows.push(["Gas flow needed", f0(q, "scfm", 1), g.from === "leg" && legQ ? gasScfmCalc(`leg:${fe}:scfm`, legQ, fe === "ox" ? B.ox : B.fuel)
        : calc(K("q"), `${nm} · gas flow needed`, "q = value entered under \"Needed flow\" (it overrides the leg solve)", [["q", f0(q, "scfm", 1), "entered"]], `q = ${f0(q, "scfm", 1)}`,
          legQ?.ok ? `The leg solve would give ${f0(legQ.scfm, "scfm", 1)}; N2O is still solved single-phase, so the entered value is used.` : undefined)]);
      const sw = R?.cold.pSwap;
      if (q && set && sw && isFinite(sw)) rows.push(["Cv needed at swap", f0(gasCvRequired(q, sw + PATM, set + PATM), "", 3), { ...gasCvCalc(K("cv"), q, g.from === "leg" ? "from the leg solve" : "entered", sw, set), title: `${nm} · Cv needed at swap` }]);
      break;
    }
    case "Orifice": case "Venturi": {
      const d = n(p, "d"); if (!d) break;
      const Cd = n(p, "Cd") ?? (p.category === "Venturi" ? 0.95 : 0.62), A = (Math.PI / 4) * d * d;
      rows.push(["Bore area", f0(A, "in²", 5), calc(K("area"), `${nm} · bore area`, "A = π d² / 4", [["d", f0(d, "in", 4), "bore"]], `A = ${f0(A, "in²", 5)}`)],
        ["Equivalent Cv (liquid)", f0(orificeCv(Cd, d), "", 3), calc(K("cv"), `${nm} · equivalent Cv`, "Cv = 38.0 · Cd · A   (Q[gpm] = 38.0 Cd A[in²] √ΔP[psi])",
          [["Cd", sig(Cd), n(p, "Cd") ? "entered" : "default"], ["A", f0(A, "in²", 5), "bore area"]], `Cv = ${f0(orificeCv(Cd, d), "", 3)}`)]);
      if (p.service === "press" && s.sIn !== undefined) rows.push(["Choked N2 flow at inlet P", f0(chokedOrificeScfm(d, s.sIn + PATM), "scfm"), calc(K("choked"), `${nm} · choked N2 flow`,
        "q = 13.6 · d² · P₁   (scfm, in, psia; sharp-edge orifice, N2, choked)", [["d", f0(d, "in", 4), "bore"], ["P₁", f0(s.sIn + PATM, "psia", 1), "static inlet + 14.696"]],
        `q = ${f0(chokedOrificeScfm(d, s.sIn + PATM), "scfm", 1)}`, "This is the most gas that can get through if the regulator downstream fails open.")]);
      break;
    }
    case "Injector": {
      const d = n(p, "d"), k = n(p, "n"), Cd = n(p, "Cd") ?? 0.7;
      if (d && k) rows.push(["Total hole area", f0(k * (Math.PI / 4) * d * d, "in²", 5), calc(K("area"), `${nm} · hole area`, "A = n · π d² / 4", [["n", String(k), "holes"], ["d", f0(d, "in", 5), "hole diameter"]], `A = ${f0(k * (Math.PI / 4) * d * d, "in²", 5)}`)],
        ["Equivalent Cv", f0(orificeCv(Cd, d, k), "", 3), calc(K("cv"), `${nm} · equivalent Cv`, "Cv = 38.0 · Cd · A", [["Cd", sig(Cd), n(p, "Cd") ? "entered" : "default"], ["A", f0(k * (Math.PI / 4) * d * d, "in²", 5), ""]], `Cv = ${f0(orificeCv(Cd, d, k), "", 3)}`)]);
      if (s.fIn !== undefined && L?.pTank) rows.push(["Injector ΔP / tank pressure", `${Math.round((100 * (s.fIn - (B.pBack ?? 0))) / L.pTank)}%`, calc(K("stiff"), `${nm} · injector ΔP share`,
        "share = (P_in − P_back) / P_tank", [["P_in", f0(s.fIn, "psig", 1), "manifold, flowing"], ["P_back", f0(B.pBack ?? 0, "psig"), ""], ["P_tank", f0(L.pTank, "psig"), ""]],
        `share = ${Math.round((100 * (s.fIn - (B.pBack ?? 0))) / L.pTank)}%`)]);
      break;
    }
    case "Tank": {
      const v = n(p, "vol"), fill = n(p, "fill");
      if (v && fill && fl) {
        const kg = (fl.rho * v * fill) / 100 / 1000;
        rows.push(["Propellant loaded", `${f0(kg * LBM, "lbm", 2)} (${f0(kg, "kg", 2)})`, calc(K("mass"), `${nm} · propellant loaded`, "m = ρ · V · fill",
          [["ρ", sig(fl.rho, "kg/m³"), fl.name], ["V", f0(v, "L", 2), "volume"], ["fill", f0(fill, "%"), ""]], `m = ${f0(kg, "kg", 3)} = ${f0(kg * LBM, "lbm", 2)}`)]);
        if (L?.ok && L.mdot) rows.push(["Run time at this flow", f0(kg / L.mdot, "s", 1), calc(K("time"), `${nm} · run time`, "t = m / ṁ", [["m", f0(kg, "kg", 3), "loaded"], ["ṁ", sig(L.mdot, "kg/s"), "leg flow"]], `t = ${f0(kg / L.mdot, "s", 1)}`)]);
      }
      if (p.service === "press" && n(p, "P") && n(p, "Pmin")) rows.push(["Usable pressure band", `${n(p, "Pmin")} to ${n(p, "P")} psig`]);
      break;
    }
    case "Sensor": {
      const r = n(p, "range");
      if (r && s.sIn !== undefined) rows.push(["Reading at static P", `${Math.round((100 * s.sIn) / r)}% of range`, calc(K("read"), `${nm} · reading`, "reading = P_static / range",
        [["P_static", f0(s.sIn, "psig"), ""], ["range", f0(r, "psig"), "range top"]], `${Math.round((100 * s.sIn) / r)}% of range`)]);
      break;
    }
    case "Relief / burst": {
      const set = n(p, "setP");
      if (set && s.sIn !== undefined) rows.push(["Margin over static P", f0(set - s.sIn, "psi"), calc(K("set"), `${nm} · margin over static`, "margin = P_set − P_static",
        [["P_set", f0(set, "psig"), ""], ["P_static", f0(s.sIn, "psig"), "highest static pressure here"]], `margin = ${f0(set - s.sIn, "psi")}`, "Keep it above about 10% of P_static or it may weep.")]);
      break;
    }
    case "Tube": case "Hose": {
      const id = n(p, "id"), len = n(p, "len");
      if (id) rows.push(["Flow area", f0((Math.PI / 4) * id * id, "in²", 4), calc(K("area"), `${nm} · flow area`, "A = π ID² / 4", [["ID", f0(id, "in", 3), ""]], `A = ${f0((Math.PI / 4) * id * id, "in²", 4)}`)]);
      if (id && len) rows.push(["Internal volume", f0((Math.PI / 4) * id * id * len * 12, "in³", 2), calc(K("vol"), `${nm} · internal volume`, "V = A · L · 12", [["A", f0((Math.PI / 4) * id * id, "in²", 4), ""], ["L", f0(len, "ft", 2), ""]], `V = ${f0((Math.PI / 4) * id * id * len * 12, "in³", 2)}`)]);
      if (drop?.vFts) rows.push(["Velocity", f0(drop.vFts, "ft/s", 1)]);
      break;
    }
  }
  return rows;
}
