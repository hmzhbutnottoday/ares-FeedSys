// Edit history: every value change on a part or connection is logged on that item, so a wrong entry can be rolled back.
import type { Board, Part, Link, Edit } from "./compat.ts";
export type { Edit };
type Item = { hist?: Edit[] };

export const HIST_MAX = 200;
/** Typing in one field within this window updates the same entry instead of adding one per keystroke. */
export const MERGE_MS = 5000;

const SKIP = new Set(["id", "x", "y", "hist", "ports", "a", "b"]);
/** Flatten the values of a part or link to "path" → value (positions and wiring left out). */
export function flat(o: Part | Link): Map<string, unknown> {
  const m = new Map<string, unknown>(), r = o as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(r)) {
    if (SKIP.has(k)) continue;
    if (k === "tags" && Array.isArray(v)) m.set(k, v.join(", "));
    else if (v && typeof v === "object" && !Array.isArray(v)) for (const [k2, v2] of Object.entries(v)) m.set(`${k}.${k2}`, v2);
    else m.set(k, v);
  }
  if ("ports" in o) for (const p of o.ports) for (const k of ["name", "std", "size", "gender"] as const) m.set(`port.${p.id}.${k}`, p[k]);
  if ("tube" in r && r.tube === undefined) m.set("tube", undefined);
  return m;
}
const same = (a: unknown, b: unknown) => (a === b) || (a == null && b == null) || JSON.stringify(a) === JSON.stringify(b);

function diff(prev: Part | Link, next: Part | Link, now: number, merge: boolean) {
  const a = flat(prev), b = flat(next), keys = new Set([...a.keys(), ...b.keys()]);
  const h: Edit[] = [...((prev as Item).hist ?? [])];
  let changed = false;
  for (const f of keys) {
    const from = a.get(f), to = b.get(f);
    if (same(from, to)) continue;
    if ((from === undefined || from === "") && f.startsWith("port.") && !a.has(f)) continue; // a new port is not a value edit
    if (!b.has(f) && f.startsWith("port.")) continue; // nor is a removed one
    changed = true;
    const last = h[h.length - 1];
    if (merge && last && last.f === f && now - last.t < MERGE_MS) { last.to = to; last.t = now; if (same(last.from, last.to)) h.pop(); }
    else h.push({ t: now, f, from, to });
  }
  if (changed) (next as Item).hist = h.slice(-HIST_MAX);
}

/** Log value changes from prev to next onto next's parts and links (next is changed in place). */
export function recordEdits(prev: Board, next: Board, now = Date.now()) {
  // a roll back is always its own entry (set by rollBack below)
  const merge = !(next as { rollback?: boolean }).rollback; delete (next as { rollback?: boolean }).rollback;
  const pp = new Map(prev.parts.map((p) => [p.id, p])), pl = new Map(prev.links.map((l) => [l.id, l]));
  for (const p of next.parts) { const o = pp.get(p.id); if (o && o !== p) diff(o, p, now, merge); }
  for (const l of next.links) { const o = pl.get(l.id); if (o && o !== l) diff(o, l, now, merge); }
}

/** Put one field back to a value (used to roll back an edit). */
export function setField(o: Part | Link, f: string, v: unknown) {
  const r = o as unknown as Record<string, any>;
  const port = /^port\.(.+)\.(name|std|size|gender)$/.exec(f);
  if (port) { const pt = (o as Part).ports?.find((q) => q.id === port[1]); if (pt) (pt as any)[port[2]] = v; return; }
  if (f === "tags") { r.tags = typeof v === "string" && v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []; return; }
  if (f === "tube" && v === undefined) { delete r.tube; return; }
  const dot = f.indexOf(".");
  if (dot < 0) { if (v === undefined) delete r[f]; else r[f] = v; return; }
  const k = f.slice(0, dot), k2 = f.slice(dot + 1);
  r[k] = { ...(r[k] ?? {}) };
  if (v === undefined) delete r[k][k2]; else r[k][k2] = v;
}

/** Roll one field of a part or link back to an old value, logged as its own edit. */
export function rollBack(b: Board, kind: "part" | "link", id: string, f: string, v: unknown) {
  const o = kind === "part" ? b.parts.find((x) => x.id === id) : b.links.find((x) => x.id === id);
  if (!o) return;
  setField(o, f, v);
  (b as { rollback?: boolean }).rollback = true;
}
