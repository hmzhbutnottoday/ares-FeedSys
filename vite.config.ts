import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// One self-contained HTML file, so the same build can be published as a claude.ai Artifact
// or served from any static host.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  build: { outDir: "dist/app", emptyOutDir: true },
});
