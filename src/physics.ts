// Feed system physics core. All units SI internally (Pa, kg, m, s, K).

export interface Fluid {
  name: string;
  rho: number;   // density, kg/m^3
  mu: number;    // dynamic viscosity, Pa*s
  pv: number;    // vapor pressure, Pa
  note?: string;
}

// Placeholder constant-property data near storage conditions.
// To be replaced by CoolProp (WASM) lookups as a function of T.
export const FLUIDS: Record<string, Fluid> = {
  water:   { name: "Water (20 C)",          rho: 998,  mu: 1.0e-3,  pv: 2.34e3 },
  ethanol: { name: "Ethanol (20 C)",        rho: 789,  mu: 1.2e-3,  pv: 5.8e3 },
  ipa:     { name: "Isopropanol (20 C)",    rho: 786,  mu: 2.4e-3,  pv: 4.4e3 },
  rp1:     { name: "RP-1 (20 C)",           rho: 810,  mu: 1.9e-3,  pv: 0.2e3 },
  lox:     { name: "LOX (90 K)",            rho: 1141, mu: 1.9e-4,  pv: 1.0e5 },
  n2o:     { name: "N2O sat. liquid (20 C)",rho: 786,  mu: 7.7e-5,  pv: 5.06e6,
             note: "Self-pressurizing; single-phase models overpredict mdot. Use HEM/Dyer (planned)." },
};

export const PSI = 6894.757;
export const GPM = 6.30902e-5; // m^3/s per US gpm

export const area = (d: number) => (Math.PI * d * d) / 4;
export const diameterFromArea = (a: number) => Math.sqrt((4 * a) / Math.PI);

export function reynolds(f: Fluid, v: number, d: number) {
  return (f.rho * Math.abs(v) * d) / f.mu;
}

/** Darcy friction factor: laminar 64/Re, else Colebrook-White (iterated). */
export function frictionFactor(re: number, relRough: number): number {
  if (re < 1e-9) return 0;
  if (re < 2300) return 64 / re;
  // Swamee-Jain initial guess
  let f = 0.25 / Math.log10(relRough / 3.7 + 5.74 / re ** 0.9) ** 2;
  for (let i = 0; i < 50; i++) {
    const rhs = -2 * Math.log10(relRough / 3.7 + 2.51 / (re * Math.sqrt(f)));
    const fNew = 1 / (rhs * rhs);
    if (Math.abs(fNew - f) < 1e-12) return fNew;
    f = fNew;
  }
  return f;
}

// ---------- Components ----------
export type Component =
  | { kind: "line"; label?: string; d: number; L: number; roughness?: number }
  | { kind: "fitting"; label?: string; d: number; K: number }
  | { kind: "valve"; label?: string; Cv: number }
  | { kind: "orifice"; label?: string; d: number; n?: number; Cd: number }
  | { kind: "venturi"; label?: string; dThroat: number; Cd: number; recovery?: number };

export interface DropResult {
  label: string;
  kind: Component["kind"];
  dp: number;          // Pa
  pIn: number;         // Pa
  pOut: number;        // Pa
  velocity?: number;   // m/s
  re?: number;
  warnings: string[];
}

/** Pressure drop across a component at mass flow mdot (incompressible liquid).
 *  For a venturi, pOut is needed only to check that it stays choked. */
export function componentDrop(c: Component, f: Fluid, mdot: number): { dp: number; v?: number; re?: number } {
  const q = mdot / f.rho;
  switch (c.kind) {
    case "line": {
      const v = q / area(c.d);
      const re = reynolds(f, v, c.d);
      const ff = frictionFactor(re, (c.roughness ?? 1.5e-6) / c.d);
      return { dp: ff * (c.L / c.d) * 0.5 * f.rho * v * v, v, re };
    }
    case "fitting": {
      const v = q / area(c.d);
      return { dp: c.K * 0.5 * f.rho * v * v, v, re: reynolds(f, v, c.d) };
    }
    case "valve": {
      // Q[gpm] = Cv * sqrt(dP[psi] / SG)
      const qGpm = q / GPM;
      const sg = f.rho / 999;
      return { dp: sg * (qGpm / c.Cv) ** 2 * PSI };
    }
    case "orifice": {
      const a = area(c.d) * (c.n ?? 1);
      const v = q / a;
      return { dp: (mdot / (c.Cd * a)) ** 2 / (2 * f.rho), v };
    }
    case "venturi": {
      // Choked: mdot = Cd A sqrt(2 rho (P_up - Pv)). "dp" here is P_up - Pv;
      // the actual drop depends on downstream pressure (see analyzeChain).
      const a = area(c.dThroat);
      return { dp: (mdot / (c.Cd * a)) ** 2 / (2 * f.rho), v: q / a };
    }
  }
}

