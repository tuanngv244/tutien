import type { CharacterSnapshot } from "../../../packages/protocol";
import { standingRobe } from "./wardrobe";
import data from "../../../content/gallery.json";
import sigils from "../../../art/generated/gallery/rivercraft.png";
import cosmos from "../../../art/generated/gallery/ascendants.png";
import robes from "../../../art/generated/gallery/vestments.png";
import armory from "../../../art/generated/gallery/reliquary.png";
import charms from "../../../art/generated/gallery/wonders.png";
export const { catalog, realms, gates } = data;
export function rank(p: { realm: number; layer: number }) {
  return (
    realms[p.realm] +
    (p.realm < realms.length - 1
      ? " · " + ["Sơ", "Trung", "Hậu"][p.layer] + " kỳ"
      : "")
  );
}
export type Entry = (typeof catalog)[number];
export const entries = new Map(catalog.map((x) => [x.id, x]));
// Match SelectTargets and Cast. Base damage excludes situational bonuses,
// the second-target penalty and mitigation applied by the server.
const targeting: Record<string, string> = {
  fist: "Áp sát một địch",
  shot: "Bắn một địch",
  twin: "Hai hướng độc lập",
  chain: "Nảy sang địch gần nhất trong 180",
  line: "Xuyên hàng, rộng 45 mỗi bên",
  fan: "Quét góc 90°",
  field: "Bán kính 125 quanh địch đầu tiên",
  self: "Đánh quanh người thi triển",
  nova: "Tỏa tròn từ người thi triển",
};
export function castFacts(item: Entry, s: CharacterSnapshot) {
  const head = entries.get(s.practice.gear[8])?.effect;
  const power =
    item.damage +
    s.stats.skill +
    Math.floor((s.practice.mastery[item.id] ?? 0) / 10);
  const cost =
    item.mana +
    " nội năng" +
    (item.pattern === "fan" && head === "hood"
      ? " (hoàn " + Math.min(5, item.mana) + ")"
      : "");
  let effect = item.summary;
  if (head === "ember" && item.effect === "blood")
    effect = "Đổi 3 máu lấy 14 sát thương";
  if (head === "sprout" && item.effect === "heal")
    effect = "Hồi máu +" + (item.heal + 6);
  if (head === "antler" && item.effect === "siphon")
    effect = "Hút 9 máu mỗi mục tiêu";
  if (head === "tide" && item.pattern === "field" && item.effect === "slow")
    effect = "Giảm nửa tốc chạy trong 3 giây";
  if (head === "throne" && item.pattern === "nova") effect += " · Nhận 12 giáp";
  const count =
    item.limit === 1 ? "1 mục tiêu" : "Tối đa " + item.limit + " mục tiêu";
  return [
    power + " sát thương cơ bản · Tầm " + item.reach,
    cost + " · " + effect,
    count + " · " + targeting[item.pattern],
    item.condition,
  ];
}
const sources: Record<string, string> = {
  sigils,
  cosmos,
  robes,
  armory,
  charms,
};
const sheets = new Map<string, HTMLImageElement>();
export function prepareItem(item: Entry) {
  return sheet(item.sheet).decode();
}
function sheet(name: string) {
  if (!sheets.has(name)) {
    const img = new Image();
    img.src = sources[name];
    sheets.set(name, img);
  }
  return sheets.get(name)!;
}
export function icon(item: Entry) {
  const n = item.sheet === "cosmos" ? 6 : 8,
    rows = item.sheet === "robes" ? 4 : n;
  return (
    '<i aria-hidden="true" class="specimen" style="background-image:url(' +
    sources[item.sheet] +
    ");background-size:" +
    n * 100 +
    "% " +
    rows * 100 +
    "%;background-position:" +
    (100 * (item.cell % n)) / (n - 1) +
    "% " +
    (100 * Math.floor(item.cell / n)) / (rows - 1) +
    '%"></i>'
  );
}
export function drawCell(
  ctx: CanvasRenderingContext2D,
  item: Entry,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const img = sheet(item.sheet);
  if (!img.naturalWidth) return;
  const n = item.sheet === "cosmos" ? 6 : 8,
    width = img.naturalWidth / n,
    height = img.naturalHeight / (item.sheet === "robes" ? 4 : n);
  ctx.drawImage(
    img,
    (item.cell % n) * width + 2,
    Math.floor(item.cell / n) * height + 2,
    width - 4,
    height - 4,
    x,
    y,
    w,
    h,
  );
}

