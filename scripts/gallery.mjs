import { arts, treasures, armaments } from "./battle-arts.mjs";
import { stories, provenance } from "./inscriptions.mjs";
import { readFileSync, writeFileSync } from "node:fs";
const realms = [
  "Phàm nhân",
  "Luyện Khí",
  "Trúc Cơ",
  "Kim Đan",
  "Nguyên Anh",
  "Hóa Thần",
];

const costumes =
  "Nâu Bến Lê|Lá Non|Tro Bếp|Vải Mộc|Mận Chín|Chàm Khuya|Nắng Rơm|Rêu Đá|Lam Khói|Sương Mai|Đường Xa|Mặc Vân|Thiên Thanh|Đào Phai|Tử Đằng|Hổ Phách|Ngân Giáp|Thủy Nguyệt|Xích Kỵ|Tử Hà|Vân Trúc|Đan Sa|Kim Sa|Lạc Tuyết|Nhật Miện|Huyền Kim|Dạ Tinh|Khổng Tước|Băng Tâm|Phượng Vũ|Cửu Tiêu|Thái Hư".split(
    "|",
  );
const catalog = [];
const forged = new Set(
  JSON.parse(readFileSync("content/craft.json", "utf8")).recipes.map(
    (r) => r.id,
  ),
);
// The first two practice relics remain available for the introductory combos.
function equipmentCost(i, tier) {
  if (i < 2 || i >= 120 || forged.has("relic" + i)) return {};
  const n = i % 24;
  return {
    currency: tier >= 2 ? "stone" : "copper",
    price: [
      8 + n,
      120 + 15 * n,
      500 + 10 * n,
      800 + 15 * n,
      1200 + 50 * n + Math.max(0, n - 15) ** 3 * 50,
    ][tier],
  };
}

