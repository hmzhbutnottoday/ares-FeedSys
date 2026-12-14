import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow, ReactFlowProvider, Background, BackgroundVariant, Controls, MiniMap, ConnectionMode, applyNodeChanges, useReactFlow,
  type Node, type Edge, type NodeChange, type Connection, type IsValidConnection,
} from "@xyflow/react";
import { BOARD_FLUIDS } from "../compat.ts";
import PartNode, { type PartNodeType } from "./PartNode.tsx";
import Panel, { type Tab } from "./Panel.tsx";
import { blank, runChecks, levelOf, reviewed, loadLocal, saveLocal, use, uid, COL, type AppBoard, type AppPart, type Sel } from "./model.ts";

const nodeTypes = { part: PartNode };
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

function Board() {
  const [B, setB] = useState<AppBoard>(() => loadLocal() ?? blank());
  const [sel, setSel] = useState<Sel>(null);
  const [tab, setTab] = useState<Tab>(() => (B.parts.length ? "flags" : "add"));
  const [rev, setRev] = useState(0); // bumps when the board is replaced (undo, load) so uncontrolled inputs refresh
  const [msg, setMsg] = useState("");
  const [cloud, setCloud] = useState("Saved in this browser.");
  const hist = useRef<string[]>([]);
  const typing = useRef<number | null>(null);
  const db = useRef<any>(null), loaded = useRef(false), saveT = useRef<number | undefined>(undefined);
  const rf = useReactFlow();

  const status = useCallback((s: string) => { setMsg(s); window.setTimeout(() => setMsg((m) => (m === s ? "" : m)), 4000); }, []);

  /** Change the board. snap=true records an undo step now; otherwise one step per burst of typing. */
  const mutate = useCallback((fn: (b: AppBoard) => void, snap: boolean | "skip" = false) => {
    setB((prev) => {
      if (snap === "skip") { const next = clone(prev); fn(next); return next; }
      if (snap || typing.current === null) { hist.current.push(JSON.stringify(prev)); if (hist.current.length > 100) hist.current.shift(); }
      if (!snap) { if (typing.current) clearTimeout(typing.current); typing.current = window.setTimeout(() => (typing.current = null), 800); }
      const next = clone(prev); fn(next); return next;
    });
  }, []);
  const undo = useCallback(() => { const h = hist.current.pop(); if (h) { setB(JSON.parse(h)); setRev((r) => r + 1); } }, []);
  const load = useCallback((o: AppBoard) => { hist.current.push(JSON.stringify(B)); setB({ ...blank(), ...o }); setSel(null); setRev((r) => r + 1); setTimeout(() => rf.fitView({ padding: 0.15 }), 50); }, [B, rf]);

  const select = useCallback((s: Sel) => { setSel(s); setTab((t) => (s ? "sel" : t === "sel" ? "flags" : t)); }, []);
  const place = useCallback((p: AppPart) => {
    const el = document.querySelector(".canvas")!.getBoundingClientRect();
    const c = rf.screenToFlowPosition({ x: el.left + el.width / 2, y: el.top + el.height / 3 });
    const n = B.parts.length % 5;
    if (!p.x && !p.y) { p.x = Math.round((c.x - 110 + n * 24) / 8) * 8; p.y = Math.round((c.y + n * 24) / 8) * 8; }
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
          const o = JSON.parse(s.data().board);
          if (o && Array.isArray(o.parts)) { setB({ ...blank(), ...o }); setRev((r) => r + 1); setTab(o.parts.length ? "flags" : "add"); setTimeout(() => rf.fitView({ padding: 0.15 }), 80); }
          loaded.current = true; setCloud("Saved to your account automatically.");
        } else if (!s.metadata?.fromCache) { loaded.current = true; setCloud("Saved to your account automatically."); }
      } catch { clearTimeout(t); setCloud("Cloud save unavailable; saved in this browser."); }
    });
    return () => { alive = false; };
  }, [rf]);

  // ---------- checks and React Flow nodes/edges ----------
  const C = useMemo(() => runChecks(B), [B]);
  const [nodes, setNodes] = useState<Node[]>([]);
  useEffect(() => {
    setNodes((prev) => {
      const old = new Map(prev.map((n) => [n.id, n]));
      return B.parts.map((p): PartNodeType => ({
        ...(old.get(p.id) as PartNodeType | undefined), id: p.id, type: "part", position: { x: p.x, y: p.y },
        data: { part: p, level: levelOf(C.parts.get(p.id)), reviewed: reviewed(p) },
        selected: sel?.t === "part" && sel.id === p.id,
      }));
    });
  }, [B, C, sel]);
  const edges = useMemo<Edge[]>(() => {
    const pos = new Map(nodes.map((n) => [n.id, n.position.x]));
    return B.links.map((l) => {
    const lv = levelOf(C.links.get(l.id)?.flags), on = sel?.t === "link" && sel.id === l.id;
    const ax = pos.get(l.a.part) ?? 0, bx = pos.get(l.b.part) ?? 0, aRight = bx >= ax;
    return { id: l.id, source: l.a.part, sourceHandle: l.a.port + (aRight ? ":r" : ":l"), target: l.b.part, targetHandle: l.b.port + (aRight ? ":l" : ":r"), selected: on, interactionWidth: 18,
      style: { stroke: COL[lv], strokeWidth: on ? 6 : 3.5, strokeDasharray: lv === "bad" ? "8 5" : undefined } };
    });
  }, [B.links, C, sel, nodes]);

  const onNodesChange = useCallback((ch: NodeChange[]) => setNodes((ns) => applyNodeChanges(ch.filter((c) => c.type !== "remove" && c.type !== "select"), ns)), []);
  const pid = (h: string | null | undefined) => (h ?? "").replace(/:[lr]$/, "");
  const used = (part: string, port: string) => B.links.some((l) => (l.a.part === part && l.a.port === port) || (l.b.part === part && l.b.port === port));
  const isValidConnection: IsValidConnection = (c) => c.source !== c.target && !used(c.source, pid(c.sourceHandle)) && !used(c.target, pid(c.targetHandle));
  const onConnect = (c: Connection) => {
    if (!isValidConnection(c)) { status("That port is already connected. Delete its link first, or add a tee."); return; }
    const id = uid();
    mutate((b) => { b.links.push({ id, a: { part: c.source, port: pid(c.sourceHandle) }, b: { part: c.target, port: pid(c.targetHandle) } }); }, true);
    select({ t: "link", id });
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches("input,textarea,select")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); }
      if ((e.key === "Delete" || e.key === "Backspace") && sel) {
        e.preventDefault();
        mutate((b) => {
          if (sel.t === "part") { b.parts = b.parts.filter((x) => x.id !== sel.id); b.links = b.links.filter((l) => l.a.part !== sel.id && l.b.part !== sel.id); }
          else b.links = b.links.filter((x) => x.id !== sel.id);
        }, true);
        select(null);
      }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [sel, undo, mutate, select]);

  const fluids = (f: (k: string, o: { oxidizer?: boolean }) => boolean) => Object.entries(BOARD_FLUIDS).filter(([k, o]) => f(k, o)).map(([k, o]) => <option key={k} value={k}>{o.name}</option>);
  const setNum = (k: "meop" | "sf") => (e: React.ChangeEvent<HTMLInputElement>) => { const v = parseFloat(e.target.value); if (v > 0) mutate((b) => { b[k] = v; }); };

  return (
    <>
      <header className="bar">
        <h1>Feed system board</h1>
        <span className="mode">Cold flow</span>
        <label>Oxidizer leg<select value={B.ox} onChange={(e) => mutate((b) => { b.ox = e.target.value; }, true)}>{fluids((k, o) => !!o.oxidizer || k === "water")}</select></label>
        <label>Fuel leg<select value={B.fuel} onChange={(e) => mutate((b) => { b.fuel = e.target.value; }, true)}>{fluids((k, o) => !o.oxidizer && !k.startsWith("g"))}</select></label>
        <label>Pressurant<select value={B.press} onChange={(e) => mutate((b) => { b.press = e.target.value; }, true)}>{fluids((k) => k.startsWith("g"))}</select></label>
        <label>Default MEOP (psi)<input key={"m" + rev} type="number" step="any" inputMode="decimal" defaultValue={B.meop} onChange={setNum("meop")} /></label>
        <label>Safety factor<input key={"s" + rev} type="number" step="any" inputMode="decimal" defaultValue={B.sf} onChange={setNum("sf")} /></label>
        <button type="button" className="ghost sm" onClick={undo}>Undo</button>
      </header>
      <main>
        <div className="canvas">
          <ReactFlow
            nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange}
            onNodeDragStart={(_, n) => { hist.current.push(JSON.stringify(B)); select({ t: "part", id: n.id }); }}
            onNodeDragStop={(_, __, dragged) => mutate((b) => { for (const n of dragged) { const p = b.parts.find((x) => x.id === n.id); if (p) { p.x = Math.round(n.position.x); p.y = Math.round(n.position.y); } } }, "skip")}
            onNodeClick={(_, n) => select({ t: "part", id: n.id })} onEdgeClick={(_, e) => select({ t: "link", id: e.id })} onPaneClick={() => select(null)}
            onConnect={onConnect} isValidConnection={isValidConnection} connectionMode={ConnectionMode.Loose}
            connectionLineStyle={{ stroke: "#fff", strokeWidth: 2.5, strokeDasharray: "6 4" }}
            snapToGrid snapGrid={[8, 8]} fitView fitViewOptions={{ padding: 0.15 }} minZoom={0.2} maxZoom={2.5}
            deleteKeyCode={null} proOptions={{ hideAttribution: true }} colorMode="dark"
          >
            <Background variant={BackgroundVariant.Lines} gap={24} color="#1d4275" bgColor="#0f2c52" />
            <MiniMap pannable zoomable nodeColor={(n) => COL[(n.data as { level: keyof typeof COL }).level]} maskColor="rgba(8,20,40,.6)" style={{ background: "#0b1f3a" }} />
            <Controls showInteractive={false} />
          </ReactFlow>
          {B.parts.length === 0 && <div className="empty"><h2>Start your feed system</h2><p>Add parts from the Add tab, then drag from one port dot to another to connect them.</p></div>}
          <span className="status" role="status">{msg}</span>
        </div>
        <Panel B={B} C={C} sel={sel} tab={tab} rev={rev} cloud={cloud} setTab={setTab} select={select} mutate={mutate} place={place} load={load} status={status} />
      </main>
    </>
  );
}

export default function App() {
  return <ReactFlowProvider><Board /></ReactFlowProvider>;
}
