// Line drawings for each port standard (24 × 24, stroke = currentColor). Used by PortGlyph in ports.tsx.
const lbl = (t: string) => `<text x="12" y="23.2" font-size="5.6" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="Inter,Arial,sans-serif">${t}</text>`;
const thin = (d: string) => `<path d="${d}" stroke-width="1"/>`;

/** 24 × 24 line drawings, stroke = currentColor. The shape says how the joint seals. */
export const PORT_SVG: Record<string, string> = {
  // tapered pipe thread: the thread narrows toward the end, sealed with tape or paste
  npt: `<path d="M2 7.5h6v9H2z"/><path d="M8 6.5l13 3v5l-13 3z"/>${thin("M11 7.2v9.6M14 7.9v8.2M17 8.6v6.8")}${lbl("NPT")}`,
  bspt: `<path d="M2 7.5h6v9H2z"/><path d="M8 6.5l13 3v5l-13 3z"/>${thin("M11 7.2v9.6M14 7.9v8.2M17 8.6v6.8")}${lbl("BSPT")}`,
  // parallel thread with a bonded washer at the shoulder
  bspp: `<path d="M2 7.5h5v9H2z"/><path d="M7.5 5.5v12" stroke-width="2.4"/><path d="M9 8h12v8H9z"/>${thin("M12 8v8M15 8v8M18 8v8")}${lbl("BSPP")}`,
  // straight thread with an O-ring at the shoulder
  orb: `<path d="M2 7.5h6v9H2z"/><path d="M10 8h11v8H10z"/>${thin("M13 8v8M16 8v8M19 8v8")}<circle cx="9" cy="7" r="1.5"/><circle cx="9" cy="16.6" r="1.5"/>${lbl("ORB")}`,
  // flared tube end against a cone: 37° (AN/JIC) or 45° (SAE)
  an: `<path d="M2 10h8M2 14h8"/><path d="M10 10l9-4.5M10 14l9 4.5"/><path d="M19 5.5v13"/><path d="M13 9.5l5-2.5v10l-5-2.5" stroke-width="1"/>${lbl("AN 37°")}`,
  sae45: `<path d="M2 10h10M2 14h10"/><path d="M12 10l5-5M12 14l5 5"/><path d="M17 5v14"/>${lbl("SAE 45°")}`,
  // tube through a nut, gripped by a ferrule
  comp: `<path d="M1 10.5h21M1 13.5h21"/><path d="M11 6h8v12h-8z"/><path d="M11 10.5l-4-2.5v8l4-2.5" fill="currentColor" fill-opacity=".18"/>${lbl("COMP")}`,
  // two glands squeezing a metal gasket
  vcr: `<path d="M2 9h8v6H2zM14 9h8v6h-8z"/><path d="M12 6v12" stroke-width="2.2"/>${thin("M6 6v12M18 6v12")}${lbl("FACE")}`,
  // cylinder valve nut with a round-nosed nipple
  cga580: `<path d="M3 12l2.2-4.5h4.6L12 12l-2.2 4.5H5.2z"/><path d="M12 10h7v4h-7"/><path d="M19 10a2 2 0 0 1 0 4"/>${lbl("CGA 580")}`,
  cga326: `<path d="M3 12l2.2-4.5h4.6L12 12l-2.2 4.5H5.2z"/><path d="M12 10h7v4h-7"/><path d="M19 10a2 2 0 0 1 0 4"/>${lbl("CGA 326")}`,
  // plastic tube pushed into a collet that bites it
  push: `<path d="M1 10.5h11M1 13.5h11"/><path d="M12 6h9v12h-9z"/><path d="M12 8l3 2.5M12 16l3-2.5"/><path d="M5 8.5l2 3.5-2 3.5" stroke-width="1.2"/>${lbl("PUSH")}`,
  // two tube ends butt welded: the filled bead is the weld
  weld: `<path d="M1 9h9v6H1M23 9h-9v6h9"/><path d="M12 6.5l2 5.5-2 5.5-2-5.5z" fill="currentColor"/>${lbl("WELD")}`,
  // plain straight thread: no seal of its own, it seats on the mating fitting
  unf: `<path d="M2 7.5h6v9H2z"/><path d="M8 8h13v8H8z"/>${thin("M11 8v8M14 8v8M17 8v8M20 8v8")}${lbl("UNF")}`,
  tbd: `<circle cx="12" cy="10" r="7" stroke-dasharray="3 2.2"/><text x="12" y="13.6" font-size="10" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="Inter,Arial,sans-serif">?</text>${lbl("TBD")}`,
};
