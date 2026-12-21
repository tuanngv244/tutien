import { spawn } from "node:child_process";
import { dotnet, environment, root } from "./dotnet.mjs";
const child = spawn(
  dotnet,
  ["run", "--project", "apps/game-server", "--no-launch-profile"],
  { cwd: root, env: environment, stdio: "inherit" },
);
child.on("error", (e) => {
  console.error(`Không chạy được .NET: ${e.message}. Xem README.md.`);
  process.exit(1);
});
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
