import { defineConfig } from "@playwright/test";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

mkdirSync(".local", { recursive: true });
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const baseURL = "http://127.0.0.1:5174";
export default defineConfig({
  testDir: "tests/browser",
  workers: 1,
  timeout: 55000,
  use: {
    baseURL,
    viewport: { width: 1366, height: 768 },
    launchOptions: {
      executablePath:
        process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
        (existsSync(chrome) ? chrome : undefined),
    },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run dev",
    url: baseURL + "/health",
    env: {
      WEB_PORT: "5174",
      GAME_BOTS: "0",
      GAME_ADMIN_PASSWORD: "isolated-browser-test-only",
      GAME_URL: "http://127.0.0.1:5081",
      GAME_SAVE_PATH: resolve(".local", "browser-" + process.pid + ".json"),
    },
    timeout: 60000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
  },
});
