import { memo } from "react";
import { NodeResizer, useStore, type NodeProps, type Node } from "@xyflow/react";
import type { Group } from "../compat.ts";
import { SIZE } from "./PartNode.tsx";

/** Parts whose icon center sits inside the group box: these move with it. */
export const partsIn = <P extends { x: number; y: number }>(g: Group, parts: P[]) =>
  parts.filter((p) => p.x + SIZE / 2 >= g.x && p.x + SIZE / 2 <= g.x + g.w && p.y + SIZE / 2 >= g.y && p.y + SIZE / 2 <= g.y + g.h);

/** Group colors: muted so the P&ID lines stay readable on top. */
export const ZONE_COLORS: Record<string, [string, string]> = {
  grey: ["Grey", "#6e7781"], green: ["Green", "#2f8f4e"], blue: ["Blue", "#2f6fbf"], red: ["Red", "#c2453d"],
  amber: ["Amber", "#b7791f"], purple: ["Purple", "#7d55c7"], teal: ["Teal", "#1f8a8a"],
};
export const zoneColor = (c: string) => (ZONE_COLORS[c] ?? ZONE_COLORS.grey)[1];

export type ZoneData = { g: Group; count: number; onResize: (id: string, r: { x: number; y: number; width: number; height: number }) => void };
export type ZoneNodeType = Node<ZoneData, "zone">;

/** A group: a see-through colored box. Drag it by its name bar; the parts inside move with it. Resize from the handles when selected. */
function ZoneNode({ data, selected }: NodeProps<ZoneNodeType>) {
  const c = zoneColor(data.g.color);
  // keep the name bar readable when zoomed out: grow it as the board shrinks (up to 3x)
  const k = useStore((st) => 1 / Math.min(1, Math.max(st.transform[2], 1 / 3)));
  return (
    <>
      <NodeResizer isVisible={selected} minWidth={140} minHeight={90} color={c} handleClassName="zone-handle" lineClassName="zone-line"
        onResizeEnd={(_, r) => data.onResize(data.g.id, r)} />
      <div className={"zone" + (selected ? " on" : "")} style={{ background: c + "17", borderColor: c + (selected ? "" : "8c") }}>
        <div className="zone-h" style={{ background: c, transform: `scale(${k})` }} title="Drag to move the group and the parts inside it. Click to edit.">
          {data.g.name || "Group"}<span className="zone-n">{data.count}</span>
        </div>
      </div>
    </>
  );
}
export default memo(ZoneNode);
