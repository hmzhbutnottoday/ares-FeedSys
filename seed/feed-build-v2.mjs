// Ares RDRE feed system, $4k build: full schematic from the user's spec of 2026-12-16.
// Source of truth: the build sheet, "Parts" tab (row N) and "Estimate Nov 17" tab (est N).
// Only what the spec lists is drawn. Blank values = not on the sheet; "tbd" = marked TBD in the spec.
// Usage: node seed/feed-build-v2.mjs > seed/feed-build-2026-12-16.json
import { ROW, EST } from "./sheet-links.mjs";
const parts = [], links = [];
let n = 0, ln = 0; // port and link counters (a counter, not links.length, so ids stay unique after a splice)
/** id, tag, name, family, service, x, y, options, ports [name, std, size, gender] */
const P = (id, tag, name, category, service, x, y, o = {}, ports = []) => {
  parts.push({ id, name: tag ? `${tag} ${name}` : name, category, service, x, y, tags: o.tags ?? [], url: o.url ?? "", material: o.material ?? "ss316", seal: o.seal ?? "tbd",
    pRating: o.pRating ?? 0, tMin: o.tMin ?? null, tMax: o.tMax ?? null, notes: o.notes ?? "", source: "manual", review: {},
    hyd: { status: "idea", ...(tag ? { tag } : {}), ref: o.ref, ...(o.hyd ?? {}) },
    ports: ports.map(([nm, std, size, gender]) => ({ id: `${id}.${n++}`, name: nm, std, size, gender })) });
};
const pt = (id, i) => { const p = parts.find((q) => q.id === id); if (!p || !p.ports[i]) throw new Error(`no port ${id}[${i}]`); return p.ports[i]; };
// Link two ports. Tubing goes in automatically when both ends take a tube (compression or push, female).
const TUBE = { press: { od: 0.25, wall: 0.035, material: "ss316" }, ox: { od: 0.375, wall: 0.035, material: "ss316" }, fuel: { od: 0.25, wall: 0.035, material: "ss316" } };
const L = (a, ai, b, bi, tube) => {
  const A = pt(a, ai), B = pt(b, bi), takes = (q) => (q.std === "comp" || q.std === "push") && q.gender === "female";
  if (!tube && takes(A) && takes(B)) {
    const svc = parts.find((q) => q.id === b).service;
    tube = A.std === "push" ? { od: 0.25, material: "nylon" } : { ...TUBE[svc === "none" ? "press" : svc], od: Number(eval(A.size)) || 0.25 };
  }
  links.push({ id: `L${++ln}`, a: { part: a, port: A.id }, b: { part: b, port: B.id }, ...(tube ? { tube } : {}) });
};
const OH = "OneHydraulics";
// common Superlok shapes
const smc = (id, tag, nm, svc, x, y, ref, tube = "1/4", thread = "1/4", extra = {}) => P(id, tag, nm, "Adapter", svc, x, y, { ref, ...extra, hyd: { maker: "Superlok", seller: OH, ...(extra.hyd ?? {}) } },
  [["Tube", "comp", tube, "female"], ["Thread", "npt", thread, "male"]]);
const hexn = (id, svc, x, y, ref, nm = "Hex nipple (IHN-4N)") => P(id, "", nm, "Adapter", svc, x, y, { ref, pRating: 8000, seal: "none", url: "https://www.onehydraulics.com/products/ihn-4n",
  hyd: { maker: "Superlok", pn: "IHN-4N", price: 4.99, seller: OH }, notes: "316 SS, 1/4 MNPT both sides, 8,000 psi (OneHydraulics)." }, [["Inlet", "npt", "1/4", "male"], ["Outlet", "npt", "1/4", "male"]]);
const cross = (id, nm, svc, x, y, ref, names, o = {}) => P(id, "", nm, "Fitting", svc, x, y, { ref, pRating: 6000, seal: "none", url: "https://www.onehydraulics.com/products/ss-5652-04-04-04-04-ohi",
  hyd: { maker: "OneHydraulics", pn: "5652-04-04-04-04-SS", price: 29.22, seller: OH }, notes: "Stainless, 4x 1/4 FNPT, 6,000 psi.", ...o }, names.map((q) => [q, "npt", "1/4", "female"]));

// ======================= 1. N2 SUPPLY =======================
const YS = 950;
P("cyl", "", "N2 cylinder, size 300", "Tank", "press", 0, YS, { ref: "row 1", material: "carbon", seal: "none", url: "https://www.airgas.com/product/Gases/Nitrogen/p/NI%20300",
  hyd: { P: 2640, Pmin: 1600, maker: "Arc3 Gases or Airgas", pn: "NI 300", price: 150, seller: "rented" },
  notes: "Industrial grade, rented. 2,640 psig full; swap at 1,600 psig (RO-1 can't pass 29 scfm below that)." },
  [["Valve outlet", "cga580", "580", "female"]]);
P("cga", "", "CGA-580 nut + nipple (COLIBYOU 5685)", "Adapter", "press", 150, YS, { ref: "rows 1a, 1b", material: "tbd", seal: "none", pRating: 3000, url: "https://www.amazon.com/dp/B06WPBXB89",
  hyd: { maker: "COLIBYOU", pn: "5685", seller: "Amazon" },
  notes: "One kit: CGA-580 nut + 3 in nipple, 1/4 MNPT, 3,000 psi. Replaces the Western 92 nut + 15-11 nipple (Claude Jr., Dec 16, from the saved Amazon page). Leak-check at full cylinder pressure." },
  [["Cylinder nut", "cga580", "580", "male"], ["Outlet", "npt", "1/4", "male"]]);
P("pig", "", "Pigtail hose, 24 in (PF2-4-24)", "Hose", "press", 300, YS, { ref: "row 2", seal: "ptfe", pRating: 3000, url: "https://www.ebay.com/itm/226891532591",
  hyd: { maker: "Western Enterprises", pn: "PF2-4-24", price: 36.43, seller: "eBay (new)", len: 2, liner: "PTFE, SS braid" },
  notes: "PTFE core, 3,000 psig, 1/4 FNPT both ends. Confirm part number on the bag." },
  [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]]);
hexn("hex", "press", 450, YS, "row 2a");
P("x3", "", "N2 4-way cross (5652-04-04-04-04-SS)", "Fitting", "press", 600, YS, { ref: "row 3", seal: "none", pRating: 6000,
  url: "https://www.onehydraulics.com/products/ss-5652-04-04-04-04-ohi", hyd: { maker: "OneHydraulics", pn: "5652-04-04-04-04-SS", price: 29.22, seller: OH },
  notes: "Stainless, 4x 1/4 FNPT, 6,000 psi. Back to stainless (Claude Jr., Dec 16); the carbon steel -FG swap was dropped." },
  [["Inlet", "npt", "1/4", "female"], ["Outlet to BV-1", "npt", "1/4", "female"], ["Ethanol leg", "npt", "1/4", "female"], ["N2O leg", "npt", "1/4", "female"]]);