const inks: Record<string, string> = {
  bind: "#7fe295",
  pull: "#ed963b",
  push: "#74ddee",
  harvest: "#f2cf5d",
  renew: "#b8ffe3",
  revenge: "#ff5858",
  finish: "#eaaa62",
  pierce: "#c7f6ff",
  purify: "#d3ee81",
  recall: "#ffc694",
  rupture: "#ff747e",
  drain: "#cc87eb",
  break: "#ff983b",
  slow: "#76d7ff",
  link: "#ff537f",
  ward: "#ffd871",
  heal: "#7fffa6",
  shield: "#87e9df",
  haste: "#bce668",
  aim: "#ffdd72",
  veil: "#a695ff",
  cleanse: "#d3ffd9",
  hex: "#cb79ff",
  silence: "#7987ff",
  siphon: "#eb4d92",
  reap: "#67fff1",
  blood: "#ff4d2a",
  cash: "#ffb742",
};
export const ink = (item: Entry) => inks[item.effect] ?? "#f7cb79";
// Composite the selected materials on the existing animation frame. Preserve its
// face, silhouette, gait, feet and pose. Transparent trim sits behind the body.
const accessories = new Map<string, HTMLCanvasElement>();
export function trim(item: Entry) {
  const saved = accessories.get(item.id);
  if (saved) return saved;
  const image = sheet(item.sheet);
  if (!image.complete || !image.naturalWidth) return;
  const c = document.createElement("canvas");
  c.width = c.height = 152;
  const ctx = c.getContext("2d")!;
  drawCell(ctx, item, 0, 0, 152, 152);
  if (item.sheet !== "robes") {
    const map = ctx.getImageData(0, 0, 152, 152),
      pixels = map.data;
    for (let i = 0; i < pixels.length; i += 4)
      pixels[i + 3] = Math.min(
        pixels[i + 3],
        Math.max(0, Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) - 13) * 5,
      );
    ctx.putImageData(map, 0, 0);
  }
  if (item.slot === "art") {
    const feather = ctx.createRadialGradient(76, 76, 45, 76, 76, 76);
    feather.addColorStop(0, "black");
    feather.addColorStop(1, "transparent");
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = feather;
    ctx.fillRect(0, 0, 152, 152);
  }
  if (item.sheet === "robes" || item.slot === "armor") {
    const mask = ctx.createLinearGradient(0, 0, 0, 152);
    mask.addColorStop(0, "transparent");
    mask.addColorStop(0.17, "black");
    mask.addColorStop(0.83, "black");
    mask.addColorStop(1, "transparent");
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 152, 152);
  }
  accessories.set(item.id, c);
  return c;
}
export function wear(
  ctx: CanvasRenderingContext2D,
  gear: string[],
  left: boolean,
  travel: boolean,
  low: boolean,
  standing = false,
  origin?: import("../../../packages/protocol").OriginId,
  body?: "male" | "female",
  held = false,
) {
  const [weapon, hat, coat, wings, robe] = gear
    .slice(7)
    .map((id) => entries.get(id));
  if (!(weapon || hat || coat || wings || robe)) return true;

  ctx.save();
  ctx.scale(2, 2);
  ctx.translate(ctx.canvas.width / 4, 124);
  ctx.scale(left ? -1 : 1, 1);
  const dress = robe ? undefined : coat;
  if (robe && standing) {
    if (!standingRobe(ctx, robe, origin, body)) {
      ctx.restore();
      return false;
    }
  }
  if (![weapon, hat, dress, wings].every((x) => !x || trim(x))) {
    ctx.restore();
    return false;
  }
  if (dress && !low) {
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.beginPath();
    ctx.moveTo(-18, -72);
    ctx.lineTo(18, -72);
    ctx.lineTo(24, -50);
    ctx.lineTo(13, -41);
    ctx.lineTo(26, -9);
    ctx.lineTo(-22, -9);
    ctx.lineTo(-13, -44);
    ctx.lineTo(-24, -54);
    ctx.closePath();
    ctx.clip();
    ctx.globalAlpha = 0.75;
    ctx.drawImage(trim(dress)!, -31, -75, 62, 70);
    ctx.restore();
  }
  ctx.globalCompositeOperation = "destination-over";
  if (wings) ctx.drawImage(trim(wings)!, -65, -102, 130, 92);
  if (weapon && !held) {
    ctx.save();
    ctx.translate(-13, -47);
    ctx.rotate(-1.67);
    ctx.drawImage(trim(weapon)!, -33, -37, 66, 74);
    ctx.restore();
  }
  ctx.globalCompositeOperation = "source-over";
  if (hat && !low) ctx.drawImage(trim(hat)!, travel ? -7 : -13, -101, 25, 17);
  ctx.restore();
  return true;
}
