import type { OriginId } from "../../../packages/protocol";
import heroes from "../../../art/generated/intro/heroes.png";
import people from "../../../art/generated/intro/people.png";
import first from "../../../art/generated/gallery/fitting0.png";
import second from "../../../art/generated/gallery/fitting1.png";
import third from "../../../art/generated/gallery/fitting2.png";
import fourth from "../../../art/generated/gallery/fitting3.png";
import type { Entry } from "./collection";

// Each row has different hems, sleeves and headpieces. Cuts sit in the clear
// space between silhouettes, not on the nominal quarter of the sheet.
const cuts = [
  [0, 307, 638, 940, 1254],
  [0, 315, 606, 966, 1254],
  [0, 294, 617, 928, 1254],
  [0, 298, 627, 933, 1254],
  [0, 296, 598, 906, 1254],
  [0, 296, 618, 918, 1254],
  [0, 304, 622, 930, 1254],
  [0, 307, 623, 932, 1254],
];
const url = [first, second, third, fourth];
const images = new Map<string, HTMLImageElement>();
function load(src: string) {
  let image = images.get(src);
  if (!image) {
    image = new Image();
    image.src = src;
    images.set(src, image);
  }
  return image;
}
const columns: Record<OriginId, number> = {
  ORG_HERBALIST_FAMILY: 0,
  ORG_CARAVAN_HAND: 1,
  ORG_FALLEN_CLAN: 2,
  ORG_REFUGEE_HUNTER: 3,
};
export function originCloth(origin: OriginId) {
  return [
    "Áo vải hái thuốc",
    "Áo da đoàn xe",
    "Trúc bào ngoại viện",
    "Áo săn lót lông",
  ][columns[origin]];
}
export function originBounds(origin: OriginId, body: "male" | "female") {
  const col = columns[origin],
    edges = [0, 299, 624, 929, 1254];
  const x = edges[col];
  return {
    col,
    x,
    y: body === "male" ? 0 : 627,
    w: edges[col + 1] - x,
    h: 627,
  };
}
function originModel(origin: OriginId, body: "male" | "female") {
  return { ...originBounds(origin, body), image: load(heroes) };
}
export function originFace(
  canvas: HTMLCanvasElement,
  body: "male" | "female",
  origin: OriginId,
  robe?: Entry,
) {
  const m = model(body, robe, origin);
  const key = origin + body + (robe?.id ?? "");
  const center = robe ? m.x + m.w / 2 : [168, 461, 790, 1093][columns[origin]];
  const draw = () => {
    if (canvas.dataset.face !== key) return;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      m.image,
      center - 92,
      m.y,
      184,
      184,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  };
  if (canvas.dataset.face === key) return;
  canvas.dataset.face = key;
  if (m.image.naturalWidth) draw();
  else m.image.addEventListener("load", draw, { once: true });
}
function model(body: "male" | "female", robe?: Entry, origin?: OriginId) {
  if (!robe || robe.sheet !== "robes" || body !== robe.body) {
    if (origin) return originModel(origin, body);
    return {
      image: load(people),
      x: body === "male" ? 266 : 904,
      y: 0,
      w: 336,
      h: 724,
    };
  }
  const row = Math.floor(robe.cell / 4),
    column = robe.cell % 4;
  const x = cuts[row][column];
  return {
    image: load(url[Math.floor(row / 2)]),
    x,
    y: (row % 2) * 627,
    w: cuts[row][column + 1] - x,
    h: 627,
  };
}
export function prepareStandingRobe(
  body: "male" | "female",
  robe: Entry,
  origin: OriginId,
) {
  return model(body, robe, origin).image.decode();
}
const requests = new WeakMap<HTMLCanvasElement, number>();
export async function showModel(
  canvas: HTMLCanvasElement,
  body: "male" | "female",
  robe?: Entry,
  origin?: OriginId,
) {
  const serial = (requests.get(canvas) ?? 0) + 1;
  requests.set(canvas, serial);
  canvas.setAttribute("role", "img");
  const m = model(body, robe, origin);
  try {
    await m.image.decode();
  } catch {
    if (robe && requests.get(canvas) === serial)
      await showModel(canvas, body, undefined, origin);
    return;
  }
  if (requests.get(canvas) !== serial) return;
  canvas.width = m.w;
  canvas.height = m.h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(m.image, m.x, m.y, m.w, m.h, 0, 0, m.w, m.h);
  canvas.setAttribute(
    "aria-label",
    robe?.name ?? (origin ? originCloth(origin) : "Áo vải quê nhà"),
  );
  canvas.dataset.origin = origin ?? "";
  canvas.dataset.model = robe?.id ?? body;
}

// The same illustration replaces the whole standing sprite on the map.
// Feet share the floor anchor used by the corresponding motion sheet.
export function standingRobe(
  ctx: CanvasRenderingContext2D,
  robe?: Entry,
  origin?: OriginId,
  body?: "male" | "female",
) {
  const m = model(body ?? (robe!.body as "male" | "female"), robe, origin);
  if (!m.image.naturalWidth) return false;
  const w = (m.w * 105) / m.h;
  ctx.clearRect(-72, -124, 144, 160);
  ctx.fillStyle = "rgba(28,25,13,.32)";
  ctx.beginPath();
  ctx.ellipse(0, -1, 19, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(m.image, m.x, m.y, m.w, m.h, -w / 2, -103, w, 105);
  return true;
}
