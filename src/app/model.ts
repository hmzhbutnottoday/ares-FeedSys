// Board state helpers shared by the React app: part factories, checks and storage.
import { checkBoard, worst, type Board, type Part, type Port, type Flag, type Level, type Gender, type Service } from "../compat.ts";
import { coldFlow } from "../coldflow.ts";
import { CATALOG, REVIEW, type CatalogItem } from "./catalog.ts";

export type Hyd = Record<string, number | string | undefined>;
export type AppPart = Part & { hyd?: Hyd; review?: Record<string, boolean> };
export type AppBoard = Omit<Board, "parts"> & { parts: AppPart[]; pBack?: number };
export type Sel = { t: "part" | "link"; id: string } | null;

export const uid = () => Math.random().toString(36).slice(2, 9);
export const port = (name: string, std: string, size: string, gender: Gender): Port => ({ id: uid(), name, std, size, gender });
export const blank = (): AppBoard => ({ name: "Engine feed system", ox: "n2o", fuel: "ethanol", press: "gn2", meop: 1000, sf: 1.5, pBack: 0, parts: [], links: [] });

export const newPart = (o: Partial<AppPart> = {}): AppPart => ({
  id: uid(), name: "New part", category: "Other", tags: [], url: "", material: "ss316", seal: "none", pRating: 0, tMin: null, tMax: null,
  service: "none", ports: [port("Port 1", "npt", "1/4", "female"), port("Port 2", "npt", "1/4", "female")], notes: "", source: "manual",
  hyd: {}, review: {}, x: 0, y: 0, ...o,
});
export const fromCatalog = (c: CatalogItem): AppPart =>
  newPart({ name: c.name, category: c.category, material: c.material, seal: c.seal, pRating: c.pRating, tMin: c.tMin, tMax: c.tMax,
    service: (c.service ?? "none") as Service, source: "catalog", ports: c.ports.map(([n, s, z, g]) => port(n, s, z, g)) });

export const reviewed = (p: AppPart) => REVIEW.filter(([k]) => p.review?.[k]).length;

export interface Checks {
  parts: Map<string, Flag[]>;
  links: Map<string, { flags: Flag[]; procedure: string[] }>;
  cold: ReturnType<typeof coldFlow> | null;
}

/** Compatibility + cold-flow checks, with MEOP set per side of the system. */
export function runChecks(B: AppBoard): Checks {
  let cold: Checks["cold"] = null;
  try { cold = coldFlow(B as Board); } catch (e) { console.error(e); }
  const meopBy: Partial<Record<Service, number>> = {};
  if (cold?.pFull) meopBy.press = cold.pFull;
  for (const r of B.parts.filter((x) => x.category === "Regulator" && x.hyd)) {
    const v = (r.hyd!.lockup ?? r.hyd!.setP) as number | undefined, f = r.hyd!.feeds as string | undefined;
    if (v !== undefined && f) for (const k of (f === "both" ? ["ox", "fuel"] : [f]) as Service[]) meopBy[k] = Math.max(meopBy[k] ?? 0, v);
  }
  const c = checkBoard({ ...(B as Board), meopBy });
  if (cold) for (const [id, fl] of cold.flags) c.parts.set(id, [...(c.parts.get(id) ?? []), ...fl]);
  return { ...c, cold };
}
export const levelOf = (f: Flag[] | undefined): Level => worst(f ?? []);
export const COL: Record<Level, string> = { ok: "#3fb950", warn: "#f5a524", bad: "#e8251a" };

// ---------- storage ----------
const LKEY = "feedboard.v1";
export function loadLocal(): AppBoard | null {
  try { const l = JSON.parse(localStorage.getItem(LKEY) ?? "null"); return l && Array.isArray(l.parts) ? { ...blank(), ...l } : null; } catch { return null; }
}
export function saveLocal(B: AppBoard) { try { localStorage.setItem(LKEY, JSON.stringify(B)); } catch { /* storage may be blocked */ } }

type Claude = { use: (n: string) => Promise<any> };
export const use = (n: string): Promise<any> => {
  const c = (window as unknown as { claude?: Claude }).claude;
  return c?.use ? c.use(n) : Promise.resolve(null);
};
export { CATALOG };