P("bv1", "BV-1", "bleed valve (SBLV-M-4N-V)", "Valve", "press", 750, YS, { ref: "row 6", pRating: 6000, url: "https://www.onehydraulics.com/products/sblv-m-4n-v",
  hyd: { maker: "Superlok", pn: "SBLV-M-4N-V", price: 40, seller: OH, act: "manual" }, notes: "316 SS, 1/4 MNPT, 6,000 psi, top vent to atmosphere, no handle. Bleeds slowly." },
  [["Inlet", "npt", "1/4", "male"]]);
L("cyl", 0, "cga", 0); L("cga", 1, "pig", 0); L("pig", 1, "hex", 0); L("hex", 1, "x3", 0); L("x3", 1, "bv1", 0);

// ======================= 2. N2O LEG, PRESSURANT SIDE (top row) =======================
const Y1 = 300;
P("ro1", "RO-1", "orifice 0.040 in (G-40-SS)", "Orifice", "press", 750, Y1, { ref: "row 4", material: "ss303", seal: "none", pRating: 4000,
  url: "https://catalog.okeefecontrols.com/item/precision-metal-orifices-npt-connections/precision-metal-orifices-npt-adapter/g-40-ss",
  hyd: { d: 0.04, maker: "O'Keefe Controls", pn: "G-40-SS", price: 35, seller: "O'Keefe (quote only)" },
  notes: "Restriction orifice: caps flow if R1 fails open. 303 SS, 1/4 MNPT x 1/4 FNPT, 4,000 psig. Must be -SS (brass is 2,000 psig)." },
  [["Inlet", "npt", "1/4", "male"], ["Outlet", "npt", "1/4", "female"]]);
P("b70a", "", "B-70 adapter, N2O leg", "Adapter", "press", 900, Y1, { ref: "row 7", material: "brass", seal: "none", pRating: 3000,
  hyd: { maker: "Western Enterprises", pn: "B-70", price: 16.64, seller: "PartsSource" }, notes: "CGA-580 female RH x 1/4 MNPT, brass, 3,000 psig." },
  [["Inlet", "npt", "1/4", "male"], ["Outlet to R1", "cga580", "580", "female"]]);
P("r1", "R1", "regulator (Harris 8700, 0-2,500 out, 3,000 in)", "Regulator", "press", 1050, Y1, { ref: "row 8", material: "brass", seal: "pctfe", pRating: 3000, url: "https://www.ebay.com/itm/168835468596",
  hyd: { setP: 991, outMax: 2500, Cv: 0.08, need: 29.2, feeds: "ox", maker: "Harris", pn: "8700 (HP8700-2500-580)", price: 224.96, seller: "eBay (used)", stages: "1" },
  notes: "hmz's pick, replaces the JZWELD. Single-stage, brass body, PCTFE seat, Cv 0.08. CGA-580 inlet (self-venting), 3,000 psig max inlet, 0-2,500 psig delivery, 1/4 FNPT outlet (nameplate + Harris HP8700-2500-580 spec, via Claude Jr.). ~991 psig nominal (966 + 25 psi CV-O crack, not re-derived yet), set every run from TC-O. About 40% of the 2,500 range. Lock-up not measured yet." },
  [["Inlet nut", "cga580", "580", "male"], ["Outlet", "npt", "1/4", "female"]]);
P("x1", "", "R1 outlet connector (SMC 4-4N-S316)", "Adapter", "press", 1275, Y1, { ref: "row X-1",
  hyd: { maker: "Superlok", pn: "SMC 4-4N-S316", price: 7.16, seller: OH }, notes: "316 SS, 1/4 MNPT into R1 x 1/4 tube to the RV-1 union tee. Replaces the flare adapter + SFC connector." },
  [["Thread into R1", "npt", "1/4", "male"], ["Tube outlet", "comp", "1/4", "female"]]);
P("t16", "", "RV-1 union tee (SUT-4)", "Fitting", "press", 1500, Y1, { ref: "est 16", hyd: { maker: "Superlok", pn: "SUT-4", price: 21, seller: OH, lead: 14 },
  notes: "1/4 tube union tee, 316 SS. Short tube stub from the branch into RV-1." },
  [["Inlet", "comp", "1/4", "female"], ["Outlet", "comp", "1/4", "female"], ["Branch to RV-1", "comp", "1/4", "female"]]);
P("rv1", "RV-1", "relief, set TBD (SRVH-S-4)", "Relief / burst", "press", 1500, Y1 + 150, { ref: "rows 10, 10a", pRating: 6000, url: "https://www.onehydraulics.com/products/srvh-s-4",
  hyd: { maker: "Superlok", pn: "SRVH-S-4 + SRVH-KIT-P spring", price: 125.88, seller: OH },
  notes: "Set TBD (the old ~1,150-1,300 psig range was picked to protect the flare adapter, now gone). Vents to atmosphere. 316 SS, 6,000 psig, orifice 4.8 mm; Cv and relief capacity not published. Purple spring 750-1,500 psig." },
  [["Inlet", "comp", "1/4", "female"]]);
const pneu = (id, tag, nm, svc, x, y, notes) => P(id, tag, nm, "Valve", svc, x, y, { ref: "row 11", pRating: 3000, tags: ["O2 clean before use"], url: "https://www.ebay.com/itm/127088156845",
  hyd: { Cv: 1.4, act: "pneumatic", normal: "nc", pAct: 80, maker: "Swagelok / Whitey", pn: "SS-43S4-31C + 131SR", price: 99.51, seller: "eBay (used)" }, notes },
  [["Inlet", "comp", "1/4", "female"], ["Outlet", "comp", "1/4", "female"], ["Actuator port", "npt", "1/8", "female"]]);
pneu("pvo", "PV-O", "press valve, NC (SS-43S4-31C + 131SR)", "press", 1650, Y1,
  "Ball valve with pneumatic spring-return actuator, NC, Cv 1.4, 1/4 in, 316 SS, 3,000 psig. Driven by PILOT-A: pilot powered = open; unpowered = spring closes it. Used: solvent flush + dry before N2O.");
P("cvo", "CV-O", "check valve, 25 psi (SPCV-S-4-25P-S316)", "Check valve", "press", 1800, Y1, { ref: "est 17", url: "https://www.onehydraulics.com/products/spcv-s-4-25p", pRating: 3000, tags: ["O2 clean"],
  hyd: { Cv: 0.47, crack: 25, maker: "Superlok", pn: "SPCV-S-4-25P-S316", price: 46.83, seller: OH },
  notes: "316 SS, 1/4 tube both ends, 25 psi crack, 3,000 psi (OneHydraulics, verified; was the 1 psi SPCV-S-4-1P). Cv 0.47 is from the 1 psi version, not re-checked for this spring. Flow toward the N2O tank. Reverse seat-leak test on N2 before use." },
  [["Inlet", "comp", "1/4", "female"], ["Outlet", "comp", "1/4", "female"]]);
