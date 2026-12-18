// Component compatibility rules for the feed system board.
// Pressures in psi, temperatures in deg C. General guidance only:
// always confirm with the manufacturer's data and compatibility charts.

export type Gender = "male" | "female" | "tube" | "weld";
export type Level = "ok" | "warn" | "bad";
export type Service = "ox" | "fuel" | "press" | "none";

export interface Port { id: string; name: string; std: string; size: string; gender: Gender }
export interface Part {
  id: string; name: string; category: string; tags: string[]; url?: string;
  material: string; seal: string; pRating: number; tMin: number | null; tMax: number | null;
  service: Service; ports: Port[]; notes?: string; source?: "manual" | "catalog" | "ai";
  x: number; y: number;
  /** Value edits, oldest first (see history.ts). */
  hist?: Edit[];
}
/** One logged value change: when, which field ("hyd.setP", "port.<id>.size", ...), old and new value. */
export interface Edit { t: number; f: string; from: unknown; to: unknown }
/** A tube between two ports. Sizes in inches, length in feet, roughness in micrometres. */
export interface Tube { od?: number; wall?: number; material?: string; len?: number; bends?: number; bendR?: number; rough?: number; ends?: string }
/** A connection: a joint at each end plus the tube between them. Flow runs from a to b. */
export interface Link { id: string; a: { part: string; port: string }; b: { part: string; port: string }; tube?: Tube; hist?: Edit[] }
export interface Board {
  name: string; ox: string; fuel: string; press: string; meop: number; sf: number; meopBy?: Partial<Record<Service, number>>;
  /** Highest static pressure each part sees, from the wiring (overrides the side MEOP). */
  meopPart?: Map<string, number>;
  parts: Part[]; links: Link[];
  /** Drawn sections: colored boxes on the board; parts whose centers sit inside move with the box. */
  groups?: Group[];
}
export interface Group { id: string; name: string; color: string; x: number; y: number; w: number; h: number }
export interface Flag { level: Level; msg: string }

