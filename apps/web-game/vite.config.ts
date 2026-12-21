import { defineConfig } from "vite";
import { resolve } from "node:path";

const api = process.env.GAME_URL ?? "http://127.0.0.1:5080";
export default defineConfig({
  root: resolve(import.meta.dirname),
  server: {
    host: "127.0.0.1",
    port: Number(process.env.WEB_PORT ?? 5173),
    strictPort: true,
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.local/**"],
    },
    proxy: {
      "/admin": api,
      "/v1": api,
      "/health": api,
      "/world": { target: api.replace(/^http/, "ws"), ws: true },
    },
  },
  build: {
    outDir: resolve(import.meta.dirname, "../../dist/web"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        game: resolve(import.meta.dirname, "index.html"),
        preview: resolve(import.meta.dirname, "mobile.html"),
      },
      output: { manualChunks: { phaser: ["phaser"] } },
    },
  },
});
