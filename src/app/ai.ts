// "Look up specs with AI": asks Claude (through the claude.ai page capability) to find a part's specs.
import { STANDARDS, MATERIALS, SEALS } from "../compat.ts";
import { CATS } from "./catalog.ts";
import { newPart, port, use, type AppPart } from "./model.ts";

export const nameFromUrl = (u: string) => {
  try { const x = new URL(u); const s = x.pathname.split("/").filter(Boolean).pop() || x.hostname; return decodeURIComponent(s).replace(/[-_]+/g, " ").replace(/\.\w+$/, "").slice(0, 40); }
  catch { return "New part"; }
};
const has = (o: object, k: unknown): k is string => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);

export async function aiLookup(url: string, say: (s: string) => void): Promise<AppPart | null> {
  const sample = await use("sample");
  if (!sample) { say('AI lookup only works on the claude.ai version of this page. Use "Add with link, fill in myself".'); return null; }
  const lim = await sample.limits().catch(() => ({}));
  say(lim.webSearch ? "Searching for the part's specs…" : "Web search isn't available here, so AI will answer from what it knows. Check every value.");
  const stds = Object.entries(STANDARDS).map(([k, s]) => `${k} = ${s.name}; sizes ${s.sizes.join(", ")}; genders ${s.genders.join("/")}`).join("\n");
  const prompt = `You extract fluid-system component specs for a rocket feed system tool.
Product page: ${url}
You may not be able to open the URL itself: search for the manufacturer and part number it contains.
Return ONLY a JSON object:
{"name": short part name with maker and part number,
 "category": one of ${JSON.stringify(CATS)},
 "material": one of ${JSON.stringify(Object.keys(MATERIALS))} (body material),
 "seal": one of ${JSON.stringify(Object.keys(SEALS))} (seat or seal material; "none" if metal only or unknown),
 "pRating": max working pressure in psi as a number, 0 if unknown,
 "tMin": min temperature in deg C or null, "tMax": max in deg C or null,
 "ports": [{"name": e.g. "Inlet", "std": one standard id below, "size": one of that standard's sizes, "gender": one of its genders}],
 "tags": short tags like "O2 clean" only if the source says so,
 "notes": one or two sentences on what was uncertain or assumed,
 "sources": [URLs you used]}
Standards:
${stds}
For a tube fitting end that takes tube, use std "comp" with gender "female". Do not guess a value you cannot find: use 0 or null and say so in notes.`;
  try {
    const v = await sample.json(prompt, { webSearch: !!lim.webSearch, modelTier: "default" });
    const ports = (Array.isArray(v.ports) ? v.ports : []).slice(0, 8).map((q: any, i: number) => {
      const std = has(STANDARDS, q.std) ? q.std : "npt", S = STANDARDS[std];
      return port(String(q.name || "Port " + (i + 1)).slice(0, 30), std, S.sizes.includes(q.size) ? q.size : S.sizes[Math.min(2, S.sizes.length - 1)], S.genders.includes(q.gender) ? q.gender : S.genders[0]);
    });
    const srcs = (Array.isArray(v.sources) ? v.sources : []).filter((s: unknown) => typeof s === "string" && /^https:\/\//.test(s)).slice(0, 4);
    say("Added. Check every value against the datasheet.");
    return newPart({
      name: String(v.name || nameFromUrl(url)).slice(0, 60), category: CATS.includes(v.category) ? v.category : "Other",
      material: has(MATERIALS, v.material) ? v.material : "ss316", seal: has(SEALS, v.seal) ? v.seal : "none",
      pRating: +v.pRating > 0 ? +v.pRating : 0, tMin: isFinite(parseFloat(v.tMin)) ? +v.tMin : null, tMax: isFinite(parseFloat(v.tMax)) ? +v.tMax : null,
      ports: ports.length ? ports : [port("Port 1", "npt", "1/4", "female")], tags: (Array.isArray(v.tags) ? v.tags : []).map(String).slice(0, 6),
      url, source: "ai", notes: "AI-extracted, verify against the datasheet. " + String(v.notes || "") + (srcs.length ? "\nSources: " + srcs.join(" ") : ""),
    });
  } catch (err: any) {
    say(err?.code === "rate_limited" ? "AI is busy; try again in a minute." : err?.code === "not_granted" ? "AI lookup wasn't allowed. Add the part with its link and fill it in yourself." : "Lookup failed. Add the part with its link and fill it in yourself.");
    return null;
  }
}