export const STANDARDS: Record<string, { name: string; sizes: string[]; genders: Gender[]; seal: string; procedure: string[] }> = {
  npt: { name: "NPT (tapered pipe thread)", sizes: ["1/8", "1/4", "3/8", "1/2", "3/4", "1"], genders: ["male", "female"],
    seal: "Seals on the threads (interference), needs sealant",
    procedure: ["Clean and inspect both threads.", "Wrap PTFE tape 2 to 3 turns clockwise seen from the end, leaving the first thread bare.", "Tighten finger-tight, then about 1.5 to 3 turns with a wrench. Do not back off to align.", "Leak check with snoop or a pressure decay test at MEOP."] },
  bspt: { name: "BSPT (British tapered)", sizes: ["1/8", "1/4", "3/8", "1/2"], genders: ["male", "female"],
    seal: "Seals on the threads, 55° form", procedure: ["Same as NPT, but only with BSPT/BSPP parts.", "Use PTFE tape; finger-tight plus 1.5 to 3 turns."] },
  bspp: { name: "BSPP (British parallel)", sizes: ["1/8", "1/4", "3/8", "1/2"], genders: ["male", "female"],
    seal: "Bonded washer or O-ring, not the threads", procedure: ["Fit a new bonded (Dowty) washer or O-ring.", "No tape: the washer seals.", "Torque to the manufacturer's table."] },
  an: { name: "AN / JIC 37° flare", sizes: ["-2", "-3", "-4", "-5", "-6", "-8", "-10", "-12"], genders: ["male", "female", "tube"],
    seal: "Metal-to-metal on the 37° cone",
    procedure: ["Cut tube square and deburr inside and out.", "Slide on the B-nut and sleeve before flaring.", "Flare to 37° with a 37° tool (not 45°) and inspect for cracks and concentricity.", "Lightly lubricate threads (oxidizer service: O2-compatible lube or none).", "Torque to the table for the size and material, or use the flats-from-finger-tight method.", "No tape or sealant on flare threads."] },
  sae45: { name: "SAE 45° flare", sizes: ["1/8", "3/16", "1/4", "5/16", "3/8", "1/2", "5/8"], genders: ["male", "female", "tube"],
    seal: "Metal-to-metal on the 45° cone", procedure: ["Flare with a 45° tool.", "Do not mix with 37° AN/JIC parts.", "Torque per table; no sealant."] },
  orb: { name: "SAE O-ring boss (straight thread)", sizes: ["-2", "-3", "-4", "-5", "-6", "-8", "-10", "-12"], genders: ["male", "female"],
    seal: "O-ring in the boss, not the threads",
    procedure: ["Check the O-ring material suits the propellant.", "Lubricate the O-ring (oxidizer service: O2-compatible lube).", "Thread in until the O-ring seats, then torque to table.", "No tape: it can cut the O-ring and contaminate the line."] },
  comp: { name: "Compression tube fitting", sizes: ["1/16", "1/8", "1/4", "3/8", "1/2", "3/4", "6 mm", "8 mm", "10 mm", "12 mm"], genders: ["female", "tube"],
    seal: "Ferrules swage onto the tube",
    procedure: ["Cut tube square and deburr; tube must be round and unscratched where the ferrules land.", "Insert tube fully until it bottoms on the fitting shoulder.", "Tighten the nut finger-tight and mark it at 6 o'clock.", "Tighten 1-1/4 turns for 1/4 in and larger (3/4 turn for 1/16 to 3/16 in).", "Check with a gap inspection gauge.", "Do not mix nuts and ferrules between brands."] },
  vcr: { name: "Face seal (VCR-type)", sizes: ["1/8", "1/4", "1/2", "3/4"], genders: ["male", "female"],
    seal: "Metal gasket between two beads",
    procedure: ["Use a new gasket every make-up.", "Finger-tight, then tighten per the manufacturer (typically 1/8 turn past finger-tight with SS or nickel gaskets).", "Protect sealing beads from scratches."] },
  cga580: { name: "CGA-580 cylinder connection (inert gas)", sizes: ["580"], genders: ["male", "female"],
    seal: "Nipple seats in the cylinder valve outlet",
    procedure: ["Check the cylinder is nitrogen, argon or helium: CGA-580 is for inert gases only.", "Inspect the nipple seat and the valve outlet for nicks and dirt; replace the nipple O-ring if it has one.", "No tape or sealant: the seat seals.", "Thread the nut on by hand, then snug with a wrench. Do not over-torque.", "Open the cylinder valve slowly, standing to the side, and leak check."] },
  cga326: { name: "CGA-326 cylinder connection (nitrous oxide)", sizes: ["326"], genders: ["male", "female"],
    seal: "Nipple seats in the cylinder valve outlet",
    procedure: ["Check the cylinder is nitrous oxide: CGA-326 is for N2O (racing N2O may come as CGA-660 with SO2: don't use it).", "Inspect the nipple seat and the valve outlet for nicks, dirt and oil; keep it oxygen clean.", "No tape or sealant: the seat seals.", "Thread the nut on by hand, then snug with a wrench. Do not over-torque.", "Open the cylinder valve slowly, standing to the side, and leak check."] },
  push: { name: "Push-to-connect (DOT air brake)", sizes: ["5/32", "1/4", "3/8", "1/2"], genders: ["female", "tube"],
    seal: "O-ring and collet grip the tube",
    procedure: ["Use plastic tube of the matching OD (e.g. SAE J844 nylon) only.", "Cut the tube square with a tube cutter; no burrs or flats.", "Push the tube in firmly until it bottoms past the O-ring.", "Tug test: pull back on the tube, it must not move.", "To release, push the collet in and pull the tube out. Leak check with snoop."] },
  unf: { name: "UNF straight thread", sizes: ["5/8-18", "9/16-18", "7/16-20"], genders: ["male", "female"],
    seal: "Straight thread: it does not seal by itself; the seal is the mating fitting's seat (cone, nipple or O-ring)",
    procedure: ["Confirm the mating fitting's thread, hand (RH/LH) and seat type from both datasheets.", "Do not put tape on a straight thread or a seat.", "Leak check at MEOP."] },
  tbd: { name: "Not specified yet", sizes: ["?", "1/8", "1/4", "3/8", "1/2"], genders: ["female", "male", "tube"],
    seal: "Port standard not entered yet", procedure: ["Enter this port's standard, size and gender from the datasheet."] },
  weld: { name: "Butt-weld tube end", sizes: ["1/8", "1/4", "3/8", "1/2", "3/4"], genders: ["weld"],
    seal: "Welded joint",
    procedure: ["Match tube OD and wall; same material family.", "TIG or orbital weld with argon back purge.", "Inspect (visual, dye penetrant) and proof test.", "Oxidizer service: clean the inside after welding."] },
};