/** March from chamber back to tank: given mdot and chamber pressure, return the
 *  required upstream (tank/regulator outlet) pressure and the per-component budget.
 *  components are listed upstream -> downstream. */
export function analyzeChain(components: Component[], f: Fluid, mdot: number, pChamber: number) {
  const results: DropResult[] = [];
  let pDown = pChamber;
  for (let i = components.length - 1; i >= 0; i--) {
    const c = components[i];
    const { dp, v, re } = componentDrop(c, f, mdot);
    const warnings: string[] = [];
    let pIn: number;
    if (c.kind === "venturi") {
      pIn = dp + f.pv;
      const rec = c.recovery ?? 0.8;
      if (pDown > rec * pIn) {
        // Not choked: venturi acts like a nozzle with ~10-20% unrecovered loss.
        warnings.push(`Venturi unchoked: downstream ${(pDown / pIn * 100).toFixed(0)}% of upstream (limit ~${rec * 100}%). Raise upstream pressure or shrink throat.`);
        pIn = Math.max(pIn, pDown / rec);
      }
    } else {
      pIn = pDown + dp;
    }
    if (v !== undefined && c.kind === "line" && v > 10) warnings.push(`High line velocity ${v.toFixed(1)} m/s (waterhammer / erosion risk; ~<10 m/s typical).`);
    if (c.kind !== "venturi" && pDown < f.pv) warnings.push("Static pressure below vapor pressure: cavitation / flashing likely.");
    results.unshift({ label: c.label ?? c.kind, kind: c.kind, dp: pIn - pDown, pIn, pOut: pDown, velocity: v, re, warnings });
    pDown = pIn;
  }
  // Vapor margin: lowest static pressure upstream of the last component
  // (the injector/chamber interface), minus vapor pressure.
  const nodes = results.slice(0, -1).map((d) => d.pOut);
  const pMin = nodes.length ? Math.min(...nodes) : pDown;
  return { pUpstream: pDown, drops: results, vaporMargin: pMin - f.pv };
}

/** Injector stiffness dP_inj / Pc. Typical guidance: 15-25% for conventional engines. */
export function injectorStiffness(dpInjector: number, pChamber: number) {
  return dpInjector / pChamber;
}

/** Solve mdot for a given upstream pressure (bisection on analyzeChain). */
export function solveMdot(components: Component[], f: Fluid, pUp: number, pChamber: number) {
  if (pUp <= pChamber) return 0;
  let lo = 0, hi = 1;
  while (analyzeChain(components, f, hi, pChamber).pUpstream < pUp && hi < 1e5) hi *= 2;
  for (let i = 0; i < 100; i++) {
    const mid = 0.5 * (lo + hi);
    if (analyzeChain(components, f, mid, pChamber).pUpstream < pUp) lo = mid; else hi = mid;
  }
  return 0.5 * (lo + hi);
}

// ---------- Sizing ----------
/** Total orifice area for a target mdot and pressure drop (SPI model). */
export function sizeOrificeArea(mdot: number, f: Fluid, dp: number, Cd: number) {
  return mdot / (Cd * Math.sqrt(2 * f.rho * dp));
}

/** Per-hole diameter for n holes. */
export function sizeOrificeDiameter(mdot: number, f: Fluid, dp: number, Cd: number, n = 1) {
  return diameterFromArea(sizeOrificeArea(mdot, f, dp, Cd) / n);
}

/** Cavitating venturi throat diameter for target mdot at a given upstream pressure. */
export function sizeVenturiThroat(mdot: number, f: Fluid, pUp: number, Cd = 0.95) {
  if (pUp <= f.pv) throw new Error("Upstream pressure must exceed vapor pressure");
  return diameterFromArea(mdot / (Cd * Math.sqrt(2 * f.rho * (pUp - f.pv))));
}

/** Split total mdot into ox/fuel from O/F ratio. */
export function splitMdot(mdotTotal: number, of: number) {
  const fuel = mdotTotal / (1 + of);
  return { ox: mdotTotal - fuel, fuel };
}
