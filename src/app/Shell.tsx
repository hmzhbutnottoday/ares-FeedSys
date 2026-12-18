// App chrome in the style of a desktop engineering tool: menu bar, toolstrip, file browser, messages, status bar.
// Buttons marked "placeholder" have no logic yet.
import { useState, type ReactNode } from "react";
import { BOARD_FLUIDS, type Flag } from "../compat.ts";
import { REVIEW } from "./catalog.ts";
import { reviewed, levelOf, type AppBoard, type AppPart, type Checks, type Sel } from "./model.ts";
import { fieldOf, focusField } from "./Review.tsx";

export const docSlug = (n: string) => (n || "main").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "main";

// ---------- icons (24 box, stroke) ----------
const P = (d: string) => <path d={d} />;
export const Ico: Record<string, ReactNode> = {
  new: <>{P("M6 3h8l4 4v14H6z")}{P("M14 3v4h4M12 11v6M9 14h6")}</>,
  open: <>{P("M3 7h6l2 2h10v10H3z")}{P("M3 11h18")}</>,
  save: <>{P("M5 4h11l3 3v13H5z")}{P("M8 4v5h7V4M8 20v-6h8v6")}</>,
  undo: <>{P("M9 7L4 12l5 5")}{P("M4 12h10a6 6 0 0 1 0 12")}</>,
  redo: <>{P("M15 7l5 5-5 5")}{P("M20 12H10a6 6 0 0 0 0 12")}</>,
  part: <>{P("M4 8l8-4 8 4-8 4z")}{P("M4 8v8l8 4 8-4V8M12 12v8")}</>,
  link: <>{P("M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1")}{P("M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1")}</>,
  lib: <>{P("M4 4h4v16H4zM10 4h4v16h-4z")}{P("M16 5l4 1-3 14-4-1z")}</>,
  review: <>{P("M8 4h8v3H8z")}{P("M6 5H5v16h14V5h-1")}{P("M8.5 13l2.5 2.5L16 11")}</>,
  run: <path d="M7 4l13 8-13 8z" fill="currentColor" stroke="none" />,
  stop: <rect x="6" y="6" width="12" height="12" fill="currentColor" stroke="none" />,
  step: <>{P("M5 5l9 7-9 7z")}{P("M18 5v14")}</>,
  names: <>{P("M3 12l9-9h8v8l-9 9z")}<circle cx="15.5" cy="8.5" r="1.5" /></>,
  fit: <>{P("M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5")}</>,
  grid: <>{P("M4 4h16v16H4zM4 10h16M4 16h16M10 4v16M16 4v16")}</>,
  report: <>{P("M6 3h9l4 4v14H6z")}{P("M9 12h7M9 16h7M9 8h3")}</>,
  export: <>{P("M12 3v12M7 8l5-5 5 5")}{P("M5 15v5h14v-5")}</>,
  folder: <>{P("M3 6h6l2 2h10v11H3z")}</>,
  file: <>{P("M6 3h8l4 4v14H6z")}{P("M14 3v4h4")}</>,
  check: <>{P("M5 12l5 5 9-10")}</>,
  gear: <><circle cx="12" cy="12" r="3" />{P("M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2")}</>,
  chev: <>{P("M9 6l6 6-6 6")}</>,
};
export const Icon = ({ n, s = 20 }: { n: string; s?: number }) => (
  <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{Ico[n]}</svg>
);

// ---------- menu bar ----------
const MENUS = ["File", "Edit", "View", "Insert", "Simulation", "Analysis", "Tools", "Window", "Help"];
export function MenuBar({ title }: { title: string }) {
  return <nav className="menubar" aria-label="Menu bar">
    <span className="app-mark" aria-hidden="true">A</span>
    {MENUS.map((m) => <button key={m} type="button" className="menu" title="Menu: empty for now">{m}</button>)}
    <span className="doc-title">{title} · Ares feed system</span>
  </nav>;
}

// ---------- toolstrip ----------
type Btn = { n: string; label: string; on?: () => void; big?: boolean; cls?: string; ph?: boolean };
const Group = ({ title, children }: { title: string; children: ReactNode }) => <div className="tgroup"><div className="tbody">{children}</div><div className="tcap">{title}</div></div>;
const TB = ({ n, label, on, big, cls, ph, say }: Btn & { say: (s: string) => void }) => (
  <button type="button" className={"tbtn" + (big ? " big" : "") + (cls ? " " + cls : "")} onClick={on ?? (() => say(`${label}: placeholder, not wired up yet.`))} title={ph || !on ? label + " (placeholder)" : label}>
    <Icon n={n} s={big ? 30 : 18} /><span>{label}</span>
  </button>
);

