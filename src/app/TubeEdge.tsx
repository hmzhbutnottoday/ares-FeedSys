import { memo } from "react";
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps, type Edge } from "@xyflow/react";
import type { Level } from "../compat.ts";
import { COL } from "./model.ts";

export type TubeEdgeData = { color: string; w: number; dash?: string; level: Level; tube: boolean };
export type TubeEdgeType = Edge<TubeEdgeData, "tube">;

/** Simulink-style connector: right angles, flow arrow at the downstream end, a status badge when something needs a look. */
function TubeEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, data, selected }: EdgeProps<TubeEdgeType>) {
  const [path, lx, ly] = getSmoothStepPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, borderRadius: 3, offset: 16 });
  const d = data!;
  return <>
    {selected && <BaseEdge path={path} style={{ stroke: "#1f5fbf", strokeWidth: d.w + 6, opacity: 0.25 }} />}
    <BaseEdge id={id} path={path} markerEnd={markerEnd} interactionWidth={20} style={{ stroke: d.color, strokeWidth: d.w, strokeDasharray: d.dash }} />
    {d.level !== "ok" && <EdgeLabelRenderer>
      <div className="eb nodrag nopan" style={{ transform: `translate(-50%,-50%) translate(${lx}px,${ly}px)`, background: COL[d.level] }} aria-label={d.level === "bad" ? "Red flag" : "Check"}>!</div>
    </EdgeLabelRenderer>}
  </>;
}
export default memo(TubeEdge);
