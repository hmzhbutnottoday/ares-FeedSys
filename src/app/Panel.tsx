import { useState } from "react";
import { STANDARDS, MATERIALS, SEALS, BOARD_FLUIDS, type Flag, type Gender, type Service, type Tube, type Link } from "../compat.ts";
import { CATS, CATALOG, REVIEW } from "./catalog.ts";
import { reviewed, levelOf, fromCatalog, newPart, port, type AppBoard, type AppPart, type Checks, type Sel } from "./model.ts";
import { aiLookup, nameFromUrl } from "./ai.ts";
import { GENERAL, FAMILY, fieldsFor, partOutputs } from "./spec.ts";
import { rollBack } from "../history.ts";
import { FieldInput, Dl, tubeOutputs, TUBE_OD, SVC } from "./Sheet.tsx";
import { iconSvg, LINE } from "./icons.ts";
import { ReviewBar, focusSel } from "./Review.tsx";
import { legMdotCalc, legPerPsiCalc, gasScfmCalc, type Calc } from "./calc.ts";
import { PortGlyph, portSides, type PortInfo } from "./ports.tsx";
import { ZONE_COLORS, partsIn } from "./ZoneNode.tsx";

export type Tab = "add" | "sel" | "calc" | "cold" | "file";
type Mut = (fn: (b: AppBoard) => void, snap?: boolean | "skip") => void;
interface Props {
  B: AppBoard; C: Checks; sel: Sel; tab: Tab; rev: number; cloud: string;
  setTab: (t: Tab) => void; select: (s: Sel) => void; mutate: Mut; place: (p: AppPart) => void;
  load: (b: AppBoard) => void; status: (s: string) => void;
  onCalc?: (id: string) => void; refresh?: () => void;
}

const LABEL: Record<string, string> = { ok: "OK", warn: "Check", bad: "Red" };
export const FlagRow = ({ f, i }: { f: Flag; i?: number }) => <div className={"flag " + f.level} data-flag={i}><i>{LABEL[f.level]}</i><span>{f.msg}</span></div>;
const Opts = ({ o }: { o: Record<string, string | { name: string }> }) => <>{Object.entries(o).map(([k, n]) => <option key={k} value={k}>{typeof n === "string" ? n : n.name}</option>)}</>;
const num = (s: string) => (s.trim() === "" ? undefined : isFinite(parseFloat(s)) ? parseFloat(s) : undefined);

export default function Panel(props: Props) {
  const { tab, setTab } = props;
  const tabs: [Tab, string][] = [["sel", "Integrated spec sheet"], ["calc", "Hand calc"], ["add", "Library"], ["cold", "Cold flow"], ["file", "Board data"]];
  const onCalc = (id: string) => { setTab("calc"); setTimeout(() => focusSel(`[data-calc="${CSS.escape(id)}"]`), 160); };
  const P = { ...props, onCalc };
  return (
    <aside>
      <div className="tabs" role="tablist">
        {tabs.map(([t, n]) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{n}</button>)}
      </div>
      <div className="pane">
        {tab === "add" && <Add {...P} />}
        {tab === "sel" && (props.sel?.t === "part" ? <PartEdit key={props.sel.id + ":" + props.rev} {...P} /> : props.sel?.t === "link" ? <LinkView key={props.sel.id + ":" + props.rev} {...P} /> : props.sel?.t === "group" ? <GroupEdit key={props.sel.id + ":" + props.rev} {...P} /> : <p className="note">Integrated spec sheet: select a part or a line on the board to see its inputs, and the pressures and checks it gets from how it is wired.</p>)}
        {tab === "calc" && <HandCalc {...P} />}
        {tab === "cold" && <Cold {...P} />}
        {tab === "file" && <File {...P} />}
      </div>
    </aside>
  );
}

