import type { OriginId } from "../../../../packages/protocol";
import { originBounds } from "../wardrobe";
import type { Pose } from "./motion";
import herbalistMale from "../../../../art/generated/motion/herbalist-male.png";
import herbalistFemale from "../../../../art/generated/motion/herbalist-female.png";
import caravanMale from "../../../../art/generated/motion/caravan-male.png";
import caravanFemale from "../../../../art/generated/motion/caravan-female.png";
import clanMale from "../../../../art/generated/motion/clan-male.png";
import clanFemale from "../../../../art/generated/motion/clan-female.png";
import hunterMale from "../../../../art/generated/motion/hunter-male.png";
import hunterFemale from "../../../../art/generated/motion/hunter-female.png";

export const heroSources = {
  herbalistMale,
  herbalistFemale,
  caravanMale,
  caravanFemale,
  clanMale,
  clanFemale,
  hunterMale,
  hunterFemale,
};
type HeroId = keyof typeof heroSources;
type Sex = "male" | "female";
const costumes = {
  ORG_HERBALIST_FAMILY: { male: "herbalistMale", female: "herbalistFemale" },
  ORG_CARAVAN_HAND: { male: "caravanMale", female: "caravanFemale" },
  ORG_FALLEN_CLAN: { male: "clanMale", female: "clanFemale" },
  ORG_REFUGEE_HUNTER: { male: "hunterMale", female: "hunterFemale" },
} as const satisfies Record<OriginId, Record<Sex, HeroId>>;

export function heroId(origin: OriginId, body: Sex) {
  return costumes[origin][body];
}

