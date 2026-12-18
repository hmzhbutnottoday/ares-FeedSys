import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow, ReactFlowProvider, Background, BackgroundVariant, Controls, MiniMap, ConnectionMode, ConnectionLineType, MarkerType, applyNodeChanges, useReactFlow,
  type Node, type Edge, type NodeChange, type Connection, type IsValidConnection,
} from "@xyflow/react";
import PartNode, { type PartNodeType } from "./PartNode.tsx";
import ZoneNode, { ZONE_COLORS, partsIn, type ZoneNodeType } from "./ZoneNode.tsx";
import type { Group } from "../compat.ts";
import TubeEdge, { type TubeEdgeType } from "./TubeEdge.tsx";
import { HoverCard } from "./Sheet.tsx";
import { useSize, Splitter } from "./Split.tsx";
import { recordEdits } from "../history.ts";
import { MenuBar, Toolstrip, FileTree, Messages, StatusBar, Icon, docSlug } from "./Shell.tsx";
import { LINE, portRoles } from "./icons.ts";
import Panel, { type Tab } from "./Panel.tsx";
import { blank, runChecks, levelOf, reviewed, loadLocal, saveLocal, use, uid, COL, type AppBoard, type AppPart, type Sel } from "./model.ts";

const nodeTypes = { part: PartNode, zone: ZoneNode };
const ZID = "zone:"; // group node ids, kept apart from part ids
const inside = partsIn;
const edgeTypes = { tube: TubeEdge };
/** Line style from the feed spec of 2026-12-16: weight by tube OD, propellant lines heavier than N2 gas, valve gas (nylon) dashed. */
const SIZE_IN: Record<string, number> = { "1/8": 0.125, "-2": 0.125, "3/16": 0.1875, "-3": 0.1875, "1/4": 0.25, "-4": 0.25, "3/8": 0.375, "-6": 0.375, "1/2": 0.5, "-8": 0.5, "3/4": 0.75, "-12": 0.75, "1": 1 };
const weight = (od: number | undefined, side: string, material?: string) => {
  const base = [[0.15, 1.1], [0.3, 1.6], [0.4, 2.4], [0.6, 3.2], [99, 4.2]].find(([m]) => (od ?? 0.25) <= m)![1];
  return { w: side === "ox" || side === "fuel" ? base * 1.6 : base, dash: material === "nylon" ? "6 4" : undefined };
};
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

