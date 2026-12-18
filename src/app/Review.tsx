import { MATERIALS, type Flag } from "../compat.ts";
import type { AppPart } from "./model.ts";

/** Which spec sheet field a flag is about (a data-field value), or "" if none fits. */
export function fieldOf(msg: string, p?: AppPart): string {
  const m = msg;
  const port = /^Port "(.+)" is open/.exec(m);
  if (port) { const pt = p?.ports.find((x) => x.name === port[1]); return pt ? "port:" + pt.id : "ports"; }
  if (!p) { // a connection
    if (/tube OD and wall|Barlow|Wall is too thick/.test(m)) return "tube.wall";
    if (/tube length/.test(m)) return "tube.len";
    if (/ft\/s|tube size/.test(m)) return "tube.od";
    if (/Nylon|tubing has no pressure rating|tube:/.test(m)) return "tube.material";
    if (/tube is .* OD|take a tube end|Tube ends are/.test(m)) return "tube.od";
    return "ends";
  }
  if (/Rated .* psi, below MEOP|Inlet rating|No pressure rating/.test(m)) return "pRating";
  if (/°C/.test(m)) return "tMin";
  if (/ seal: /.test(m)) return "seal";
  if (/O2 clean/.test(m)) return "tags";
  if (/No service set/.test(m)) return "service";
  if (/^Proof /.test(m)) return "proof";
  if (/Lock-up/.test(m)) return "lockup";
  if (/Set point is|outlet range/.test(m)) return "outMax";
  if (/flowing set pressure/.test(m)) return "setP";
  if (/which tank this regulator feeds/.test(m)) return "feeds";
  if (/Needed flow/.test(m)) return "need";
  if (/^Rated .* scfm/.test(m)) return "flow";
  if (/Cv /.test(m)) return "Cv";
  if (/relief capacity|Relief capacity/.test(m)) return "cap";
  if (/^Set (at )?\d/.test(m)) return "setP";
  if (/orifice bore|Choked flow|passes only/.test(m)) return "d";
  if (/^Range /.test(m)) return "range";
  if (/^Galvanic/.test(m) || Object.values(MATERIALS).some((n) => m.startsWith(n + ":"))) return "material";
  return "";
}

let hlTimer = 0;
/** Scroll the side panel to an element and flash it. */
export function focusSel(selector: string) {
  const el = document.querySelector<HTMLElement>(`.pane ${selector}`);
  if (!el) return false;
  document.querySelectorAll(".pane .hl").forEach((x) => x.classList.remove("hl"));
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  el.classList.add("hl");
  clearTimeout(hlTimer);
  hlTimer = window.setTimeout(() => el.classList.remove("hl"), 2600);
  return true;
}
/** Scroll the spec sheet to a field and flash it. Falls back to the flag's own row under Checks. */
export function focusField(field: string, flagIdx?: number) {
  const pane = document.querySelector(".pane");
  if (!pane) return false;
  let el = field ? pane.querySelector<HTMLElement>(`[data-field="${CSS.escape(field)}"]`) : null;
  if (!el && flagIdx !== undefined) el = pane.querySelector<HTMLElement>(`[data-flag="${flagIdx}"]`);
  if (!el) return false;
  pane.querySelectorAll(".hl").forEach((x) => x.classList.remove("hl"));
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("hl");
  clearTimeout(hlTimer);
  hlTimer = window.setTimeout(() => el!.classList.remove("hl"), 2600);
  const inp = el.matches("input,select,textarea") ? el : el.querySelector<HTMLElement>("input,select,textarea");
  inp?.focus({ preventScroll: true });
  return true;
}

/** Sticky bar at the top of the spec sheet: one clickable item per open flag. */
export function ReviewBar({ flags, part }: { flags: Flag[]; part?: AppPart }) {
  const items = flags.map((f, i) => ({ f, i })).filter((x) => x.f.level !== "ok")
    .sort((a, b) => (a.f.level === b.f.level ? a.i - b.i : a.f.level === "bad" ? -1 : 1));
  const nb = items.filter((x) => x.f.level === "bad").length, nw = items.length - nb;
  if (!items.length) return <div className="rvbar ok" role="status"><div className="rvbar-h"><span className="dot ok" />All clear: nothing to review here.</div></div>;
  return <div className={"rvbar" + (nb ? " bad" : "")} role="region" aria-label="Needs review">
    <div className="rvbar-h"><span className={"dot " + (nb ? "bad" : "warn")} />Needs review: {nb ? `${nb} error${nb > 1 ? "s" : ""}` : ""}{nb && nw ? ", " : ""}{nw ? `${nw} to check` : ""}<span className="note"> · click to jump</span></div>
    <div className="rvlist">{items.map(({ f, i }) => (
      <button key={i} type="button" className={"rvitem " + f.level} title={f.msg} onClick={() => focusField(fieldOf(f.msg, part), i)}>
        <span className={"dot " + f.level} /><span className="t">{f.msg}</span><span className="go" aria-hidden="true">↓</span>
      </button>))}</div>
  </div>;
}
