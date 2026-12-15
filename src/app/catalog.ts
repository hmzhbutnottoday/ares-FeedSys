import type { Gender } from "../compat.ts";

export const CATS = ["Tank", "Valve", "Check valve", "Regulator", "Orifice", "Relief / burst", "Sensor", "Tube", "Hose", "Fitting", "Adapter", "Venturi", "Injector", "Filter", "Quick disconnect", "Other"];

export interface CatalogItem {
  name: string; category: string; material: string; seal: string; pRating: number; tMin: number; tMax: number;
  service?: "ox" | "fuel" | "press" | "none"; hyd?: Record<string, number | string>; ports: [string, string, string, Gender][];
}

// Generic starter parts with typical ratings: replace with your real part's datasheet values.
export const CATALOG: CatalogItem[] = [
  { name: "Run tank", category: "Tank", material: "al6061", seal: "none", pRating: 1500, tMin: -40, tMax: 65, ports: [["Outlet", "npt", "1/4", "female"], ["Fill", "npt", "1/4", "female"], ["Vent", "npt", "1/4", "female"]] },
  { name: "Pressurant bottle", category: "Tank", material: "al6061", seal: "none", pRating: 4500, tMin: -40, tMax: 65, service: "press", ports: [["Valve outlet", "cga580", "580", "female"]] },
  { name: "Regulator", category: "Regulator", material: "brass", seal: "fkm", pRating: 3000, tMin: -20, tMax: 70, service: "press", ports: [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"], ["Gauge", "npt", "1/4", "female"]] },
  { name: "Restrictor orifice (RO)", category: "Orifice", material: "ss316", seal: "none", pRating: 5000, tMin: -200, tMax: 200, service: "press", ports: [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]] },
  { name: "Ball valve, NPT", category: "Valve", material: "ss316", seal: "ptfe", pRating: 3000, tMin: -50, tMax: 200, ports: [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]] },
  { name: "Ball valve, tube", category: "Valve", material: "ss316", seal: "ptfe", pRating: 3000, tMin: -50, tMax: 200, ports: [["Inlet", "comp", "1/4", "female"], ["Outlet", "comp", "1/4", "female"]] },
  { name: "Solenoid valve, NC", category: "Valve", material: "ss316", seal: "ptfe", pRating: 1500, tMin: -20, tMax: 80, hyd: { act: "solenoid", normal: "nc" }, ports: [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]] },
  { name: "Needle valve", category: "Valve", material: "ss316", seal: "ptfe", pRating: 5000, tMin: -50, tMax: 200, hyd: { act: "manual" }, ports: [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]] },
  { name: "Check valve, AN-4", category: "Check valve", material: "ss316", seal: "fkm", pRating: 3000, tMin: -20, tMax: 200, ports: [["Inlet", "an", "-4", "male"], ["Outlet", "an", "-4", "male"]] },
  { name: "Relief valve", category: "Relief / burst", material: "ss316", seal: "fkm", pRating: 3000, tMin: -20, tMax: 200, ports: [["Inlet", "npt", "1/4", "male"]] },
  { name: "Burst disc", category: "Relief / burst", material: "ss316", seal: "none", pRating: 3000, tMin: -200, tMax: 200, ports: [["Inlet", "npt", "1/4", "male"]] },
  { name: "Pressure transducer", category: "Sensor", material: "ss316", seal: "none", pRating: 3000, tMin: -40, tMax: 85, ports: [["Port", "npt", "1/4", "male"]] },
  { name: "SS tube, 1/4 in", category: "Tube", material: "ss316", seal: "none", pRating: 4000, tMin: -200, tMax: 200, ports: [["End A", "comp", "1/4", "tube"], ["End B", "comp", "1/4", "tube"]] },
  { name: "Flared tube, AN-4", category: "Tube", material: "ss316", seal: "none", pRating: 3000, tMin: -200, tMax: 200, ports: [["End A", "an", "-4", "tube"], ["End B", "an", "-4", "tube"]] },
  { name: "PTFE hose, AN-4", category: "Hose", material: "ss316", seal: "ptfe", pRating: 3000, tMin: -50, tMax: 200, ports: [["End A", "an", "-4", "female"], ["End B", "an", "-4", "female"]] },
  { name: "Male connector, tube × NPT", category: "Adapter", material: "ss316", seal: "none", pRating: 5000, tMin: -200, tMax: 200, ports: [["Tube", "comp", "1/4", "female"], ["Pipe", "npt", "1/4", "male"]] },
  { name: "Adapter, AN-4 × 1/4 NPT", category: "Adapter", material: "ss316", seal: "none", pRating: 5000, tMin: -200, tMax: 200, ports: [["Flare", "an", "-4", "male"], ["Pipe", "npt", "1/4", "male"]] },
  { name: "Union tee, tube", category: "Fitting", material: "ss316", seal: "none", pRating: 5000, tMin: -200, tMax: 200, ports: [["Run A", "comp", "1/4", "female"], ["Run B", "comp", "1/4", "female"], ["Branch", "comp", "1/4", "female"]] },
  { name: "Union elbow, tube", category: "Fitting", material: "ss316", seal: "none", pRating: 5000, tMin: -200, tMax: 200, ports: [["Run A", "comp", "1/4", "female"], ["Run B", "comp", "1/4", "female"]] },
  { name: "Cap / plug, NPT", category: "Fitting", material: "ss316", seal: "none", pRating: 5000, tMin: -200, tMax: 200, ports: [["Thread", "npt", "1/4", "male"]] },
  { name: "Inline filter", category: "Filter", material: "ss316", seal: "none", pRating: 3000, tMin: -50, tMax: 200, ports: [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]] },
  { name: "Quick disconnect", category: "Quick disconnect", material: "ss316", seal: "fkm", pRating: 3000, tMin: -20, tMax: 200, ports: [["Inlet", "npt", "1/4", "female"], ["Outlet", "npt", "1/4", "female"]] },
  { name: "Cavitating venturi", category: "Venturi", material: "ss316", seal: "none", pRating: 3000, tMin: -200, tMax: 200, ports: [["Inlet", "an", "-4", "male"], ["Outlet", "an", "-4", "male"]] },
  { name: "Injector manifold", category: "Injector", material: "ss316", seal: "none", pRating: 1500, tMin: -200, tMax: 300, ports: [["Inlet", "npt", "1/4", "female"]] },
];

export const REVIEW: [string, string][] = [
  ["datasheet", "Specs checked against the manufacturer datasheet"],
  ["ports", "Port standards, sizes and genders confirmed on the part"],
  ["rating", "Pressure and temperature rating cover MEOP × safety factor"],
  ["material", "Body and seal materials checked for each fluid it will see"],
  ["clean", "Cleaned for its service (O2 clean for oxidizer parts)"],
  ["proof", "Proof or leak tested, or covered by the system proof test"],
  ["source", "Published manufacturer ratings, or a used/cheap part that can be fully tested on N2 and returned"],
  ["arrival", "Arrival test planned (lock-up, creep, flow vent) and done inside the return window"],
];