export const MATERIALS: Record<string, string> = {
  ss316: "316 stainless", ss304: "304 stainless", ss303: "303 stainless", al6061: "6061 aluminum", brass: "Brass",
  carbon: "Carbon steel", monel: "Monel", inconel: "Inconel", copper: "Copper", nylon: "Nylon / plastic", tbd: "Not specified yet",
};
export const SEALS: Record<string, string> = {
  tbd: "Not entered", none: "None / metal", ptfe: "PTFE", pctfe: "PCTFE (Kel-F)", fkm: "FKM (Viton)", buna: "Buna-N (NBR)",
  epdm: "EPDM", ffkm: "FFKM (Kalrez)",
};

export const BOARD_FLUIDS: Record<string, { name: string; tC: number; oxidizer?: boolean }> = {
  lox: { name: "LOX", tC: -183, oxidizer: true }, n2o: { name: "N2O", tC: 20, oxidizer: true },
  ethanol: { name: "Ethanol", tC: 20 }, ipa: { name: "Isopropanol", tC: 20 }, rp1: { name: "RP-1 / kerosene", tC: 20 },
  water: { name: "Water", tC: 20 }, gn2: { name: "Nitrogen gas", tC: 20 }, ghe: { name: "Helium gas", tC: 20 },
};

// [level, note]; missing = ok.
export type Tab = Record<string, Record<string, [Level, string]>>;
export const MAT: Tab = {
  lox: { carbon: ["bad", "Carbon steel goes brittle at LOX temperature."], nylon: ["bad", "Plastics are an ignition risk in LOX."],
         al6061: ["warn", "Aluminum is used in LOX but is easier to ignite by particle impact at high velocity."] },
  n2o: { nylon: ["warn", "Check plastic is rated for N2O."], carbon: ["warn", "Carbon steel: watch for moisture corrosion."] },
  ethanol: { carbon: ["warn", "Carbon steel can corrode with water in ethanol."] },
  water: { carbon: ["warn", "Carbon steel rusts in water service."] },
};
const SEAL: Tab = {
  lox: { buna: ["bad", "Buna-N is not LOX compatible."], epdm: ["bad", "EPDM is not LOX compatible."],
         fkm: ["warn", "FKM is not LOX-rated and stiffens at cryogenic temperature."], ffkm: ["warn", "Only specific FFKM grades are oxygen-rated."] },
  n2o: { buna: ["bad", "Buna-N is generally not recommended for N2O."], epdm: ["warn", "EPDM in N2O: check the grade."],
         fkm: ["warn", "FKM is widely used with N2O but can blister on rapid decompression."] },
  ethanol: { fkm: ["warn", "FKM is only fair with ethanol; check the grade."], buna: ["warn", "Buna-N is fair with ethanol."] },
  ipa: { buna: ["warn", "Buna-N is fair with isopropanol."] },
  rp1: { epdm: ["bad", "EPDM swells in kerosene / RP-1."] },
};

export const fluidFor = (b: Board, s: Service) => (s === "ox" ? b.ox : s === "fuel" ? b.fuel : s === "press" ? b.press : null);

