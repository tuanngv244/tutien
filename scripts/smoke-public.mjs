// Run after npm run build. Uses a separate, temporary save and a loopback port.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { dotnet, environment, root } from "./dotnet.mjs";
await mkdir(join(root, ".local"), { recursive: true });
const folder = await mkdtemp(join(root, ".local/public-test-"));
const origin = "https://game.example.com";
const server = spawn(
  dotnet,
  ["run", "--no-launch-profile", "--project", "apps/game-server"],
  {
    cwd: root,
    env: {
      ...environment,
      GAME_PUBLIC_ORIGIN: origin,
      GAME_PRIVATE_ADMIN: "1",
      GAME_ADMIN_PASSWORD: "temporary-private-check",
      GAME_URL: "http://127.0.0.1:0",
      GAME_SAVE_PATH: join(folder, "test.json"),
      GAME_BOTS: "0",
    },
    stdio: ["ignore", "pipe", "inherit"],
  },
);
try {
  let url = "";
  server.stdout.on("data", (chunk) => {
    url ||= chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0] ?? "";
  });
  for (let n = 0; !url && server.exitCode === null && n < 240; n++)
    await pause(250);
  assert.ok(url, "Server did not bind");
  const { request } = await import("node:http");
  const send = (path, status, extra = {}, body) =>
    new Promise((resolve, reject) => {
      const req = request(
        url + path,
        {
          headers: {
            Host: "game.example.com",
            "X-Real-IP": "192.0.2.5",
            "Content-Type": "application/json",
            ...extra,
          },
          method: body ? "POST" : "GET",
        },
        (res) => {
          res.resume();
          res.on("end", () => {
            try {
              assert.equal(res.statusCode, status, path);
              resolve(res.headers);
            } catch (err) {
              reject(err);
            }
          });
        },
      );
      req.on("error", reject);
      req.end(body ? JSON.stringify(body) : undefined);
    });
  await send("/", 200);
  await send("/health", 200);
  await send("/v1/bootstrap", 200, { Origin: origin });
  await send("/health", 403, { Host: "wrong.example.com" });
  // An empty list omits the header, as in the previous DuckPilot proxy.
  await send("/health", 403, { "X-Real-IP": [] });
  await send("/health", 403, { "X-Real-IP": "invalid" });
  await send("/v1/bootstrap", 403, { Origin: "https://wrong.example.com" });
  await send("/world/connect", 403);
  await send("/world/connect", 400, { Origin: origin });
  await send("/world/connect", 401, {
    Origin: origin,
    Connection: "Upgrade",
    Upgrade: "websocket",
    "Sec-WebSocket-Version": "13",
    "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==",
  });
  await send("/admin", 404);
  const api = url;
  url = "http://127.0.0.1:5089";
  await send("/admin", 404);
  const local = { Host: "127.0.0.1:5089" };
  await send("/admin", 200, local);
  await send("/admin/api/overview", 401, local);
  await send("/v1/bootstrap", 404, local);
  await send(
    "/admin/login",
    204,
    { ...local, "X-CK-Admin": "1", Origin: url },
    { username: "admin", password: "temporary-private-check" },
  );
  url = api;
  await send("/state/game-state.json", 404);
  const credentials = { name: "test_vps", password: "isolated-game-test" };
  await send("/v1/account/register", 403, {}, credentials);
  const h = await send(
    "/v1/account/register",
    200,
    { Origin: origin },
    credentials,
  );
  assert.match(h["set-cookie"][0], /; secure/i);
  console.log(
    "Public origin, static client, registration, secure cookie and blocked admin verified.",
  );
} finally {
  if (server.exitCode === null) {
    const done = once(server, "exit");
    server.kill("SIGTERM");
    await done;
  }
  await rm(folder, { recursive: true, force: true });
}
