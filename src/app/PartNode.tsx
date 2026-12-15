import { memo, useMemo } from "react";
import { Handle, Position, type NodeProps, type Node } from "@xyflow/react";
import { STANDARDS, type Level } from "../compat.ts";
import { COL, type AppPart } from "./model.ts";
import { REVIEW } from "./catalog.ts";
import { iconSvg, anchors, sideOf } from "./icons.ts";

export type PartNodeData = { part: AppPart; level: Level; reviewed: number };
export type PartNodeType = Node<PartNodeData, "part">;

export const SIZE = 76; // on-board icon size in px; icons are drawn in a 48 box
const k = SIZE / 48;
const POS = { left: Position.Left, right: Position.Right, top: Position.Top, bottom: Position.Bottom };

function PartNode({ data, selected }: NodeProps<PartNodeType>) {
  const p = data.part;
  const svg = useMemo(() => iconSvg(p), [p]);
  const at = useMemo(() => anchors(p), [p]);
  const done = data.reviewed === REVIEW.length;
  return (
    <div className={"ic-node" + (selected ? " sel" : "")} aria-label={p.name}>
      <svg viewBox="0 0 48 48" width={SIZE} height={SIZE} dangerouslySetInnerHTML={{ __html: svg }} />
      {data.level !== "ok" && <span className="ic-badge" style={{ background: COL[data.level] }}>!</span>}
      {done && <span className="ic-done" title="Reviewed">✓</span>}
      <div className="ic-name"><b>{p.name}</b>{p.source === "ai" && <small>AI, verify</small>}</div>
      {p.ports.map((pt) => {
        const q = at.get(pt.id) ?? [0, 24], s = sideOf(q);
        return <Handle key={pt.id} id={pt.id} type="source" position={POS[s]} title={`${pt.name}: ${pt.size} ${(STANDARDS[pt.std]?.name ?? pt.std).split(" (")[0]} ${pt.gender}`}
          style={{ left: q[0] * k, top: q[1] * k, right: "auto", bottom: "auto", transform: "translate(-50%,-50%)" }} />;
      })}
    </div>
  );
}
export default memo(PartNode);
