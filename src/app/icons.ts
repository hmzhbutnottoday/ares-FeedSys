// P&ID-style icons (ISA-5.1 / ISO 10628 conventions), 48x48 boxes. Pipe ends sit on the box edge.
// "c" is the service fill (N2 green, N2O blue, ethanol red). Connection standards like CGA-580 are port values, not icons.
import type { AppPart } from "./model.ts";

const K = "#0b0d0f";
const stub = (a = 8, b = 40) => `<path d="M0 24H${a}M${b} 24H48" stroke="${K}" stroke-width="2"/>`;
const bow = (f = "none") => `<path d="M8 14V34L24 24ZM40 14V34L24 24Z" fill="${f}" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`;

export const ICONS: Record<string, (c: string, tx?: string) => string> = {
  cylinder: (c) => `<path d="M24 0V3" stroke="${K}" stroke-width="2"/><rect x="21" y="2" width="6" height="5" fill="${K}"/><rect x="13" y="6" width="22" height="40" rx="11" fill="${c}" stroke="${K}" stroke-width="2"/>`,
  union: () => `${stub(20, 28)}<path d="M20 14V34M28 14V34" stroke="${K}" stroke-width="3"/><path d="M20 18H28M20 30H28" stroke="${K}" stroke-width="1.5"/>`,
  adapter: () => `${stub(12, 36)}<path d="M12 14L36 19V29L12 34Z" fill="#fff" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`,
  orifice: () => `<path d="M0 24H48" stroke="${K}" stroke-width="2"/><path d="M21 12V20M21 28V36M27 12V20M27 28V36" stroke="${K}" stroke-width="3"/>`,
  regulator: () => `${stub()}${bow("#fff")}<path d="M24 24V13" stroke="${K}" stroke-width="2"/><path d="M14 13A10 8 0 0 1 34 13Z" fill="#fff" stroke="${K}" stroke-width="2"/><path d="M34 9H44V22" fill="none" stroke="${K}" stroke-width="1.5" stroke-dasharray="3 2"/>`,
  relief: (c) => `<path d="M24 48V40M40 30H48" stroke="${K}" stroke-width="2"/><path d="M16 40H32L24 30ZM40 22V38L24 30Z" fill="#fff" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M24 30V25L19 23L29 19L19 15L29 11L24 9V5M19 5H29" fill="none" stroke="${c || K}" stroke-width="2" stroke-linejoin="round"/>`,
  burst: () => `<path d="M0 24H18M30 24H48" stroke="${K}" stroke-width="2"/><path d="M18 12V36M30 12V36" stroke="${K}" stroke-width="2"/><path d="M21 13Q31 24 21 35" fill="none" stroke="${K}" stroke-width="2.5"/>`,
  check: () => `${stub(12, 32)}<path d="M12 14V34L32 24Z" fill="#fff" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M32 13V35" stroke="${K}" stroke-width="3"/>`,
  tank: (c) => `<path d="M24 0V5M24 43V48" stroke="${K}" stroke-width="2"/><rect x="12" y="4" width="24" height="40" rx="12" fill="${c}" stroke="${K}" stroke-width="2"/>`,
  mainvalve: (c) => `${stub()}${bow("#fff")}<circle cx="24" cy="24" r="4.5" fill="${K}"/><path d="M24 20V12" stroke="${K}" stroke-width="2"/><rect x="17" y="1" width="14" height="11" fill="#fff" stroke="${c || K}" stroke-width="2"/><text x="24" y="10" font-size="9" text-anchor="middle" font-family="Inter,sans-serif" font-weight="700" fill="${c || K}">S</text>`,
  ballvalve: () => `${stub()}${bow("#fff")}<circle cx="24" cy="24" r="4.5" fill="${K}"/><path d="M24 20V11M16 11H32" stroke="${K}" stroke-width="2"/>`,
  needle: () => `${stub()}${bow("#fff")}<path d="M24 24V10M18 10H30" stroke="${K}" stroke-width="2"/><path d="M21 17L24 23L27 17Z" fill="${K}"/>`,
  qd: () => `<path d="M0 24H16M32 24H48" stroke="${K}" stroke-width="2"/><rect x="14" y="16" width="7" height="16" fill="#fff" stroke="${K}" stroke-width="2"/><rect x="27" y="16" width="7" height="16" fill="#fff" stroke="${K}" stroke-width="2"/><path d="M17.5 21L19.5 24L17.5 27M30.5 21L28.5 24L30.5 27" fill="none" stroke="${K}" stroke-width="1.5"/>`,
  filter: () => `${stub()}<path d="M24 8L40 24L24 40L8 24Z" fill="#fff" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M24 9V39" stroke="${K}" stroke-width="1.5" stroke-dasharray="3 2"/>`,
  injector: (c) => `<path d="M0 14H16" stroke="${K}" stroke-width="2"/><path d="M16 6H32V20L27 26H21L16 20Z" fill="${c || "#fff"}" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M22 30L16 42M24 30V44M26 30L32 42" stroke="${K}" stroke-width="1.5" stroke-dasharray="2 2"/>`,
  venturi: () => `<path d="M0 24H6M42 24H48" stroke="${K}" stroke-width="2"/><path d="M6 12Q24 22 42 12M6 36Q24 26 42 36M6 12V36M42 12V36" fill="#fff" stroke="${K}" stroke-width="2"/>`,
  tube: () => `<path d="M0 24H48" stroke="${K}" stroke-width="4"/><path d="M8 18V30M40 18V30" stroke="${K}" stroke-width="2"/>`,
  hose: () => `<path d="M0 24C4 14 8 14 12 24S20 34 24 24S32 14 36 24S44 34 48 24" fill="none" stroke="${K}" stroke-width="2.5"/>`,
  cross: () => `<path d="M0 24H48M24 0V48" stroke="${K}" stroke-width="2"/><circle cx="24" cy="24" r="3.5" fill="${K}"/>`,
  muffler: () => `<path d="M0 24H14" stroke="${K}" stroke-width="2"/><rect x="14" y="16" width="22" height="16" rx="3" fill="#fff" stroke="${K}" stroke-width="2"/><path d="M18 20v8M22 20v8M26 20v8M30 20v8" stroke="${K}" stroke-width="1.2"/>`,
  tee: () => `<path d="M0 24H48M24 24V48" stroke="${K}" stroke-width="2"/><circle cx="24" cy="24" r="3.5" fill="${K}"/>`,
  elbow: () => `<path d="M0 24H18Q24 24 24 30V48" fill="none" stroke="${K}" stroke-width="2"/>`,
  cap: () => `<path d="M0 24H30" stroke="${K}" stroke-width="2"/><path d="M30 14V34H36V14Z" fill="${K}"/>`,
  sensor: (_c, tx = "PT") => `<path d="M24 48V36" stroke="${K}" stroke-width="2"/><circle cx="24" cy="22" r="14" fill="#fff" stroke="${K}" stroke-width="2"/><text x="24" y="26.5" font-size="12" text-anchor="middle" font-family="Inter,sans-serif" font-weight="700" fill="${K}">${tx}</text>`,
  other: () => `${stub(10, 38)}<rect x="10" y="12" width="28" height="24" rx="3" fill="#fff" stroke="${K}" stroke-width="2"/><text x="24" y="28" font-size="12" text-anchor="middle" font-family="Inter,sans-serif" font-weight="700" fill="${K}">?</text>`,
};

