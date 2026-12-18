// Builds the N2 feed system (to the tanks, plus valve gas) from the "$4k build" parts sheet, 2026-12-14.
// Specs come from the sheet and the linked product pages. Blank = not found; "tbd" ports = not specified.
// Usage: node seed/feed-build-v1.mjs > seed/feed-build-v1.json
const parts = [], links = [];
let n = 0;
const P = (id, name, category, service, x, y, o = {}, ports = []) => {
  parts.push({ id, name, category, service, x, y, tags: o.tags ?? [], url: o.url ?? "", material: o.material ?? "ss316", seal: o.seal ?? "tbd",
    pRating: o.pRating ?? 0, tMin: o.tMin ?? null, tMax: o.tMax ?? null, notes: o.notes ?? "", source: "manual", review: {},
    hyd: { status: "idea", ...(o.hyd ?? {}) }, ports: ports.map(([nm, std, size, gender]) => ({ id: `${id}.${nm.split(" ")[0].toLowerCase()}${n++}`, name: nm, std, size, gender })) });
};
const port = (id, i) => parts.find((p) => p.id === id).ports[i].id;
const L = (a, ai, b, bi, tube) => links.push({ id: `L${links.length + 1}`, a: { part: a, port: port(a, ai) }, b: { part: b, port: port(b, bi) }, ...(tube ? { tube } : {}) });
const SS14 = { od: 0.25, material: "ss316" }, SS38 = { od: 0.375, material: "ss316" }, NY14 = { od: 0.25, material: "nylon" };
const NOT = "Not on the parts sheet yet: placeholder so the line is complete.";

// ---------- N2 supply ----------
P("cyl", "N2 cylinder, size 300", "Tank", "press", 0, 320, { material: "carbon", seal: "none", url: "https://www.airgas.com/product/Gases/Nitrogen/p/NI%20300",
  hyd: { P: 2640, Pmin: 1600, maker: "Airgas / Arc3 Gases", pn: "NI 300", price: 150, seller: "Airgas (rented)" },
  notes: "Industrial grade, ~304 cu ft, 55 x 9.25 in (Airgas page). Full 2,640 psig and swap at 1,600 psig are from the build chat (RO-1 can't pass 29 scfm below that). Ask if GMU/CoAspire has a gas account." },
  [["Valve outlet", "cga580", "580", "female"]]);
P("cga", "CGA-580 nut + nipple (WES92 + 15-11)", "Adapter", "press", 140, 320, { material: "brass", seal: "none", pRating: 3000,
  url: "https://www.airgas.com/product/Gas-Equipment/Gas-Equipment-Accessories/Adapters-%26-Fittings/p/WES92",
  hyd: { maker: "Western Enterprises", pn: "92 nut + 15-11 nipple", price: 23.71, seller: "Airgas (nut), eBay NOS (nipple)" },
  notes: "Nut: brass, .960-14 NGO RH female, 3,000 psig (Airgas). Nipple 15-11: brass, 1/4 MNPT x 4-1/2 in (eBay https://www.ebay.com/itm/277457378237), last one listed. Not the 15-8 (500 psi). Leak-check at full cylinder pressure." },
  [["Cylinder nut", "cga580", "580", "male"], ["Outlet", "npt", "1/4", "male"]]);
P("pig", "N2 pigtail, 24 in (PF2-4-24)", "Hose", "press", 280, 320, { material: "ss316", seal: "ptfe", pRating: 3000, tags: ["O2 clean"],
  url: "https://www.ebay.com/itm/226891532591", hyd: { maker: "Western Enterprises", pn: "PF2-4-24", price: 36.43, seller: "eBay (new)", len: 2, liner: "PTFE, SS braid" },
  notes: "PTFE core, SS braid, brass ends, 3,000 psi MWP, cleaned for oxygen service (eBay). Confirm part number on the bag." },
  [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]]);
