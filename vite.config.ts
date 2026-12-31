import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version?: string };

export default defineConfig({
  plugins: [react()],
  define: {
    __ENRAMADA_VERSION__: JSON.stringify(pkg.version || "dev"),
    __ENRAMADA_MODE__: JSON.stringify("community"),
    __ENRAMADA_LIVE_ENGINE_URL__: JSON.stringify(""),
  },
  publicDir: "public",
  server: { port: 5199, strictPort: false },
  build: {
    target: "es2022",
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: { input: "index.html" },
  },
});