export const FILL: Record<string, string> = { press: "#7ccf4f", ox: "#7aa6e0", fuel: "#e7808c", none: "#e3e8ee" };
export const LINE: Record<string, string> = { press: "#2f8f2f", ox: "#2f6fc9", fuel: "#d0333f", none: "#4d5660" };

/** Which icon a part gets, from its family and a few hints in its name and values. */
export function iconKey(p: AppPart): string {
  const nm = p.name.toLowerCase(), act = String(p.hyd?.act ?? "");
  switch (p.category) {
    case "Tank": return p.service === "press" || /cylinder|bottle|k-?bottle/.test(nm) ? "cylinder" : "tank";
    case "Valve": return act === "solenoid" || act === "pneumatic" || act === "motor" || /solenoid|main|actuat|servo/.test(nm) ? "mainvalve" : /needle|meter/.test(nm) ? "needle" : "ballvalve";
    case "Check valve": return "check";
    case "Regulator": return "regulator";
    case "Orifice": return "orifice";
    case "Relief / burst": return /burst|disc|disk|rupture/.test(nm) ? "burst" : "relief";
    case "Sensor": return "sensor";
    case "Tube": return "tube";
    case "Hose": return "hose";
    case "Fitting": return /muffler|silencer|breather/.test(nm) ? "muffler" : p.ports.length >= 4 ? "cross" : p.ports.length >= 3 ? "tee" : p.ports.length === 1 || /cap|plug/.test(nm) ? "cap" : /elbow|90/.test(nm) ? "elbow" : "union";
    case "Adapter": return "adapter";
    case "Venturi": return "venturi";
    case "Injector": return "injector";
    case "Filter": return "filter";
    case "Quick disconnect": return "qd";
    default: return "other";
  }
}
export function iconSvg(p: AppPart) {
  const k = iconKey(p), tx = ({ T: "TC", F: "FT", L: "LT", W: "LC" } as Record<string, string>)[String(p.hyd?.kind ?? "")] ?? "PT";
  const c = k === "relief" || k === "mainvalve" ? "" : FILL[p.service] ?? FILL.none;
  return ICONS[k](c, tx);
}

