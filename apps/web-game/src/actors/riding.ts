import { reduced } from "../preferences";
import catalog from "../../../../content/mounts.json";
import frames from "./mounts.json";
import type { CharacterSnapshot } from "../../../../packages/protocol";
import { drawHeldWeapon, type Grip } from "./weapon";
import { originBounds } from "../wardrobe";

export const mounts = catalog;
type Rider = Pick<CharacterSnapshot, "body" | "originId"> & { robe?: string };
const art = import.meta.glob<string>("../../../../art/generated/mounts/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});
const measurements: Record<string, { threshold: number; frames: number[][] }> =
  frames;
const sheets = new Map<string, Promise<HTMLImageElement>>();
const cache = new Map<string, HTMLCanvasElement>();
function load(sheet: string) {
  const existing = sheets.get(sheet);
  if (existing) return existing;
  const image = new Image();
  image.src = art["../../../../art/generated/mounts/" + sheet + ".png"];
  const ready = image.decode().then(() => image);
  sheets.set(sheet, ready);
  return ready;
}
function beast(index: number, pose: number) {
  return ["ride" + Math.floor(index / 2), (index % 2) * 8 + pose] as const;
}
function person(r: Rider) {
  const robe = Number(r.robe?.match(/^robe(\d+)$/)?.[1]);
  return Number.isInteger(robe)
    ? (["attire" + Math.floor(robe / 8), robe % 8] as const)
    : ([
        "riders",
        originBounds(r.originId, r.body).col + (r.body === "female" ? 4 : 0),
      ] as const);
}
// Decode a pose once at source resolution. Remove the translucent matte in
// the render cache only. Never read back the Phaser surface during movement.
function cut(sheet: string, index: number) {
  const key = sheet + ":" + index;
  const cached = cache.get(key);
  if (cached) return cached;
  const { frames, threshold } = measurements[sheet];
  const [x, y, w, h] = frames[index];
  const cell = document.createElement("canvas");
  cell.width = w;
  cell.height = h;
  cache.set(key, cell);
  void load(sheet)
    .then((image) => {
      const ctx = cell.getContext("2d")!;
      ctx.drawImage(image, x, y, w, h, 0, 0, w, h);
      const pixels = ctx.getImageData(0, 0, w, h);
      for (let i = 3; i < pixels.data.length; i += 4)
        pixels.data[i] =
          sheet === "ride11"
            ? Math.max(
                0,
                249 -
                  Math.min(
                    pixels.data[i - 3],
                    pixels.data[i - 2],
                    pixels.data[i - 1],
                  ),
              ) * 10
            : (255 * (pixels.data[i] - threshold)) / (246 - threshold);
      ctx.putImageData(pixels, 0, 0);
      cell.dataset.ready = "true";
    })
    .catch(() => {
      setTimeout(() => {
        sheets.delete(sheet);
        cache.delete(key);
      }, 5000);
    });
  return cell;
}

export async function thumbnail(canvas: HTMLCanvasElement, index: number) {
  const [sheet, n] = beast(index, 4);
  const cell = cut(sheet, n);
  await load(sheet);
  const ratio = Math.min(
    (canvas.width - 6) / cell.width,
    (canvas.height - 4) / cell.height,
  );
  const w = cell.width * ratio,
    h = cell.height * ratio;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(cell, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
}

export function attackPose(ms: number) {
  return ms < 135 ? 5 : ms < 370 ? 6 : ms < 550 ? 7 : 4;
}
export function paintRide(
  ctx: CanvasRenderingContext2D,
  index: number,
  pose: number,
  rider: Rider,
  left = false,
  grip?: Grip,
  time = 0,
) {
  const [sheet, n] = beast(index, pose),
    [look, j] = person(rider);
  const mount = cut(sheet, n),
    human = cut(look, j);
  if (!mount.dataset.ready || !human.dataset.ready) return false;
  const [, , w, h, x, y] = measurements[sheet].frames[n];
  const [, , rw, rh, rx, ry] = measurements[look].frames[j];
  const [, , , height, , seat] =
    measurements[sheet].frames[(index % 2) * 8 + 4];
  const scale = Math.min(0.404, 60 / (height - seat));
  const lift =
    pose === 3
      ? Math.max(5, (height - seat - h + y) * scale + 2)
      : pose === 2
        ? 3
        : 0;
  const ground = (h - y) * scale + lift;
  const ratio = Math.min(86 / rh, (121 - ground) / ry);
  ctx.save();
  const zoom = ctx.canvas.height / 160;
  ctx.setTransform(zoom, 0, 0, zoom, ctx.canvas.width / 2, 124 * zoom);
  ctx.clearRect(-108, -124, 216, 160);
  if (left) ctx.scale(-1, 1);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "rgba(18,15,7,.34)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 47 - lift * 0.5, 8, 0, 0, 2 * Math.PI);
  ctx.fill();
  if (index >= 32) celestial(ctx, index - 32, pose, reduced.matches ? 0 : time);
  ctx.translate(pose === 6 ? 7 : pose === 5 ? -4 : 0, -ground);
  ctx.drawImage(mount, -x * scale, -y * scale, w * scale, h * scale);
  ctx.rotate(
    pose === 6
      ? -0.12
      : pose === 5
        ? 0.16
        : pose < 4
          ? [0.04, 0.11, 0.065, 0.02][pose]
          : 0,
  );
  ctx.drawImage(human, -rx * ratio, -ry * ratio + 3, rw * ratio, rh * ratio);
  if (grip && (grip.item || grip.kind !== "arrow")) {
    ctx.scale(0.82, 0.82);
    drawHeldWeapon(ctx, grip, ((rw * 0.92 - rx) * ratio) / 0.82, -9);
  }
  ctx.restore();
  return true;
}

// Seals sit on the ground plane. Each lineage sheds a different trail.
function celestial(
  ctx: CanvasRenderingContext2D,
  kind: number,
  pose: number,
  ms: number,
) {
  const colors = [
    "#a7f6ea",
    "#ffbb9c",
    "#83e4ff",
    "#ffa9c8",
    "#ffcd79",
    "#6ce6ad",
    "#ff894f",
    "#c6abff",
  ];
  const t = ms * 0.001,
    burst = pose === 6,
    force = burst ? 1.4 : 1;
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = colors[kind];
  ctx.lineWidth = 0.9;
  ctx.globalAlpha = 0.82;
  ctx.save();
  ctx.scale(1, 0.22);
  for (let i = 0; i < 8; i++) {
    const a = t * 0.42 + (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.arc(0, 0, 48 * force, a, a + 0.61);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 42 * force, Math.sin(a) * 42 * force, 1.4, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  if (kind === 0 || kind === 6) {
    ctx.beginPath();
    ctx.arc(2, -55, 44, t, t + (kind === 0 ? 4.6 : 6.28));
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = t + (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 45, -55 + Math.sin(a) * 45);
      ctx.lineTo(Math.cos(a) * 50, -55 + Math.sin(a) * 50);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 22; i++) {
    const f = (t * (0.35 + (i % 4) * 0.07) + i * 0.618) % 1;
    const x = burst ? 32 + 60 * f : 56 - ((i * 73) % 113) - 23 * f,
      y = -6 - f * (21 + ((i * 31) % 63));
    ctx.save();
    ctx.translate(x, y + Math.sin(6 * f + i) * 4);
    ctx.rotate(i + t * 2);
    ctx.globalAlpha = Math.sin(f * Math.PI) * 0.92;
    ctx.beginPath();
    if (kind === 2) {
      ctx.moveTo(-2, 5);
      ctx.lineTo(1, 0);
      ctx.lineTo(-1, 0);
      ctx.lineTo(2, -5);
      ctx.stroke();
    } else if (kind === 1 || kind === 3 || kind === 5) {
      ctx.ellipse(0, 0, 1.4, kind === 3 ? 2.5 : 4, 0, 0, 7);
      ctx.fill();
    } else {
      ctx.moveTo(-2, 0);
      ctx.lineTo(0, kind === 7 ? 4 : 2);
      ctx.lineTo(2, 0);
      ctx.lineTo(0, -3);
      ctx.fill();
    }
    ctx.restore();
  }
  if (burst) {
    ctx.lineWidth = 1.8;
    for (let j = 0; j < 3; j++) {
      ctx.beginPath();
      ctx.arc(27, -46, 46 + j * 8, -1.18, 0.65);
      ctx.stroke();
    }
  }
  ctx.restore();
}
