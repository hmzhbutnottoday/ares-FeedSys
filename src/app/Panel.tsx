import { useState } from "react";
import { STANDARDS, MATERIALS, SEALS, BOARD_FLUIDS, type Flag, type Gender, type Service } from "../compat.ts";
import { HYD } from "../coldflow.ts";
import { CATS, CATALOG, REVIEW } from "./catalog.ts";
import { reviewed, levelOf, fromCatalog, newPart, port, type AppBoard, type AppPart, type Checks, type Sel } from "./model.ts";
import { aiLookup, nameFromUrl } from "./ai.ts";

export type Tab = "flags" | "add" | "sel" | "cold" | "file";
type Mut = (fn: (b: AppBoard) => void, snap?: boolean | "skip") => void;
interface Props {
  B: AppBoard; C: Checks; sel: Sel; tab: Tab; rev: number; cloud: string;
  setTab: (t: Tab) => void; select: (s: Sel) => void; mutate: Mut; place: (p: AppPart) => void;
  load: (b: AppBoard) => void; status: (s: string) => void;
}

const LABEL: Record<string, string> = { ok: "OK", warn: "Check", bad: "Red" };
export const FlagRow = ({ f }: { f: Flag }) => <div className={"flag " + f.level}><i>{LABEL[f.level]}</i><span>{f.msg}</span></div>;
const Opts = ({ o }: { o: Record<string, string | { name: string }> }) => <>{Object.entries(o).map(([k, n]) => <option key={k} value={k}>{typeof n === "string" ? n : n.name}</option>)}</>;
const num = (s: string) => (s.trim() === "" ? undefined : isFinite(parseFloat(s)) ? parseFloat(s) : undefined);

export default function Panel(props: Props) {
  const { tab, setTab } = props;
  const tabs: [Tab, string][] = [["flags", "Red flags"], ["add", "Add"], ["sel", "Selected"], ["cold", "Cold flow"], ["file", "File"]];
  return (
    <aside>
      <div className="tabs" role="tablist">
        {tabs.map(([t, n]) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{n}</button>)}
      </div>
      <div className="pane">
        {tab === "flags" && <Flags {...props} />}
        {tab === "add" && <Add {...props} />}
        {tab === "sel" && (props.sel?.t === "part" ? <PartEdit key={props.sel.id + ":" + props.rev} {...props} /> : props.sel?.t === "link" ? <LinkView {...props} /> : <p className="note">Select a part or a connection on the board to see and edit it here.</p>)}
        {tab === "cold" && <Cold {...props} />}
        {tab === "file" && <File {...props} />}
      </div>
    </aside>
  );
}