P("hex", "Hex nipple (IHN-4N)", "Adapter", "press", 420, 320, { pRating: 8000, seal: "none", url: "https://www.onehydraulics.com/products/ihn-4n",
  hyd: { maker: "Superlok", pn: "IHN-4N", price: 4.99, seller: "OneHydraulics" }, notes: "316 SS, 1/4 MNPT both sides, 8,000 psi (OneHydraulics)." },
  [["Inlet", "npt", "1/4", "male"], ["Outlet", "npt", "1/4", "male"]]);
P("cross", "N2 cross, 4-way (5652-04-04-04-04-SS)", "Fitting", "press", 560, 320, { pRating: 6000, seal: "none", material: "ss316",
  url: "https://www.onehydraulics.com/products/ss-5652-04-04-04-04-ohi", hyd: { maker: "OneHydraulics", pn: "5652-04-04-04-04-SS", price: 29.22, seller: "OneHydraulics" },
  notes: "Stainless, 4x 1/4 FNPT, 6,000 psi (page says stainless; grade not given). Stainless so no rust flakes into RO-2's 0.016 in hole." },
  [["Inlet", "npt", "1/4", "female"], ["Out to N2O leg", "npt", "1/4", "female"], ["Ethanol leg", "npt", "1/4", "female"], ["Bleed port", "npt", "1/4", "female"]]);
P("bleed", "Bleed valve (SBLV-M-4N-V)", "Valve", "press", 560, 180, { pRating: 6000, url: "https://www.onehydraulics.com/products/sblv-m-4n-v",
  hyd: { maker: "Superlok", pn: "SBLV-M-4N-V", price: 40, seller: "OneHydraulics", act: "manual" }, notes: "316 SS, 1/4 MNPT, 6,000 psi, top vent, no handle, no packing (OneHydraulics). Keep a wrench at the stand. Bleeds slowly." },
  [["Port", "npt", "1/4", "male"]]);
L("cyl", 0, "cga", 0); L("cga", 1, "pig", 0); L("pig", 1, "hex", 0); L("hex", 1, "cross", 0); L("cross", 3, "bleed", 0);

// ---------- N2O leg ----------
const Y1 = 120;
P("ro1", "RO-1 orifice 0.040 in (G-40-SS)", "Orifice", "press", 720, Y1, { material: "ss303", seal: "none", pRating: 4000,
  url: "https://catalog.okeefecontrols.com/item/precision-metal-orifices-npt-connections/precision-metal-orifices-npt-adapter/g-40-ss",
  hyd: { d: 0.04, maker: "O'Keefe Controls", pn: "G-40-SS", price: 35, seller: "O'Keefe (quote only)" },
  notes: "0.0400 ± 0.0005 in, 303 SS, 1/4 MNPT x 1/4 FNPT, 4,000 psig (O'Keefe). Air 156 SCFH at 100 psig, water 0.360 gpm at 100 psig, Cv 0.036 (generic). Must be -SS (brass -BR is only 2,000 psig)." },
  [["Inlet", "npt", "1/4", "male"], ["Outlet", "npt", "1/4", "female"]]);
P("b70a", "B-70 adapter, N2O leg", "Adapter", "press", 860, Y1, { material: "brass", seal: "none", pRating: 3000, url: "https://partssource.com/parts/western-enterprises/b70",
  hyd: { maker: "Western Enterprises", pn: "B-70", price: 16.64, seller: "Airgas (WESB-70)" }, notes: "CGA-580 female RH x 1/4 MNPT, brass, 3,000 psig (sheet). Product page lists no material or rating." },
  [["Inlet", "npt", "1/4", "male"], ["Outlet to R1", "cga580", "580", "female"]]);
P("r1", "R1 regulator (SÜA 1C008-0013)", "Regulator", "press", 1000, Y1, { material: "brass", pRating: 4500, url: "https://www.amazon.com/dp/B07BMFV88D",
  hyd: { setP: 966, lockup: 991, outMax: 1400, need: 29.2, feeds: "ox", maker: "SÜA (Mundaka Technologies)", pn: "1C008-0013", price: 169.99, seller: "Amazon", stages: "1" },
  notes: "Single-stage piston, CGA-580 in x 1/4 SAE flare out, 4,500 psig in, 0-1,400 psig out (sheet; Amazon page can't be read automatically). Set ~966 psig, lock-up ~991 from the build chat. Test before Jan 31 return deadline: 30 min lock-up/creep, ~5 s vent through ~0.047 in, must hold ~966. Gauge too coarse: set from tank PT. Body material and seat not confirmed." },
  [["Inlet nut", "cga580", "580", "male"], ["Outlet", "sae45", "1/4", "male"]]);
