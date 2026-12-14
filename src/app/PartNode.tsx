import { memo } from "react";
import { Handle, Position, type NodeProps, type Node } from "@xyflow/react";
import { STANDARDS, type Level } from "../compat.ts";
import { COL, type AppPart } from "./model.ts";
import { REVIEW } from "./catalog.ts";

export type PartNodeData = { part: AppPart; level: Level; reviewed: number };
export type PartNodeType = Node<PartNodeData, "part">;

export const HEAD = 48, ROW = 26;
const SVC: Record<string, [string, string]> = { ox: ["OX", "#1f56b3"], fuel: ["FUEL", "#9a4d00"], press: ["PRESS", "#4d5660"], none: ["", ""] };

function PartNode({ data, selected }: NodeProps<PartNodeType>) {
  const p = data.part, [svc, svcCol] = SVC[p.service] ?? SVC.none;
  return (
    <div className={"pn" + (selected ? " sel" : "")} style={{ borderColor: selected ? "#fff" : COL[data.level] }}>
      <div className="pn-h">
        <div className="pn-name" title={p.name}>{p.name}</div>
        <div className="pn-sub">
          {p.category}{p.pRating ? ` · ${p.pRating} psi` : ""}{p.source === "ai" ? " · AI, verify" : ""}
          {data.reviewed === REVIEW.length ? " · reviewed" : ""}
        </div>
        {svc && <span className="pn-svc" style={{ color: svcCol }}>{svc}</span>}
        {data.level !== "ok" && <span className="pn-dot" style={{ background: COL[data.level] }} />}
      </div>
      {p.ports.map((pt, i) => (
        <div key={pt.id} className="pn-port">
          <span>{pt.name} · {pt.size} {(STANDARDS[pt.std]?.name ?? pt.std).split(" ")[0]} {pt.gender[0].toUpperCase()}</span>
          {/* Each port has a dot on both sides; links attach to whichever side faces the other part. */}
          <Handle id={pt.id + ":l"} type="source" position={Position.Left} style={{ top: HEAD + i * ROW + ROW / 2 }} />
          <Handle id={pt.id + ":r"} type="source" position={Position.Right} style={{ top: HEAD + i * ROW + ROW / 2 }} />
        </div>
      ))}
    </div>
  );
}
export default memo(PartNode);