L("x3", 3, "ro1", 0); L("ro1", 1, "b70a", 0); L("b70a", 1, "r1", 0); L("r1", 1, "x1", 0);
L("x1", 1, "t16", 0); L("t16", 2, "rv1", 0); L("t16", 1, "pvo", 0); L("pvo", 1, "cvo", 0);

// ======================= 3. N2O RUN TANK =======================
const XT = 2400;
smc("i25", "", "Pressurant inlet (SMC 4-4N)", "ox", 1950, Y1, "est 25", "1/4", "1/4", { hyd: { pn: "SMC 4-4N", price: 7.16 } });
cross("x22", "Tank-top cross (5652, N2O)", "ox", 2100, Y1, "est 22", ["Inlet (pressurant)", "Outlet to tank tee", "RV-3", "BD-1"]);
P("rv3", "RV-3", "tank relief 1,150 psig (SRVH-MF-4N-S316)", "Relief / burst", "ox", 2100, Y1 + 150, { ref: "est 26", seal: "fkm", pRating: 6000,
  url: "https://www.onehydraulics.com/products/srvhmf-4n",
  hyd: { setP: 1150, maker: "Superlok", pn: "SRVH-MF-4N-S316 + SRVH-KIT-P spring", price: 163.49, seller: OH },
  notes: "1/4 MNPT in x 1/4 FNPT out (vents to atmosphere), 316 SS, Viton O-rings, orifice 4.8 mm, 6,000 psig max. Purple spring SRVH-KIT-P (750-1,500 psig), set 1,150 psig on the bench. $152.99 valve + $10.50 spring. Leak-tight % and reseat pressure not published: bench-test. Strip the factory lube, O2-clean, relube with Krytox. Backup: used Swagelok SS-4R3A (purple spring), https://www.ebay.com/itm/880217140250. Replaces Generant HPRV-250B-V-1150." },
  [["Inlet", "npt", "1/4", "male"]]);
P("bd1", "BD-1", "burst disc tee ~1,800 psi (Restek 26318)", "Relief / burst", "ox", 2100, Y1 - 150, { ref: "est 27",
  hyd: { setP: 1800, maker: "Restek", pn: "26318", price: 55.97, seller: "eBay (new)" },
  notes: "Burst disc ~1,800 psi nominal (green disc, check color on arrival), vents to atmosphere. 1/4 MNPT x 1/4 FNPT through port carries PT-O1. Plug this port for the proof test." },
  [["Inlet", "npt", "1/4", "male"], ["Through port", "npt", "1/4", "female"]]);
P("bu32", "", "PT-O1 bushing (IRHB 4-2N)", "Adapter", "ox", 2250, Y1 - 150, { ref: "est 32", hyd: { maker: "Superlok", pn: "IRHB 4-2N", price: 4.99, seller: OH },
  notes: "1/4 MNPT x 1/8 FNPT, 316 SS." }, [["Inlet", "npt", "1/4", "male"], ["Outlet", "npt", "1/8", "female"]]);
P("pto1", "PT-O1", "N2O tank PT, 0-1,600 psi", "Sensor", "ox", 2400, Y1 - 190, { ref: "est 31", hyd: { range: 1600, out: "v45", acc: 1, price: 18.96, seller: "eBay" },
  notes: "Generic, 5 V, ±1% FS (~16 psi): calibrate against a test gauge before setting R1." }, [["Port", "npt", "1/8", "male"]]);
hexn("h20a", "ox", 2250, Y1, "est 20");
P("t21", "", "Outage-tube tee (IFT-4N)", "Fitting", "ox", XT, Y1, { ref: "est 21", hyd: { maker: "Superlok", pn: "IFT-4N", price: 19.36, seller: OH },
  notes: "1/4 FNPT x3. The 1/8 outage tube runs straight down through the run ports into the tank and ends at the half-full level." },
  [["Inlet (side)", "npt", "1/4", "female"], ["Outlet, up to gland", "npt", "1/4", "female"], ["Down to tank", "npt", "1/4", "female"]]);
hexn("h20b", "ox", XT, Y1 + 150, "est 20");
P("n2o", "", "N2O run tank, 1 L 304L (304L-HDF4-1000)", "Tank", "ox", XT, Y1 + 320, { ref: "est 18", material: "ss304", seal: "none",
  hyd: { vol: 1, fill: 50, maker: "Whitey / Swagelok", pn: "304L-HDF4-1000", price: 195, seller: "eBay (used)", spec: "DOT, pending (check neck stamp)" },
  notes: "Half full of liquid N2O, N2 ullage ~956 psig. 1/4 FNPT both ends. PENDING: listing says TPED: check the neck stamp (DOT-3A1800 or >=124 bar) and test date on arrival. Unknown past service: O2-clean." },
  [["Top (press in)", "npt", "1/4", "female"], ["Bottom (liquid out)", "npt", "1/4", "female"]]);
P("lco", "LC-O", "load cell, S-type + HX711", "Sensor", "ox", XT - 170, Y1 + 330, { ref: "est 19", hyd: { kind: "W", price: 23.8, seller: "Amazon" },
  notes: "Under the N2O tank. 20 kg S-type, HX711 at 80 SPS. Flow is measured by tank weight (no flow meters)." }, []);
smc("g23", "", "Outage-tube gland (SMC 2-4N, drilled)", "ox", XT + 150, Y1, "est 23", "1/8", "1/4", { hyd: { pn: "SMC 2-4N", price: 8.76 },
  notes: "Drill out the tube stop (~0.130 in) so the 1/8 outage tube passes straight down into the tank." });
smc("i29", "", "VV-O inlet (SMC 2-4N)", "ox", XT + 300, Y1, "est 29", "1/8", "1/4", { hyd: { pn: "SMC 2-4N", price: 8.76 } });
P("vvo", "VV-O", "vent solenoid, NO (GC Valves S302)", "Valve", "ox", XT + 450, Y1, { ref: "est 28", seal: "rulon", tags: ["O2 clean"],
  hyd: { act: "solenoid", normal: "no", volt: 24, maker: "GC Valves", pn: "S302 (quote)", price: 222.99, seller: "GC Valves" },
  notes: "2-way NORMALLY OPEN: unpowered = tank vents. 24 VDC continuous duty, 1/32 in orifice, Rulon. ESTIMATE price; 8-9 week lead." },
  [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]]);
smc("v30", "", "VV-O vent stub (SMC 4-4N)", "ox", XT + 600, Y1, "est 30", "1/4", "1/4", { hyd: { pn: "SMC 4-4N", price: 7.16 }, notes: "Outlet to atmosphere. Point it away from people and wiring." });
// reversed so the thread goes into VV-O; the tube end is the open vent
parts.at(-1).ports.reverse(); parts.at(-1).ports[1].name = "Vent to atmosphere";
L("cvo", 1, "i25", 0); L("i25", 1, "x22", 0); L("x22", 2, "rv3", 0); L("x22", 3, "bd1", 0); L("bd1", 1, "bu32", 0); L("bu32", 1, "pto1", 0);
L("x22", 1, "h20a", 0); L("h20a", 1, "t21", 0); L("t21", 2, "h20b", 0); L("h20b", 1, "n2o", 0);
L("t21", 1, "g23", 1); L("g23", 0, "i29", 0, { od: 0.125, wall: 0.02, material: "ss316", ends: "Outage tube, 1/8 x 0.020 (est 24): runs down into the tank to mid-height" });
L("i29", 1, "vvo", 0); L("vvo", 1, "v30", 0);