function Board() {
  const [B, setB] = useState<AppBoard>(() => loadLocal() ?? blank());
  const [sel, setSel] = useState<Sel>(null);
  const [tab, setTab] = useState<Tab>(() => (B.parts.length ? "sel" : "add"));
  const [rev, setRev] = useState(0); // bumps when the board is replaced (undo, load) so uncontrolled inputs refresh
  const [msg, setMsg] = useState("");
  const [names, setNames] = useState(() => { try { return localStorage.getItem("feedboard.names") !== "0"; } catch { return true; } });
  const [hover, setHover] = useState<{ t: "part" | "link"; id: string; x: number; y: number } | null>(null);
  const dragging = useRef(false);
  // panel sizes (px; top = % of the left column)
  const [lw, setLw, lw0] = useSize("ui.left", 250, 0, 560), [rw, setRw, rw0] = useSize("ui.right", 380, 0, 820), [th, setTh, th0] = useSize("ui.top", 40, 8, 92);
  const [maxBoard, setMaxBoard] = useState(false), [chrome, setChrome] = useState(true);
  const leftEl = useRef<HTMLDivElement>(null);
  const fullScreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // full screen is blocked inside some frames: hide the menu and toolstrip instead
      setChrome((c) => !c);
      setMsg("Full screen is blocked in this frame. Menu and toolstrip hidden instead; for true full screen open the board in its own tab and press F11.");
    }
  }, []);
  const [cloud, setCloud] = useState("Saved in this browser.");
  const hist = useRef<string[]>([]);
  const typing = useRef<number | null>(null);
  const db = useRef<any>(null), loaded = useRef(false), saveT = useRef<number | undefined>(undefined);
  const rf = useReactFlow();

  const status = useCallback((s: string) => { setMsg(s); window.setTimeout(() => setMsg((m) => (m === s ? "" : m)), 4000); }, []);

  /** Change the board. snap=true records an undo step now; otherwise one step per burst of typing. */
  const mutate = useCallback((fn: (b: AppBoard) => void, snap: boolean | "skip" = false) => {
    setB((prev) => {
      if (snap === "skip") { const next = clone(prev); fn(next); recordEdits(prev, next); return next; }
      if (snap || typing.current === null) { hist.current.push(JSON.stringify(prev)); if (hist.current.length > 100) hist.current.shift(); }
      if (!snap) { if (typing.current) clearTimeout(typing.current); typing.current = window.setTimeout(() => (typing.current = null), 800); }
      const next = clone(prev); fn(next); recordEdits(prev, next); return next;
    });
  }, []);
  const undo = useCallback(() => { const h = hist.current.pop(); if (h) { setB(JSON.parse(h)); setRev((r) => r + 1); } }, []);
  const load = useCallback((o: AppBoard) => { hist.current.push(JSON.stringify(B)); setB({ ...blank(), ...o }); setSel(null); setRev((r) => r + 1); setTimeout(() => rf.fitView({ padding: 0.15 }), 50); }, [B, rf]);

  const select = useCallback((s: Sel) => { setSel(s); if (s) setTab("sel"); }, []);
  const place = useCallback((p: AppPart) => {
    const el = document.querySelector(".canvas")!.getBoundingClientRect();
    const c = rf.screenToFlowPosition({ x: el.left + el.width / 2, y: el.top + el.height / 3 });
    const n = B.parts.length % 5;
    if (!p.x && !p.y) { p.x = Math.round((c.x - 38 + n * 32) / 8) * 8; p.y = Math.round((c.y + n * 24) / 8) * 8; }
    mutate((b) => { b.parts.push(p); }, true);
    select({ t: "part", id: p.id });
  }, [B.parts.length, mutate, rf, select]);

  // ---------- persistence ----------
  useEffect(() => {
    saveLocal(B);
    if (!db.current || !loaded.current) return;
    clearTimeout(saveT.current);
    saveT.current = window.setTimeout(() => db.current.doc("boards/main").set({ board: JSON.stringify(B), at: Date.now() })
      .then(() => setCloud("Saved to your account automatically."), () => setCloud("Could not save to your account; kept in this browser.")), 700);
  }, [B]);
  useEffect(() => {
    let alive = true;
    use("db").then(async (d) => {
      if (!alive || !d) return;
      db.current = d;
      const t = window.setTimeout(() => setCloud("Cloud save is slow to answer; working from this browser."), 10000);
      try {
        const s = await d.doc("boards/main").get();
        clearTimeout(t);
        if (s.exists) {
          // a saved board can point at a board file shipped with the page ({ load: "boards/x.json" }); it is saved over on the next change
          const dt = s.data(), file = typeof dt.load === "string" && /^[\w\-/]+\.json$/.test(dt.load) ? dt.load : null;
          // keep the board that the file replaces: copy it to boards/backup-<file name> before it is saved over
          if (file && typeof dt.board === "string") await d.doc("boards/backup-" + file.replace(/^.*\//, "").replace(/\.json$/, "")).set({ board: dt.board, at: dt.at ?? Date.now() }).catch(() => null);
          const o = file ? await fetch(file).then((r) => (r.ok ? r.json() : null)).catch(() => null) : JSON.parse(dt.board);
          if (file && o) saveT.current = window.setTimeout(() => d.doc("boards/main").set({ board: JSON.stringify(o), at: Date.now() }), 1500);
          if (o && Array.isArray(o.parts)) { setB({ ...blank(), ...o }); setRev((r) => r + 1); setTab(o.parts.length ? "sel" : "add"); setTimeout(() => rf.fitView({ padding: 0.15 }), 80); }
          loaded.current = true; setCloud("Saved to your account automatically.");
        } else if (!s.metadata?.fromCache) { loaded.current = true; setCloud("Saved to your account automatically."); }
      } catch { clearTimeout(t); setCloud("Cloud save unavailable; saved in this browser."); }
    });
    return () => { alive = false; };
  }, [rf]);

  // ---------- checks and React Flow nodes/edges ----------
  const C = useMemo(() => runChecks(B), [B]);
  const [nodes, setNodes] = useState<Node[]>([]);
  const resizeZone = useCallback((id: string, r: { x: number; y: number; width: number; height: number }) => mutate((b) => {
    const g = b.groups?.find((x) => x.id === id); if (g) Object.assign(g, { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) });
  }, true), [mutate]);
  /** While a group is dragged: the parts inside it and where they started. */
  const zdrag = useRef<{ id: string; x: number; y: number; members: { id: string; x: number; y: number }[] } | null>(null);
  const addGroup = useCallback(() => {
    const el = document.querySelector(".canvas")!.getBoundingClientRect();
    const c = rf.screenToFlowPosition({ x: el.left + el.width / 2, y: el.top + el.height / 2 });
    const colors = Object.keys(ZONE_COLORS), n = B.groups?.length ?? 0;
    const g: Group = { id: uid(), name: "Group " + (n + 1), color: colors[(n + 1) % colors.length], x: Math.round(c.x - 240), y: Math.round(c.y - 160), w: 480, h: 320 };
    mutate((b) => { (b.groups ??= []).push(g); }, true);
    select({ t: "group", id: g.id });
    status("Group added. Drag its name bar to move it, drag the corner handles to size it over the parts you want.");
  }, [B.groups, mutate, rf, select, status]);
  useEffect(() => {
    setNodes((prev) => {
      const old = new Map(prev.map((n) => [n.id, n]));
      const zones = (B.groups ?? []).map((g): ZoneNodeType => ({
        ...(old.get(ZID + g.id) as ZoneNodeType | undefined), id: ZID + g.id, type: "zone", position: { x: g.x, y: g.y }, width: g.w, height: g.h,
        zIndex: -1, dragHandle: ".zone-h", data: { g, count: inside(g, B.parts).length, onResize: resizeZone }, selected: sel?.t === "group" && sel.id === g.id,
      }));
      return [...zones, ...B.parts.map((p): PartNodeType => ({
        ...(old.get(p.id) as PartNodeType | undefined), id: p.id, type: "part", position: { x: p.x, y: p.y },
        data: { part: p, level: levelOf(C.parts.get(p.id)), reviewed: reviewed(p), linked: B.links.flatMap((l) => [l.a, l.b]).filter((e) => e.part === p.id).map((e) => e.port) },
        selected: sel?.t === "part" && sel.id === p.id,
      }))];
    });
  }, [B, C, sel, resizeZone]);
  const edges = useMemo<TubeEdgeType[]>(() => {
    const byId = new Map(B.parts.map((p) => [p.id, p]));
    return B.links.map((l) => {
      const lv = levelOf(C.links.get(l.id)?.flags), r = C.sys?.links.get(l.id);
      // draw from the upstream end so the arrow shows the flow
      const fwd = !r || r.up === l.a.part, s = fwd ? l.a : l.b, t = fwd ? l.b : l.a;
      const side = r?.side ?? byId.get(l.a.part)?.service ?? "none", color = LINE[side] ?? LINE.none;
      const port = byId.get(l.a.part)?.ports.find((q) => q.id === l.a.port);
      const { w, dash } = weight(l.tube?.od ?? SIZE_IN[port?.size ?? ""], side, l.tube?.material);
      return { id: l.id, type: "tube", source: s.part, sourceHandle: s.port, target: t.part, targetHandle: t.port, selected: sel?.t === "link" && sel.id === l.id,
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 }, data: { color, w, dash, level: lv, tube: !!l.tube } };
    });
  }, [B, C, sel]);

  const onNodesChange = useCallback((ch: NodeChange[]) => setNodes((ns) => applyNodeChanges(ch.filter((c) => c.type !== "remove" && c.type !== "select"), ns)), []);
  const pid = (h: string | null | undefined) => h ?? "";
  const used = (part: string, port: string) => B.links.some((l) => (l.a.part === part && l.a.port === port) || (l.b.part === part && l.b.port === port));
  const roleOf = (part: string, port: string) => { const p = B.parts.find((x) => x.id === part); return p ? portRoles(p).get(port) ?? "any" : "any"; };
  /** Simulink rules: one line per port, no self-loops, and never inlet to inlet or outlet to outlet. */
  const why = (c: Connection | Edge) => {
    const sp = pid(c.sourceHandle), tp = pid(c.targetHandle);
    if (c.source === c.target) return "A part can't connect to itself.";
    if (used(c.source, sp) || used(c.target, tp)) return "That port already has a line. Delete it first, or add a tee to branch.";
    const a = roleOf(c.source, sp), b = roleOf(c.target, tp);
    if (a !== "any" && a === b) return a === "in" ? "Inlet to inlet: connect an outlet to an inlet." : "Outlet to outlet: connect an outlet to an inlet.";
    return "";
  };
  const isValidConnection: IsValidConnection = (c) => !why(c);
  const onConnect = (c: Connection) => {
    const w = why(c); if (w) { status(w); return; }
    // store the link outlet-first so flow runs a -> b
    let a = { part: c.source, port: pid(c.sourceHandle) }, b = { part: c.target, port: pid(c.targetHandle) };
    if (roleOf(a.part, a.port) === "in" || roleOf(b.part, b.port) === "out") [a, b] = [b, a];
    const id = uid();
    mutate((bb) => { bb.links.push({ id, a, b }); }, true);
    select({ t: "link", id });
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches("input,textarea,select")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); }
      if ((e.key === "Delete" || e.key === "Backspace") && sel) {
        e.preventDefault();
        mutate((b) => {
          if (sel.t === "group") b.groups = (b.groups ?? []).filter((g) => g.id !== sel.id);
          else if (sel.t === "part") { b.parts = b.parts.filter((x) => x.id !== sel.id); b.links = b.links.filter((l) => l.a.part !== sel.id && l.b.part !== sel.id); }
          else b.links = b.links.filter((x) => x.id !== sel.id);
        }, true);
        select(null);
      }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [sel, undo, mutate, select]);

  const setNamesP = (v: boolean) => { setNames(v); try { localStorage.setItem("feedboard.names", v ? "1" : "0"); } catch { /* ignore */ } };
  const docName = docSlug(B.name) + ".board";

  return (
    <div className="app">
      {chrome && <MenuBar title={docName} />}
      {chrome && <Toolstrip B={B} mutate={mutate} undo={undo} names={names} setNames={setNamesP} say={status} rev={rev} fullScreen={fullScreen}
        openLibrary={() => setTab("add")} fit={() => rf.fitView({ padding: 0.15, duration: 300 })} />}
      <main className={"work" + (maxBoard ? " max" : "")} style={{ "--lw": lw + "px", "--rw": rw + "px" } as React.CSSProperties}>
        <div className="left" ref={leftEl} style={{ gridTemplateRows: `minmax(0,${th}fr) 6px minmax(0,${100 - th}fr)` }}>
          <FileTree B={B} />
          <Splitter dir="row" value={th} set={setTh} init={th0} scale={100 / Math.max(1, leftEl.current?.clientHeight ?? 600)} label="Resize files and messages" />
          <Messages B={B} C={C} select={select} />
        </div>
        <Splitter dir="col" value={lw} set={setLw} init={lw0} label="Resize left sidebar" />
        <section className="center" aria-label="Board">
          <div className="doctabs"><span className="doctab on"><Icon n="file" s={14} />{docName}</span><span className="doctab-hint">Drag from a port arrow to another part's port, or click one port then the other.</span>
            <span className="doc-tools">
              <button type="button" className="mini" onClick={addGroup} title="Add a colored box that groups parts; the parts inside move with it">Add group</button>
              <button type="button" className="mini" onClick={() => setMaxBoard((m) => !m)} aria-pressed={maxBoard} title="Hide or show the side panels">{maxBoard ? "Show panels" : "Maximize board"}</button>
              <button type="button" className="mini" onClick={fullScreen} title="Full screen">Full screen</button>
            </span></div>
          <div className={"canvas" + (names ? " names" : "")}>
          <ReactFlow
            nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onNodesChange={onNodesChange}
            onNodeMouseEnter={(e, n) => n.type === "part" && !dragging.current && setHover({ t: "part", id: n.id, x: e.clientX, y: e.clientY })}
            onNodeMouseMove={(e, n) => n.type === "part" && !dragging.current && setHover({ t: "part", id: n.id, x: e.clientX, y: e.clientY })}
            onNodeMouseLeave={() => setHover(null)}
            onEdgeMouseEnter={(e, ed) => setHover({ t: "link", id: ed.id, x: e.clientX, y: e.clientY })}
            onEdgeMouseMove={(e, ed) => setHover({ t: "link", id: ed.id, x: e.clientX, y: e.clientY })}
            onEdgeMouseLeave={() => setHover(null)}
            onNodeDragStart={(_, n) => {
              dragging.current = true; setHover(null); hist.current.push(JSON.stringify(B));
              const g = n.type === "zone" ? B.groups?.find((x) => ZID + x.id === n.id) : undefined;
              zdrag.current = g ? { id: n.id, x: g.x, y: g.y, members: inside(g, B.parts).map((p) => ({ id: p.id, x: p.x, y: p.y })) } : null;
              select(g ? { t: "group", id: g.id } : { t: "part", id: n.id });
            }}
            onNodeDrag={(_, n) => {
              const z = zdrag.current; if (!z || z.id !== n.id) return;
              const dx = n.position.x - z.x, dy = n.position.y - z.y, at = new Map(z.members.map((m) => [m.id, m]));
              setNodes((ns) => ns.map((m) => { const o = at.get(m.id); return o ? { ...m, position: { x: o.x + dx, y: o.y + dy } } : m; }));
            }}
            onNodeDragStop={(_, __, dragged) => {
              dragging.current = false; const z = zdrag.current; zdrag.current = null;
              mutate((b) => {
                for (const n of dragged) {
                  const g = z && n.id === z.id ? b.groups?.find((x) => ZID + x.id === n.id) : undefined;
                  if (g && z) {
                    const dx = Math.round(n.position.x) - z.x, dy = Math.round(n.position.y) - z.y;
                    g.x = z.x + dx; g.y = z.y + dy;
                    for (const m of z.members) { const p = b.parts.find((x) => x.id === m.id); if (p) { p.x = m.x + dx; p.y = m.y + dy; } }
                    continue;
                  }
                  const p = b.parts.find((x) => x.id === n.id); if (p) { p.x = Math.round(n.position.x); p.y = Math.round(n.position.y); }
                }
              }, "skip");
            }}
            onNodeClick={(_, n) => select(n.type === "zone" ? { t: "group", id: n.id.slice(ZID.length) } : { t: "part", id: n.id })} onEdgeClick={(_, e) => select({ t: "link", id: e.id })} onPaneClick={() => select(null)}
            onConnect={onConnect} isValidConnection={isValidConnection} connectionMode={ConnectionMode.Loose}
            connectionLineType={ConnectionLineType.Step} connectionLineStyle={{ stroke: "#1f5fbf", strokeWidth: 2, strokeDasharray: "6 4" }}
            snapToGrid snapGrid={[8, 8]} fitView fitViewOptions={{ padding: 0.15 }} minZoom={0.2} maxZoom={2.5}
            deleteKeyCode={null} proOptions={{ hideAttribution: true }} colorMode="light"
          >
            <Background variant={BackgroundVariant.Lines} gap={24} color="#e8ecf0" bgColor="#ffffff" />
            <MiniMap pannable zoomable nodeColor={(n) => (n.type === "zone" ? "rgba(110,119,129,.12)" : COL[(n.data as { level: keyof typeof COL }).level])} maskColor="rgba(27,31,36,.06)" style={{ background: "#f6f8fa", width: 170, height: 110 }} />
            <Controls showInteractive={false} />
          </ReactFlow>
          {B.parts.length === 0 && <div className="empty"><h2>Start your feed system</h2><p>Add parts from the Library on the right, then drag from one port arrow to another to connect them. Hover any icon or line for its Integrated spec sheet.</p></div>}
          {hover && !dragging.current && <HoverCard B={B} C={C} {...hover} />}
          </div>
        </section>
        <Splitter dir="col" value={rw} set={setRw} init={rw0} sign={-1} label="Resize spec sheet panel" />
        <Panel B={B} C={C} sel={sel} tab={tab} rev={rev} cloud={cloud} setTab={setTab} select={select} mutate={mutate} place={place} load={load} status={status} refresh={() => setRev((r) => r + 1)} />
      </main>
      <StatusBar msg={msg} cloud={cloud} C={C} sel={sel} B={B} />
    </div>
  );
}

export default function App() {
  return <ReactFlowProvider><Board /></ReactFlowProvider>;
}