export function partFlags(p: Part, b: Board, linked: Set<string>): Flag[] {
  const out: Flag[] = [];
  const fid = fluidFor(b, p.service);
  const fl = fid ? BOARD_FLUIDS[fid] : null;
  const here = b.meopPart?.get(p.id);
  const meop = here ?? b.meopBy?.[p.service] ?? b.meop, need = meop * b.sf;
  const where = here !== undefined ? " (pressure it sees here)" : b.meopBy?.[p.service] !== undefined ? ` (${p.service} side)` : "";
  if (p.category !== "Tube" || p.pRating) {
    if (!p.pRating) out.push({ level: "warn", msg: "No pressure rating entered." });
    else if (p.pRating < meop) out.push({ level: "bad", msg: `Rated ${p.pRating} psi, below MEOP ${meop} psi${where}.` });
    else if (p.pRating < need) out.push({ level: "warn", msg: `Rated ${p.pRating} psi, below MEOP${where} × ${b.sf} = ${Math.round(need)} psi.` });
  }
  if (fl) {
    if (p.tMin !== null && fl.tC < p.tMin) out.push({ level: "bad", msg: `${fl.name} at ${fl.tC} °C is below the minimum rating ${p.tMin} °C.` });
    if (p.tMax !== null && fl.tC > p.tMax) out.push({ level: "bad", msg: `${fl.name} at ${fl.tC} °C is above the maximum rating ${p.tMax} °C.` });
    const m = MAT[fid!]?.[p.material]; if (m) out.push({ level: m[0], msg: `${MATERIALS[p.material]}: ${m[1]}` });
    const s = SEAL[fid!]?.[p.seal]; if (s) out.push({ level: s[0], msg: `${SEALS[p.seal]} seal: ${s[1]}` });
    if (fl.oxidizer && !p.tags.some((t) => /o2.?clean|oxygen.?clean/i.test(t)))
      out.push({ level: "warn", msg: `Oxidizer service: not tagged "O2 clean". Clean for oxygen service and use no hydrocarbon lubricants.` });
  } else if (p.service === "none") out.push({ level: "warn", msg: "No service set (ox, fuel or pressurant), so fluid checks are skipped." });
  for (const pt of p.ports) if (!linked.has(p.id + "/" + pt.id) && !/to atmosphere/i.test(pt.name)) out.push({ level: "warn", msg: `Port "${pt.name}" is open: cap or plug it, or connect it.` });
  return out;
}

const THREADED = ["npt", "bspt", "bspp", "orb", "an", "sae45", "vcr"];

/** Size of a port or tube in inches, from "1/4", "-4" or "6 mm". */
export function sizeIn(s: string): number | undefined {
  const m = s.match(/^(\d+)\/(\d+)$/); if (m) return +m[1] / +m[2];
  const d = s.match(/^-(\d+)$/); if (d) return +d[1] / 16;
  const mm = s.match(/^([\d.]+)\s*mm$/); if (mm) return +mm[1] / 25.4;
  return isFinite(+s) ? +s : undefined;
}
/** Does this port take a bare tube end? Compression and push-to-connect ports (female) do, and male flare fittings take a flared tube. */
export const takesTube = (p: Port) => ((p.std === "comp" || p.std === "push") && p.gender === "female") || ((p.std === "an" || p.std === "sae45") && p.gender === "male");

