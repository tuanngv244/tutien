import type { Point } from "../../../packages/protocol";
import { type Entry, ink, trim } from "./collection";
import { arrowFlight, gripAt, release, weaponKind } from "./actors/weapon";
import atlas from "../../../art/generated/practice/brushes.png";

const { sin, cos, PI, hypot, atan2 } = Math;
export const castDuration = 740;
const circle = 2 * PI;
const unit = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => 1 - (1 - unit(x)) ** 3;
type Ctx = CanvasRenderingContext2D;

// Coordinates are relative to the caster's feet, in map units. Aimed points
// are distinct from confirmed hits (e.g. when a guard deflects the attack).
export interface Cast {
  aim: Point;
  hits: Point[];
  side: number;
}
export function practiceCast(item: Entry): Cast {
  const points: Record<string, number[][]> = {
    fist: [[78, 0]],
    shot: [[295, 0]],
    twin: [
      [222, -46],
      [270, 37],
    ],
    chain: [
      [102, 17],
      [202, -39],
      [294, 24],
    ],
    line: [
      [98, 0],
      [177, -17],
      [244, 10],
      [315, -8],
    ],
    fan: [
      [121, 0],
      [159, 61],
      [176, -63],
      [225, 8],
    ],
    field: [
      [206, -4],
      [137, 42],
      [232, 61],
      [282, -29],
    ],
    nova: [
      [34, 64],
      [101, 4],
      [-104, 6],
      [57, -48],
      [-61, -53],
    ],
    self: [
      [70, 42],
      [-91, 10],
      [69, -39],
    ],
    passive: [],
  };
  const hits = points[item.pattern]
    .slice(0, item.limit)
    .map(([x, y]) => ({ x, y }));
  return { aim: hits[0] ?? { x: 0, y: 0 }, hits, side: 1 };
}
export const centered = (item: Entry) =>
  item.pattern === "nova" || item.pattern === "self";
export function flightTime(t: number) {
  return unit((t - release) / (1 - release));
}
export function arrival(item: Entry, cast: Cast, index: number) {
  const p = cast.hits[index];
  switch (item.pattern) {
    case "fist":
      return 0.095;
    case "chain":
      return 0.22 + index * 0.185;
    case "field":
      return 0.29 + (0.25 * hypot(p.x - cast.aim.x, p.y - cast.aim.y)) / 125;
    case "line": {
      const d = hypot(cast.aim.x, cast.aim.y) || 1;
      const x = cast.aim.x / d,
        y = cast.aim.y / d;
      const origin = launchX(item) * cast.side * x - 8 * y;
      return 0.46 * unit((p.x * x + p.y * y - origin) / (item.reach - origin));
    }
    case "fan":
    case "nova":
    case "self":
      return 0.46 * unit(hypot(p.x, p.y) / item.reach);
    default:
      return 0.42;
  }
}
export function movement(item: Entry, t: number, side = 1) {
  const kind = weaponKind(item),
    grip = gripAt(kind, t, side < 0, item);
  if (item.pattern === "passive") return { grip: undefined, stance: undefined };
  const ready = t < 0.1 || t > 0.79;
  const summon = item.slot === "relic" || centered(item);
  const heavy = item.pattern === "fist" || kind === "hammer";
  const stance = ready
    ? 0
    : t < release
      ? summon
        ? 3
        : heavy && t < 0.18
          ? 4
          : 1
      : t < 0.58
        ? centered(item)
          ? 3
          : 2
        : t < 0.7
          ? heavy
            ? 1
            : 3
          : 0;
  return { grip, stance };
}
export function stride(item: Entry, t: number) {
  const advance =
    item.pattern === "passive" ||
    centered(item) ||
    item.slot === "relic" ||
    weaponKind(item) === "arrow"
      ? 0
      : item.pattern === "fist"
        ? item.slot === "weapon"
          ? 8
          : 26
        : 6;
  return advance * (ease((t - 0.256) / 0.086) - ease((t - 0.596) / 0.196));
}

