// Hand calc: every calculated figure in the spec sheet carries one of these, built from the same numbers the app used,
// so the Hand calc tab can show the equation, each input with its value, and the result.
import { FLUIDS, PSI, GPM, area, reynolds, frictionFactor, componentDrop, type Component, type Fluid } from "../physics.ts";
import { PATM, N2_CONST, GG_N2, T1_R, gasFlowScfm, type Leg } from "../coldflow.ts";

/** [symbol, value with unit, what it is] */
export type Var = [string, string, string];
export interface Calc { id: string; title: string; eq: string; vars: Var[]; result: string; note?: string }

export const fmt = (v: number | undefined, unit = "", d = 0) =>
  v === undefined || !isFinite(v) ? "—" : `${v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d })}${unit ? " " + unit : ""}`;
/** Significant-figure format for small or large numbers. */
export const sig = (v: number | undefined, unit = "", s = 4) => (v === undefined || !isFinite(v) ? "—" : `${Number(v.toPrecision(s)).toLocaleString("en-US", { maximumSignificantDigits: s })}${unit ? " " + unit : ""}`);

export const calc = (id: string, title: string, eq: string, vars: Var[], result: string, note?: string): Calc => ({ id, title, eq, vars, result, note });

/** One drop component, worked out with the same equation the solver used. */
function compCalc(c: Component, f: Fluid, mdot: number): { eq: string; vars: Var[]; dpPsi: number; note?: string } {
  const q = mdot / f.rho, dp = componentDrop(c, f, mdot).dp / PSI;
  const base: Var[] = [["ṁ", sig(mdot, "kg/s"), "mass flow on this leg"], ["ρ", sig(f.rho, "kg/m³"), `density, ${f.name}`]];
  switch (c.kind) {
    case "valve": {
      const gpm = q / GPM, sg = f.rho / 999;
      return { eq: "Q = ṁ / ρ   (converted to US gpm)\nSG = ρ / 999\nΔP = SG · (Q / Cv)²   [psi]", dpPsi: dp,
        vars: [...base, ["Q", sig(gpm, "gpm"), "volume flow"], ["SG", sig(sg), "specific gravity"], ["Cv", sig(c.Cv), "flow coefficient (entered)"]] };
    }
    case "orifice": {
      const n = c.n ?? 1, A = area(c.d) * n;
      return { eq: "A = n · π d² / 4\nΔP = (ṁ / (Cd · A))² / (2ρ)   [Pa → psi]", dpPsi: dp, note: "Single-phase incompressible orifice (SPI). For N2O this overpredicts flow: two-phase (HEM/Dyer) is planned.",
        vars: [...base, ["d", sig(c.d / 0.0254, "in"), "hole or bore diameter"], ["n", String(n), "number of holes"], ["Cd", sig(c.Cd), "discharge coefficient"], ["A", sig(A * 1550.0031, "in²"), "total flow area"]] };
    }
    case "fitting": {
      const v = q / area(c.d);
      return { eq: "v = Q / A\nΔP = K · ½ ρ v²   [Pa → psi]", dpPsi: dp, note: c.label?.endsWith(":bends") ? "Tube bends: K = 0.3 per bend." : "Fitting loss on a 0.18 in reference bore.",
        vars: [...base, ["K", sig(c.K), "loss coefficient"], ["D", sig(c.d / 0.0254, "in"), "bore"], ["v", sig(v, "m/s"), "velocity"]] };
    }
    case "line": {
      const v = q / area(c.d), re = reynolds(f, v, c.d), rr = (c.roughness ?? 1.5e-6) / c.d, ff = frictionFactor(re, rr);
      return { eq: "v = Q / (π D² / 4)\nRe = ρ v D / μ\n1/√f = −2 log₁₀(ε/(3.7 D) + 2.51/(Re √f))   (Colebrook; f = 64/Re if laminar)\nΔP = f · (L / D) · ½ ρ v²   [Pa → psi]", dpPsi: dp,
        vars: [...base, ["D", sig(c.d / 0.0254, "in"), "tube inner diameter"], ["L", sig(c.L / 0.3048, "ft"), "length"], ["ε", sig((c.roughness ?? 1.5e-6) * 1e6, "µm"), "roughness"],
          ["μ", sig(f.mu, "Pa·s"), "viscosity"], ["v", sig(v, "m/s"), "velocity"], ["Re", sig(re, "", 3), "Reynolds number"], ["f", sig(ff, "", 3), "Darcy friction factor"]] };
    }
    case "venturi": {
      const A = area(c.dThroat);
      return { eq: "Choked: ṁ = Cd · A · √(2ρ (P_up − P_v))", dpPsi: dp, vars: [...base, ["d", sig(c.dThroat / 0.0254, "in"), "throat"], ["Cd", sig(c.Cd), ""], ["A", sig(A * 1550.0031, "in²"), ""]] };
    }
  }
}

