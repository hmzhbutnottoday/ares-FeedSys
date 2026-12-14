// The user's real cold-flow build as far as the shared chat states it. Unknowns stay blank so the board flags them.
let n = 0; const id = () => "s" + (++n);
const port = (name, std, size, gender) => ({ id: id(), name, std, size, gender });
const part = (o) => ({ id: id(), tags: [], url: "", material: "ss316", seal: "none", pRating: 0, tMin: null, tMax: null, service: "press", notes: "", source: "manual", hyd: {}, review: {}, ...o });
const cyl = part({ name: "N2 cylinder", category: "Tank", material: "carbon", pRating: 0, hyd: { P: 2640, Pmin: 1600 }, x: 40, y: 60,
  ports: [port("Valve outlet", "cga580", "580", "female")], notes: "2,640 psig full, swap at 1,600 psig (from the build chat). Enter the cylinder's service rating." });
const nut = part({ name: "CGA-580 nut + nipple", category: "Adapter", pRating: 3000, x: 300, y: 60,
  ports: [port("Cylinder", "cga580", "580", "male"), port("Outlet", "npt", "1/4", "male")], notes: "Airgas order item. Outlet thread assumed 1/4 NPT male: check." });
const ro = part({ name: "RO-1 restrictor", category: "Orifice", pRating: 5000, x: 560, y: 60,
  ports: [port("Inlet", "npt", "1/4", "female"), port("Outlet", "npt", "1/4", "female")], notes: "Caps fail-open flow at about 61-69 scfm (build chat). Enter the bore. Port threads assumed." });
const b70 = part({ name: "B-70 adapter", category: "Adapter", pRating: 3000, x: 820, y: 60,
  ports: [port("Pipe", "npt", "1/4", "male"), port("CGA side", "cga580", "580", "female")], notes: "Build sheet row 7. R1's CGA-580 nut screws into it. Pipe side assumed 1/4 NPT male: check." });
const r1 = part({ name: "R1 Western RS-11-15", category: "Regulator", material: "brass", seal: "pctfe", pRating: 3000, x: 820, y: 260,
  hyd: { setP: 966, lockup: 991, outMax: 1500, flow: 42.5, need: 29.2, feeds: "ox" },
  ports: [port("Inlet nut", "cga580", "580", "male"), port("Outlet", "npt", "1/4", "female")],
  notes: "Build sheet row 8, $302.77 new (Nationwide, not in stock). 3,000 psig inlet, 0-1,500 out, 2,550 scfh (42.5 scfm) max N2, PCTFE seat. Body material assumed brass: check. No Cv published: arrival test lock-up, creep, vent through ~0.047 in." });
const rv1 = part({ name: "RV-1 relief", category: "Relief / burst", pRating: 0, x: 560, y: 300,
  ports: [port("Inlet", "npt", "1/4", "male")], notes: "From the build chat. Enter set pressure and capacity, and wire it where it sits." });
const ntank = part({ name: "N2O run tank", category: "Tank", service: "ox", material: "al6061", x: 1100, y: 260,
  ports: [port("Press in", "npt", "1/4", "female"), port("Liquid out", "npt", "1/4", "female")], notes: "Enter rating and ports." });
const r2 = part({ name: "R2 Uniweld RHP400", category: "Regulator", material: "brass", x: 820, y: 480, hyd: { feeds: "fuel" },
  ports: [port("Inlet", "npt", "1/4", "female"), port("Outlet", "npt", "1/4", "female")],
  notes: "Planned new, about $132. Ethanol flow moves about 1% per psi of tank pressure, so lock-up and creep matter. Enter ratings, range and set point." });
const etank = part({ name: "Ethanol run tank", category: "Tank", service: "fuel", material: "al6061", x: 1100, y: 480,
  ports: [port("Press in", "npt", "1/4", "female"), port("Liquid out", "npt", "1/4", "female")], notes: "Enter rating and ports." });
const L = (a, ap, b, bp) => ({ id: id(), a: { part: a.id, port: a.ports[ap].id }, b: { part: b.id, port: b.ports[bp].id } });
const board = { name: "$4k feed system build", ox: "n2o", fuel: "ethanol", press: "gn2", meop: 1000, sf: 1.5, pBack: 0,
  parts: [cyl, nut, ro, b70, r1, rv1, ntank, r2, etank],
  links: [L(cyl, 0, nut, 0), L(nut, 1, ro, 0), L(b70, 1, r1, 0)] };
// RO-1 outlet to B-70 pipe: female NPT to male NPT
board.links.push(L(ro, 1, b70, 0));
process.stdout.write(JSON.stringify(board));