// Convert light painted over black to straight alpha once. This also works
// on a transparent Phaser texture and preserves black-free edges on paper.
let light: HTMLCanvasElement | undefined, loading: Promise<void> | undefined;
export function prepareLight() {
  return (loading ??= (async () => {
    const image = new Image();
    image.src = atlas;
    await image.decode();
    const surface = document.createElement("canvas");
    surface.width = image.width;
    surface.height = image.height;
    const ctx = surface.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, image.width, image.height);
    const d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = Math.max(d[i], d[i + 1], d[i + 2]);
      if (a < 12) {
        d[i + 3] = 0;
        continue;
      }
      d[i + 3] = (255 * (a - 12)) / 243;
      for (let j = 0; j < 3; j++) d[i + j] *= 255 / a;
    }
    ctx.putImageData(pixels, 0, 0);
    light = surface;
  })().catch(() => {
    loading = undefined;
  }));
}
const brush = {
  slash: 0,
  force: 1,
  hit: 2,
  dust: 3,
  wave: 4,
  frost: 5,
  fire: 6,
  bolt: 7,
  leaf: 8,
  lotus: 9,
  wind: 10,
  smoke: 11,
  dragon: 12,
  crane: 13,
  rock: 14,
  heal: 15,
};
type Material = keyof typeof brush;
const materials: Record<Material, string[]> = {
  slash: ["cut", "divide", "brush", "whip", "hook", "needles"],
  force: [
    "punch",
    "pole",
    "palm",
    "pulse",
    "strings",
    "bell",
    "drum",
    "abacus",
  ],
  hit: ["orbit", "stars", "compass", "mirror", "dice"],
  dust: ["sand", "cart", "sail"],
  wave: ["tide", "droplet", "rain", "net", "anchor"],
  frost: ["shards", "scales", "wall"],
  fire: ["wick", "wheel", "lantern", "egg", "meteor", "pillar"],
  bolt: ["bolt", "fork"],
  leaf: ["shoots", "grove", "roots", "swarm", "knot"],
  lotus: ["petals"],
  wind: ["spiral", "gale", "feather", "umbrella", "banner"],
  smoke: ["smoke", "skull", "mask", "eclipse", "cage"],
  dragon: ["dragon"],
  crane: ["bird", "flock"],
  rock: ["stones", "crack", "hammer", "stele", "mountain", "hut", "puppet"],
  heal: ["arrow"],
};
const byMotion = new Map(
  Object.entries(materials).flatMap(([k, v]) =>
    v.map((m) => [m, k as Material] as const),
  ),
);
const elements: Record<string, Material> = {
  art1: "wave",
  art3: "lotus",
  art7: "bolt",
  art9: "leaf",
  art20: "frost",
  art25: "fire",
  art28: "fire",
  art29: "fire",
  art31: "bolt",
  art34: "bolt",
  art40: "frost",
  art44: "frost",
  art46: "frost",
  art47: "frost",
  art61: "fire",
  art66: "heal",
  art79: "bolt",
  art85: "fire",
  art90: "frost",
  art91: "frost",
  art93: "frost",
  relic0: "smoke",
  relic1: "rock",
  relic10: "slash",
  relic11: "slash",
  relic12: "force",
  relic28: "rock",
  relic34: "frost",
  relic37: "smoke",
  relic44: "frost",
  relic58: "fire",
  relic60: "fire",
  relic68: "leaf",
  relic71: "heal",
  relic76: "hit",
  relic107: "wave",
};
export function element(item: Entry) {
  return elements[item.id] ?? byMotion.get(item.motion) ?? "force";
}

function stamp(
  ctx: Ctx,
  kind: Material,
  x: number,
  y: number,
  w: number,
  h: number,
  a: number,
  rotation = 0,
) {
  if (!light || a <= 0 || !w || !h) return;
  const cell = brush[kind],
    size = light.width / 4;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(Math.sign(w), Math.sign(h));
  ctx.globalAlpha *= unit(a);
  ctx.drawImage(
    light,
    (cell % 4) * size + 3,
    Math.floor(cell / 4) * size + 3,
    size - 6,
    size - 6,
    -Math.abs(w) / 2,
    -Math.abs(h) / 2,
    Math.abs(w),
    Math.abs(h),
  );
  ctx.restore();
}
function line(
  ctx: Ctx,
  a: Point,
  b: Point,
  width: number,
  color: string,
  opacity: number,
) {
  ctx.save();
  ctx.globalAlpha *= unit(opacity);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}
