import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { versionJson } from "./src/versionFile.ts";

// Writes dist/version.json: the commit being built (GITHUB_SHA in CI), "unknown" locally (collectibles-hq#192).
const versionFile: Plugin = {
  name: "version-json",
  apply: "build",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "version.json", source: versionJson(process.env.GITHUB_SHA) });
  },
};


export default defineConfig({
  plugins: [react(), versionFile],
  base: "./",
  server: { port: 5176, strictPort: true },
  build: { target: "es2022", sourcemap: true },
});