// ---------- tank bottom + fill ----------
const YB = Y1 + 650; // 950
hexn("h33a", "ox", XT, Y1 + 490, "est 33");
cross("x34a", "Tank-bottom cross (5652, N2O)", "ox", XT, YB, "est 34", ["Inlet (from tank)", "Liquid outlet", "FV-O fill", "TC-O"]);
smc("g37", "", "TC-O gland (SMC 2-4N, drilled)", "ox", XT, YB - 150 + 300 + 0, "est 37", "1/8", "1/4", { hyd: { pn: "SMC 2-4N", price: 8.76 }, notes: "Tip just inside the cross bore; don't block the N2O flow path." });
parts.at(-1).x = XT - 170; parts.at(-1).y = YB - 150;
P("tco", "TC-O", "thermocouple, type K", "Sensor", "ox", XT - 340, YB - 150, { ref: "est 36", hyd: { kind: "T", out: "tc", price: 19.99, seller: "Amazon" },
  notes: "Tip in the liquid. R1 is set every run from TC-O. Confirm the sheath is 1/8 in." }, [["Sheath", "comp", "1/8", "tube"]]);
hexn("h33b", "ox", XT, YB + 150, "est 33");
P("fvo", "FV-O", "fill valve, manual (SBV120H2-F-4N)", "Valve", "ox", XT - 150, YB + 250, { ref: "est 38", pRating: 3000, seal: "ptfe", tags: ["O2 clean"],
  hyd: { act: "manual", maker: "Superlok", pn: "SBV120H2-F-4N", price: 79.01, seller: OH, lead: 14 },
  notes: "1/4 FNPT ball valve, 316 SS, 3,000 psi, PTFE seats. Close it before leaving the pad." },
  [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]]);
hexn("h33c", "ox", XT - 300, YB + 250, "est 33");
cross("x34b", "Fill cross (5652)", "ox", XT - 450, YB + 250, "est 34", ["Inlet (from FV-O)", "Outlet to fill hose", "RV-5", "Fill bleed"]);
P("rv5", "RV-5", "fill-hose relief 1,150 psig (SRVH-MF-4N-S316)", "Relief / burst", "ox", XT - 450, YB + 400, { ref: "est 39", seal: "fkm", pRating: 6000,
  url: "https://www.onehydraulics.com/products/srvhmf-4n",
  hyd: { setP: 1150, maker: "Superlok", pn: "SRVH-MF-4N-S316 + SRVH-KIT-P spring", price: 163.49, seller: OH },
  notes: "Thermal relief for the trapped fill hose, vents to atmosphere. Same part as RV-3: 1/4 MNPT in x 1/4 FNPT out, 316 SS, Viton O-rings, orifice 4.8 mm, 6,000 psig max. Purple spring SRVH-KIT-P (750-1,500 psig), set 1,150 psig on the bench. $152.99 valve + $10.50 spring. Leak-tight % and reseat pressure not published: bench-test. Strip the factory lube, O2-clean, relube with Krytox. Backup: used Swagelok SS-4R3A (purple spring), https://www.ebay.com/itm/880217140250. Replaces Generant HPRV-250B-V-1150." },
  [["Inlet", "npt", "1/4", "male"]]);
P("fbv", "", "Fill bleed valve (SBLV-M-4N-V)", "Valve", "ox", XT - 450, YB + 100, { ref: "est 40", pRating: 6000, hyd: { act: "manual", maker: "Superlok", pn: "SBLV-M-4N-V", price: 40, seller: OH },
  notes: "Vent the hose to atmosphere before disconnecting." }, [["Inlet", "npt", "1/4", "male"]]);
hexn("h33d", "ox", XT - 600, YB + 250, "est 33");
P("hose", "", "Fill hose, 48 in (PF2-4-48)", "Hose", "ox", XT - 750, YB + 250, { ref: "est 41", seal: "ptfe", pRating: 3000,
  hyd: { maker: "Western Enterprises", pn: "PF2-4-48", price: 32.5, seller: "eBay (new)", len: 4, liner: "PTFE, SS braid" },
  notes: "PTFE core, SS braid, 3,000 psig, 1/4 FNPT ends. IPA-rinse before N2O." },
  [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]]);
P("cga326", "", "CGA-326 nut + nipple", "Adapter", "ox", XT - 900, YB + 250, { ref: "est 42", material: "brass", seal: "none", hyd: { price: 13.79, seller: "eBay" },
  notes: "Brass, 2-1/2 in nipple. Confirm the 1/4 MNPT nipple." }, [["Nipple", "npt", "1/4", "male"], ["Cylinder nut", "cga326", "326", "male"]]);
L("n2o", 1, "h33a", 0); L("h33a", 1, "x34a", 0); L("x34a", 3, "g37", 1); L("g37", 0, "tco", 0);
L("x34a", 2, "h33b", 0); L("h33b", 1, "fvo", 0); L("fvo", 1, "h33c", 0); L("h33c", 1, "x34b", 0);
L("x34b", 2, "rv5", 0); L("x34b", 3, "fbv", 0); L("x34b", 1, "h33d", 0); L("h33d", 1, "hose", 0); L("hose", 1, "cga326", 0);

// ======================= 4. N2O LIQUID LINE (3/8) =======================
smc("o35", "", "Liquid outlet (SMC 6-4N)", "ox", XT + 150, YB, "est 35", "3/8", "1/4", { hyd: { pn: "SMC 6-4N", price: 9.02 } });
parts.at(-1).ports.reverse();
P("fo", "", "N2O filter, 90 µm (SS-6F-440 + SS-8F-K4-90)", "Filter", "ox", XT + 300, YB, { ref: "est 43, 44", hyd: { micron: 90, maker: "Swagelok", pn: "SS-6F-440 + SS-8F-K4-90", price: 90.84, seller: "eBay" },
  notes: "3/8 tube ends, 316 SS, 90 µm sintered element. Adds ~13 psi to the tank set point (sheet). Strip silicone lube, Krytox the O-ring, O2-clean." },
  [["Inlet", "comp", "3/8", "female"], ["Outlet", "comp", "3/8", "female"]]);
P("red1", "", "Reducer 3/8 → 1/4 (SS-600-R-4)", "Adapter", "ox", XT + 450, YB, { ref: "row 11c", tags: ["O2 clean before use"], url: "https://www.ebay.com/itm/257120429734",
  hyd: { maker: "Swagelok", pn: "SS-600-R-4", price: 13.89, seller: "eBay (new)" }, notes: "3/8 tube fitting x 1/4 tube stub into MV-O." },
  [["3/8 tube inlet", "comp", "3/8", "female"], ["1/4 stub outlet", "comp", "1/4", "tube"]]);