function fragments(
  ctx: Ctx,
  x: number,
  y: number,
  u: number,
  count: number,
  color: string,
  seed: number,
  power = 1,
) {
  if (u <= 0 || u >= 1) return;
  for (let j = 0; j < count; j++) {
    const angle = seed * 1.73 + j * 2.4,
      speed = (28 + ((j * 37 + seed * 7) % 69)) * power;
    const dx = cos(angle) * speed,
      dy = sin(angle) * speed - 27;
    const point = (v: number) => ({
      x: x + v * dx,
      y: y + v * dy + v * v * 61,
    });
    line(
      ctx,
      point(Math.max(0, u - 0.08)),
      point(u),
      1 + (j % 3) * 0.55,
      j % 3 ? color : "#fffddd",
      1 - u,
    );
  }
}
function halo(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  color: string,
  a: number,
) {
  if (r < 1 || a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, "#fffbe6");
  g.addColorStop(0.27, color);
  g.addColorStop(1, color + "00");
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha *= unit(a);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
}
function ripple(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  color: string,
  a: number,
) {
  if (r < 1 || a <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.43);
  ctx.globalAlpha *= unit(a);
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r, 0, 0, circle);
  ctx.stroke();
  ctx.restore();
}

// Relics retain the selected object's silhouette throughout the invocation.
// Hand tools remain at the wrist. Heavy implements land before the field opens.
const planted = new Set([
  "relic0",
  "relic4",
  "relic17",
  "relic20",
  "relic32",
  "relic39",
  "relic48",
  "relic54",
  "relic66",
  "relic68",
  "relic96",
  "relic116",
  "relic117",
]);
const thrown = new Set([
  "relic18",
  "relic19",
  "relic23",
  "relic34",
  "relic47",
  "relic51",
  "relic52",
  "relic60",
  "relic71",
  "relic82",
  "relic87",
  "relic97",
  "relic98",
  "relic99",
  "relic100",
  "relic108",
  "relic109",
]);
function relic(ctx: Ctx, item: Entry, cast: Cast, t: number, u: number) {
  if (item.slot !== "relic") return;
  const sprite = trim(item);
  if (!sprite) return;
  const plant = planted.has(item.id),
    missile = thrown.has(item.id);
  const left = cast.side;
  const origin = { x: left * 28, y: -71 };
  const wake = ease(t / 0.235);
  const fade = unit((1 - t) / 0.22);
  let x = origin.x * wake,
    y = origin.y - 15 * sin(PI * wake);
  let angle = -left * 0.45 * (1 - wake);
  let size = 39;
  if (plant) {
    const v = unit(u / 0.29);
    const destination = centered(item) ? { x: 50 * left, y: -14 } : cast.aim;
    x += (destination.x - origin.x) * v;
    y += (destination.y - 36 - origin.y) * v - 65 * sin(PI * v);
    if (v === 1) y += 5 * sin((u - 0.29) * 36) * Math.exp(-12 * (u - 0.29));
    size += v * 36;
    if (v === 1)
      stamp(
        ctx,
        "dust",
        x,
        destination.y - 4,
        124,
        40,
        unit(1 - (u - 0.29) * 3),
      );
  } else if (missile) {
    x = origin.x;
    y = -68;
  } else {
    const v = unit(u / 0.23);
    x += left * 15 * ease(v);
    y += item.motion === "bell" ? -18 : 4 * sin(t * 11);
    if (item.motion === "bell") angle = 0.36 * sin(v * 8) * fade;
    if (["brush", "gale", "banner", "feather"].includes(item.motion))
      angle = left * (v * 1.65 - 0.95);
    if (item.motion === "umbrella") {
      x = left * 26;
      y = -132;
      size = 78;
    }
    if (
      [
        "bell",
        "drum",
        "lantern",
        "wick",
        "strings",
        "brush",
        "gale",
        "banner",
        "feather",
        "mirror",
        "compass",
      ].includes(item.motion)
    )
      size = 56;
    if (item.motion === "mask") {
      x = left * 10;
      y = -83;
      size = 29;
    }
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(left, 1);
  ctx.globalAlpha *= wake * fade;
  if (!missile || !u) {
    halo(ctx, 0, 0, size * 0.83, ink(item), 0.33);
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
  }
  ctx.restore();
}

function resonance(
  ctx: Ctx,
  item: Entry,
  u: number,
  side: number,
  hasHit: boolean,
) {
  const fade = unit((1 - u) * 3.5),
    q = ease(u / 0.47);
  if (centered(item)) {
    const r = item.reach * unit(u / 0.46);
    const form = element(item);
    if (item.motion === "petals" || item.motion === "shoots") {
      stamp(ctx, "lotus", 0, -14, 146 * q, 76 * q, fade);
    } else if (item.motion === "knot") {
      ctx.save();
      ctx.scale(1, 0.4);
      for (let k = 0; k < 2; k++) {
        ctx.beginPath();
        for (let j = 0; j <= 90; j++) {
          const a = (circle * j) / 90,
            d = r * 0.66 + sin(12 * a + PI * k + u * 7) * 4;
          ctx.lineTo(cos(a) * d, sin(a) * d);
        }
        ctx.lineWidth = k ? 2.3 : 4;
        ctx.strokeStyle = k ? "#ffdaa2" : "#953d27";
        ctx.globalAlpha = fade;
        ctx.stroke();
      }
      ctx.restore();
    } else if (["pulse", "bell", "strings", "drum"].includes(item.motion)) {
      for (let j = 0; j < 3; j++)
        ripple(ctx, 0, -7, r - j * 18, ink(item), fade * (0.8 - j * 0.18));
    } else if (
      [
        "orbit",
        "stars",
        "compass",
        "eclipse",
        "mirror",
        "wheel",
        "wick",
      ].includes(item.motion)
    ) {
      const dark = item.motion === "eclipse";
      const n =
        item.motion === "compass" ? 8 : item.motion === "mirror" ? 4 : 6;
      let last: Point | undefined;
      for (let j = 0; j <= n; j++) {
        const a = u * (dark ? -3 : 3) + (j * circle) / n;
        const p = { x: cos(a) * r * 0.69, y: sin(a) * r * 0.275 - 28 };
        if (last)
          line(
            ctx,
            last,
            p,
            item.motion === "mirror" ? 3 : 1.25,
            ink(item),
            fade * 0.68,
          );
        if (j < n) stamp(ctx, form, p.x, p.y, 64, 50, fade * q, a);
        last = p;
      }
      if (dark) stamp(ctx, "smoke", 0, -48, -148, 133, fade * q, -2 * u);
    } else stamp(ctx, form, 0, -14, r * 1.72, r * 0.74, fade * 0.64, u * 0.17);
  }
  if (
    ["ward", "shield"].includes(item.effect) ||
    (item.effect === "harvest" && hasHit)
  ) {
    const g = ctx.createRadialGradient(0, -51, 30, 0, -51, 64);
    g.addColorStop(0, ink(item) + "00");
    g.addColorStop(0.89, ink(item) + "40");
    g.addColorStop(1, "#fffeceab");
    ctx.save();
    ctx.globalAlpha = fade * q;
    ctx.beginPath();
    ctx.ellipse(0, -51, 55, 65, 0, 0, circle);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }
  if (item.effect === "haste" || item.effect === "veil") {
    stamp(ctx, "wind", 0, -9, side * 136, 45, fade * q * 0.85);
    stamp(ctx, "dust", -side * u * 83, -6, -side * 92, 28, fade * q * 0.7);
  } else if (
    item.effect === "renew" ||
    (hasHit && ["reap", "drain"].includes(item.effect))
  ) {
    for (let n = 0; n < 3; n++) {
      const a = u * 7 + (n * circle) / 3;
      stamp(
        ctx,
        "wave",
        32 * cos(a),
        -6 - 58 * u + sin(a) * 16,
        side * 50,
        32,
        fade * q * 0.76,
        a,
      );
    }
  } else if (
    item.heal ||
    ["purify", "cleanse", "recall"].includes(item.effect) ||
    (hasHit && item.effect === "siphon")
  ) {
    stamp(ctx, "heal", 0, -19 - u * 45, 109, 91, fade * q * 0.78);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + u * 5;
      halo(
        ctx,
        cos(a) * 38,
        -9 - ((u * 97 + i * 27) % 94),
        3 + (i % 3),
        "#d1ff95",
        fade * q,
      );
    }
  }
  if (
    (item.pattern === "fist" ||
      item.pattern === "fan" ||
      weaponKind(item) === "blade") &&
    weaponKind(item) &&
    u < 0.41
  ) {
    const s = unit(u / 0.41);
    stamp(
      ctx,
      "slash",
      side * 51,
      -60,
      -side * 87,
      137,
      sin(PI * s),
      side * (s * 1.7 - 1),
    );
  }
}

