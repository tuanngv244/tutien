import { heroFrame, heroId, heroSources } from "./hero-frames";
import heroes from "../../../../art/generated/intro/heroes.png";
import {
  costumeFrame,
  costumeId,
  costumeSource,
  type CostumeId,
} from "./costumes";
import { drawGrip, type Grip } from "./weapon";
import type { Entry } from "../collection";
import { originFace, originBounds } from "../wardrobe";
import type { OriginId } from "../../../../packages/protocol";
import type { Body, Pose } from "./motion";
import people from "../../../../art/generated/intro/people.png";
import male from "../../../../art/generated/motion/male.png";
import female from "../../../../art/generated/motion/female.png";
import rear from "../../../../art/generated/motion/rear.png";
import actions from "../../../../art/generated/motion/actions.png";
import villagers from "../../../../art/generated/motion/villagers.png";

import vendors from "../../../../art/generated/creek/vendors.png";
import contacts from "../../../../art/generated/creek/contacts.png";
import stances from "../../../../art/generated/creek/stances.png";
import diep from "../../../../art/generated/creek/diep.png";
export const frame = { width: 144, height: 160, floor: 124, scale: 2 };
export const sources = {
  heroes,
  people,
  male,
  female,
  rear,
  actions,
  villagers,
  stances,
  diep,
  contacts,
  vendors,
};
type Sheet = keyof typeof sources;
type HeroId = keyof typeof heroSources;
type Atlas = HTMLImageElement | HTMLCanvasElement;
const sheets = new Map<Sheet | HeroId | CostumeId, Atlas>();

// Coverage test for the faint matte on the generated sheets. Only the
// renderer's cache is affected. Never filter the original character art.
function coverage(
  image: HTMLImageElement,
  lower: number,
  upper: number,
  whiteMatte = false,
) {
  const surface = document.createElement("canvas");
  surface.width = image.width;
  surface.height = image.height;
  const ctx = surface.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, image.width, image.height);
  const data = pixels.data;
  for (let i = 3; i < data.length; i += 4) {
    const alpha = (data[i] - lower) / (upper - lower);
    // The pack carrier's white matte overlaps the edge alpha of his boots.
    // Blue separates it from the warm, inked silhouette.
    data[i] =
      255 * (whiteMatte ? Math.min(alpha, (230 - data[i - 1]) / 55) : alpha);
  }
  ctx.putImageData(pixels, 0, 0);
  return surface;
}

// Decode only selected characters and visitors. A pending or failed request
// leaves the matching creator sprite on screen, even during an action.
const loading = new Map<HeroId | CostumeId, Promise<void>>();
export function prepareLook(
  body: "male" | "female",
  robe?: string,
  kind?: Grip["kind"],
) {
  const id = costumeId(body, robe, kind);
  if (!id) return;
  const existing = loading.get(id);
  if (existing) return existing;
  const image = new Image();
  image.src = costumeSource(id);
  const request = image
    .decode()
    .then(() => {
      sheets.set(
        id,
        coverage(image, id === "pair15" ? 233 : id === "pair8" ? 54 : 20, 248),
      );
    })
    .catch(() => {
      window.setTimeout(() => loading.delete(id), 15000);
    });
  loading.set(id, request);
  return request;
}
export function prepareHero(origin: OriginId, body: "male" | "female") {
  const id = heroId(origin, body);
  const existing = loading.get(id);
  if (existing) return existing;
  const image = new Image();
  image.src = heroSources[id];
  const request = image
    .decode()
    .then(() => {
      const sheet =
        id === "caravanMale"
          ? coverage(image, 228, 241, true)
          : id === "caravanFemale"
            ? coverage(image, 145, 248)
            : coverage(image, 20, 249);
      sheets.set(id, sheet);
    })
    .catch(() => {
      // Back off while offline. An actor on the map can retry on a later draw.
      window.setTimeout(() => loading.delete(id), 15000);
    });
  loading.set(id, request);
  return request;
}

export async function loadArtwork() {
  await Promise.all(
    (Object.keys(sources) as Sheet[]).map(async (id) => {
      if (sheets.has(id)) return;
      const image = new Image();
      image.src = sources[id];
      await image.decode();
      const sheet =
        id === "people" || id === "heroes"
          ? image
          : id === "diep"
            ? coverage(image, 212, 246)
            : id === "villagers"
              ? coverage(image, 219, 245)
              : coverage(image, 20, 249);
      sheets.set(id, sheet);
    }),
  );
}