pneu("mvo", "MV-O", "main N2O valve, NC (SS-43S4-31C + 131SR)", "ox", XT + 600, YB,
  "Main N2O valve: ball valve with pneumatic spring-return actuator, NC, Cv 1.4, 1/4 body. Driven by PILOT-B: unpowered = spring closes it. Cv 1.4 is the minimum (~5 psi at 165 g/s).");
P("red2", "", "Reducer 1/4 → 3/8 (SS-600-R-4)", "Adapter", "ox", XT + 750, YB, { ref: "row 11c", tags: ["O2 clean before use"], url: "https://www.ebay.com/itm/257120429734",
  hyd: { maker: "Swagelok", pn: "SS-600-R-4", price: 13.89, seller: "eBay (new)" }, notes: "1/4 stub out of MV-O x 3/8 tube fitting." },
  [["1/4 stub inlet", "comp", "1/4", "tube"], ["3/8 tube outlet", "comp", "3/8", "female"]]);
P("t46", "", "Manifold PT tee (SFBT 6-4N)", "Fitting", "ox", XT + 900, YB, { ref: "est 46", hyd: { maker: "Superlok", pn: "SFBT 6-4N", price: 31.69, seller: OH, lead: 14 },
  notes: "3/8 tube x 3/8 tube x 1/4 FNPT branch." }, [["Inlet", "comp", "3/8", "female"], ["Outlet", "comp", "3/8", "female"], ["Branch to PT-O2", "npt", "1/4", "female"]]);
P("bu48", "", "PT-O2 bushing (IRHB 4-2N)", "Adapter", "ox", XT + 900, YB + 150, { ref: "est 48", hyd: { maker: "Superlok", pn: "IRHB 4-2N", price: 4.99, seller: OH } },
  [["Inlet", "npt", "1/4", "male"], ["Outlet", "npt", "1/8", "female"]]);
P("pto2", "PT-O2", "N2O manifold PT, 0-1,600 psi", "Sensor", "ox", XT + 1050, YB + 150, { ref: "est 47", hyd: { range: 1600, out: "v45", acc: 1, price: 18.96, seller: "eBay" },
  notes: "Same as PT-O1. Manifold ~928 psig." }, [["Port", "npt", "1/8", "male"]]);
smc("o49", "", "Injector N2O inlet (SMC 6-4N)", "ox", XT + 1050, YB, "est 49", "3/8", "1/4", { hyd: { pn: "SMC 6-4N", price: 9.02 },
  notes: "ASSUMED 1/4 NPT injector port (TBD); change if it differs." });
L("x34a", 1, "o35", 0); L("o35", 1, "fo", 0); L("fo", 1, "red1", 0); L("red1", 1, "mvo", 0); L("mvo", 1, "red2", 0); L("red2", 1, "t46", 0);
L("t46", 2, "bu48", 0); L("bu48", 1, "pto2", 0); L("t46", 1, "o49", 0);

// ======================= INJECTOR (one box, two sides) =======================
const XI = XT + 1350;
P("injo", "", "INJECTOR, N2O side", "Injector", "ox", XI, 1300, { ref: "", hyd: { n: 48, d: 0.0138, Cd: 0.7 },
  notes: "48 holes, 0.35 mm (0.0138 in). Manifold ~928 psig. Cd 0.7 is the app default, not measured. Same injector as the ethanol side." },
  [["N2O inlet", "tbd", "1/4", "female"]]);
P("injf", "", "INJECTOR, ethanol side", "Injector", "fuel", XI, 1420, { ref: "", hyd: { n: 48, d: 0.00984, Cd: 0.7 },
  notes: "48 holes, 0.25 mm (0.0098 in). Manifold ~86 psig. Cd 0.7 is the app default, not measured. Same injector as the N2O side." },
  [["Ethanol inlet", "tbd", "1/4", "female"]]);
L("o49", 1, "injo", 0);

// ======================= 5. ETHANOL LEG, PRESSURANT SIDE (bottom row) =======================
const Y2 = 1650;
P("ro2", "RO-2", "orifice 0.016 in (G-16-SS)", "Orifice", "press", 750, Y2, { ref: "row 5", material: "ss303", seal: "none", pRating: 4000,
  url: "https://catalog.okeefecontrols.com/item/precision-metal-orifices-npt-connections/precision-metal-orifices-npt-adapter/g-16-ss",
  hyd: { d: 0.016, maker: "O'Keefe Controls", pn: "G-16-SS", price: 30, seller: "O'Keefe (quote only)" },
  notes: "Restriction orifice: caps flow if R2 fails open. 303 SS, 4,000 psig. A clog just stops ethanol tank pressurization (fails safe)." },
  [["Inlet", "npt", "1/4", "male"], ["Outlet", "npt", "1/4", "female"]]);
P("b70b", "", "B-70 adapter, ethanol leg", "Adapter", "press", 900, Y2, { ref: "row 7", material: "brass", seal: "none", pRating: 3000,
  hyd: { maker: "Western Enterprises", pn: "B-70", price: 16.64, seller: "PartsSource" }, notes: "CGA-580 female RH x 1/4 MNPT, brass, 3,000 psig." },
  [["Inlet", "npt", "1/4", "male"], ["Outlet to R2", "cga580", "580", "female"]]);
P("r2", "R2", "regulator (Smith 30-150-580, 0-150 out, 3,000 in)", "Regulator", "press", 1050, Y2, { ref: "row 9", material: "tbd", pRating: 3000, url: "https://www.ebay.com/itm/286676999328",
  hyd: { setP: 98, outMax: 150, feeds: "fuel", maker: "Smith", pn: "30-150-580", price: 64.79, seller: "eBay (used, $39.99 + $24.80 shipping)", stages: "1" },
  notes: "Set ~95-101 psig, keep at or below 115 (125 psi pilots). Single stage, CGA-580 inlet (0.965-14 NGO male RH), 3,000 psig max in, 0-150 psig delivery (0-200 gauge), neoprene diaphragm, 5/8-18 UNF female RH outlet (Zoro's page for the model, via Claude Jr.). Outlet adapter not picked yet: the port mismatch flag stays until it is. Fallback: RX WELD 0-800 (20220613NR)." },
  [["Inlet nut", "cga580", "580", "male"], ["Outlet", "unf", "5/8-18", "female"]]);
P("aw427", "", "R2 outlet adapter, brass (Western AW-427)", "Adapter", "press", 1200, Y2, { ref: "row 9a", material: "brass", seal: "tbd", pRating: 200,
  url: "https://store.cyberweld.com/products/western-inert-arc-hose-male-rh-to-1-4-npt-male-torch-adapter-aw-427",
  hyd: { maker: "Western Enterprises", pn: "AW-427", price: 13.7, seller: "Cyberweld" },
  notes: "5/8-18 RH male (into the Smith R2 outlet) x 1/4 NPT male, brass, 200 psig. Seal type at the 5/8-18 end not confirmed: leak-check on N2. Replaces the Midland 10441 flare adapter (fits only the RX WELD fallback)." },
  [["Inlet (5/8-18 RH, into R2)", "unf", "5/8-18", "male"], ["Outlet", "npt", "1/4", "male"]]);