// Each hit has its own clock, including chained jumps and later targets
// along a line. Gravity and recoil begin only after the leading edge arrives.
function contact(
  ctx: Ctx,
  item: Entry,
  p: Point,
  v: number,
  seed: number,
  side: number,
) {
  if (v <= 0 || v >= 1) return;
  const color = ink(item),
    material = element(item),
    fade = (1 - v) ** 1.6;
  const x = p.x,
    y = p.y - 53;
  const ground = ["rock", "frost", "leaf", "dust"].includes(material);
  const r = 32 + ease(v / 0.35) * (ground ? 73 : 48);
  const flash = item.limit === 1 ? 85 : 54;
  stamp(ctx, "hit", x, y, flash, flash * 0.88, 1 - v * 4, seed);
  if (
    item.motion === "grove" ||
    item.motion === "roots" ||
    item.motion === "shoots"
  ) {
    for (let j = -1; j <= 1; j++) {
      const tip = { x: x + 14 * j, y: p.y - (51 + 11 * j) * ease(v * 4) };
      line(ctx, { x: x + 7 * j, y: p.y }, tip, 3, "#5c7827", fade);
      stamp(ctx, "leaf", tip.x, tip.y, 40, 34, fade, 0.5 * j);
    }
  }
  // Leave one leading creature / blade. Its wake breaks up into sparks,
  // splinters or spray at each target instead of duplicating the projectile.
  if (ground || ["wave", "smoke", "fire", "bolt"].includes(material)) {
    stamp(
      ctx,
      material,
      x,
      ground ? p.y - r * 0.37 : y,
      r * side,
      r,
      fade,
      ground ? 0 : 0.4 * v,
    );
  } else {
    halo(ctx, x, y, 20 + 18 * v, color, fade * 0.82);
    stamp(ctx, "dust", x, p.y - 7, side * 86, 22, fade * 0.87);
  }
  fragments(ctx, x, y, unit(v * 1.7), 12, color, seed);
  if (["push", "break", "pierce"].includes(item.effect))
    stamp(ctx, "dust", x + side * v * 48, p.y - 9, side * 117, 46, fade);
  if (item.effect === "bind" || item.effect === "slow") {
    for (let i = 0; i < (item.effect === "bind" ? 4 : 2); i++)
      ripple(
        ctx,
        x,
        p.y - 5 - i * 9 - v * 11,
        19 + sin(i + v * 6) * 5,
        color,
        fade,
      );
  } else if (["hex", "link", "silence"].includes(item.effect)) {
    // Marks stay on the brow, clear of effects on the ground.
    ctx.save();
    ctx.translate(x, p.y - 83 - 7 * v);
    ctx.rotate(PI / 4);
    ctx.globalAlpha = fade;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-6, -6, 12, 12);
    ctx.fillStyle = "#fff3bd";
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }
  if (["siphon", "drain", "pull"].includes(item.effect)) {
    for (let i = 0; i < 4; i++) {
      const s = unit(v * 1.48 - i * 0.095);
      halo(
        ctx,
        x * (1 - s),
        y + (-62 - y) * s - 27 * sin(PI * s),
        7,
        color,
        fade,
      );
    }
  }
}

