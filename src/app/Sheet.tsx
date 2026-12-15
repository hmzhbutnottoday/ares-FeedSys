// Integrated spec sheet pieces shared by the hover card and the side panel.
import { STANDARDS, MATERIALS, SEALS, type Flag, type Link } from "../compat.ts";
import { tubeId } from "../coldflow.ts";
import { GENERAL, fieldsFor, partOutputs, f0, type Field, type Row } from "./spec.ts";
import { REVIEW } from "./catalog.ts";
import { reviewed, levelOf, type AppBoard, type AppPart, type Checks } from "./model.ts";
import { LINE } from "./icons.ts";

export const SVC: Record<string, string> = { press: "Pressurant", ox: "Oxidizer", fuel: "Fuel", none: "No service" };
const val = (f: Field, v: unknown) => (v === undefined || v === "" ? "" : f.opts ? f.opts[String(v)] ?? String(v) : typeof v === "number" ? `${v}${f.unit ? " " + f.unit : ""}` : String(v));
/** Filled-in values only, as label/value rows. */
export const filled = (fs: Field[], h: Record<string, unknown> = {}): Row[] => fs.map((f) => [f.label, val(f, h[f.k])] as Row).filter((r) => r[1]);

export function generalRows(p: AppPart): Row[] {
  const t = (v: number | null) => (v === null ? "?" : v + " °C");
  return [
    ["Body", MATERIALS[p.material] ?? p.material], ["Seal / seat", SEALS[p.seal] ?? p.seal],
    ["Pressure rating", p.pRating ? p.pRating + " psi" : "Not entered"], ["Temperature", p.tMin === null && p.tMax === null ? "Not entered" : `${t(p.tMin)} to ${t(p.tMax)}`],
    ...filled(GENERAL, p.hyd),
  ];
}
export const inputRows = (p: AppPart) => filled(fieldsFor(p.category), p.hyd);

export const TUBE_OD: Record<string, string> = { "0.125": "1/8 in", "0.1875": "3/16 in", "0.25": "1/4 in", "0.375": "3/8 in", "0.5": "1/2 in", "0.75": "3/4 in", "1": "1 in" };
export function tubeInputRows(l: Link): Row[] {
  const t = l.tube; if (!t) return [["Tubing", "None: direct joint"]];
  return [
    ["Tube", `${t.od ? TUBE_OD[String(t.od)] ?? t.od + " in" : "? OD"} × ${t.wall ?? "?"} in wall`], ["Material", MATERIALS[t.material ?? "ss316"] ?? "?"],
    ["Length", f0(t.len, "ft", 2)], ["Bends", t.bends ? `${t.bends}${t.bendR ? ` at ${t.bendR} in radius` : ""}` : "0"],
    ["Roughness", f0(t.rough ?? 1.5, "µm", 1)], ...(t.ends ? [["End fittings", t.ends] as Row] : []),
  ];
}
export function tubeOutputs(C: Checks, l: Link): Row[] {
  const r = C.sys?.links.get(l.id); if (!r) return [];
  const rows: Row[] = [["Pressure, static", f0(r.sP, "psig")], ["Inlet, flowing", f0(r.fIn, "psig")], ["Outlet, flowing", f0(r.fOut, "psig")]];
  if (r.fIn !== undefined && r.fOut !== undefined) rows.push(["Pressure drop, flowing", f0(r.fIn - r.fOut, "psi", 2)]);
  if (r.vFts !== undefined) rows.push(["Velocity", `${f0(r.vFts, "ft/s", 1)} (${f0(r.vFts * 0.3048, "m/s", 1)})`]);
  if (l.tube) {
    const id = tubeId(l);
    rows.push(["Inner diameter", f0(id, "in", 3)], ["Flow area", f0(r.area, "in²", 4)], ["Internal volume", f0(r.vol, "in³", 2)],
      ["Rating, Barlow", f0(r.rating, "psi")], ["MEOP it sees", f0(r.meop, "psig")]);
    if (r.rating && r.meop) rows.push(["Rating margin", `${(r.rating / r.meop).toFixed(1)}× MEOP`]);
  }
  return rows;
}

