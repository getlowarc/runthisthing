import { defineConfig } from "vite";

// The uptime site's script and styles. wrangler.status.jsonc runs this
export default defineConfig({
  publicDir: false,
  build: { outDir: "node_modules/.status", emptyOutDir: true, cssTarget: false, modulePreload: false,
    rolldownOptions: { input: "src/client/status.ts", output: { entryFileNames: "status.js", assetFileNames: "status[extname]" } } },
});