export function linkCheck(pa: Part, a: Port, pb: Part, b: Port, board: Board, tube?: Tube): { flags: Flag[]; procedure: string[] } {
  const flags: Flag[] = [];
  const name = (s: string) => STANDARDS[s]?.name ?? s;
  if (a.std === "tbd" || b.std === "tbd") {
    flags.push({ level: "warn", msg: `Port spec not entered yet on ${a.std === "tbd" ? pa.name : pb.name}: can't check this joint.` });
  } else if (tube) {
    // tubing between the two ports: each end is its own joint, port to tube
    for (const [pp, pt] of [[pa, a], [pb, b]] as [Part, Port][]) {
      if (!takesTube(pt)) flags.push({ level: "bad", msg: `${pp.name} ${pt.name} (${pt.size} ${name(pt.std)}, ${pt.gender}) doesn't take a tube end. Add a tube adapter, e.g. a male or female connector.` });
      else if (tube.od && sizeIn(pt.size) !== undefined && Math.abs(sizeIn(pt.size)! - tube.od) > 0.01) flags.push({ level: "bad", msg: `${pp.name} ${pt.name} is ${pt.size} but the tube is ${tube.od} in OD.` });
    }
    if (a.std !== b.std && takesTube(a) && takesTube(b)) flags.push({ level: "warn", msg: `Tube ends are ${name(a.std)} and ${name(b.std)}: make sure the tube suits both (metal tube for compression, plastic for push-to-connect).` });
  } else if (a.std !== b.std) {
    const pair = [a.std, b.std].sort().join("+");
    const why: Record<string, string> = {
      "an+sae45": "37° and 45° flares look alike but will not seal together.",
      "bspt+npt": "NPT is 60° thread, BSP is 55° with different pitch on most sizes: leaks or galls.",
      "bspp+npt": "NPT is 60° thread, BSP is 55° with different pitch on most sizes: leaks or galls.",
      "an+orb": "Same UNF thread at equal dash size, but the AN cone will not seal in an O-ring boss port (and the reverse).",
    };
    flags.push({ level: "bad", msg: `${name(a.std)} does not mate with ${name(b.std)}. ${why[pair] ?? "Use an adapter between the two standards."}` });
  } else {
    if (a.size !== b.size) flags.push({ level: "bad", msg: `Size mismatch: ${a.size} vs ${b.size}. Use a reducer or adapter.` });
    const g = [a.gender, b.gender].sort().join("+");
    const okPairs: Record<string, string[]> = {
      an: ["female+male", "male+tube"], sae45: ["female+male", "male+tube"], comp: ["female+tube"], push: ["female+tube"], weld: ["weld+weld"],
    };
    const allowed = okPairs[a.std] ?? ["female+male"];
    if (!allowed.includes(g)) {
      const hint = a.std === "comp" || a.std === "push" ? "This port takes a tube end." : a.std === "an" || a.std === "sae45" ? "A flare joint is male to female, or a flared tube (B-nut) onto a male fitting." : "Threads need one male and one female.";
      flags.push({ level: "bad", msg: `${a.gender} to ${b.gender} will not connect. ${hint}` });
    }
  }
  // service and material across the joint
  if (pa.service !== "none" && pb.service !== "none" && pa.service !== pb.service && !/actuat|pilot port|control port/i.test(a.name + " " + b.name) && pa.category !== "Check valve" && pb.category !== "Check valve")
    flags.push({ level: "warn", msg: `Joins ${pa.service} service to ${pb.service} service: check this is intended (e.g. a check valve between pressurant and propellant).` });
  const metals = [pa.material, pb.material];
  if (metals.includes("al6061") && metals.some((m) => ["ss316", "ss304", "brass", "copper", "monel", "inconel"].includes(m)))
    flags.push({ level: "warn", msg: `Galvanic couple: aluminum to ${MATERIALS[metals.find((m) => m !== "al6061")!]}. Fine dry; with moisture, isolate or inspect for corrosion.` });

  const procedure = [...(STANDARDS[tube && takesTube(b) && !takesTube(a) ? b.std : a.std]?.procedure ?? [])];
  const ox = [pa, pb].some((p) => BOARD_FLUIDS[fluidFor(board, p.service) ?? ""]?.oxidizer);
  if (ox) {
    if (a.std === "npt" || a.std === "bspt") procedure.splice(1, 1, "Oxidizer service: use O2-clean PTFE tape only. No pipe dope or hydrocarbon sealant.");
    procedure.push("Oxidizer service: clean both parts for oxygen service before assembly and bag them until installed.");
  }
  if (!flags.length) flags.push({ level: "ok", msg: tube ? `Tube ends: ${name(a.std)} and ${name(b.std)}, ${a.size}: compatible.` : `${name(a.std)}, ${a.size}: compatible.` });
  return { flags, procedure };
}

export function worst(flags: Flag[]): Level {
  return flags.some((f) => f.level === "bad") ? "bad" : flags.some((f) => f.level === "warn") ? "warn" : "ok";
}

export function checkBoard(b: Board) {
  const byId = new Map(b.parts.map((p) => [p.id, p]));
  const linked = new Set<string>();
  for (const l of b.links) { linked.add(l.a.part + "/" + l.a.port); linked.add(l.b.part + "/" + l.b.port); }
  const parts = new Map(b.parts.map((p) => [p.id, partFlags(p, b, linked)]));
  const links = new Map<string, { flags: Flag[]; procedure: string[] }>();
  for (const l of b.links) {
    const pa = byId.get(l.a.part), pb = byId.get(l.b.part);
    const a = pa?.ports.find((x) => x.id === l.a.port), bb = pb?.ports.find((x) => x.id === l.b.port);
    if (pa && pb && a && bb) links.set(l.id, linkCheck(pa, a, pb, bb, b, l.tube));
  }
  return { parts, links };
}
