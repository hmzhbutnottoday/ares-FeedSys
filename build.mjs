// Inline type-stripped TypeScript modules into the single-file pages.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
const root = new URL(".", import.meta.url).pathname;
const mod = (f) => stripTypeScriptTypes(readFileSync(root + "src/" + f, "utf8")).replace(/^import .*$/gm, "").replace(/^export /gm, "");
mkdirSync(root + "dist/budget", { recursive: true });
mkdirSync(root + "dist/board", { recursive: true });
const out = [
  ["web/template.html", "/*PHYSICS*/", "physics.ts", "dist/budget/index.html"],
  ["web/board.html", ["/*PHYSICS*/", "/*COMPAT*/", "/*COLDFLOW*/"], ["physics.ts", "compat.ts", "coldflow.ts"], "dist/board/index.html"],
];
for (const [tpl, marks, srcs, dest] of out) {
  let html = readFileSync(root + tpl, "utf8");
  [].concat(marks).forEach((m, i) => { html = html.replace(m, () => mod([].concat(srcs)[i])); });
  writeFileSync(root + dest, html);
  console.log(dest, html.length, "bytes");
}