const patterns = {
  fist: ["Cận thân", 148, 1],
  shot: ["Đơn mục tiêu", 428, 1],
  line: ["Xuyên hàng", 364, 4],
  fan: ["Hình quạt", 238, 4],
  chain: ["Liên hoàn", 296, 3],
  twin: ["Song kích", 338, 2],
  field: ["Trận địa", 312, 4],
  nova: ["Tỏa tròn", 208, 5],
  self: ["Hộ thân", 115, 3],
};
const effects = {
  bind: "Trói chân 1,2 giây",
  pull: "Kéo địch lại gần tối đa 74",
  push: "Đẩy địch lùi tối đa 96",
  harvest: "Tạo 5 giáp mỗi địch, giữ 4 giây",
  renew: "Hồi ngay sở trường xuất thân",
  revenge: "Mỗi 4 máu bản thân đã mất, thêm 1 sát thương, tối đa 50",
  finish: "Thêm 20% máu địch đã mất, tối đa 22",
  pierce: "Xuyên mũ, áo hoặc thêm 9 sát thương lên thú",
  purify: "Xóa bất lợi và hồi 8 máu mỗi loại",
  recall: "Hồi 25 máu nếu vừa bị thương, nếu không nhận 10 giáp",
  rupture: "Phá khắc ấn, thêm 26 sát thương",
  drain: "Trúng địch, hồi 8 nội năng và trì hoãn địch 1 giây",
  break: "Phá đỡ hoặc ngắt đòn thú",
  slow: "Giảm nửa tốc chạy trong 2 giây",
  link: "Khắc ấn 4 giây, đòn kế +12",
  ward: "Chặn một đòn trong 1,8 giây",
  heal: "Hồi máu",
  shield: "Tạo giáp 4 giây",
  haste: "Chạy nhanh hơn 35% trong 3 giây",
  aim: "Đòn kế trong 4 giây +20",
  veil: "Lập tức hồi né",
  cleanse: "Xóa trói, chậm, suy yếu và dấu ấn",
  hex: "Giảm ⅓ lực đánh địch trong 3 giây",
  silence: "Khóa chiêu hoặc ghìm thú 1,5 giây",
  siphon: "Hút 6 máu mỗi mục tiêu",
  reap: "Hồi 3 nội năng mỗi mục tiêu",
  blood: "Đổi 8 máu lấy 14 sát thương",
  cash: "Kết liễu hoàn nội năng của chiêu",
};
const conditions = {
  first: "địch đầy máu",
  last: "địch còn ≤35% máu",
  low: "bản thân còn ≤40% máu",
  fresh: "bản thân đầy máu",
  counter: "vừa bị thương trong 2 giây",
  near: "cách địch ≤130",
  far: "cách địch ≥220",
  duel: "đấu người",
  wild: "săn thú",
  timing: "địch vận chiêu hoặc thủ",
  elite: "gặp tinh anh hoặc đại yêu",
  pack: "trúng nhiều địch",
  single: "chỉ có một địch trong thế đánh",
  step: "né đang hồi",
};
const passives = {
  straw: "Gặp yêu thú, giảm thêm 3 sát thương.",
  patch: "Khi còn 40% máu trở xuống, giảm thêm 5 sát thương.",
  sprout: "Khi dùng chiêu hồi máu, nhận thêm 6 máu.",
  reed: "Khi đỡ đòn, nhận thêm 6 giáp trong 4 giây.",
  miner: "Thêm 7 sát thương chiêu lên tinh anh và đại yêu.",
  quartz: "Miễn khắc ấn.",
  ember: "Chiêu đổi máu chỉ tốn 3 máu.",
  scale: "Hứng đòn từ người chơi, giảm thêm 4 sát thương.",
  antler: "Hút thêm 3 máu mỗi mục tiêu khi dùng thuật hút máu.",
  linen: "Khi áp tiêu, giảm thêm 5 sát thương.",
  hood: "Chiêu hình quạt hoàn 5 nội năng.",
  shroud: "Sau khi né, miễn làm chậm lúc né đang hồi.",
  tide: "Trận địa kéo dài hiệu ứng chậm thêm 1 giây.",
  oil: "Chịu đòn khi đầy máu, giảm thêm 9 sát thương.",
  throne: "Chiêu tỏa tròn được thêm 12 giáp trong 4 giây.",
  cloud: "Mỗi lần né, xóa suy yếu.",
  field: "Chạy nhanh thêm 15% khi áp tiêu.",
  reedWing: "Lướt xa thêm 30% khi né.",
  crystal: "Khi có giáp, chạy nhanh thêm 20%.",
  sun: "Dưới 30% máu, chạy nhanh thêm 35%.",
  crane: "Đầy máu, chạy nhanh thêm 18%.",
  night: "Sau khi chịu đòn, chạy nhanh thêm 25% trong 2 giây.",
  fin: "Giảm một nửa tác dụng làm chậm.",
};
function record(kind, i, line, lore, tier, slot, sheet, cell, seal) {
  const passive = ["armor", "head", "wings"].includes(slot);
  const [type, effect, ...rest] = line.split(" ");
  if (passive && type !== slot) throw Error(line);
  const pattern = passive ? "passive" : type,
    trigger = passive ? "" : rest.shift(),
    motion = rest.shift(),
    artCost = kind === "art" ? Number(rest.shift()) : undefined,
    name = rest.join(" ");
  const [style, reach, limit] = passive
    ? [{ armor: "Áo", head: "Mũ", wings: "Cánh" }[slot], 0, 0]
    : patterns[pattern];
  const power = passive ? 2 + tier : 24 + tier * 5;
  const heal = effect === "heal" ? 14 + 3 * tier : 0,
    ward = effect === "ward";
  const protection = [
    "ward",
    "shield",
    "heal",
    "cleanse",
    "veil",
    "aim",
    "haste",
    "recall",
    "harvest",
    "purify",
    "renew",
  ].includes(effect);
  const damage = passive
    ? 0
    : Math.round(power * (limit === 1 ? 1 : 0.84) * (protection ? 0.68 : 1)) +
      tier * (limit === 1 ? 3 : 2);
  const cooldown = passive
    ? 0
    : (slot === "weapon" ? 24 : 36) +
      limit * 4 +
      (protection ? 36 : effect === "cash" ? 20 : 0);
  // Arts have individual costs. Relics use reach, target count and utility.
  const mana =
    artCost !== undefined
      ? artCost
      : passive
        ? 0
        : {
            fist: 9,
            shot: 17,
            fan: 14,
            line: 16,
            chain: 21,
            twin: 15,
            nova: 18,
            field: 20,
            self: 11,
          }[pattern] +
          tier * 6 +
          limit * 2 +
          (protection ? 7 : 0) +
          (effect === "blood" ? -6 : effect === "rupture" ? 4 : 0);
  const summary = passive
    ? (slot === "wings"
        ? "Tốc chạy +" + power * 2.5 + "%. "
        : "Giảm " + power + " sát thương mỗi đòn. ") + passives[effect]
    : effects[effect] +
      (heal
        ? " +" + heal
        : effect === "shield"
          ? " (+" + (12 + tier * 2) + ")"
          : "");
  if (passive ? !passives[effect] : !conditions[trigger] || !effects[effect])
    throw Error(line);
  catalog.push({
    id: kind + i,
    ...(kind === "relic" ? equipmentCost(i, tier) : {}),
    name,
    lore,
    summary,
    style,
    pattern,
    trigger,
    motion,
    effect,
    reach,
    limit,
    condition: passive ? "" : "+30% sát thương khi " + conditions[trigger],
    tier,
    slot,
    sheet,
    cell,
    seal,
    bosses: Math.max(0, tier - 2) + (kind === "art" && i % 16 === 15 ? 1 : 0),
    power,
    damage,
    heal,
    ward,
    cooldown,
    mana,
    requirement:
      kind === "art"
        ? i < 6
          ? 0
          : tier * 8 + Math.floor((i % 16) / 2)
        : i < 8
          ? 0
          : Math.floor(i / 3),
  });
}
const lines = (table) => table.trim().split("\n");
lines(arts).forEach((line, i) =>
  record(
    "art",
    i,
    line,
    stories[i],
    Math.min(5, Math.floor(i / 16)),
    "art",
    i < 64 ? "sigils" : "cosmos",
    i < 64 ? i : i - 64,
    i >= 96,
  ),
);
const wonders = lines(treasures),
  gear = lines(armaments);