// Measured horizontal waist axes and sole baselines in source pixels.
// Anchor the pelvis, including when hair, a pack or a sleeve trails behind.
// Each row keeps one scale so kneeling never stretches a character upright.
type Six = [number, number, number, number, number, number];
function sheet(
  id: HeroId,
  height: number,
  front: Six,
  back: Six,
  tasks: Six,
  combat: Six,
  floors: [Six, Six, Six, Six],
) {
  const vertical =
    id === "clanFemale" ? [0, 244, 499, 763, 1024] : [0, 258, 510, 768, 1024];
  return [front, back, tasks, combat].map((row, r) => {
    const cuts =
      r < 2
        ? [0, 289, 527, 766, 1030, 1280, 1536]
        : r === 2
          ? [0, 250, 515, 765, 1012, 1280, 1536]
          : [0, 250, 487, 762, id === "caravanMale" ? 1017 : 991, 1269, 1536];
    return row.map((pivot, c) => ({
      id,
      r,
      c,
      pivot,
      floor: floors[r][c],
      height,
      crop: {
        x: cuts[c],
        y: vertical[r],
        w: cuts[c + 1] - cuts[c],
        h: vertical[r + 1] - vertical[r],
      },
    }));
  });
}
const poses = {
  herbalistMale: sheet(
    "herbalistMale",
    245,
    [143, 405, 660, 913, 1166, 1422],
    [143, 405, 658, 909, 1172, 1428],
    [137, 380, 633, 880, 1145, 1411],
    [130, 379, 620, 890, 1140, 1410],
    [
      [247, 247, 244, 245, 247, 244],
      [498, 503, 502, 499, 503, 497],
      [761, 761, 759, 761, 761, 761],
      [1016, 1015, 1015, 1016, 1016, 1015],
    ],
  ),
  herbalistFemale: sheet(
    "herbalistFemale",
    243,
    [163, 416, 659, 911, 1160, 1409],
    [169, 422, 666, 915, 1160, 1414],
    [136, 375, 620, 882, 1139, 1407],
    [138, 389, 638, 886, 1134, 1420],
    [
      [246, 249, 247, 246, 248, 246],
      [494, 500, 496, 494, 499, 495],
      [759, 759, 755, 753, 759, 758],
      [1014, 1014, 1009, 1011, 1009, 1011],
    ],
  ),
  caravanMale: sheet(
    "caravanMale",
    242,
    [136, 393, 640, 888, 1154, 1408],
    [142, 400, 648, 904, 1167, 1420],
    [132, 375, 621, 870, 1140, 1411],
    [124, 373, 616, 873, 1142, 1412],
    [
      [246, 247, 247, 247, 243, 247],
      [502, 500, 503, 503, 502, 500],
      [760, 760, 759, 754, 760, 760],
      [1015, 1014, 1014, 1014, 1012, 1014],
    ],
  ),
  caravanFemale: sheet(
    "caravanFemale",
    247,
    [156, 400, 637, 889, 1136, 1383],
    [155, 405, 652, 900, 1150, 1401],
    [139, 384, 627, 873, 1137, 1395],
    [125, 377, 611, 866, 1126, 1406],
    [
      [253, 249, 251, 251, 247, 249],
      [487, 499, 499, 492, 491, 500],
      [761, 760, 759, 756, 762, 763],
      [1012, 1011, 1011, 1010, 1010, 1001],
    ],
  ),
  clanMale: sheet(
    "clanMale",
    238,
    [161, 417, 673, 932, 1190, 1438],
    [153, 411, 665, 928, 1185, 1437],
    [134, 382, 631, 891, 1164, 1432],
    [129, 368, 628, 890, 1133, 1419],
    [
      [237, 242, 241, 238, 241, 238],
      [494, 497, 497, 486, 497, 495],
      [752, 752, 748, 748, 751, 752],
      [1012, 1009, 1005, 1011, 1007, 1009],
    ],
  ),
  clanFemale: sheet(
    "clanFemale",
    241,
    [174, 425, 668, 917, 1163, 1418],
    [179, 429, 669, 921, 1169, 1422],
    [149, 397, 638, 888, 1155, 1414],
    [136, 382, 614, 876, 1131, 1424],
    [
      [232, 233, 231, 230, 233, 231],
      [490, 487, 485, 488, 488, 484],
      [753, 752, 751, 744, 752, 751],
      [1004, 1004, 1003, 1001, 1000, 993],
    ],
  ),
  hunterMale: sheet(
    "hunterMale",
    245,
    [171, 433, 668, 921, 1166, 1403],
    [177, 441, 683, 935, 1178, 1415],
    [141, 379, 615, 864, 1129, 1394],
    [134, 391, 619, 869, 1112, 1398],
    [
      [249, 253, 250, 251, 254, 255],
      [496, 504, 504, 491, 507, 504],
      [761, 762, 762, 762, 762, 763],
      [1014, 1013, 1015, 1014, 1015, 1017],
    ],
  ),
  hunterFemale: sheet(
    "hunterFemale",
    246,
    [155, 415, 654, 917, 1167, 1416],
    [162, 421, 668, 929, 1180, 1420],
    [140, 373, 619, 878, 1152, 1415],
    [138, 379, 622, 895, 1127, 1407],
    [
      [243, 249, 248, 241, 247, 249],
      [493, 501, 501, 497, 502, 505],
      [764, 764, 763, 761, 764, 764],
      [1016, 1015, 1015, 1016, 1016, 1013],
    ],
  ),
};

function standing(origin: OriginId, body: Sex) {
  const crop = originBounds(origin, body);
  return {
    id: "heroes" as const,
    r: body === "male" ? 0 : 1,
    c: crop.col,
    crop,
    pivot: crop.x + crop.w / 2,
    floor: crop.y + 615,
    height: 603,
  };
}
const idle = new Map<HeroId, ReturnType<typeof standing>>();
for (const origin of Object.keys(costumes) as OriginId[])
  for (const body of ["male", "female"] as const)
    idle.set(heroId(origin, body), standing(origin, body));

export function heroFrame(
  id: HeroId,
  ready: boolean,
  p: Pose,
  stance?: number,
) {
  const still = idle.get(id)!;
  if (!ready) return still;
  const [front, back, tasks, combat] = poses[id];
  if (stance === 4 && p.travelling && !p.rear) return combat[5];
  if (stance !== undefined) return combat[stance] ?? still;
  if (p.travelling) return (p.rear ? back : front)[Math.floor(p.phase * 6)];
  if (p.action === "offer" && p.power > 0.3) return tasks[4];
  if (p.action === "gather" || p.action === "inspect") {
    if (p.hips.z < 31) return tasks[3];
    if (p.hips.z < 40) return tasks[2];
    if (p.hips.z < 50) return tasks[1];
    if (p.hips.z < 55) return tasks[0];
  }
  if (p.action === "listen" && p.tilt > 0.115) return tasks[5];
  return still;
}