export interface StripProps {
  B: AppBoard; mutate: (fn: (b: AppBoard) => void, snap?: boolean | "skip") => void; undo: () => void;
  names: boolean; setNames: (v: boolean) => void; say: (s: string) => void; openLibrary: () => void; fit: () => void; rev: number; fullScreen: () => void;
}
export function Toolstrip(p: StripProps) {
  const [tab, setTab] = useState("HOME");
  const { B, mutate, say } = p;
  const fluids = (f: (k: string, o: { oxidizer?: boolean }) => boolean) => Object.entries(BOARD_FLUIDS).filter(([k, o]) => f(k, o)).map(([k, o]) => <option key={k} value={k}>{o.name}</option>);
  const setNum = (k: "meop" | "sf") => (e: React.ChangeEvent<HTMLInputElement>) => { const v = parseFloat(e.target.value); if (v > 0) mutate((b) => { b[k] = v; }); };
  return <div className="toolstrip">
    <div className="ttabs" role="tablist">{["HOME", "BOARD", "ANALYSIS", "VIEW"].map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>)}</div>
    <div className="tpanel">
      {tab === "HOME" && <>
        <Group title="FILE"><TB n="new" label="New" say={say} /><TB n="open" label="Open" say={say} /><TB n="save" label="Save" say={say} /></Group>
        <Group title="EDIT"><TB n="undo" label="Undo" on={p.undo} say={say} /><TB n="redo" label="Redo" say={say} /></Group>
        <Group title="COMPONENTS"><TB n="part" label="Add part" on={p.openLibrary} say={say} /><TB n="link" label="From link" on={p.openLibrary} say={say} /><TB n="lib" label="Library" say={say} /></Group>
        <Group title="SYSTEM">
          <div className="tfields">
            <label>Oxidizer<select value={B.ox} onChange={(e) => mutate((b) => { b.ox = e.target.value; }, true)}>{fluids((k, o) => !!o.oxidizer || k === "water")}</select></label>
            <label>Fuel<select value={B.fuel} onChange={(e) => mutate((b) => { b.fuel = e.target.value; }, true)}>{fluids((k, o) => !o.oxidizer && !k.startsWith("g"))}</select></label>
            <label>Pressurant<select value={B.press} onChange={(e) => mutate((b) => { b.press = e.target.value; }, true)}>{fluids((k) => k.startsWith("g"))}</select></label>
            <label>MEOP (psi)<input key={"m" + p.rev} type="number" step="any" inputMode="decimal" defaultValue={B.meop} onChange={setNum("meop")} /></label>
            <label>Safety factor<input key={"s" + p.rev} type="number" step="any" inputMode="decimal" defaultValue={B.sf} onChange={setNum("sf")} /></label>
          </div>
        </Group>
        <Group title="REVIEW"><TB n="review" label="Review" big say={say} /></Group>
        <Group title="SIMULATE"><TB n="run" label="Run" big cls="run" say={say} /><div className="tcol"><TB n="step" label="Step" say={say} /><TB n="stop" label="Stop" say={say} /></div></Group>
        <Group title="WINDOW"><TB n="fit" label="Full screen" on={p.fullScreen} say={say} /></Group>
      </>}
      {tab === "BOARD" && <>
        <Group title="PARTS"><TB n="part" label="Add part" on={p.openLibrary} say={say} /><TB n="lib" label="Library" say={say} /></Group>
        <Group title="LAYOUT"><TB n="grid" label="Snap to grid" say={say} /><TB n="fit" label="Fit to view" on={p.fit} say={say} /></Group>
      </>}
      {tab === "ANALYSIS" && <>
        <Group title="CHECKS"><TB n="review" label="Review" big say={say} /><TB n="check" label="Check all" say={say} /></Group>
        <Group title="SIMULATE"><TB n="run" label="Run" big cls="run" say={say} /></Group>
        <Group title="RESULTS"><TB n="report" label="Report" say={say} /><TB n="export" label="Export" say={say} /></Group>
      </>}
      {tab === "VIEW" && <>
        <Group title="LABELS"><label className="ttog"><input type="checkbox" checked={p.names} onChange={(e) => p.setNames(e.target.checked)} />Show names</label></Group>
        <Group title="CANVAS"><TB n="fit" label="Fit to view" on={p.fit} say={say} /><TB n="grid" label="Grid" say={say} /></Group>
        <Group title="WINDOW"><TB n="fit" label="Full screen" big on={p.fullScreen} say={say} /></Group>
      </>}
    </div>
  </div>;
}