// ---------- where each port attaches on the icon ----------
type XY = [number, number];
const L: XY = [0, 24], R: XY = [48, 24], T: XY = [24, 0], Bm: XY = [24, 48];
const ANCH: Record<string, { in?: XY; out?: XY; extra: XY[] }> = {
  cylinder: { out: T, extra: [Bm] },
  tank: { in: T, out: Bm, extra: [[12, 0], [36, 0], [12, 48], [36, 48]] },
  relief: { in: Bm, out: [48, 30], extra: [[0, 30]] },
  injector: { in: [0, 14], extra: [T, [0, 34]] },
  sensor: { in: Bm, extra: [L, R] },
  tee: { in: L, out: R, extra: [Bm] },
  cross: { in: L, out: R, extra: [Bm, T] },
  muffler: { in: L, extra: [] },
  elbow: { in: L, out: Bm, extra: [R] },
  cap: { in: L, extra: [R] },
  regulator: { in: L, out: R, extra: [Bm, [36, 48]] },
};
const FALLBACK: XY[] = [L, R, T, Bm, [12, 0], [36, 0], [12, 48], [36, 48], [0, 12], [48, 12], [0, 36], [48, 36]];
const IN = /^(in|inlet|fill|supply|upstream)\b|\bin(let)?\b/i, OUT = /\bout(let)?\b|discharge|downstream/i;

export type Side = "left" | "right" | "top" | "bottom";
export const sideOf = ([x, y]: XY): Side => (x <= 0 ? "left" : x >= 48 ? "right" : y <= 0 ? "top" : y >= 48 ? "bottom" : x < 24 ? "left" : "right");

/** Position (in the 48 box) of each port, by port id. */
export function anchors(p: AppPart): Map<string, XY> {
  const a = ANCH[iconKey(p)] ?? { in: L, out: R, extra: [] };
  const free: XY[] = [...(a.in ? [a.in] : []), ...(a.out ? [a.out] : []), ...a.extra, ...FALLBACK];
  const key = (q: XY) => q.join(",");
  const used = new Set<string>(), res = new Map<string, XY>();
  const take = (id: string, q: XY | undefined) => { if (!q || used.has(key(q))) return false; used.add(key(q)); res.set(id, q); return true; };
  for (const pt of p.ports) if (IN.test(pt.name) && !OUT.test(pt.name)) take(pt.id, a.in);
  for (const pt of p.ports) if (!res.has(pt.id) && OUT.test(pt.name)) take(pt.id, a.out);
  for (const pt of p.ports) if (!res.has(pt.id)) for (const q of free) if (take(pt.id, q)) break;
  return res;
}
export type Role = "in" | "out" | "any";
/** Inlet, outlet or either, from where the port sits on its icon. */
export function portRoles(p: AppPart): Map<string, Role> {
  const a = ANCH[iconKey(p)] ?? { in: L, out: R, extra: [] }, at = anchors(p), m = new Map<string, Role>();
  const eq = (x?: XY, y?: XY) => !!x && !!y && x[0] === y[0] && x[1] === y[1];
  for (const pt of p.ports) { const q = at.get(pt.id); m.set(pt.id, p.ports.length < 2 ? "any" : eq(q, a.in) ? "in" : eq(q, a.out) ? "out" : "any"); }
  return m;
}