/** A group box: name, color, the parts inside it. Parts are never deleted with the group. */
function GroupEdit({ B, sel, mutate, select }: Props) {
  const g = B.groups?.find((x) => x.id === sel?.id);
  if (!g) return <p className="note">This group was removed.</p>;
  const set = (f: (x: NonNullable<typeof g>) => void, snap = false) => mutate((b) => { const x = b.groups?.find((y) => y.id === g.id); if (x) f(x); }, snap);
  const ins = partsIn(g, B.parts);
  return <>
    <div className="card"><h3>Group</h3>
      <label>Name<input defaultValue={g.name} onChange={(e) => set((x) => { x.name = e.target.value; })} /></label>
      <div className="swatches" role="radiogroup" aria-label="Color">
        {Object.entries(ZONE_COLORS).map(([k, [n, c]]) => <button key={k} type="button" role="radio" aria-checked={g.color === k} title={n} aria-label={n}
          className={"swatch" + (g.color === k ? " on" : "")} style={{ background: c }} onClick={() => set((x) => { x.color = k; }, true)} />)}
      </div>
      <p className="note">Drag the name bar on the board to move the group with every part whose icon center sits inside it. Size it with the corner handles; a part you drag in or out joins or leaves the group.</p>
      <div className="row"><button type="button" className="ghost sm" onClick={() => { mutate((b) => { b.groups = (b.groups ?? []).filter((x) => x.id !== g.id); }, true); select(null); }}>Remove group (parts stay)</button></div>
    </div>
    <div className="card"><h3>Parts inside ({ins.length})</h3>
      {ins.length ? <ul className="glist">{ins.map((p) => <li key={p.id}><button type="button" className="linkish" onClick={() => select({ t: "part", id: p.id })}>{p.name}</button></li>)}</ul>
        : <p className="note">No parts inside yet. Size the box over the parts you want in this group.</p>}
    </div>
  </>;
}