P("r1ad", "R1 outlet adapter, steel (not on sheet)", "Adapter", "press", 1140, Y1, { tags: ["not on sheet"], material: "ss316",
  notes: "Sheet note on R1: flare outlet needs a steel adapter (brass flare ~1,400 psi). " + NOT },
  [["Flare inlet", "sae45", "1/4", "female"], ["Outlet", "tbd", "?", "female"]]);
P("t0", "R1 outlet tee (not on sheet)", "Fitting", "press", 1280, Y1, { tags: ["not on sheet"], notes: "RV-1 sits on a tee at R1's outlet (sheet). " + NOT },
  [["Inlet", "comp", "1/4", "female"], ["Outlet", "comp", "1/4", "female"], ["Branch to RV-1", "comp", "1/4", "female"]]);
P("rv1", "RV-1 relief (SRVH-S-4)", "Relief / burst", "press", 1280, Y1 - 150, { pRating: 6000, url: "https://www.onehydraulics.com/products/srvh-s-4",
  hyd: { maker: "Superlok", pn: "SRVH-S-4 + SRVH-KIT-P spring", price: 125.88, seller: "OneHydraulics" },
  notes: "316 SS, 1/4 tube x tube, 6,000 psi, direct acting, ±5% repeatability (OneHydraulics). Purple spring SRVH-KIT-P: 750-1,500 psig (confirm it fits the SRVH-S-4). Set point pending (R1 flare ~1,400 psi); must reseat above R1 lock-up. Vent side left open." },
  [["Inlet", "comp", "1/4", "female"], ["Vent outlet", "comp", "1/4", "female"]]);
P("pvo", "PV-O press valve (Whitey 131SR + SS-43S4-31C)", "Valve", "press", 1420, Y1, { pRating: 3000, tags: ["O2 clean before use"], url: "https://www.ebay.com/itm/127088156845",
  hyd: { Cv: 1.4, act: "pneumatic", normal: "nc", pAct: 80, maker: "Swagelok / Whitey", pn: "SS-43S4-31C + 131SR", price: 99.51, seller: "eBay (used, pair $199.02)" },
  notes: "Pneumatic spring-return ball valve, NC (-31C stamped), 1/4 in Swagelok tube, 316 SS, 3,000 psig, Cv 1.4 (sheet). Actuator needs 80-200 psig (we run 112). Used, unknown service: solvent flush + dry before N2O. Ships without nuts/ferrules: SS-400-NFSET (eBay 147642733410)." },
  [["Inlet", "comp", "1/4", "female"], ["Outlet", "comp", "1/4", "female"], ["Actuator port", "npt", "1/8", "female"]]);
P("n2o", "N2O run tank (specs pending)", "Tank", "ox", 1600, Y1, { material: "tbd", tags: ["not on sheet"],
  notes: "Not on the parts sheet: specs come with the hand-off document. Port threads not specified yet." },
  [["Press in", "tbd", "?", "female"], ["Liquid out", "tbd", "?", "female"]]);
P("red1", "MV-O inlet reducer (SS-600-R-4)", "Adapter", "ox", 1600, Y1 + 170, { pRating: 0, tags: ["O2 clean before use"], url: "https://www.ebay.com/itm/257120429734",
  hyd: { maker: "Swagelok", pn: "SS-600-R-4", price: 13.89, seller: "eBay (new, pair $27.78)" }, notes: "3/8 tube fitting x 1/4 tube stub, 316 SS (sheet). N2O liquid line is 3/8, MV-O body 1/4." },
  [["3/8 tube inlet", "comp", "3/8", "female"], ["1/4 stub outlet", "comp", "1/4", "tube"]]);
