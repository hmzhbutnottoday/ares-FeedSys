// Connection-type symbols: one small line drawing per port standard, shown in the spec sheet.
import { STANDARDS, type Port } from "../compat.ts";
import { portRoles } from "./icons.ts";
import { PORT_SVG } from "./portsvg.ts";
export { PORT_SVG };
import type { AppBoard, AppPart, Checks } from "./model.ts";

const GEN: Record<string, string> = { male: "M", female: "F", tube: "T", weld: "W" };

/** The symbol for one port: its standard's drawing plus a gender badge (M, F, T for a tube stub). */
export function PortGlyph({ pt, size = 34, color }: { pt: Pick<Port, "std" | "gender">; size?: number; color?: string }) {
  const body = PORT_SVG[pt.std] ?? PORT_SVG.tbd, g = GEN[pt.gender];
  const title = `${STANDARDS[pt.std]?.name ?? pt.std}, ${pt.gender}`;
  return <svg className="pglyph" viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={title} style={color ? { color } : undefined}
    fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round">
    <title>{title}</title>
    <g dangerouslySetInnerHTML={{ __html: body }} />
    {g && pt.std !== "tbd" && <g><circle cx="20.5" cy="3.5" r="3.3" fill="#fff" strokeWidth={1} /><text x="20.5" y="5.4" fontSize="5" fontWeight="700" textAnchor="middle" fill="currentColor" stroke="none" fontFamily="Inter,Arial,sans-serif">{g}</text></g>}
  </svg>;
}

export type PortSide = "in" | "out" | "other";
export interface PortInfo { pt: Port; side: PortSide; link?: string; to?: AppPart; toPort?: Port }

/** Sort a part's ports into inlets, outlets and others. Flow direction from the system solve wins; the icon's drawn inlet/outlet is the fallback. */
export function portSides(B: AppBoard, C: Checks, p: AppPart): PortInfo[] {
  const roles = portRoles(p), byId = new Map(B.parts.map((q) => [q.id, q]));
  return p.ports.map((pt) => {
    const l = B.links.find((q) => (q.a.part === p.id && q.a.port === pt.id) || (q.b.part === p.id && q.b.port === pt.id));
    const o = l ? (l.a.part === p.id && l.a.port === pt.id ? l.b : l.a) : undefined;
    const to = o ? byId.get(o.part) : undefined, toPort = to?.ports.find((x) => x.id === o!.port);
    const r = l ? C.sys?.links.get(l.id) : undefined, role = roles.get(pt.id);
    const act = /actuat|pilot port|control port|vent|exhaust|gauge/i.test(pt.name);
    let side: PortSide = role === "in" ? "in" : role === "out" ? "out" : "other";
    if (r && !act) side = r.up === p.id ? "out" : r.down === p.id ? "in" : side;
    return { pt, side, link: l?.id, to, toPort };
  });
}
