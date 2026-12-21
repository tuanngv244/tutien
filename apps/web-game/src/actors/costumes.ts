import cells from "./costume-cells.json";
import type { Pose } from "./motion";
import type { Grip } from "./weapon";

export type CostumeId = keyof typeof cells;
const urls = import.meta.glob<string>(
  "../../../../art/generated/costumes/*.png",
  { query: "?url", import: "default", eager: true },
);
export function costumeSource(id: CostumeId) {
  return urls["../../../../art/generated/costumes/" + id + ".png"];
}
function layout(id: CostumeId) {
  const height = id.startsWith("pair") ? 216 : 244;
  const max = Math.floor((height * 71) / 101);
  return cells[id].map((row, r) =>
    row.map(([x, y, right, floor, waist], c) => ({
      id,
      r,
      c,
      floor,
      height,
      pivot: Math.min(x + max, Math.max(waist, right - max)),
      crop: { x, y, w: right - x + 1, h: floor - y + 1 },
    })),
  );
}
const poses = new Map<CostumeId, ReturnType<typeof layout>>();
export function costumeId(
  body: "male" | "female",
  robe?: string,
  kind?: Grip["kind"],
) {
  if (robe && /^robe\d+$/.test(robe)) {
    const n = Number(robe.slice(4));
    if (n < 32 && n % 2 === Number(body === "female"))
      return ("pair" + Math.floor(n / 2)) as CostumeId;
  }
  if (kind === "arrow" || kind === "blade")
    return ("arms-" + body) as CostumeId;
}
export function costumeFrame(
  id: CostumeId,
  body: "male" | "female",
  col: number,
  p: Pose,
  stance?: number,
  grip?: Grip,
) {
  if (!poses.has(id)) poses.set(id, layout(id));
  const rows = poses.get(id)!;
  if (id.startsWith("arms"))
    return rows[col][(grip!.kind === "blade" ? 3 : 0) + grip!.phase];
  const r = body === "female" ? 2 : 0,
    action = rows[r + 1];
  if (grip)
    return action[
      grip.kind === "arrow" && grip.phase !== 0 ? 7 : 3 + grip.phase
    ];
  if (stance !== undefined) return action[[3, 4, 5, 3, 6][stance]];
  if (p.travelling) return rows[r][(p.rear ? 4 : 0) + Math.floor(p.phase * 4)];
  if (p.action === "offer" && p.power > 0.3) return action[2];
  if ((p.action === "gather" || p.action === "inspect") && p.hips.z < 55)
    return action[p.hips.z < 40 ? 1 : 0];
  if (p.action === "listen" && p.tilt > 0.115) return action[0];
}