P("mvo", "MV-O main ox valve (Whitey 131SR + SS-43S4-31C)", "Valve", "ox", 1760, Y1 + 170, { pRating: 3000, tags: ["O2 clean before use"], url: "https://www.ebay.com/itm/127088156845",
  hyd: { Cv: 1.4, act: "pneumatic", normal: "nc", pAct: 80, maker: "Swagelok / Whitey", pn: "SS-43S4-31C + 131SR", price: 99.51, seller: "eBay (used, pair $199.02)" },
  notes: "Same as PV-O. Cv 1.4 is the minimum needed (~5 psi drop at 165 g/s). Solvent flush + dry before N2O." },
  [["Inlet", "comp", "1/4", "female"], ["Outlet", "comp", "1/4", "female"], ["Actuator port", "npt", "1/8", "female"]]);
P("red2", "MV-O outlet reducer (SS-600-R-4)", "Adapter", "ox", 1900, Y1 + 170, { tags: ["O2 clean before use"], url: "https://www.ebay.com/itm/257120429734",
  hyd: { maker: "Swagelok", pn: "SS-600-R-4", seller: "eBay (new)" }, notes: "Stub into MV-O outlet; 3/8 side goes on to the injector (not built yet)." },
  [["1/4 stub inlet", "comp", "1/4", "tube"], ["3/8 tube outlet", "comp", "3/8", "female"]]);
L("cross", 1, "ro1", 0); L("ro1", 1, "b70a", 0); L("b70a", 1, "r1", 0); L("r1", 1, "r1ad", 0);
L("r1ad", 1, "t0", 0, SS14); L("t0", 2, "rv1", 0, SS14); L("t0", 1, "pvo", 0, SS14); L("pvo", 1, "n2o", 0, SS14);
L("n2o", 1, "red1", 0, SS38); L("red1", 1, "mvo", 0); L("mvo", 1, "red2", 0);

// ---------- ethanol leg ----------
const Y2 = 520;
P("ro2", "RO-2 orifice 0.016 in (G-16-SS)", "Orifice", "press", 720, Y2, { material: "ss303", seal: "none", pRating: 4000,
  url: "https://catalog.okeefecontrols.com/item/precision-metal-orifices-npt-connections/precision-metal-orifices-npt-adapter/g-16-ss",
  hyd: { d: 0.016, maker: "O'Keefe Controls", pn: "G-16-SS", price: 30, seller: "O'Keefe (quote only)" },
  notes: "0.016 ± 0.0005 in, 303 SS, 1/4 MNPT x 1/4 FNPT, 4,000 psig (O'Keefe). Air 21.8 SCFH at 100 psig, Cv 0.0055 (generic). A clog just stops ethanol tank pressurization (fails safe)." },
  [["Inlet", "npt", "1/4", "male"], ["Outlet", "npt", "1/4", "female"]]);
P("b70b", "B-70 adapter, ethanol leg", "Adapter", "press", 860, Y2, { material: "brass", seal: "none", pRating: 3000, url: "https://partssource.com/parts/western-enterprises/b70",
  hyd: { maker: "Western Enterprises", pn: "B-70", price: 16.64, seller: "Airgas (WESB-70)" }, notes: "CGA-580 female RH x 1/4 MNPT, brass, 3,000 psig (sheet)." },
  [["Inlet", "npt", "1/4", "male"], ["Outlet to R2", "cga580", "580", "female"]]);
P("r2", "R2 regulator (RX WELD 0-600)", "Regulator", "press", 1000, Y2, { material: "brass", pRating: 4000, url: "https://www.amazon.com/dp/B09C5X36VD",
  hyd: { setP: 112, outMax: 450, feeds: "fuel", maker: "RX WELD", price: 39.99, seller: "Amazon", stages: "1" },
  notes: "Single-stage piston, CGA-580 in x 1/4 SAE flare out, 4,000 psig in, 0-450 psig out, 0-600 gauge (sheet; Amazon page can't be read automatically). Set ~112 psig (valve gas runs 112; keep at or below ~115 for the 125 psi pilots). A reviewer reports creep: 30 min lock-up test before Jan 31, return if > ~2 psi. Lock-up not known yet." },
  [["Inlet nut", "cga580", "580", "male"], ["Outlet", "sae45", "1/4", "male"]]);