P("c9b", "", "R2 outlet connector (SFC 4-4N)", "Adapter", "press", 1350, Y2, { ref: "row 9b", hyd: { maker: "Superlok", pn: "SFC 4-4N", price: 10.92, seller: OH }, notes: "316 SS, 1/4 tube x 1/4 FNPT." },
  [["Inlet", "npt", "1/4", "female"], ["Tube outlet", "comp", "1/4", "female"]]);
const sfbt = (id, nm, x, ref, branch, notes) => P(id, "", nm, "Fitting", "press", x, Y2, { ref, hyd: { maker: "Superlok", pn: "SFBT 4-4N", price: 30.71, seller: OH, lead: 14 }, notes },
  [["Inlet", "comp", "1/4", "female"], ["Outlet", "comp", "1/4", "female"], [branch, "npt", "1/4", "female"]]);
sfbt("t1", "T1 branch tee (SFBT 4-4N)", 1500, "row 9c", "Branch to RV-2", "1/4 tube x 1/4 tube x 1/4 FNPT branch, 316 SS.");
P("rv2", "RV-2", "relief 150 psig ASME (SA25-1A150)", "Relief / burst", "press", 1500, Y2 + 150, { ref: "row 12", material: "brass", seal: "none", tMax: 204,
  hyd: { setP: 150, cap: 129, maker: "Control Devices", pn: "SA25-1A150", price: 10.15, seller: "Zoro" },
  notes: "ASME, set 150 psig, 129 cfm, 1/4 MNPT, brass. Vents to atmosphere. Protects the ethanol tank and valve gas if R2 fails open." },
  [["Inlet", "npt", "1/4", "male"]]);
sfbt("t2", "T2 valve-gas tee (SFBT 4-4N)", 1650, "row 9c", "Branch to valve gas", "The branch is the valve-gas tap for PILOT-A and PILOT-B.");
P("cvf", "CV-F", "check valve, 1 psi (SPCV-S-4-1P)", "Check valve", "press", 1800, Y2, { ref: "est 51", pRating: 3000,
  hyd: { Cv: 0.47, crack: 1, maker: "Superlok", pn: "SPCV-S-4-1P", price: 46.83, seller: OH }, notes: "1/4 tube, 1 psi crack, flow toward the ethanol tank." },
  [["Inlet", "comp", "1/4", "female"], ["Outlet", "comp", "1/4", "female"]]);
smc("p53a", "", "PV-F inlet (SMC 4-4N)", "fuel", 1950, Y2, "est 53", "1/4", "1/4", { hyd: { pn: "SMC 4-4N", price: 7.16 } });
P("pvf", "PV-F", "3-way solenoid (Parker 71315SN2ENJ1N0C111C2)", "Valve", "fuel", 2100, Y2, { ref: "est 52", pRating: 250, material: "tbd", seal: "buna", tMin: -18, tMax: 85,
  url: "https://www.ebay.com/itm/198428591125",
  hyd: { Cv: 0.062, bore: 0.0469, act: "solenoid", normal: "nc", volt: 24, maker: "Parker", pn: "71315SN2ENJ1N0C111C2 (7000 Series)", price: 39.2, seller: "eBay (used)" },
  notes: "3-way NC direct acting, 1/4 NPT ports (pressure in, to tank, exhaust with exhaust adapter nut). 24 VDC, 10 W, Class F coil. Max pressure differential 250 psi (DC); the 250 entered as the rating is that MOPD. Cv 0.062 main (3/64 in orifice), exhaust Cv 0.095. NBR seals, stainless body (grade not stated), fluid 0-185 °F. Continuous duty: unconfirmed (bench heat check). Powered: supply → tank. Unpowered: supply blocked, tank → exhaust (vents). Exhaust has a muffler (row 13c). Replaces the Skinner 71315SN2ENM5N0H111C2 (Parker product page, via Claude Jr.)." },
  [["Inlet (P, supply)", "npt", "1/4", "female"], ["Outlet (A, to tank)", "npt", "1/4", "female"], ["Exhaust (vent, exhaust adapter nut: thread to confirm)", "tbd", "1/4", "female"]]);
P("mff", "", "Muffler, PV-F exhaust (Speedaire 1A326)", "Fitting", "fuel", 2100, Y2 - 150, { ref: "copy row 38", material: "carbon", pRating: 300, url: "https://www.zoro.com/speedaire-muffler-exhaust-14-in-npt-916-in-hex-size-nickel-plated-steel-sintered-bronze-1a326/i/G1066791/",
  hyd: { maker: "Speedaire", pn: "1A326", price: 4.18, seller: "Zoro (pack of 2)" },
  notes: "1/4 NPT, nickel-plated steel body, 40 micron sintered bronze element, 300 psi max, 9/16 in hex. On PV-F's exhaust only; PILOT-A/B mufflers stay TAILONZ (row 13c). Keep clean: a clogged muffler slows venting." }, [["Thread", "npt", "1/4", "male"]]);
smc("p53b", "", "PV-F outlet (SMC 4-4N)", "fuel", 2250, Y2, "est 53", "1/4", "1/4", { hyd: { pn: "SMC 4-4N", price: 7.16 } });
parts.at(-1).ports.reverse();
L("x3", 2, "ro2", 0); L("ro2", 1, "b70b", 0); L("b70b", 1, "r2", 0); L("r2", 1, "aw427", 0); L("aw427", 1, "c9b", 0);
L("c9b", 1, "t1", 0); L("t1", 2, "rv2", 0); L("t1", 1, "t2", 0); L("t2", 1, "cvf", 0); L("cvf", 1, "p53a", 0);
L("p53a", 1, "pvf", 0); L("pvf", 2, "mff", 0); L("pvf", 1, "p53b", 0);

// ======================= 6. ETHANOL RUN TANK + LIQUID LINE =======================
const XE = 2550;
smc("i58", "", "Pressurant inlet (SMC 4-4N)", "fuel", 2400, Y2, "est 58", "1/4", "1/4", { hyd: { pn: "SMC 4-4N", price: 7.16 } });
cross("x57", "Tank-top cross (5652, ethanol)", "fuel", XE, Y2, "est 57", ["Inlet (pressurant)", "Outlet to RV-4", "Down to tank", "PT-F1"]);
P("rv4", "RV-4", "tank relief 150 psig (SA25-1A150)", "Relief / burst", "fuel", XE + 150, Y2, { ref: "est 59", material: "brass", seal: "none",
  hyd: { setP: 150, cap: 129, maker: "Control Devices", pn: "SA25-1A150", price: 10.15, seller: "Zoro" }, notes: "ASME, 150 psig, vents to atmosphere. Same part as RV-2." },
  [["Inlet", "npt", "1/4", "male"]]);