/** Pressure drop across one part or tube on a solved liquid leg. */
export function dropCalc(id: string, title: string, d: NonNullable<Leg["drops"]>[number], f: Fluid, mdot: number): Calc {
  const parts = d.comps.map((c) => compCalc(c, f, mdot));
  const eq = parts.map((p) => p.eq).join("\n\n+ bends:\n");
  const vars = parts.flatMap((p, i) => (i === 0 ? p.vars : p.vars.filter(([s]) => s === "K").map(([s, v, w]) => [s + " (bends)", v, w] as Var)));
  const sum = parts.reduce((a, p) => a + p.dpPsi, 0);
  return calc(id, title, eq, vars, `ΔP = ${fmt(sum, "psi", 2)}`, parts.map((p) => p.note).filter(Boolean).join(" ") || undefined);
}

export function legMdotCalc(id: string, L: Leg, pBack: number, fid: string): Calc {
  const f = FLUIDS[fid];
  return calc(id, `${L.service === "ox" ? "Oxidizer" : "Fuel"} leg · mass flow`,
    "Find ṁ so that  P_tank − P_back = Σ ΔPᵢ(ṁ)\nover every part and tube from the tank to the injector (bisection, 100 steps).",
    [["P_tank", fmt(L.pTank, "psig"), L.regulator ? `set point of ${L.regulator.name}` : "tank pressure"], ["P_back", fmt(pBack, "psig"), "back pressure at the injector"],
      ["N", String(L.drops?.length ?? 0), "parts and tubes in the sum"], ["Σ ΔPᵢ", fmt(L.drops?.reduce((a, x) => a + x.dpPsi, 0), "psi", 1), "check: equals P_tank − P_back"],
      ["fluid", f?.name ?? fid, ""]],
    `ṁ = ${sig(L.mdot, "kg/s")} = ${fmt((L.mdot ?? 0) * 2.20462, "lbm/s", 3)}`,
    L.skipped?.length ? `Left out (no values entered): ${L.skipped.join(", ")}.` : undefined);
}

export function legPerPsiCalc(id: string, L: Leg): Calc {
  return calc(id, `${L.service === "ox" ? "Oxidizer" : "Fuel"} leg · flow change per psi`, "sensitivity = (ṁ(P_tank + 1 psi) − ṁ(P_tank)) / ṁ(P_tank)",
    [["ṁ", sig(L.mdot, "kg/s"), "at the set pressure"], ["P_tank", fmt(L.pTank, "psig"), ""]], `${fmt((L.perPsi ?? 0) * 100, "% per psi", 2)}`,
    "How much the flow moves if the regulator drifts by 1 psi: lock-up and creep matter more when this is high.");
}

export function gasScfmCalc(id: string, L: Leg, fid: string): Calc {
  const f = FLUIDS[fid];
  return calc(id, `${L.service === "ox" ? "Oxidizer" : "Fuel"} leg · pressurant flow to hold tank pressure`,
    "V̇_liquid = ṁ / ρ   (ft³/min)\nQ_scfm = V̇_liquid · (P_tank + 14.696) / 14.696   (isothermal, ideal gas)",
    [["ṁ", sig(L.mdot, "kg/s"), "liquid mass flow"], ["ρ", sig(f?.rho, "kg/m³"), f?.name ?? ""], ["V̇", sig(((L.mdot ?? 0) / (f?.rho ?? 1)) * 35.3147 * 60, "ft³/min"), "liquid volume flow"],
      ["P_tank", fmt(L.pTank, "psig"), ""]], `Q = ${fmt(L.scfm, "scfm", 1)}`);
}

export function gasCvCalc(id: string, q: number, from: string, pSwap: number, set: number): Calc {
  const P1 = pSwap + PATM, P2 = set + PATM, x = Math.min((P1 - P2) / P1, 0.5), unit = gasFlowScfm(1, P1, P2);
  return calc(id, "Regulator Cv needed at the swap point",
    "x = min((P₁ − P₂) / P₁, 0.5)\nq = N₂ · Cv · P₁ · (1 − 2x/3) · √(x / (G_g · T₁))\nCv = q / [N₂ · P₁ · (1 − 2x/3) · √(x / (G_g · T₁))]",
    [["q", fmt(q, "scfm", 1), from], ["P₁", fmt(P1, "psia", 1), "inlet at cylinder swap pressure"], ["P₂", fmt(P2, "psia", 1), "outlet at set pressure"], ["x", sig(x, "", 3), "pressure drop ratio (capped at choked 0.5)"],
      ["N₂", String(N2_CONST), "units constant (scfm, psia, °R)"], ["G_g", String(GG_N2), "N2 gas gravity"], ["T₁", `${T1_R} °R`, "inlet temperature (70 °F)"], ["q per Cv", sig(unit, "scfm"), ""]],
    `Cv = ${sig(q / unit, "", 3)}`, "Wide-open lower bound: a regulator droops before it reaches this.");
}