P("mid", "R2 outlet adapter (Midland 10441)", "Adapter", "press", 1140, Y2, { material: "brass", seal: "none", pRating: 1400, tMin: -54, tMax: 121,
  url: "https://www.zoro.com/midland-industries-adapter-14in-sae-fem-fl-14in-mpt-brs-10441/i/G921698611", hyd: { maker: "Midland", pn: "10441", price: 9.19, seller: "Zoro (pack of 2)" },
  notes: "1/4 SAE 45° female flare x 1/4 MNPT, brass, 1,400 psi, -65 to 250 °F (Zoro). Brass flare fine on this leg (150 psig max)." },
  [["Flare inlet", "sae45", "1/4", "female"], ["Outlet", "npt", "1/4", "male"]]);
P("sfc", "R2 female connector (SFC 4-4N)", "Adapter", "press", 1280, Y2, { url: "https://www.onehydraulics.com/products/sfc-4-4n",
  hyd: { maker: "Superlok", pn: "SFC 4-4N", price: 10.92, seller: "OneHydraulics" }, notes: "316 SS, 1/4 FNPT x 1/4 tube (OneHydraulics). Rating not on the page." },
  [["Inlet", "npt", "1/4", "female"], ["Tube outlet", "comp", "1/4", "female"]]);
P("t1", "T1 branch tee (SFBT 4-4N)", "Fitting", "press", 1420, Y2, { url: "https://www.onehydraulics.com/products/sfbt-4-4n",
  hyd: { maker: "Superlok", pn: "SFBT 4-4N", price: 30.71, seller: "OneHydraulics (1-2 week lead)", lead: 14 },
  notes: "316 SS, 1/4 tube x 1/4 tube x 1/4 FNPT branch (OneHydraulics). Rating not on the page. T1 carries RV-2." },
  [["Inlet", "comp", "1/4", "female"], ["Outlet", "comp", "1/4", "female"], ["Branch to RV-2", "npt", "1/4", "female"]]);
P("rv2", "RV-2 relief 150 psig (SA25-1A150)", "Relief / burst", "press", 1420, Y2 - 150, { material: "brass", seal: "none", tMax: 204,
  url: "https://zoro.com/control-devices-air-safety-valve-14-in-inlet-150-psi-sa25-1a150/i/G2445217",
  hyd: { setP: 150, cap: 129, maker: "Control Devices", pn: "SA25-1A150", price: 10.15, seller: "Zoro" },
  notes: "ASME, set 150 psig, 129 cfm at set, 1/4 MNPT, brass body and seat, to 400 °F (Zoro). Protects ethanol tank + valve gas if R2 fails open." },
  [["Inlet", "npt", "1/4", "male"]]);
P("t2", "T2 valve-gas tee (SFBT 4-4N)", "Fitting", "press", 1560, Y2, { url: "https://www.onehydraulics.com/products/sfbt-4-4n",
  hyd: { maker: "Superlok", pn: "SFBT 4-4N", price: 30.71, seller: "OneHydraulics (1-2 week lead)", lead: 14 },
  notes: "Same as T1. The branch is the valve-gas tap for PV-O and MV-O." },
  [["Inlet", "comp", "1/4", "female"], ["Outlet", "comp", "1/4", "female"], ["Branch to valve gas", "npt", "1/4", "female"]]);
P("eth", "Ethanol run tank (specs pending)", "Tank", "fuel", 1740, Y2, { material: "tbd", tags: ["not on sheet"],
  notes: "Not on the parts sheet: specs come with the hand-off document. Port threads not specified yet." },
  [["Press in", "tbd", "?", "female"], ["Liquid out", "tbd", "?", "female"]]);
L("cross", 2, "ro2", 0); L("ro2", 1, "b70b", 0); L("b70b", 1, "r2", 0); L("r2", 1, "mid", 0); L("mid", 1, "sfc", 0);
L("sfc", 1, "t1", 0, SS14); L("t1", 2, "rv2", 0); L("t1", 1, "t2", 0, SS14); L("t2", 1, "eth", 0, SS14);

