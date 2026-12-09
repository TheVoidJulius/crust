/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // Relative base so the build works on GitHub Pages under /<repo>/
  base: "./",
  // Workers are ES modules, so the Python runner can load Pyodide with a dynamic import.
  worker: { format: "es" },
  build: {
    // The Monaco editor is ~2.8 MB on its own. It's split into the problem page's chunk,
    // which only loads when a problem is opened, so the size warning is expected there.
    chunkSizeWarningLimit: 3000,
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