function projectile(
  ctx: Ctx,
  item: Entry,
  start: Point,
  end: Point,
  v: number,
  order: number,
) {
  if (v <= 0 || v >= 1) return;
  const m = item.motion,
    material = element(item),
    color = ink(item);
  const dx = end.x - start.x,
    dy = end.y - start.y;
  const arc =
    m === "stones"
      ? -48
      : item.pattern === "twin"
        ? order
          ? 30
          : -30
        : m === "bird" || m === "flock"
          ? -21
          : 0;
  const at = (s: number) => ({
    x: start.x + dx * s,
    y: start.y + dy * s + sin(s * PI) * arc,
  });
  const h = at(v);
  const angle = atan2(dy + PI * arc * cos(v * PI), dx);
  if (m === "bolt" || (m === "fork" && material === "bolt")) {
    let last = start;
    for (let j = 1; j <= 14; j++) {
      const p = at((v * j) / 14);
      p.y += sin(j * 37 + Math.floor(v * 9)) * 8 * sin((PI * j) / 14);
      line(ctx, last, p, 5, "#7758cd", 0.66);
      line(ctx, last, p, 1.6, "#fffaff", 1);
      last = p;
    }
    stamp(ctx, "bolt", h.x, h.y - 43, 94, 121, v);
    return;
  }
  if (m === "whip" || m === "hook" || m === "knot" || m === "roots") {
    const endX = start.x + v * dx;
    for (let j = 0; j < 2; j++) {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.bezierCurveTo(
        start.x + dx * 0.23,
        start.y - 46 + j * 5,
        endX - dx * 0.33,
        h.y + 32 + j * 5,
        h.x,
        h.y,
      );
      ctx.strokeStyle = j ? "#ffda90" : m === "roots" ? "#385334" : "#8e3621";
      ctx.lineWidth = j ? 1.3 : 4.3;
      ctx.stroke();
    }
  } else {
    for (let j = 0; j < 8; j++) {
      const a = unit(v - j * 0.025),
        b = unit(a - 0.03);
      line(ctx, at(a), at(b), 7 - j * 0.82, color, 0.42 - j * 0.05);
    }
  }
  const sprite = thrown.has(item.id) ? trim(item) : null;
  if (sprite) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(
      ["cart", "sail", "puppet"].includes(m)
        ? 0
        : ["wheel", "dice"].includes(m)
          ? v * 8
          : m === "pole"
            ? angle + PI * 0.25
            : angle,
    );
    const d = m === "cart" || m === "sail" ? 80 : 50;
    ctx.drawImage(sprite, -d / 2, -d / 2, d, d);
    ctx.restore();
  } else if (m === "stones") {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(v * 10);
    halo(ctx, 0, 0, 16, "#ffda9a", 0.75);
    const stone = ctx.createRadialGradient(-4, -4, 1, 0, 0, 11);
    stone.addColorStop(0, "#fcf4db");
    stone.addColorStop(0.25, "#ad9c88");
    stone.addColorStop(0.66, "#5b5148");
    stone.addColorStop(1, "#211e22");
    ctx.fillStyle = stone;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 7.5, -0.41, 0, circle);
    ctx.fill();
    line(ctx, { x: -4, y: -2 }, { x: 4, y: 2 }, 0.8, "#f1d69a", 0.6);
    ctx.restore();
  } else if (m === "needles" || m === "feather") {
    for (let j = -2; j <= 2; j++) {
      const offset = { x: sin(angle) * j * 5, y: -cos(angle) * j * 5 };
      line(
        ctx,
        {
          x: h.x + offset.x + cos(angle) * -24,
          y: h.y + offset.y + sin(angle) * -24,
        },
        { x: h.x + offset.x, y: h.y + offset.y },
        1.75,
        "#fff5bd",
        1,
      );
    }
  } else if (
    ["mirror", "pulse", "bell", "strings", "abacus", "compass"].includes(m)
  ) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(angle + PI / 2);
    for (let j = 0; j < 3; j++)
      ripple(ctx, 0, j * 11, 28 - j * 5, color, 0.88 - j * 0.18);
    if (m === "mirror") stamp(ctx, "hit", 0, 0, 59, 59, 1);
    ctx.restore();
  } else if (m === "stars" || m === "orbit") {
    for (let j = 0; j < 4; j++) {
      const a = j * PI * 0.5 + v * 8;
      stamp(ctx, "hit", h.x + cos(a) * 19, h.y + sin(a) * 15, 43, 43, 0.98, a);
    }
  } else if (m === "meteor" || m === "pillar" || m === "stele") {
    stamp(ctx, m === "stele" ? "rock" : "fire", h.x, h.y, 111, 63, 1, angle);
    stamp(ctx, "rock", h.x, h.y, 47, 48, 0.93, v * 7);
  } else if (m === "cut" || m === "divide" || m === "brush") {
    stamp(ctx, material, h.x, h.y, -69, 89, 0.93, angle);
  } else if (m === "dragon" || m === "bird" || m === "flock") {
    const dragon = m === "dragon";
    ctx.save();
    ctx.translate(h.x, h.y);
    // Keep birds upright on the return path.
    if (dx < 0) ctx.scale(-1, 1);
    const heading = dx < 0 ? PI - angle : angle;
    if ((dragon && material !== "dragon") || (!dragon && material !== "crane"))
      stamp(ctx, material, -20, -4, 115, 72, 0.86, heading);
    if (m === "flock")
      stamp(ctx, "crane", -35, 16, 62, 42, 0.88, heading - 0.18);
    stamp(
      ctx,
      dragon ? "dragon" : "crane",
      0,
      0,
      dragon ? 130 : 95,
      dragon ? 91 : 72,
      1,
      heading,
    );
    ctx.restore();
  } else {
    stamp(ctx, material, h.x, h.y, 74, 54, 0.92, angle);
  }
}
function launchX(item: Entry) {
  if (item.slot === "weapon" && !thrown.has(item.id)) {
    if (item.id === "relic12") return 39;
    return ["relic28", "relic76", "relic77", "relic93"].includes(item.id)
      ? 53
      : 80;
  }
  return item.pattern === "fist" ? 60 : 40;
}
export function drawCast(ctx: Ctx, item: Entry, cast: Cast, t: number) {
  if (t <= 0 || t >= 1 || item.pattern === "passive") return;
  const u = flightTime(t),
    side = cast.side,
    fade = unit((1 - t) / 0.18);
  const color = ink(item),
    kind = element(item),
    m = item.motion;
  const hand = {
    x: side * (t < release ? 18 : launchX(item)),
    y: weaponKind(item) === "arrow" ? -74 : -61,
  };
  const seed = item.cell + (item.slot === "art" ? 0 : 11);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (t < release) {
    const q = t / release;
    for (let j = 0; j < 7; j++) {
      const a = j * 2.39 + q * 3 + seed,
        r = (1 - q) * (28 + j * 4);
      halo(
        ctx,
        hand.x + r * cos(a),
        hand.y + r * sin(a),
        4,
        color,
        sin(PI * q),
      );
    }
    halo(ctx, hand.x, hand.y, 24 * q, color, q * 0.65);
    if (item.pattern === "fist")
      stamp(ctx, "dust", -side * 20, -6, 67, 23, q * 0.75);
  } else {
    resonance(
      ctx,
      item,
      u,
      side,
      cast.hits.some((_, i) => u >= arrival(item, cast, i)),
    );
    const focus = cast.aim;
    if (item.pattern === "field") {
      const rise = unit(u / 0.29),
        radius = 125 * unit((u - 0.29) / 0.25);
      if (rise < 1 && !planted.has(item.id))
        projectile(ctx, item, hand, { x: focus.x, y: focus.y - 56 }, rise, 0);
      if (
        ["rain", "meteor", "pillar", "stele", "hammer", "mountain"].includes(m)
      ) {
        for (let j = 0; j < 7; j++) {
          const v = unit((u - 0.055 - j * 0.034) / 0.34);
          const x = focus.x + sin(j * 2.43) * 85,
            y = focus.y + cos(j * 2.43) * 38;
          if (m === "mountain") {
            stamp(ctx, kind, x, y - 35, 69, 124 * ease(v), fade * v);
          } else if (m === "rain") {
            const head = { x: x + (1 - v) * 43, y: y - 20 - (1 - v) * 162 };
            line(
              ctx,
              head,
              { x: head.x + 9, y: head.y - 34 },
              2.3,
              kind === "fire" ? "#ffa450" : "#acffff",
              sin(PI * v),
            );
            stamp(ctx, kind, head.x, head.y, 42, 28, sin(PI * v), 1.82);
          } else
            stamp(
              ctx,
              kind,
              x + (1 - v) * 25,
              y - 20 - (1 - v) * 172,
              74,
              83,
              sin(PI * v),
              m === "meteor" ? 1.79 : 0,
            );
        }
      }
      if (radius > 0) {
        ctx.save();
        ctx.translate(focus.x, focus.y - 12);
        ctx.scale(1, 0.47);
        stamp(
          ctx,
          kind,
          0,
          0,
          radius * 1.94,
          radius * 1.93,
          fade * 0.75,
          m === "spiral" ? u * 4 : 0,
        );
        ctx.restore();
        ripple(ctx, focus.x, focus.y, radius, color, 0.54 * fade);
      }
    } else if (item.pattern === "fist") {
      const q = unit(u / 0.095),
        v = unit(u / 0.31);
      const end = cast.hits[0] ?? focus;
      const targetX = hand.x + (end.x - hand.x) * q;
      const targetY = -58 + end.y * q;
      const heading = atan2(end.y, end.x);
      stamp(
        ctx,
        kind === "rock" ? "force" : kind,
        targetX,
        targetY,
        88,
        65,
        1 - v,
        heading,
      );
    } else if (m === "arrow") {
      arrowFlight(
        u,
        { x: 0, y: 0 },
        focus,
        side,
        (p, q, w, c, a = 1) =>
          line(ctx, p, q, w, "#" + c.toString(16).padStart(6, "0"), a),
        launchX(item),
      );
    } else if (!centered(item)) {
      const lineCast = item.pattern === "line";
      const targets = lineCast || !cast.hits.length ? [focus] : cast.hits;
      if (item.pattern === "fan") {
        const angle = atan2(focus.y, focus.x),
          v = unit(u / 0.46);
        const r = item.reach * v;
        ctx.save();
        ctx.translate(0, -53);
        ctx.rotate(angle);
        if (["cut", "divide", "brush", "gale", "palm"].includes(m)) {
          stamp(
            ctx,
            "slash",
            r * 0.79,
            0,
            -r * 0.85,
            r * 1.6,
            sin(v * PI) * 0.79,
          );
        }
        ctx.restore();
      }
      targets.forEach((p, i) => {
        const chain = item.pattern === "chain";
        const prev = chain && i ? targets[i - 1] : null;
        const start = prev
          ? { x: prev.x, y: prev.y - 53 }
          : Math.abs(hand.x) > Math.abs(p.x) && !lineCast
            ? { ...hand, x: p.x * 0.62 }
            : hand;
        const end = { x: p.x, y: p.y - 53 };
        const begin = prev ? arrival(item, cast, i - 1) : 0;
        const finish = lineCast
          ? 0.46
          : cast.hits.length
            ? Math.max(0.01, arrival(item, cast, i))
            : 0.42;
        if (lineCast) {
          const factor = item.reach / (hypot(p.x, p.y) || item.reach);
          end.x = p.x * factor;
          end.y = p.y * factor - 53;
        }
        projectile(ctx, item, start, end, (u - begin) / (finish - begin), i);
      });
    }
    cast.hits.forEach((p, i) => {
      const when = arrival(item, cast, i);
      contact(ctx, item, p, (u - when) / (1 - when), seed + i, side);
    });
  }
  relic(ctx, item, cast, t, u);
  ctx.restore();
}