// ---------- valve gas (from T2 to the PV-O and MV-O actuators) ----------
const Y3 = 760;
const push = (id, x, y, nm, inStd = ["npt", "1/4", "male"]) => P(id, nm, "Adapter", "press", x, y, { material: "brass", seal: "tbd", url: inStd[1] === "1/8" ? "https://www.amazon.com/dp/B0D8PRS4S9" : "https://www.amazon.com/dp/B0D8PX7Z94",
  hyd: { maker: "DOT air-brake push fitting", price: inStd[1] === "1/8" ? 2.5 : 2, seller: "Amazon" }, notes: `Push connector, 1/4 in tube x ${inStd[1]} MNPT, DOT brass (sheet). N2 only.` },
  [["Thread", ...inStd], ["Tube", "push", "1/4", "female"]]);
push("pc0", 1560, Y3 - 110, "Push connector at T2");
P("ptee", "Push union tee", "Fitting", "press", 1560, Y3 + 40, { material: "brass", url: "https://www.amazon.com/dp/B0CFTZDWFS", hyd: { price: 5.5, seller: "Amazon (2-pack)" },
  notes: "1/4 in tube push union tee, DOT brass (sheet). Splits valve gas to the two pilots." },
  [["Inlet", "push", "1/4", "female"], ["To PV-O pilot", "push", "1/4", "female"], ["To MV-O pilot", "push", "1/4", "female"]]);
const pilot = (k, x, y, act, label) => {
  push(`pi${k}`, x - 130, y, `Push connector, ${label} pilot in`);
  P(`sv${k}`, `${label} pilot solenoid (ASCO 8320G701)`, "Valve", "press", x, y, { material: "brass", pRating: 125, url: "https://www.ebay.com/itm/158039123434",
    hyd: { act: "solenoid", normal: "nc", volt: 24, maker: "ASCO", pn: "8320G701", price: 119, seller: "eBay (new open box, pair $238)" },
    notes: "3-way NC direct acting, 1/4 FNPT, 24 VDC 10.6 W (~0.44 A), 125 psi (sheet; eBay page gives 24 VDC, 125 psi, brass). Keep R2 at or below ~115 or the pilot won't open." },
    [["In (P)", "npt", "1/4", "female"], ["Out (CYL)", "npt", "1/4", "female"], ["Exhaust", "npt", "1/4", "female"]]);
  push(`pc${k}`, x + 140, y, `Push connector, ${label} pilot out`);
  push(`pa${k}`, act === "pvo" ? 1420 : 1760, act === "pvo" ? Y1 + 150 : Y1 + 320, `Push connector 1/8, ${label} actuator`, ["npt", "1/8", "male"]);
  P(`mf${k}`, `Muffler, ${label} pilot exhaust`, "Fitting", "press", x, y + 130, { material: "brass", url: "https://www.amazon.com/dp/B083TC8JT2", hyd: { price: 1, seller: "Amazon (TAILONZ 10-pack)" },
    notes: "1/4 MNPT sintered bronze (sheet). A clogged muffler slows valve closing: keep clean." }, [["Thread", "npt", "1/4", "male"]]);
  L("ptee", k === "a" ? 1 : 2, `pi${k}`, 1, NY14); L(`pi${k}`, 0, `sv${k}`, 0); L(`sv${k}`, 1, `pc${k}`, 0); L(`pc${k}`, 1, `pa${k}`, 1, NY14);
  L(`pa${k}`, 0, act, 2); L(`sv${k}`, 2, `mf${k}`, 0);
};
L("t2", 2, "pc0", 0); L("pc0", 1, "ptee", 0, NY14);
pilot("a", 1300, Y3 + 40, "pvo", "PV-O");
pilot("b", 1900, Y3 + 40, "mvo", "MV-O");

for (const p of parts) { p.x = Math.round(p.x * 1.6); p.y = Math.round(p.y * 1.5); }
const board = { name: "Feed system build v1 (to tanks)", ox: "n2o", fuel: "ethanol", press: "gn2", meop: 1000, sf: 1.5, pBack: 0, parts, links };
process.stdout.write(JSON.stringify(board));