P("ptf1", "PT-F1", "ethanol tank PT, 0-300 psi", "Sensor", "fuel", XE, Y2 - 170, { ref: "est 60", hyd: { range: 300, out: "v45", price: 24.95, seller: "eBay" },
  notes: "316 SS, 1/4 NPT, 5 V." }, [["Port", "npt", "1/4", "male"]]);
hexn("h56a", "fuel", XE, Y2 + 150, "est 56");
P("eth", "T-2", "ethanol run tank, 500 cc (Swagelok 304L-HDF4-500)", "Tank", "fuel", XE, Y2 + 320, { ref: "est 54", material: "ss304", seal: "none", pRating: 1800, tMin: -54, tMax: 427,
  url: "https://www.ebay.com/itm/940154474929",
  hyd: { vol: 0.5, maker: "Swagelok", pn: "304L-HDF4-500", price: 114.06, seller: "eBay (used / new open box, $97.50 + $16.56 ship, no returns)", spec: "DOT-3E, 1,800 psig" },
  notes: "hmz's pick (Dec 18). Double-ended DOT-3E sample cylinder, 500 cc (master sheet said 300 cc), 1,800 psig, 304L SS, -65 to 800 °F, 1/4 FNPT top and bottom. Spec: https://products.swagelok.com/en/c/double-ended-cylinders/p/304L-HDF4-500. Ethanol tank ~93-100 psig. Backups (not on the board): FITOK 6L-SC18-DN4-300-DOT 300 cc, the tank this replaced (eBay 178475630281, $99 + $10.40); Swagelok 316L-HDF4-500 (eBay 860095211646). N2-test on arrival." },
  [["Top (press in)", "npt", "1/4", "female"], ["Bottom (liquid out)", "npt", "1/4", "female"]]);
P("lcf", "LC-F", "load cell, S-type + HX711", "Sensor", "fuel", XE - 170, Y2 + 330, { ref: "est 55", hyd: { kind: "W", price: 23.8, seller: "Amazon" },
  notes: "Under the ethanol tank, 10-20 kg." }, []);
hexn("h56b", "fuel", XE, Y2 + 490, "est 56");
const YL = Y2 + 650; // 2300
P("t61", "", "Tank-bottom tee (IFT-4N)", "Fitting", "fuel", XE, YL, { ref: "est 61", hyd: { maker: "Superlok", pn: "IFT-4N", price: 19.36, seller: OH },
  notes: "Run = liquid out; branch = FV-F (bottom fill, drains a scrub)." },
  [["Inlet (from tank)", "npt", "1/4", "female"], ["Liquid outlet", "npt", "1/4", "female"], ["Branch to FV-F", "npt", "1/4", "female"]]);
hexn("h56c", "fuel", XE, YL + 150, "est 56");
P("fvf", "FV-F", "fill valve, manual (Discover 100089)", "Valve", "fuel", XE - 150, YL + 250, { ref: "est 63", pRating: 1000, seal: "ptfe",
  hyd: { act: "manual", maker: "Discover", pn: "100089", price: 19.15, seller: "Zoro" }, notes: "1/4 FNPT ball valve, 316 SS, 1,000 psi WOG, PTFE. Fill by syringe while PV-F vents." },
  [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]]);
smc("f62", "", "Fill port (SMC 4-4N)", "fuel", XE - 300, YL + 250, "est 62", "1/4", "1/4", { hyd: { pn: "SMC 4-4N", price: 7.16 }, notes: "Syringe fill port." });
parts.at(-1).ports.reverse();
P("cap64", "", "Fill-port cap (SC-4)", "Fitting", "fuel", XE - 450, YL + 250, { ref: "est 64", hyd: { maker: "Superlok", pn: "SC-4", price: 5.78, seller: OH } },
  [["Cap", "comp", "1/4", "tube"]]);
smc("o62", "", "Liquid outlet (SMC 4-4N)", "fuel", XE + 150, YL, "est 62", "1/4", "1/4", { hyd: { pn: "SMC 4-4N", price: 7.16 } });
parts.at(-1).ports.reverse();
P("ff", "", "Ethanol filter, 40 µm (McMaster 9800K51)", "Filter", "fuel", XE + 300, YL, { ref: "est 65, 66", material: "tbd", seal: "fkm", pRating: 3000, tMin: 2, tMax: 93,
  url: "https://www.mcmaster.com/9800K51-9800K512/",
  hyd: { micron: 40, maker: "McMaster-Carr", pn: "9800K51 (40 µm option, Arrow 9052 size)", price: 26.09, seller: "McMaster-Carr (new)" },
  notes: "Inline filter, 1/4 FNPT both ends, sintered bronze 40 µm element, anodized aluminum housing, FKM gasket + FKM element O-rings, 3,000 psi, maker temp 35-200 °F, 12 gpm max, 1-1/2 hex x 3-1/4 in. Ethanol (fuel) service only: not O2-clean, never N2O. Pressure drop not published: measure on water. Ask the maker whether the spring-held element can bypass. Spare element McMaster 9800K11 ($10.59). Replaces the Swagelok SS-4F-7 + SS-4F-K4-90." },
  [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]]);
smc("m69a", "", "MV-F inlet (SMC 4-4N)", "fuel", XE + 450, YL, "est 69", "1/4", "1/4", { hyd: { pn: "SMC 4-4N", price: 7.16 } });
P("mvf", "MV-F", "main ethanol valve, NC solenoid (S301GF16V3BC9)", "Valve", "fuel", XE + 600, YL, { ref: "est 68", pRating: 200, seal: "viton",
  hyd: { Cv: 0.21, act: "solenoid", normal: "nc", volt: 24, maker: "GC Valves", pn: "S301GF16V3BC9", price: 96.89, seller: "Zoro" },
  notes: "2-way NC, 24 VDC, 3/32 in, Cv 0.21, MOPD 200 psi DC, Viton, SS. ~6 psi drop at 29 g/s." },
  [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]]);
smc("m69b", "", "MV-F outlet (SMC 4-4N)", "fuel", XE + 750, YL, "est 69", "1/4", "1/4", { hyd: { pn: "SMC 4-4N", price: 7.16 } });
parts.at(-1).ports.reverse();
P("t70", "", "Manifold PT tee (SFBT 4-4N)", "Fitting", "fuel", XE + 900, YL, { ref: "est 70", hyd: { maker: "Superlok", pn: "SFBT 4-4N", price: 30.71, seller: OH, lead: 14 } },
  [["Inlet", "comp", "1/4", "female"], ["Outlet", "comp", "1/4", "female"], ["Branch to PT-F2", "npt", "1/4", "female"]]);
P("ptf2", "PT-F2", "ethanol manifold PT, 0-300 psi", "Sensor", "fuel", XE + 900, YL + 170, { ref: "est 71", hyd: { range: 300, out: "v45", price: 24.95, seller: "eBay" },
  notes: "Same listing as PT-F1. Manifold ~86 psig." }, [["Port", "npt", "1/4", "male"]]);
