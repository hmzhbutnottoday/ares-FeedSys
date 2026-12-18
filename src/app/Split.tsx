// Draggable panel splitters (like MATLAB / Ansys docked panels). Sizes are remembered in this browser.
import { useCallback, useRef, useState } from "react";

export function useSize(key: string, init: number, min: number, max: number) {
  const [v, setV] = useState(() => { try { const s = parseFloat(localStorage.getItem(key) ?? ""); return isFinite(s) ? Math.min(max, Math.max(min, s)) : init; } catch { return init; } });
  const set = useCallback((x: number) => { const c = Math.round(Math.min(max, Math.max(min, x))); setV(c); try { localStorage.setItem(key, String(c)); } catch { /* ignore */ } }, [key, min, max]);
  return [v, set, init] as const;
}

/** A drag handle. dir "col" resizes widths (drag left/right), "row" resizes heights. sign flips the drag direction. */
export function Splitter({ dir, value, set, init, sign = 1, scale = 1, label }: {
  dir: "col" | "row"; value: number; set: (v: number) => void; init: number; sign?: 1 | -1; scale?: number; label: string;
}) {
  const st = useRef<{ p: number; v: number } | null>(null);
  const [on, setOn] = useState(false);
  return <div role="separator" aria-orientation={dir === "col" ? "vertical" : "horizontal"} aria-label={label} aria-valuenow={value} tabIndex={0}
    className={"split " + dir + (on ? " on" : "")} title={label + " (drag; double-click to reset)"}
    onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); st.current = { p: dir === "col" ? e.clientX : e.clientY, v: value }; setOn(true); }}
    onPointerMove={(e) => { if (!st.current) return; const d = (dir === "col" ? e.clientX : e.clientY) - st.current.p; set(st.current.v + sign * d * scale); }}
    onPointerUp={() => { st.current = null; setOn(false); }} onPointerCancel={() => { st.current = null; setOn(false); }}
    onDoubleClick={() => set(init)}
    onKeyDown={(e) => { const k = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (k) { e.preventDefault(); set(value + sign * k * 16 * scale); } }} />;
}