function Add({ place, status }: Props) {
  const [url, setUrl] = useState(""), [msg, setMsg] = useState("AI searches the web for the part's specs and fills in the form. Always check them against the datasheet."), [busy, setBusy] = useState(false);
  const go = async () => {
    if (!/^https?:\/\//.test(url)) { setMsg("Paste a full product page URL first."); return; }
    setBusy(true);
    try { const p = await aiLookup(url, setMsg); if (p) { place(p); status("Added from link: check every value"); } }
    finally { setBusy(false); }
  };
  return <>
    <div className="card"><h3>From a product link</h3>
      <label>Product page URL<input type="url" value={url} placeholder="https://…" inputMode="url" onChange={(e) => setUrl(e.target.value)} /></label>
      <div className="row"><button type="button" disabled={busy} onClick={go}>{busy ? "Looking up…" : "Look up specs with AI"}</button>
        <button type="button" className="ghost" onClick={() => place(newPart({ url, name: url ? nameFromUrl(url) : "New part" }))}>Add with link, fill in myself</button></div>
      <p className="note" role="status">{msg}</p></div>
    <div className="card"><h3>Starter parts</h3><p className="note">Generic parts with typical ratings. Edit them to match your real hardware.</p>
      <div className="cat">{CATALOG.map((c, i) => (
        <button key={i} type="button" onClick={() => place(fromCatalog(c))}>{c.name}
          <small>{[...new Set(c.ports.map((p) => p[2] + " " + STANDARDS[p[1]].name.split(" ")[0]))].join(", ")}</small></button>))}</div></div>
    <button type="button" className="ghost" onClick={() => place(newPart())}>Blank part, fill in manually</button>
  </>;
}

function PartEdit({ B, C, sel, mutate, select, place, onCalc, refresh }: Props) {
  const p = B.parts.find((x) => x.id === sel!.id);
  if (!p) return <p className="note">That part was removed.</p>;
  const set = (fn: (q: AppPart) => void) => mutate((b) => { const q = b.parts.find((x) => x.id === p.id); if (q) fn(q); });
  const safeUrl = /^https:\/\//.test(p.url ?? "") ? p.url : "";
  const setH = (k: string) => (v: number | string | undefined) => set((q) => { q.hyd = { ...(q.hyd ?? {}) }; if (v === undefined) delete q.hyd[k]; else q.hyd[k] = v; });
  const out = partOutputs(B, C.sys, p);
  return <>
    <ReviewBar flags={C.parts.get(p.id) ?? []} part={p} />
    <div className="sheet-h"><svg viewBox="0 0 48 48" width="52" height="52" dangerouslySetInnerHTML={{ __html: iconSvg(p) }} />
      <div><div className="note">Integrated spec sheet</div><h2>{p.name}</h2><div className="note">{p.category} · <span style={{ color: LINE[p.service], fontWeight: 600 }}>{SVC[p.service]}</span></div></div></div>
    <Conns B={B} C={C} p={p} select={select} />
    <div className="card"><h3>Outputs, from how it is wired</h3>
      <Dl rows={out} onCalc={onCalc} />
      <p className="note">Static: no flow, regulators at lock-up. Flowing: regulators at set point, liquid legs from the cold-flow solve. Change an input below and these update.</p></div>
    <div className="card"><h3>General</h3>
      <label data-field="name">Name<input defaultValue={p.name} onChange={(e) => set((q) => { q.name = e.target.value; })} /></label>
      <div className="grid2">
        <label>Family<select value={p.category} onChange={(e) => set((q) => { q.category = e.target.value; })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label data-field="service">Service<select value={p.service} onChange={(e) => set((q) => { q.service = e.target.value as Service; })}><Opts o={{ ox: "Oxidizer", fuel: "Fuel", press: "Pressurant", none: "Not set" }} /></select></label>
      </div>
      <label>Link{safeUrl && <> · <a href={safeUrl} target="_blank" rel="noopener">open</a></>}<input type="url" defaultValue={p.url} placeholder="https://…" onChange={(e) => set((q) => { q.url = e.target.value; })} /></label>
      <label data-field="tags">Tags (comma separated, e.g. O2 clean, flight)<input defaultValue={p.tags.join(", ")} onChange={(e) => set((q) => { q.tags = e.target.value.split(",").map((s) => s.trim()).filter(Boolean); })} /></label>
      <div className="grid2">
        <label data-field="material">Body material<select value={p.material} onChange={(e) => set((q) => { q.material = e.target.value; })}><Opts o={MATERIALS} /></select></label>
        <label data-field="seal">Seal / seat<select value={p.seal} onChange={(e) => set((q) => { q.seal = e.target.value; })}><Opts o={SEALS} /></select></label>
      </div>
      <div className="grid3">
        <label data-field="pRating">Rating (psi)<input type="number" step="any" defaultValue={p.pRating || ""} onChange={(e) => set((q) => { q.pRating = num(e.target.value) ?? 0; })} /></label>
        <label data-field="tMin">Min °C<input type="number" step="any" defaultValue={p.tMin ?? ""} onChange={(e) => set((q) => { q.tMin = num(e.target.value) ?? null; })} /></label>
        <label data-field="tMax">Max °C<input type="number" step="any" defaultValue={p.tMax ?? ""} onChange={(e) => set((q) => { q.tMax = num(e.target.value) ?? null; })} /></label>
      </div>
      <div className="grid2">{GENERAL.map((f) => <FieldInput key={f.k} f={f} v={p.hyd?.[f.k]} set={setH(f.k)} />)}</div>
      <label>Notes<textarea className="notes" defaultValue={p.notes} onChange={(e) => set((q) => { q.notes = e.target.value; })} /></label>
    </div>
    <div className="card"><h3>Inputs: {p.category}</h3>
      <div className="grid2">{fieldsFor(p.category).map((f) => <FieldInput key={f.k} f={f} v={p.hyd?.[f.k]} set={setH(f.k)} />)}</div>
      <p className="note">{p.category === "Regulator" ? "Inlet rating comes from the Rating field above." : p.category === "Tank" ? "Pressurant bottle: pressure when full and at swap. Run tank: leave pressure blank if a regulator sets it." : "Values marked with a unit feed the cold-flow and pressure checks. Leave blank what you don't know."}</p></div>
    <div className="card"><h3>Checks</h3>{(C.parts.get(p.id) ?? []).length ? C.parts.get(p.id)!.map((f, i) => <FlagRow key={i} i={i} f={f} />) : <FlagRow f={{ level: "ok", msg: "No issues found." }} />}</div>
    <div className="card" data-field="review"><h3>Your review ({reviewed(p)} of {REVIEW.length})</h3>
      {REVIEW.map(([k, t]) => <label key={k} className="chk"><input type="checkbox" checked={!!p.review?.[k]} onChange={(e) => set((q) => { q.review = { ...(q.review ?? {}), [k]: e.target.checked }; })} />{t}</label>)}</div>
    <div className="card" data-field="ports"><h3>Ports</h3>
      {p.ports.map((pt, i) => {
        const S = STANDARDS[pt.std];
        return <div className="port" key={pt.id} data-field={"port:" + pt.id}>
          <div className="row"><PortGlyph pt={pt} size={26} /><input aria-label="Port name" defaultValue={pt.name} style={{ flex: 1 }} onChange={(e) => set((q) => { q.ports[i].name = e.target.value; })} />
            <button type="button" className="ghost sm" aria-label="Remove port" onClick={() => mutate((b) => { const q = b.parts.find((x) => x.id === p.id)!; q.ports.splice(i, 1); b.links = b.links.filter((l) => !(l.a.part === p.id && l.a.port === pt.id) && !(l.b.part === p.id && l.b.port === pt.id)); }, true)}>✕</button></div>
          <div className="grid3">
            <select aria-label="Standard" value={pt.std} onChange={(e) => set((q) => { const o = q.ports[i], N = STANDARDS[e.target.value]; o.std = e.target.value; if (!N.sizes.includes(o.size)) o.size = N.sizes[Math.min(2, N.sizes.length - 1)]; if (!N.genders.includes(o.gender)) o.gender = N.genders[0]; })}><Opts o={STANDARDS} /></select>
            <select aria-label="Size" value={pt.size} onChange={(e) => set((q) => { q.ports[i].size = e.target.value; })}>{(S?.sizes ?? []).map((z) => <option key={z}>{z}</option>)}</select>
            <select aria-label="Gender" value={pt.gender} onChange={(e) => set((q) => { q.ports[i].gender = e.target.value as Gender; })}>{(S?.genders ?? ["male", "female"]).map((g) => <option key={g}>{g}</option>)}</select>
          </div></div>;
      })}
      <button type="button" className="ghost sm" onClick={() => mutate((b) => { const q = b.parts.find((x) => x.id === p.id)!; q.ports.push(port("Port " + (q.ports.length + 1), "npt", "1/4", "female")); }, true)}>Add port</button></div>
    <History item={p} restore={(f, v) => { mutate((b) => rollBack(b, "part", p.id, f, v), true); refresh?.(); }} />
    <div className="row">
      <button type="button" className="ghost" onClick={() => { const c: AppPart = JSON.parse(JSON.stringify(p)); delete c.hist; c.id = Math.random().toString(36).slice(2, 9); c.ports.forEach((q) => (q.id = Math.random().toString(36).slice(2, 9))); c.x += 32; c.y += 32; place(c); }}>Duplicate</button>
      <button type="button" className="ghost" onClick={() => { mutate((b) => { b.parts = b.parts.filter((x) => x.id !== p.id); b.links = b.links.filter((l) => l.a.part !== p.id && l.b.part !== p.id); }, true); select(null); }}>Delete part</button>
    </div>
  </>;
}

/** Inlet and outlet connections of a part, each with its connection-type symbol. */
function Conns({ B, C, p, select }: { B: AppBoard; C: Checks; p: AppPart; select: (s: Sel) => void }) {
  const all = portSides(B, C, p);
  const groups: [string, PortInfo[]][] = [["Inlet", all.filter((x) => x.side === "in")], ["Outlet", all.filter((x) => x.side === "out")], ["Other ports", all.filter((x) => x.side === "other")]];
  const row = ({ pt, link, to, toPort }: PortInfo) => {
    const sn = (q: typeof pt) => { const n = (STANDARDS[q.std]?.name ?? q.std).split(" (")[0]; return (n.includes(q.size) ? n : q.size + " " + n) + " " + q.gender; };
    const body = <>
      <PortGlyph pt={pt} size={44} />
      <span className="ct"><b>{sn(pt)}</b><span className="note">{pt.name}</span>
        {to ? <span className="cto">→ {to.name}{toPort ? ` (${sn(toPort)})` : ""}</span> : <span className="cto open">Open: cap, plug or connect it</span>}</span></>;
    return link ? <button type="button" key={pt.id} className="conn" title="Open this connection" onClick={() => select({ t: "link", id: link })}>{body}</button>
      : <div key={pt.id} className="conn" data-field={"port:" + pt.id}>{body}</div>;
  };
  return <div className="card conns"><h3>Connections</h3>
    {groups.map(([n, xs]) => xs.length > 0 && <div key={n} className="cgroup"><div className="cg-h">{n}{xs.length > 1 ? ` (${xs.length})` : ""}</div>{xs.map(row)}</div>)}
    {!p.ports.length && <p className="note">No ports yet. Add them under Ports below.</p>}
  </div>;
}

function LinkView({ B, C, sel, mutate, select, onCalc, refresh }: Props) {
  const l = B.links.find((x) => x.id === sel!.id);
  if (!l) return <p className="note">That connection was removed.</p>;
  const r = C.sys?.links.get(l.id);
  const upId = r?.up ?? l.a.part, upEnd = l.a.part === upId ? l.a : l.b, dnEnd = l.a.part === upId ? l.b : l.a;
  const pa = B.parts.find((x) => x.id === upEnd.part)!, pb = B.parts.find((x) => x.id === dnEnd.part)!;
  const a = pa.ports.find((x) => x.id === upEnd.port)!, b = pb.ports.find((x) => x.id === dnEnd.port)!;
  const j = C.links.get(l.id) ?? { flags: [], procedure: [] };
  const setT = (fn: (t: Tube) => void) => mutate((bb) => { const q = bb.links.find((x) => x.id === l.id); if (q) { q.tube = { ...(q.tube ?? {}) }; fn(q.tube); } });
  const nT = (k: "od" | "wall" | "len" | "bends" | "bendR" | "rough") => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setT((t) => { const v = num(e.target.value); if (v === undefined) delete t[k]; else t[k] = v; });
  const side = (p: AppPart, pt: typeof a, w: string) => <div className="conn static"><PortGlyph pt={pt} /><div><span className="note">{w}</span> <b>{p.name}</b><div className="note">{pt.name}: {pt.size} {STANDARDS[pt.std]?.name ?? pt.std}, {pt.gender}</div></div></div>;
  const t = l.tube;
  return <>
    <ReviewBar flags={j.flags} />
    <div className="sheet-h"><div><div className="note">Integrated spec sheet · {t ? "tubing" : "joint"}</div><h2>{pa.name} → {pb.name}</h2>
      {r && <div className="note"><span style={{ color: LINE[r.side], fontWeight: 600 }}>{SVC[r.side]}</span> line. Flow direction comes from the pressure source.</div>}</div></div>
    <div className="card"><h3>Outputs, from how it is wired</h3><Dl rows={tubeOutputs(C, l, B)} onCalc={onCalc} /></div>
    <div className="card" data-field="ends"><h3>Ends</h3>{side(pa, a, "From")}{side(pb, b, "To")}</div>
    <div className="card"><h3>Inputs: tubing</h3>
      <div className="row" role="radiogroup" aria-label="Connection type">
        <label className="chk"><input type="radio" name={"tt" + l.id} checked={!t} onChange={() => mutate((bb) => { const q = bb.links.find((x) => x.id === l.id); if (q) delete q.tube; }, true)} />Direct joint</label>
        <label className="chk"><input type="radio" name={"tt" + l.id} checked={!!t} onChange={() => mutate((bb) => { const q = bb.links.find((x) => x.id === l.id); if (q) q.tube = { od: 0.25, wall: 0.035, material: "ss316" }; }, true)} />Tubing between the ends</label>
      </div>
      {t && <><div className="grid2">
        <label data-field="tube.od">Outer diameter<select value={String(t.od ?? "")} onChange={nT("od")}><option value="">Not set</option>{Object.entries(TUBE_OD).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <label data-field="tube.wall">Wall (in)<input type="number" step="any" inputMode="decimal" defaultValue={t.wall ?? ""} onChange={nT("wall")} /></label>
        <label data-field="tube.material">Material<select value={t.material ?? "ss316"} onChange={(e) => setT((x) => { x.material = e.target.value; })}><Opts o={MATERIALS} /></select></label>
        <label data-field="tube.len">Length (ft)<input type="number" step="any" inputMode="decimal" defaultValue={t.len ?? ""} onChange={nT("len")} /></label>
        <label>Bends<input type="number" step="1" inputMode="numeric" defaultValue={t.bends ?? ""} onChange={nT("bends")} /></label>
        <label>Bend radius (in)<input type="number" step="any" inputMode="decimal" defaultValue={t.bendR ?? ""} onChange={nT("bendR")} /></label>
        <label>Roughness (µm)<input type="number" step="any" inputMode="decimal" defaultValue={t.rough ?? ""} placeholder="1.5 drawn tube" onChange={nT("rough")} /></label>
        <label>End fittings<input defaultValue={t.ends ?? ""} placeholder="e.g. Swagelok nut + ferrules" onChange={(e) => setT((x) => { x.ends = e.target.value || undefined; })} /></label>
      </div><p className="note">Common sizes: 1/4 × 0.035 and 3/8 × 0.035 or 0.049 seamless 316. Bends add K 0.3 each to the pressure drop.</p></>}
      {!t && <p className="note">A direct joint is two fittings threaded or made up together with no tubing in between.</p>}
    </div>
    <div className="card"><h3>Checks</h3>{j.flags.map((f, i) => <FlagRow key={i} i={i} f={f} />)}</div>
    {levelOf(j.flags) !== "bad" && <div className="card"><h3>How to make this joint</h3><p className="note">{STANDARDS[a.std]?.seal}</p><ol className="proc">{j.procedure.map((s, i) => <li key={i}>{s}</li>)}</ol></div>}
    <History item={l} restore={(f, v) => { mutate((bb) => rollBack(bb, "link", l.id, f, v), true); refresh?.(); }} />
    <button type="button" className="ghost" onClick={() => { mutate((bb) => { bb.links = bb.links.filter((x) => x.id !== l.id); }, true); select(null); }}>Delete connection</button>
  </>;
}

const LBM = 2.20462;
function Cold({ B, C, mutate, onCalc }: Props) {
  const cf = C.cold;
  const src = cf?.pFull ? `Pressurant source: ${cf.pFull} psig full, ${isFinite(cf.pSwap) ? cf.pSwap : "?"} psig at swap.` : "Add a pressurant Tank (service: pressurant) with its full and swap pressures.";
  return <>
    <div className="card"><h3>Cold flow</h3>
      <p className="note">Steady flow from each run tank through the wired parts to its injector. Liquid drops use Darcy friction, Cv and orifice equations (Bernoulli with losses); gas checks use the Cv and choked-orifice equations. {src}</p>
      <label>Back pressure at the injector (psig, 0 = open catch)<input type="number" step="any" inputMode="decimal" defaultValue={B.pBack ?? 0} onChange={(e) => { const v = num(e.target.value); if (v !== undefined && v >= 0) mutate((b) => { b.pBack = v; }); }} /></label></div>
    {!cf ? <p className="note">Cold-flow solver hit an error.</p> : (["ox", "fuel"] as const).map((k) => {
      const L = cf.legs[k], name = k === "ox" ? "Oxidizer leg" : "Fuel leg", fl = BOARD_FLUIDS[k === "ox" ? B.ox : B.fuel]?.name ?? "";
      if (!L.ok) return <div className="card" key={k}><h3>{name} · {fl}</h3><p>{L.why}</p></div>;
      const tot = L.drops!.reduce((a, d) => a + d.dpPsi, 0) || 1;
      return <div className="card" key={k}><h3>{name} · {fl}</h3>
        <div className="counts"><div><b>{(L.mdot! * LBM).toFixed(2)}</b>lbm/s ({L.mdot!.toFixed(3)} kg/s)<IB id={`leg:${k}:mdot`} on={onCalc} /></div><div><b>{(L.perPsi! * 100).toFixed(2)}%</b>flow change per psi<IB id={`leg:${k}:perpsi`} on={onCalc} /></div><div><b>{L.scfm!.toFixed(1)}</b>scfm N2 to hold {L.pTank} psig<IB id={`leg:${k}:scfm`} on={onCalc} /></div></div>
        <div className="note">Tank at {L.pTank} psig{L.regulator ? " from " + L.regulator.name : ""}, discharging to {B.pBack ?? 0} psig.</div>
        {L.drops!.map((d, i) => <div className="dbar" key={i}><span>{d.label}</span><span className="track"><span style={{ width: `${(100 * d.dpPsi / tot).toFixed(1)}%`, background: k === "ox" ? "#2f6fc9" : "#d0333f" }} /></span><span className="v">{d.dpPsi.toFixed(1)} psi</span></div>)}
        {L.skipped!.length > 0 && <p className="note">Left out (no values entered): {L.skipped!.join(", ")}.</p>}
      </div>;
    })}
    <p className="note">Regulator, orifice and relief checks show on each part and in Red flags. Hot-fire mode (chemistry, chamber pressure) comes later.</p>
  </>;
}

function File({ B, cloud, mutate, load, status }: Props) {
  const [txt, setTxt] = useState(() => JSON.stringify(B));
  const parse = (s: string) => { try { const o = JSON.parse(s); if (!Array.isArray(o.parts) || !Array.isArray(o.links)) throw new Error("not a board"); load(o); status("Loaded"); } catch (e) { status("Could not load: " + (e as Error).message); } };
  return <>
    <div className="card"><h3>Board</h3><label>Name<input defaultValue={B.name} onChange={(e) => mutate((b) => { b.name = e.target.value; })} /></label><p className="note">{cloud}</p></div>
    <div className="card"><h3>Copy or load JSON</h3>
      <div className="row"><button type="button" onClick={() => navigator.clipboard.writeText(JSON.stringify(B)).then(() => status("Copied"), () => status("Copy blocked: select the text and copy it"))}>Copy board JSON</button>
        <button type="button" className="ghost" onClick={() => parse(txt)}>Load pasted JSON</button></div>
      <textarea aria-label="Board JSON" spellCheck={false} value={txt} onChange={(e) => setTxt(e.target.value)} />
      <label>Or load a .json file<input type="file" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; if (f) f.text().then(parse); e.target.value = ""; }} /></label></div>
    <div className="card"><h3>Start over</h3><button type="button" className="ghost" onClick={() => mutate((b) => { b.parts = []; b.links = []; }, true)}>Clear the board</button><p className="note">Undo brings it back.</p></div>
  </>;
}

// ---------- edit history ----------
const BASE: Record<string, string> = { name: "Name", category: "Family", service: "Service", material: "Body material", seal: "Seal / seat", pRating: "Rating (psi)",
  tMin: "Min °C", tMax: "Max °C", url: "Link", notes: "Notes", tags: "Tags", source: "Source", tube: "Tubing" };
const TUBE_LAB: Record<string, string> = { od: "Tube OD", wall: "Tube wall", material: "Tube material", len: "Tube length", bends: "Bends", bendR: "Bend radius", rough: "Roughness", ends: "End fittings" };
function fieldLabel(f: string, item: AppPart | { ports?: undefined }): string {
  if (BASE[f]) return BASE[f];
  const [k, k2] = f.split(".");
  if (k === "hyd") return [...GENERAL, ...Object.values(FAMILY).flat()].find((x) => x.k === k2)?.label ?? k2;
  if (k === "review") return "Review: " + (REVIEW.find(([r]) => r === k2)?.[1] ?? k2);
  if (k === "tube") return TUBE_LAB[k2] ?? k2;
  const pm = /^port\.(.+)\.(name|std|size|gender)$/.exec(f);
  if (pm) return `Port "${item.ports?.find((p) => p.id === pm[1])?.name ?? "?"}" ${pm[2] === "std" ? "standard" : pm[2]}`;
  return f;
}
const show = (v: unknown) => {
  if (v === undefined || v === null || v === "") return "blank";
  if (typeof v === "boolean") return v ? "checked" : "unchecked";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return s.length > 48 ? s.slice(0, 47) + "…" : s;
};
const when = (t: number) => new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Every logged value change on a part or connection, newest first, each with a roll back button. */
export function History({ item, restore }: { item: AppPart | Link; restore: (f: string, v: unknown) => void }) {
  const [all, setAll] = useState(false);
  const h = [...(item.hist ?? [])].reverse(), vis = all ? h : h.slice(0, 12);
  return <div className="card" data-field="history"><h3>Edit history ({h.length})</h3>
    {!h.length ? <p className="note">No edits yet. Every value you change here is logged, so a wrong entry can be rolled back.</p> :
      <ol className="hist">{vis.map((e, i) => <li key={i}>
        <div className="hl1"><b>{fieldLabel(e.f, item as AppPart)}</b><span className="note">{when(e.t)}</span></div>
        <div className="hl2"><s>{show(e.from)}</s> → <span>{show(e.to)}</span>
          <button type="button" className="ghost sm" title={`Set ${fieldLabel(e.f, item as AppPart)} back to ${show(e.from)}`} onClick={() => restore(e.f, e.from)}>Roll back</button></div>
      </li>)}</ol>}
    {h.length > 12 && <button type="button" className="ghost sm" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${h.length}`}</button>}
    <p className="note">Roll back sets that one field to its old value and logs it as a new edit. Undo (Ctrl+Z) still steps back through whole changes.</p>
  </div>;
}

const IB = ({ id, on }: { id: string; on?: (id: string) => void }) => on ? <button type="button" className="ib" title="How this is calculated" onClick={() => on(id)}>i</button> : null;

/** Leg-level calcs: mass flow, sensitivity and pressurant flow for each solved leg. */
function legCalcs(B: AppBoard, C: Checks): Calc[] {
  const out: Calc[] = [];
  for (const k of ["ox", "fuel"] as const) {
    const L = C.cold?.legs[k], fid = k === "ox" ? B.ox : B.fuel;
    if (!L?.ok) continue;
    out.push(legMdotCalc(`leg:${k}:mdot`, L, B.pBack ?? 0, fid), legPerPsiCalc(`leg:${k}:perpsi`, L), gasScfmCalc(`leg:${k}:scfm`, L, fid));
  }
  return out;
}

/** Hand calc: every equation behind the numbers, with its inputs and outputs. */
function HandCalc({ B, C, sel, setTab }: Props) {
  const p = sel?.t === "part" ? B.parts.find((x) => x.id === sel.id) : undefined, l = sel?.t === "link" ? B.links.find((x) => x.id === sel.id) : undefined;
  const rows = p ? partOutputs(B, C.sys, p) : l ? tubeOutputs(C, l, B) : [];
  const seen = new Set<string>(), mine: Calc[] = [];
  for (const r of rows) { const c = r[2]; if (c && !seen.has(c.id)) { seen.add(c.id); mine.push(c); } }
  const legs = legCalcs(B, C).filter((c) => !seen.has(c.id));
  const who = p?.name ?? (l ? "the selected line" : "");
  const Card = ({ c }: { c: Calc }) => <div className="card calc" data-calc={c.id}>
    <h3>{c.title}</h3>
    <pre className="eq">{c.eq}</pre>
    {c.vars.length > 0 && <table className="vars"><thead><tr><th>Input</th><th>Value</th><th>What it is</th></tr></thead>
      <tbody>{c.vars.map(([k, v, w], i) => <tr key={i}><td className="sym">{k}</td><td>{v}</td><td className="note">{w}</td></tr>)}</tbody></table>}
    {c.result && <div className="res">{c.result}</div>}
    {c.note && <p className="note">{c.note}</p>}
  </div>;
  return <>
    <div className="card"><h3>Hand calc</h3><p className="note">Every calculated figure in the spec sheet has an <b className="ib static">i</b> button that brings you here. Each card shows the equation the app used, the inputs with their values, and the result, so you can check it by hand.</p>
      {(p || l) && <button type="button" className="ghost sm" onClick={() => setTab("sel")}>Back to the spec sheet</button>}</div>
    {(p || l) && <><div className="calc-h">For {who}</div>{mine.length ? mine.map((c) => <Card key={c.id} c={c} />) : <p className="note">No calculated figures for this one yet: wire it to a pressure source.</p>}</>}
    {!p && !l && <p className="note">Select a part or a line to see its calculations. The leg solves are below.</p>}
    {legs.length > 0 && <><div className="calc-h">Leg solves</div>{legs.map((c) => <Card key={c.id} c={c} />)}</>}
  </>;
}