for (let i = 0; i < 123; i++) {
  const n = i % 16,
    cell = Math.floor(i / 16) * 8 + (n % 8);
  const slot =
    n < 8 || n === 15
      ? "relic"
      : n === 8
        ? "head"
        : n === 9
          ? "armor"
          : n === 14
            ? "wings"
            : "weapon";
  record(
    "relic",
    i,
    (n < 8 ? wonders : gear)[cell],
    provenance[i] + ".",
    Math.floor(i / 24),
    slot,
    n < 8 ? "charms" : "armory",
    cell,
    i >= 120,
  );
}
costumes.forEach((name, i) => {
  const tier = i < 12 ? 0 : i < 24 ? 1 : 2;
  catalog.push({
    id: "robe" + i,
    name,
    slot: "robe",
    tier,
    sheet: "robes",
    cell: i,
    seal: false,
    lore: [
      "Vải nhẹ, nhuộm bằng rễ và lá ở bờ Khê.",
      "Lụa dệt hai lớp từ ngoại viện Vân Trúc.",
      "Gấm thêu chỉ kim tuyến, chỉ mở khung dệt vào tiết sương giáng.",
    ][tier],
    summary: i % 2 ? "Nữ" : "Nam",
    style: "",
    condition: "",
    pattern: "",
    trigger: "",
    motion: "",
    effect: "",
    reach: 0,
    limit: 0,
    power: 0,
    damage: 0,
    heal: 0,
    ward: false,
    cooldown: 0,
    mana: 0,
    requirement: 0,
    bosses: 0,
    currency: tier === 2 ? "stone" : "copper",
    price: [8, 60, 300][tier] + ((i >> 1) % 6) * [3, 20, 120][tier],
    body: i % 2 ? "female" : "male",
  });
});
if (
  stories.length !== 100 ||
  provenance.length !== 123 ||
  catalog.length !== 255 ||
  new Set(catalog.map((x) => x.name)).size !== 255
)
  throw Error("Missing or duplicate entry");
writeFileSync(
  "content/gallery.json",
  JSON.stringify(
    {
      realms,
      catalog,
      gates: [
        { jobs: 3, bosses: 0 },
        { jobs: 10, bosses: 0 },
        { jobs: 19, bosses: 1 },
        { jobs: 29, bosses: 2 },
        { jobs: 40, bosses: 3 },
      ],
    },
    null,
    2,
  ) + "\n",
);
