import { spawnSync } from "node:child_process";
import { dotnet, root, environment } from "./dotnet.mjs";
const result = spawnSync(dotnet, ["run", "--project", "tests/server"], {
  cwd: root,
  env: environment,
  stdio: "inherit",
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
