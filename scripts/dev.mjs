import { spawn } from "node:child_process";
import { root, environment, dotnet } from "./dotnet.mjs";
import { networkInterfaces } from "node:os";
import { isIPv4 } from "node:net";
if (process.argv.includes("--lan")) {
  const entries = Object.values(networkInterfaces())
    .flat()
    .filter((e) => e.family === "IPv4" && !e.internal);
  const address = entries.find(
    (e) =>
      isIPv4(e.address) &&
      /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(e.address) &&
      (!process.env.LAN_HOST || e.address === process.env.LAN_HOST),
  );
  if (!address)
    throw Error(
      "Chưa tìm thấy IPv4 mạng riêng. Kiểm tra Wi-Fi hoặc đặt LAN_HOST.",
    );
  environment.GAME_LAN = address.cidr;
  console.log("Điện thoại cùng mạng · http://" + address.address + ":5175");
}
const children = [];
let closing = false;
function close(code) {
  if (closing) return;
  closing = true;
  children.forEach((c) => c.kill("SIGTERM"));
  setTimeout(() => process.exit(code), 500);
}
function run(executable, args) {
  const child = spawn(executable, args, {
    cwd: root,
    env: environment,
    stdio: "inherit",
  });
  children.push(child);
  child.on("error", (error) => {
    console.error(error.message);
    close(1);
  });
  child.on("exit", (code) => close(code ?? 0));
}
process.on("SIGINT", () => close(0));
process.on("SIGTERM", () => close(0));
run(dotnet, ["run", "--project", "apps/game-server", "--no-launch-profile"]);
const url = (environment.GAME_URL ?? "http://127.0.0.1:5080") + "/health";
const deadline = Date.now() + 60000;
while (!closing) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(1000),
  }).catch(() => null);
  if (response?.ok) {
    run(process.execPath, [
      "node_modules/vite/bin/vite.js",
      "--config",
      "apps/web-game/vite.config.ts",
    ]);
    break;
  }
  if (Date.now() > deadline) {
    console.error("API chưa sẵn sàng", url);
    close(1);
    break;
  }
  await new Promise((resolve) => setTimeout(resolve, 250));
}