smc("o72", "", "Injector ethanol inlet (SMC 4-4N)", "fuel", XE + 1050, YL, "est 72", "1/4", "1/4", { hyd: { pn: "SMC 4-4N", price: 7.16 }, notes: "ASSUMED 1/4 NPT injector port (TBD)." });
L("p53b", 1, "i58", 0); L("i58", 1, "x57", 0); L("x57", 1, "rv4", 0); L("x57", 3, "ptf1", 0); L("x57", 2, "h56a", 0); L("h56a", 1, "eth", 0);
L("eth", 1, "h56b", 0); L("h56b", 1, "t61", 0); L("t61", 2, "h56c", 0); L("h56c", 1, "fvf", 0); L("fvf", 1, "f62", 0); L("f62", 1, "cap64", 0);
L("t61", 1, "o62", 0);  L("m69a", 1, "mvf", 0); L("mvf", 1, "m69b", 0); L("m69b", 1, "t70", 0);
L("t70", 2, "ptf2", 0); L("t70", 1, "o72", 0); L("o72", 1, "injf", 0);

// ======================= 7. VALVE GAS (dashed nylon) =======================
const push = (id, nm, x, y, ref, thread = "1/4") => P(id, "", nm, "Adapter", "press", x, y, { ref, material: "brass", hyd: { maker: "DOT air-brake push fitting", seller: "Amazon" },
  notes: `Push connector, 1/4 in tube x ${thread} MNPT, DOT brass. N2 only.` }, [["Thread", "npt", thread, "male"], ["Tube", "push", "1/4", "female"]]);
push("pc0", "Push connector at T2", 1650, Y2 + 150, "row 13");
P("ptee", "", "Valve-gas union tee (push)", "Fitting", "press", 1050, 700, { ref: "row 13b", material: "brass", hyd: { price: 5.5, seller: "Amazon (2-pack)" },
  notes: "1/4 in tube push union tee, DOT brass. Splits valve gas to PILOT-A and PILOT-B. Valve gas ~100-112 psig N2 on 1/4 PA12 nylon (SAE J844, row 13d)." },
  [["Inlet", "push", "1/4", "female"], ["To PILOT-A", "push", "1/4", "female"], ["To PILOT-B", "push", "1/4", "female"]]);
L("t2", 2, "pc0", 0); L("pc0", 1, "ptee", 0);
const pilot = (k, tag, y, valve, vx, vy) => {
  push(`pi${k}`, `Push connector, ${tag} IN`, 1200, y, "row 13");
  P(`sv${k}`, tag, `pilot, 3-way NC (ASCO 8320G701)`, "Valve", "press", 1350, y, { ref: "row 11b", material: "brass", pRating: 125,
    hyd: { act: "solenoid", normal: "nc", volt: 24, maker: "ASCO", pn: "8320G701", price: 119, seller: "eBay (new open box)" },
    notes: `Drives ${valve.toUpperCase().replace("O", "-O")}. 3-way NC, 24 VDC 10.6 W, 125 psi max. Pilot powered = actuator pressurized = valve open; unpowered = exhausts, spring closes the valve (fail-closed).` },
    [["In (P)", "npt", "1/4", "female"], ["Out (CYL)", "npt", "1/4", "female"], ["Exhaust", "npt", "1/4", "female"]]);
  push(`pc${k}`, `Push connector, ${tag} CYL`, 1500, y, "row 13");
  push(`pa${k}`, `Push connector 1/8, ${tag} to actuator`, vx, vy, "row 13a", "1/8");
  P(`mf${k}`, "", `Muffler, ${tag} exhaust`, "Fitting", "press", 1350, y - 130, { ref: "row 13c", material: "brass", hyd: { price: 1, seller: "Amazon (TAILONZ 10-pack)" },
    notes: "1/4 MNPT sintered bronze. A clogged muffler slows valve closing." }, [["Thread", "npt", "1/4", "male"]]);
  L("ptee", k === "a" ? 1 : 2, `pi${k}`, 1); L(`pi${k}`, 0, `sv${k}`, 0); L(`sv${k}`, 1, `pc${k}`, 0); L(`pc${k}`, 1, `pa${k}`, 1);
  L(`pa${k}`, 0, valve, 2); L(`sv${k}`, 2, `mf${k}`, 0);
};
pilot("a", "PILOT-A", 560, "pvo", 1650, 450);
pilot("b", "PILOT-B", 800, "mvo", XT + 600, YB - 150);

// the N2O supply cylinder goes last so the run tank stays the N2O leg's tank
P("n2ocyl", "", "N2O supply cylinder, 20 lb siphon (removable)", "Tank", "ox", XT - 1050, YB + 250, { ref: "est 87", material: "tbd", seal: "none", tags: ["removable"],
  hyd: { price: 250, seller: "Arc3 / Airgas (estimate)" }, notes: "Industrial/USP N2O, CGA-326, no SO2. Removable: connected only to fill the run tank." },
  [["Valve outlet", "cga326", "326", "female"]]);
L("cga326", 1, "n2ocyl", 0);
// ethanol filter adapters (2026-12-19): added last so earlier port ids don't shift
P("ffi", "", "Ethanol filter inlet (SMC 4-4N)", "Adapter", "fuel", XE + 225, YL + 110, { ref: "est 65, 66", url: "https://www.onehydraulics.com/products/smc-4-4n",
  hyd: { maker: "Superlok", pn: "SMC 4-4N", price: 7.16, seller: OH }, notes: "316 SS, 1/4 tube x 1/4 MNPT into the filter." }, [["Tube", "comp", "1/4", "female"], ["Thread", "npt", "1/4", "male"]]);
// 2026-12-19: filter outlet close-coupled to MV-F with a hex nipple (takes the old outlet adapter's port ids); MV-F inlet adapter m69a removed below
hexn("ffn", "fuel", XE + 450, YL, "est 66, 69", "Filter-to-MV-F hex nipple (IHN-4N)");
parts.at(-1).notes += " Thread into MV-F first to set the coil orientation, then spin the filter on.";
L("o62", 1, "ffi", 0); L("ffi", 1, "ff", 0); L("ff", 1, "ffn", 0);
{ // drop MV-F's inlet adapter and its link, then connect the nipple straight into MV-F
  parts.splice(parts.findIndex((q) => q.id === "m69a"), 1);
  links.splice(links.findIndex((l) => l.a.part === "m69a" || l.b.part === "m69a"), 1);
}
L("ffn", 1, "mvf", 0);

// fill each part's product link from its sheet row, unless the part carries its own (a newer pick than the sheet)
// CV-O is now the 25 psi version, which the sheet's est 17 link (1 psi) is not
const NEWER = new Set(["cvo"]);
for (const p of parts) {
  if (NEWER.has(p.id)) continue;
  const m = /^(rows?|est)\s+([\w-]+)/.exec(p.hyd.ref ?? "");
  if (!p.url && m) p.url = (m[1] === "est" ? EST : ROW)[m[2]] ?? "";
}
const board = { name: "Ares RDRE feed system, $4k build (2026-12-16)", ox: "n2o", fuel: "ethanol", press: "gn2", meop: 1000, sf: 1.5, pBack: 0, parts, links };
process.stdout.write(JSON.stringify(board));