const LAB: Record<string, string> = { ok: "OK", warn: "Check", bad: "Red" };
const Dl = ({ rows }: { rows: Row[] }) => rows.length ? <dl>{rows.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : null;
const Flags = ({ f }: { f: Flag[] }) => {
  const s = [...f].sort((a, b) => ({ bad: 0, warn: 1, ok: 2 })[a.level] - ({ bad: 0, warn: 1, ok: 2 })[b.level]);
  return <>{(s.length ? s : [{ level: "ok", msg: "No issues found." } as Flag]).slice(0, 6).map((x, i) => <div key={i} className={"f " + x.level}><i>{LAB[x.level]}</i><span>{x.msg}</span></div>)}
    {s.length > 6 && <div className="more">+{s.length - 6} more in the spec sheet</div>}</>;
};

/** Hover card: the Integrated spec sheet at a glance. */
export function HoverCard({ B, C, t, id, x, y }: { B: AppBoard; C: Checks; t: "part" | "link"; id: string; x: number; y: number }) {
  // beside the cursor, flipped above it in the lower half of the window so it stays on screen
  const W = 340, H = window.innerHeight, left = x + 18 + W > window.innerWidth - 8 ? x - W - 18 : x + 18, low = y > H / 2;
  const style: React.CSSProperties = { left: Math.max(8, left), width: W, ...(low ? { bottom: H - y + 12, maxHeight: y - 20 } : { top: y + 12, maxHeight: H - y - 20 }) };
  if (t === "part") {
    const p = B.parts.find((q) => q.id === id); if (!p) return null;
    const ins = inputRows(p), out = partOutputs(B, C.sys, p).filter((r) => r[1] !== "—");
    const byId = new Map(B.parts.map((q) => [q.id, q]));
    const ports: Row[] = p.ports.map((pt) => {
      const l = B.links.find((q) => (q.a.part === p.id && q.a.port === pt.id) || (q.b.part === p.id && q.b.port === pt.id));
      const o = l ? byId.get(l.a.part === p.id ? l.b.part : l.a.part)?.name : undefined;
      return [pt.name, `${pt.size} ${(STANDARDS[pt.std]?.name ?? pt.std).split(" (")[0]} ${pt.gender}${o ? " → " + o : ", open"}`];
    });
    return <div className="hc" style={style} role="tooltip">
      <div className="hc-k">Integrated spec sheet</div>
      <h3>{p.name}</h3>
      <div className="chips"><span className="chip">{p.category}</span><span className="chip" style={{ background: LINE[p.service], color: "#fff" }}>{SVC[p.service]}</span>
        {p.source === "ai" && <span className="chip warn">AI, verify</span>}{p.tags.map((g) => <span className="chip" key={g}>{g}</span>)}</div>
      <div className="sec">General</div><Dl rows={generalRows(p)} />
      {ins.length > 0 && <><div className="sec">Inputs</div><Dl rows={ins} /></>}
      <div className="sec">Outputs, from the wiring</div>{out.length ? <Dl rows={out} /> : <p className="note">Connect it to a pressure source to see its pressures.</p>}
      <div className="sec">Checks</div><Flags f={C.parts.get(p.id) ?? []} />
      <div className="sec">Ports</div><Dl rows={ports} />
      <div className="sec">Your review {reviewed(p)}/{REVIEW.length}</div><div className="rv"><span style={{ width: `${(100 * reviewed(p)) / REVIEW.length}%` }} /></div>
    </div>;
  }
  const l = B.links.find((q) => q.id === id); if (!l) return null;
  const r = C.sys?.links.get(l.id), up = B.parts.find((q) => q.id === (r?.up ?? l.a.part)), dn = B.parts.find((q) => q.id === (r?.down ?? l.b.part));
  const j = C.links.get(l.id);
  return <div className="hc" style={style} role="tooltip">
    <div className="hc-k">Integrated spec sheet · {l.tube ? "tubing" : "joint"}</div>
    <h3>{up?.name} → {dn?.name}</h3>
    <div className="chips">{r && <span className="chip" style={{ background: LINE[r.side], color: "#fff" }}>{SVC[r.side]}</span>}<span className="chip">{l.tube ? "Tubing" : "Direct joint"}</span>
      <span className="chip" style={{ background: { ok: "#1e8e3e", warn: "#e8a200", bad: "#d93025" }[levelOf(j?.flags)], color: "#fff" }}>{LAB[levelOf(j?.flags)]}</span></div>
    <div className="sec">Inputs</div><Dl rows={tubeInputRows(l)} />
    <div className="sec">Outputs, from the wiring</div><Dl rows={tubeOutputs(C, l).filter((x) => x[1] !== "—")} />
    <div className="sec">Checks</div><Flags f={j?.flags ?? []} />
  </div>;
}

/** One editable input of the spec sheet. */
export function FieldInput({ f, v, set }: { f: Field; v: unknown; set: (v: number | string | undefined) => void }) {
  const lab = f.label + (f.unit ? ` (${f.unit})` : "");
  if (f.opts) return <label data-field={f.k}>{lab}<select value={String(v ?? "")} onChange={(e) => set(e.target.value || undefined)}>{Object.entries(f.opts).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>;
  if (f.text) return <label data-field={f.k}>{lab}<input defaultValue={String(v ?? "")} onChange={(e) => set(e.target.value.trim() || undefined)} /></label>;
  return <label data-field={f.k}>{lab}<input type="number" step="any" inputMode="decimal" defaultValue={typeof v === "number" ? v : ""}
    onChange={(e) => { const s = e.target.value.trim(), n = parseFloat(s); set(s === "" || !isFinite(n) ? undefined : n); }} /></label>;
}
export { Dl, Flags };