// Absolute anchors measured at the waist and sole, independent of the
// costume silhouette. Crouching uses the same scale as standing.
function atlas(
  id: Sheet,
  columns: number,
  height: number,
  anchors: number[][],
  floors: number[][],
) {
  return anchors.map((row, r) =>
    row.map((pivot, c) => ({
      id,
      columns,
      rows: anchors.length,
      r,
      c,
      pivot,
      floor: floors[r][c],
      height,
    })),
  );
}
const original = atlas(
  "people",
  3,
  710,
  [[434, 1066, 1730]],
  [[716, 712, 713]],
)[0];
const fight = atlas(
  "stances",
  5,
  350,
  [
    [223, 648, 1057, 1508, 1961],
    [223, 648, 1057, 1508, 1961],
  ],
  [
    [352, 352, 352, 352, 352],
    [715, 715, 715, 715, 715],
  ],
);
const guides = atlas(
  "contacts",
  3,
  480,
  [
    [286, 761, 1265],
    [286, 761, 1265],
  ],
  [
    [494, 494, 494],
    [1006, 1006, 1006],
  ],
);
const merchants = atlas(
  "vendors",
  4,
  418,
  [
    [225, 672, 1103, 1540],
    [216, 655, 1090, 1527],
  ],
  [
    [425, 426, 425, 428],
    [868, 868, 867, 870],
  ],
);
const merchantIndex = { herbalist: 0, grocer: 1, weaver: 2, fisher: 3 };
const guideIndex = { logistics: 0, courtyard: 1, tracks: 2 };
const courier = atlas(
  "diep",
  3,
  701,
  [[365, 1098, 1810]],
  [[710, 699, 703]],
)[0];
const forward = [
  atlas(
    "male",
    4,
    425,
    [
      [220, 668, 1103, 1544],
      [218, 660, 1099, 1541],
    ],
    [
      [428, 432, 432, 425],
      [870, 876, 876, 876],
    ],
  ).flat(),
  atlas(
    "female",
    4,
    425,
    [
      [211, 654, 1100, 1540],
      [212, 655, 1090, 1542],
    ],
    [
      [430, 433, 431, 429],
      [874, 876, 873, 874],
    ],
  ).flat(),
];
const away = atlas(
  "rear",
  6,
  354,
  [
    [209, 564, 910, 1295, 1654, 2015],
    [194, 553, 922, 1295, 1645, 2014],
  ],
  [
    [354, 354, 353, 354, 353, 354],
    [716, 716, 714, 716, 716, 716],
  ],
);
const gestures = atlas(
  "actions",
  4,
  404,
  [
    [157, 451, 751, 1062],
    [155, 449, 750, 1070],
    [158, 458, 779, 1092],
  ],
  [
    [410, 410, 410, 410],
    [827, 826, 827, 827],
    [1252, 1252, 1252, 1252],
  ],
);
const village = atlas(
  "villagers",
  6,
  356,
  [
    [225, 583, 936, 1290, 1637, 1972],
    [222, 578, 928, 1279, 1625, 1976],
  ],
  [
    [355, 351, 351, 351, 354, 355],
    [716, 714, 714, 714, 715, 716],
  ],
);
type Cell =
  | (typeof original)[number]
  | ReturnType<typeof heroFrame>
  | NonNullable<ReturnType<typeof costumeFrame>>;

export function selectFrame(
  body: Body,
  p: Pose,
  stance?: number,
  origin?: OriginId,
  robe?: string,
  grip?: Grip,
): Cell {
  if (origin && (body === "male" || body === "female")) {
    const id = heroId(origin, body);
    // Use the unarmed hand socket for individual weapon cutouts. Only
    // bows need a fully painted drawstring and both hands on the bow.
    const kind =
      grip?.item && grip.item.id !== "relic12" ? undefined : grip?.kind;
    const extra = costumeId(body, robe, kind);
    if (extra) {
      if (!loading.has(extra)) void prepareLook(body, robe, kind);
      if (sheets.has(extra)) {
        const cell = costumeFrame(
          extra,
          body,
          originBounds(origin, body).col,
          p,
          stance,
          grip,
        );
        if (cell) return cell;
      }
      if (robe) return heroFrame(id, false, p);
    }
    if (!loading.has(id)) void prepareHero(origin, body);
    return heroFrame(id, sheets.has(id), p, grip?.phase ?? stance);
  }
  if (body === "courier")
    return courier[p.action === "speak" && p.progress < 0.6 ? 1 : 0];
  if (stance !== undefined) return fight[body === "male" ? 0 : 1][stance];
  const { phase, travelling, power, action, progress } = p;
  if (body === "porter" || body === "villager") {
    const row = village[body === "porter" ? 0 : 1];
    return row[
      travelling
        ? 1 + Math.floor(phase * 4)
        : action === "work" && power > 0.45
          ? 5
          : 0
    ];
  }
  if (body === "male" || body === "female") {
    const i = body === "male" ? 0 : 1;
    if (travelling) {
      const frames = p.rear ? away[i] : forward[i];
      return frames[Math.floor(phase * frames.length)];
    }
    if (action === "offer" && power > 0.3) return gestures[i][3];
    if (action === "gather" || action === "inspect") {
      if (p.hips.z < 30) return gestures[i][2];
      if (p.hips.z < 45) return gestures[i][1];
      if (p.hips.z < 55) return gestures[i][0];
    }
    if (action === "listen" && p.tilt > 0.115) return gestures[i][0];
    return original[i];
  }
  if (
    body === "herbalist" ||
    body === "grocer" ||
    body === "weaver" ||
    body === "fisher"
  )
    return merchants[power > 0.38 ? 1 : 0][merchantIndex[body]];
  if (body !== "herbs") {
    const gesture = power > 0.35 && (action !== "speak" || progress < 0.62);
    return guides[gesture ? 1 : 0][guideIndex[body]];
  }
  const [bow, talk, wave, give] = gestures[2];
  if (power > 0.28) {
    if (action === "offer") return give;
    if (action === "work") return bow;
    if (action === "greet") return power > 0.83 ? wave : talk;
    if (action === "speak" && progress > 0.13 && progress < 0.72) return talk;
  }
  return original[2];
}