function Flags({ B, C, select }: Props) {
  const byId = new Map(B.parts.map((p) => [p.id, p]));
  type G = { t: "part" | "link"; id: string; who: string; f: Flag[]; rv?: number };
  const groups: G[] = B.parts.map((p) => ({ t: "part", id: p.id, who: p.name, f: C.parts.get(p.id) ?? [], rv: reviewed(p) }));
  for (const l of B.links) {
    const f = (C.links.get(l.id)?.flags ?? []).filter((x) => x.level !== "ok");
    if (f.length) groups.push({ t: "link", id: l.id, who: `Joint: ${byId.get(l.a.part)?.name} → ${byId.get(l.b.part)?.name}`, f });
  }
  const rank = (g: G) => ({ bad: 0, warn: 1, ok: 2 })[levelOf(g.f)];
  groups.sort((a, b) => rank(a) - rank(b));
  const all = groups.flatMap((g) => g.f);
  const okLinks = B.links.filter((l) => levelOf(C.links.get(l.id)?.flags) === "ok").length;
  const done = B.parts.filter((p) => reviewed(p) === REVIEW.length).length;
  return <>
    <div className="counts">
      <div className="r"><b>{all.filter((f) => f.level === "bad").length}</b>red flags</div>
      <div className="a"><b>{all.filter((f) => f.level === "warn").length}</b>to check</div>
      <div className="g"><b>{okLinks}</b>good joints</div>
      <div><b>{done}/{B.parts.length}</b>reviewed</div>
    </div>
    {groups.length ? groups.map((g) => (
      <button key={g.t + g.id} type="button" className="fl" onClick={() => select({ t: g.t, id: g.id })}>
        <b>{g.who}{g.t === "part" && <span className="note"> · review {g.rv}/{REVIEW.length}</span>}</b>
        {g.f.length ? g.f.map((f, i) => <FlagRow key={i} f={f} />) : <FlagRow f={{ level: "ok", msg: "No issues found." }} />}
      </button>
    )) : <p className="note">Nothing on the board yet.</p>}
    <p className="note">These are basic screening checks from general guidance. Confirm ratings and material compatibility with each manufacturer's datasheet.</p>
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

function PartEdit({ B, C, sel, mutate, select, place }: Props) {
  const p = B.parts.find((x) => x.id === sel!.id);
  if (!p) return <p className="note">That part was removed.</p>;
  const set = (fn: (q: AppPart) => void) => mutate((b) => { const q = b.parts.find((x) => x.id === p.id); if (q) fn(q); });
  const safeUrl = /^https:\/\//.test(p.url ?? "") ? p.url : "";
  const hyd = HYD[p.category];
  return <>
    <div className="card">
      <label>Name<input defaultValue={p.name} onChange={(e) => set((q) => { q.name = e.target.value; })} /></label>
      <div className="grid2">
        <label>Category<select value={p.category} onChange={(e) => set((q) => { q.category = e.target.value; })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Service<select value={p.service} onChange={(e) => set((q) => { q.service = e.target.value as Service; })}><Opts o={{ ox: "Oxidizer", fuel: "Fuel", press: "Pressurant", none: "Not set" }} /></select></label>
      </div>
      <label>Link{safeUrl && <> · <a href={safeUrl} target="_blank" rel="noopener">open</a></>}<input type="url" defaultValue={p.url} placeholder="https://…" onChange={(e) => set((q) => { q.url = e.target.value; })} /></label>
      <label>Tags (comma separated, e.g. O2 clean, flight)<input defaultValue={p.tags.join(", ")} onChange={(e) => set((q) => { q.tags = e.target.value.split(",").map((s) => s.trim()).filter(Boolean); })} /></label>
      <div className="grid2">
        <label>Body material<select value={p.material} onChange={(e) => set((q) => { q.material = e.target.value; })}><Opts o={MATERIALS} /></select></label>
        <label>Seal / seat<select value={p.seal} onChange={(e) => set((q) => { q.seal = e.target.value; })}><Opts o={SEALS} /></select></label>
      </div>
      <div className="grid3">
        <label>Rating (psi)<input type="number" step="any" defaultValue={p.pRating || ""} onChange={(e) => set((q) => { q.pRating = num(e.target.value) ?? 0; })} /></label>
        <label>Min °C<input type="number" step="any" defaultValue={p.tMin ?? ""} onChange={(e) => set((q) => { q.tMin = num(e.target.value) ?? null; })} /></label>
        <label>Max °C<input type="number" step="any" defaultValue={p.tMax ?? ""} onChange={(e) => set((q) => { q.tMax = num(e.target.value) ?? null; })} /></label>
      </div>
      <label>Notes<textarea className="notes" defaultValue={p.notes} onChange={(e) => set((q) => { q.notes = e.target.value; })} /></label>
    </div>
    {hyd && <div className="card"><h3>Cold-flow values</h3><div className="grid2">
      {hyd.map(([k, lab]) => <label key={k}>{lab}<input type="number" step="any" inputMode="decimal" defaultValue={(p.hyd?.[k] as number | undefined) ?? ""}
        onChange={(e) => set((q) => { q.hyd = { ...(q.hyd ?? {}) }; const v = num(e.target.value); if (v === undefined) delete q.hyd[k]; else q.hyd[k] = v; })} /></label>)}
      {p.category === "Regulator" && <label>Feeds tank<select value={(p.hyd?.feeds as string) ?? ""} onChange={(e) => set((q) => { q.hyd = { ...(q.hyd ?? {}), feeds: e.target.value || undefined }; })}>
        <Opts o={{ "": "Not set", ox: "Oxidizer tank", fuel: "Fuel tank", both: "Both tanks" }} /></select></label>}
    </div>
      <p className="note">{p.category === "Regulator" ? "Inlet rating comes from the Rating field above." : p.category === "Tank" ? "Pressurant bottle: pressure when full and at swap. Run tank: leave blank if a regulator sets it." : "Used by the Cold flow tab."}</p></div>}
    <div className="card"><h3>Checks</h3>{(C.parts.get(p.id) ?? []).length ? C.parts.get(p.id)!.map((f, i) => <FlagRow key={i} f={f} />) : <FlagRow f={{ level: "ok", msg: "No issues found." }} />}</div>
    <div className="card"><h3>Your review ({reviewed(p)} of {REVIEW.length})</h3>
      {REVIEW.map(([k, t]) => <label key={k} className="chk"><input type="checkbox" checked={!!p.review?.[k]} onChange={(e) => set((q) => { q.review = { ...(q.review ?? {}), [k]: e.target.checked }; })} />{t}</label>)}</div>
    <div className="card"><h3>Ports</h3>
      {p.ports.map((pt, i) => {
        const S = STANDARDS[pt.std];
        return <div className="port" key={pt.id}>
          <div className="row"><input aria-label="Port name" defaultValue={pt.name} style={{ flex: 1 }} onChange={(e) => set((q) => { q.ports[i].name = e.target.value; })} />
            <button type="button" className="ghost sm" aria-label="Remove port" onClick={() => mutate((b) => { const q = b.parts.find((x) => x.id === p.id)!; q.ports.splice(i, 1); b.links = b.links.filter((l) => !(l.a.part === p.id && l.a.port === pt.id) && !(l.b.part === p.id && l.b.port === pt.id)); }, true)}>✕</button></div>
          <div className="grid3">
            <select aria-label="Standard" value={pt.std} onChange={(e) => set((q) => { const o = q.ports[i], N = STANDARDS[e.target.value]; o.std = e.target.value; if (!N.sizes.includes(o.size)) o.size = N.sizes[Math.min(2, N.sizes.length - 1)]; if (!N.genders.includes(o.gender)) o.gender = N.genders[0]; })}><Opts o={STANDARDS} /></select>
            <select aria-label="Size" value={pt.size} onChange={(e) => set((q) => { q.ports[i].size = e.target.value; })}>{(S?.sizes ?? []).map((z) => <option key={z}>{z}</option>)}</select>
            <select aria-label="Gender" value={pt.gender} onChange={(e) => set((q) => { q.ports[i].gender = e.target.value as Gender; })}>{(S?.genders ?? ["male", "female"]).map((g) => <option key={g}>{g}</option>)}</select>
          </div></div>;
      })}
      <button type="button" className="ghost sm" onClick={() => mutate((b) => { const q = b.parts.find((x) => x.id === p.id)!; q.ports.push(port("Port " + (q.ports.length + 1), "npt", "1/4", "female")); }, true)}>Add port</button></div>
    <div className="row">
      <button type="button" className="ghost" onClick={() => { const c: AppPart = JSON.parse(JSON.stringify(p)); c.id = Math.random().toString(36).slice(2, 9); c.ports.forEach((q) => (q.id = Math.random().toString(36).slice(2, 9))); c.x += 32; c.y += 32; place(c); }}>Duplicate</button>
      <button type="button" className="ghost" onClick={() => { mutate((b) => { b.parts = b.parts.filter((x) => x.id !== p.id); b.links = b.links.filter((l) => l.a.part !== p.id && l.b.part !== p.id); }, true); select(null); }}>Delete part</button>
    </div>
  </>;
}

function LinkView({ B, C, sel, mutate, select }: Props) {
  const l = B.links.find((x) => x.id === sel!.id);
  if (!l) return <p className="note">That connection was removed.</p>;
  const pa = B.parts.find((x) => x.id === l.a.part)!, pb = B.parts.find((x) => x.id === l.b.part)!;
  const a = pa.ports.find((x) => x.id === l.a.port)!, b = pb.ports.find((x) => x.id === l.b.port)!;
  const r = C.links.get(l.id) ?? { flags: [], procedure: [] };
  const side = (p: AppPart, pt: typeof a) => <div><b>{p.name}</b><div className="note">{pt.name}: {pt.size} {STANDARDS[pt.std]?.name ?? pt.std}, {pt.gender}</div></div>;
  return <>
    <div className="card"><h3>Connection</h3>{side(pa, a)}{side(pb, b)}</div>
    <div className="card"><h3>Verdict</h3>{r.flags.map((f, i) => <FlagRow key={i} f={f} />)}</div>
    {levelOf(r.flags) !== "bad" && <div className="card"><h3>How to make this joint</h3><p className="note">{STANDARDS[a.std]?.seal}</p><ol className="proc">{r.procedure.map((s, i) => <li key={i}>{s}</li>)}</ol></div>}
    <button type="button" className="ghost" onClick={() => { mutate((bb) => { bb.links = bb.links.filter((x) => x.id !== l.id); }, true); select(null); }}>Delete connection</button>
  </>;
}

const LBM = 2.20462;
function Cold({ B, C, mutate }: Props) {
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
        <div className="counts"><div><b>{(L.mdot! * LBM).toFixed(2)}</b>lbm/s ({L.mdot!.toFixed(3)} kg/s)</div><div><b>{(L.perPsi! * 100).toFixed(2)}%</b>flow change per psi</div><div><b>{L.scfm!.toFixed(1)}</b>scfm N2 to hold {L.pTank} psig</div></div>
        <div className="note">Tank at {L.pTank} psig{L.regulator ? " from " + L.regulator.name : ""}, discharging to {B.pBack ?? 0} psig.</div>
        {L.drops!.map((d, i) => <div className="dbar" key={i}><span>{d.label}</span><span className="track"><span style={{ width: `${(100 * d.dpPsi / tot).toFixed(1)}%`, background: k === "ox" ? "#1f56b3" : "#9a4d00" }} /></span><span className="v">{d.dpPsi.toFixed(1)} psi</span></div>)}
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
