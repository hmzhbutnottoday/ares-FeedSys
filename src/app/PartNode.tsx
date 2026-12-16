import { memo, useMemo } from "react";
import { Handle, Position, type NodeProps, type Node } from "@xyflow/react";
import { STANDARDS, type Level } from "../compat.ts";
import { COL, type AppPart } from "./model.ts";
import { REVIEW } from "./catalog.ts";
import { iconSvg, anchors, sideOf, portRoles } from "./icons.ts";

export type PartNodeData = { part: AppPart; level: Level; reviewed: number; linked: string[] };
export type PartNodeType = Node<PartNodeData, "part">;

export const SIZE = 76; // on-board icon size in px; icons are drawn in a 48 box
const k = SIZE / 48;
const POS = { left: Position.Left, right: Position.Right, top: Position.Top, bottom: Position.Bottom };

function PartNode({ data, selected }: NodeProps<PartNodeType>) {
  const p = data.part;
  const svg = useMemo(() => iconSvg(p), [p]);
  const at = useMemo(() => anchors(p), [p]);
  const roles = useMemo(() => portRoles(p), [p]);
  const done = data.reviewed === REVIEW.length;
  const tag = String(p.hyd?.tag ?? ""), ref = String(p.hyd?.ref ?? ""), nm = String(p.hyd?.normal ?? "");
  const normal = p.category === "Valve" && (nm === "nc" || nm === "no") ? nm : "";
  return (
    <div className={"ic-node" + (selected ? " sel" : "")} aria-label={p.name}>
      <svg viewBox="0 0 48 48" width={SIZE} height={SIZE} dangerouslySetInnerHTML={{ __html: svg }} />
      {data.level !== "ok" && <span className="ic-badge" style={{ background: COL[data.level] }}>!</span>}
      {done && <span className="ic-done" title="Reviewed">✓</span>}
      {(tag || ref || normal) && <div className="ic-tag">{tag && <b>{tag}</b>}{normal && <i className={normal}>{normal.toUpperCase()}</i>}{ref && <small>{ref}</small>}</div>}
      <div className="ic-name"><b>{p.name}</b>{p.source === "ai" && <small>AI, verify</small>}</div>
      {p.ports.map((pt) => {
        const q = at.get(pt.id) ?? [0, 24], s = sideOf(q), role = roles.get(pt.id) ?? "any";
        // Simulink-style port mark: an arrow into the block for an inlet, out of it for an outlet
        const ang = role === "any" ? 0 : ({ left: 0, right: 180, top: 90, bottom: 270 }[s] + (role === "out" ? 180 : 0)) % 360;
        const open = !data.linked.includes(pt.id);
        return <Handle key={pt.id} id={pt.id} type="source" position={POS[s]} className={`pm ${role}${open ? " open" : ""}`}
          title={`${role === "in" ? "Inlet" : role === "out" ? "Outlet" : "Port"} ${pt.name}: ${pt.size} ${(STANDARDS[pt.std]?.name ?? pt.std).split(" (")[0]} ${pt.gender}${open ? " (open)" : ""}`}
          style={{ left: q[0] * k, top: q[1] * k, right: "auto", bottom: "auto", transform: `translate(-50%,-50%) rotate(${ang}deg)` }} />;
      })}
    </div>
  );
}
export default memo(PartNode);