function drawCell(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  flip: boolean,
  size: number,
) {
  const image = sheets.get(cell.id)!;
  const { x, y, w: width, h: height } = bounds(cell, image);
  const scale = size / cell.height;
  ctx.scale(flip ? -1 : 1, 1);
  ctx.drawImage(
    image,
    x,
    y,
    width,
    height,
    (x - cell.pivot) * scale,
    (y - cell.floor) * scale,
    width * scale,
    height * scale,
  );
}
function bounds(cell: Cell, image: Atlas) {
  if ("crop" in cell) return cell.crop;
  const w = image.width / cell.columns,
    h = image.height / cell.rows;
  const x = Math.round(w * cell.c),
    y = Math.round(h * cell.r);
  const width = Math.round(w * (cell.c + 1)) - x;
  const height = Math.round(h * (cell.r + 1)) - y;
  return { x, y, w: width, h: height };
}

export function paint(
  ctx: CanvasRenderingContext2D,
  body: Body,
  pose: Pose,
  stance?: number,
  origin?: OriginId,
  robe?: string,
  grip?: Grip,
) {
  const cell = selectFrame(body, pose, stance, origin, robe, grip);
  paintFrame(ctx, body, pose, cell, grip);
  return cell;
}

export function paintFrame(
  ctx: CanvasRenderingContext2D,
  body: Body,
  pose: Pose,
  cell: Cell,
  grip?: Grip,
) {
  const person = body === "male" || body === "female";
  const walker = body === "porter" || body === "villager";
  const scale = ctx.canvas.height / frame.height;
  const width = ctx.canvas.width / scale;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, frame.height);
  ctx.translate(width / 2, frame.floor);
  ctx.imageSmoothingQuality = "high";
  ctx.beginPath();
  ctx.ellipse(0, -1, walker ? 16 : 19, 5.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(28,25,13,.32)";
  ctx.fill();
  // The physician was drawn facing left, the other sheets face right.
  drawCell(
    ctx,
    cell,
    person || walker || cell.id === "contacts" || cell.id === "vendors"
      ? pose.left
      : !pose.left,
    walker ? 92 : 101,
  );
  if (grip && "crop" in cell && cell.id !== "heroes") drawGrip(ctx, grip, cell);
  ctx.restore();
}

// Always crop from the full-resolution source. A dialogue should not
// swap faces when the speaker turns or gestures on the map.
export function paintAvatar(
  canvas: HTMLCanvasElement,
  body: "male" | "female",
  origin?: OriginId,
  robe?: Entry,
) {
  if (origin) return originFace(canvas, body, origin, robe);
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(
    sheets.get("people")!,
    body === "male" ? 337 : 967,
    0,
    204,
    204,
    0,
    0,
    canvas.width,
    canvas.height,
  );
}

export function paintPortrait(
  ctx: CanvasRenderingContext2D,
  isCourier = false,
  lens: "herbs" | keyof typeof guideIndex = "herbs",
) {
  if (isCourier) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(
      sheets.get("diep")!,
      1570,
      0,
      465,
      712,
      0,
      0,
      ctx.canvas.width,
      ctx.canvas.height,
    );
    return;
  }
  const { width, height } = ctx.canvas;
  if (lens !== "herbs") {
    ctx.clearRect(0, 0, width, height);
    const x = [178, 647, 1150][guideIndex[lens]];
    ctx.drawImage(sheets.get("contacts")!, x, 0, 222, 340, 0, 0, width, height);
    return;
  }
  const image = sheets.get("people")!;
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(image, 1570, 0, 310, 475, 0, 0, width, height);
}