// ---------- left sidebar: file browser ----------
export function FileTree({ B }: { B: AppBoard }) {
  const [open, setOpen] = useState<Record<string, boolean>>({ proj: true, boards: true });
  const Folder = ({ id, name, children }: { id: string; name: string; children?: ReactNode }) => <li>
    <button type="button" className="tree-row" aria-expanded={!!open[id]} onClick={() => setOpen((o) => ({ ...o, [id]: !o[id] }))}>
      <span className={"tw" + (open[id] ? " o" : "")}><Icon n="chev" s={12} /></span><Icon n="folder" s={16} />{name}</button>
    {open[id] && <ul>{children ?? <li className="tree-empty">Empty</li>}</ul>}
  </li>;
  return <div className="sidepanel">
    <div className="sp-h">Project files</div>
    <ul className="tree">
      <Folder id="proj" name="Ares feed system">
        <Folder id="boards" name="boards">
          <li><button type="button" className="tree-row file on"><span className="tw" /><Icon n="file" s={16} />{docSlug(B.name)}.board</button></li>
        </Folder>
        <Folder id="parts" name="parts" />
        <Folder id="datasheets" name="datasheets" />
        <Folder id="reports" name="reports" />
      </Folder>
    </ul>
  </div>;
}

// ---------- bottom-left: messages (red flags) ----------
const LAB: Record<string, string> = { ok: "OK", warn: "Check", bad: "Error" };
export function Messages({ B, C, select }: { B: AppBoard; C: Checks; select: (s: Sel) => void }) {
  const [show, setShow] = useState<"all" | "bad">("all");
  const byId = new Map(B.parts.map((p) => [p.id, p]));
  type R = { t: "part" | "link"; id: string; who: string; f: Flag; i: number; p?: AppPart };
  const rows: R[] = [];
  for (const p of B.parts) (C.parts.get(p.id) ?? []).forEach((f, i) => { if (f.level !== "ok") rows.push({ t: "part", id: p.id, who: p.name, f, i, p }); });
  for (const l of B.links) (C.links.get(l.id)?.flags ?? []).forEach((f, i) => { if (f.level !== "ok") rows.push({ t: "link", id: l.id, who: `${byId.get(l.a.part)?.name} – ${byId.get(l.b.part)?.name}`, f, i }); });
  rows.sort((a, b) => (a.f.level === b.f.level ? 0 : a.f.level === "bad" ? -1 : 1));
  const nb = rows.filter((r) => r.f.level === "bad").length, nw = rows.length - nb;
  const done = B.parts.filter((p) => reviewed(p) === REVIEW.length).length;
  const okJ = B.links.filter((l) => levelOf(C.links.get(l.id)?.flags) === "ok").length;
  const vis = show === "bad" ? rows.filter((r) => r.f.level === "bad") : rows;
  return <div className="sidepanel msgs">
    <div className="sp-h">Messages
      <span className="seg" role="group" aria-label="Filter">
        <button type="button" aria-pressed={show === "all"} onClick={() => setShow("all")}>All {rows.length}</button>
        <button type="button" aria-pressed={show === "bad"} onClick={() => setShow("bad")}>Errors {nb}</button>
      </span>
    </div>
    <div className="msum"><span className="mb">{nb} errors</span><span className="mw">{nw} to check</span><span className="mg">{okJ} good joints</span><span>{done}/{B.parts.length} reviewed</span></div>
    <div className="mtable" role="list">
      {vis.length ? vis.map((r, i) => (
        <button key={i} type="button" role="listitem" className={"mrow " + r.f.level} onClick={() => { select({ t: r.t, id: r.id }); setTimeout(() => focusField(fieldOf(r.f.msg, r.p), r.i), 180); }}>
          <i aria-label={LAB[r.f.level]}>{r.f.level === "bad" ? "✕" : "!"}</i><b>{r.who}</b><span>{r.f.msg}</span>
        </button>)) : <p className="note pad">{B.parts.length ? "No messages." : "Nothing on the board yet."}</p>}
    </div>
  </div>;
}

// ---------- status bar ----------
export function StatusBar({ msg, cloud, C, sel, B }: { msg: string; cloud: string; C: Checks; sel: Sel; B: AppBoard }) {
  let nb = 0, nw = 0;
  for (const f of [...C.parts.values(), ...[...C.links.values()].map((x) => x.flags)].flat()) { if (f.level === "bad") nb++; else if (f.level === "warn") nw++; }
  const s = sel ? (sel.t === "part" ? B.parts.find((p) => p.id === sel.id)?.name : sel.t === "group" ? "Group: " + (B.groups?.find((g) => g.id === sel.id)?.name ?? "") : "Connection") : "";
  return <footer className="statusbar" role="status">
    <span className="sb-main">{msg || "Ready"}</span>
    {s && <span>Selected: {s}</span>}
    <span>{B.parts.length} parts · {B.links.length} connections</span>
    <span className="sb-b">{nb} errors</span><span className="sb-w">{nw} warnings</span>
    <span>Cold flow</span><span className="sb-cloud">{cloud}</span>
  </footer>;
}
