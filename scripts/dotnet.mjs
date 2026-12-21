import { existsSync } from "node:fs";
import { resolve } from "node:path";
export const root = resolve(import.meta.dirname, "..");
export const dotnet = existsSync(resolve(root, ".local/dotnet/dotnet"))
  ? resolve(root, ".local/dotnet/dotnet")
  : "dotnet";
export const environment = {
  ...process.env,
  PROJECT_ROOT: root,
  DOTNET_CLI_HOME: resolve(root, ".local/dotnet-home"),
  DOTNET_NOLOGO: "1",
  DOTNET_CLI_TELEMETRY_OPTOUT: "1",
  NUGET_PACKAGES: resolve(root, ".local/nuget"),
};
