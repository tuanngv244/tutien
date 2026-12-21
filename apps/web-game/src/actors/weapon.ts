import { trim, type Entry } from "../collection";
export type Weapon = "arrow" | "blade" | "staff" | "hammer";
export interface Grip {
  kind: Weapon;
  phase: number;
  left: boolean;
  item?: Entry;
}

export function weaponKind(item?: Entry): Weapon | undefined {
  if (!item) return;
  if (item.slot === "relic") return;
  if (item.motion === "arrow") return "arrow";
  if (/Kiếm|Đao|Liềm/.test(item.name) || item.motion === "cut") return "blade";
  if (/Búa|Cuốc/.test(item.name) || item.motion === "hammer") return "hammer";
  if (/Trượng|Đinh Ba/.test(item.name) || item.motion === "pole")
    return "staff";
  if (item.slot === "weapon") return "staff";
}

export const release = 0.31;
export function gripAt(
  kind: Weapon | undefined,
  t: number,
  left = false,
  item?: Entry,
): Grip | undefined {
  if (!kind || !(t >= 0 && t < 0.87)) return;
  return {
    kind,
    item: item?.slot === "weapon" ? item : undefined,
    left,
    phase: t < 0.13 ? 0 : t < release ? 1 : t < 0.68 ? 2 : 0,
  };
}

// Shared by the codex and the scene. Use the front knuckles of the current
// combat frame, in source pixels before mirroring, as the weapon socket.
export function drawGrip(
  ctx: CanvasRenderingContext2D,
  grip: Grip,
  cell: {
    id: string;
    pivot: number;
    floor: number;
    height: number;
    crop: { x: number; y: number; w: number; h: number };
  },
) {
  if (
    cell.id.startsWith("arms") ||
    (grip.kind === "arrow" && grip.item?.id !== "relic44")
  )
    return;
  const { phase, kind } = grip;
  const { x, y, w, h } = cell.crop;
  const ratio = 101 / cell.height;
  const reach = (x + w * [0.79, 0.34, 0.95][phase] - cell.pivot) * ratio;
  const lift = (y + h * [0.38, 0.27, 0.255][phase] - cell.floor) * ratio;
  drawHeldWeapon(ctx, grip, reach, lift);
}

// Seated riders have their own hand anchor, but use the same weapon art.
export function drawHeldWeapon(
  ctx: CanvasRenderingContext2D,
  grip: Grip,
  reach: number,
  lift: number,
) {
  const { phase, kind } = grip;
  ctx.save();
  ctx.translate(reach, lift);
  if (grip.item) {
    const id = grip.item.id;
    const sprite = trim(grip.item);
    // Blades are painted hilt-up. Polearms have their butt at bottom left.
    // The three projectiles leave the hand at release and return on recovery.
    if (
      sprite &&
      !(phase === 2 && ["relic60", "relic108", "relic109"].includes(id))
    ) {
      const blade = kind === "blade" && id !== "relic91";
      const instrument = [
        "relic28",
        "relic76",
        "relic77",
        "relic93",
        "relic60",
        "relic108",
      ].includes(id);
      const crossbow = id === "relic44";
      const size = instrument
        ? 38
        : crossbow
          ? 46
          : phase === 2
            ? Math.min(58, (102 - reach) * 0.94)
            : 54;
      const angle = instrument
        ? [-0.25, -0.67, 0.23][phase]
        : crossbow
          ? [0.44, 0.32, 0.77][phase]
          : [-0.56, -2.58, -0.13][phase] +
            (blade ? -Math.PI * 0.72 : Math.PI * 0.25);
      const pivot = instrument
        ? [0.48, 0.67]
        : crossbow
          ? [0.37, 0.69]
          : blade
            ? [0.74, 0.23]
            : [0.27, 0.75];
      ctx.rotate(angle);
      ctx.drawImage(sprite, -size * pivot[0], -size * pivot[1], size, size);
    }
    ctx.restore();
    return;
  }
  ctx.rotate([-0.97, -2.23, -0.22][phase]);
  const length = phase === 2 ? Math.max(24, Math.min(47, 103 - reach)) : 43;
  const line = (a: number, b: number, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a, 0);
    ctx.lineTo(b, 0);
    ctx.stroke();
  };
  const steel = ctx.createLinearGradient(0, -4, 0, 4);
  ["#514637", "#fff8cb", "#94bdc4", "#34424b"].forEach((c, i) =>
    steel.addColorStop(i / 3, c),
  );
  line(kind === "staff" ? -26 : -9, -2, 3.7, "#392518");
  line(kind === "staff" ? -25 : -9, -2, 1.4, "#ce9045");
  line(2, length, 4, "#35251d");
  line(2, length, 2, "#af7737");
  ctx.fillStyle = "#e6b55f";
  ctx.fillRect(4, -6, 2.6, 12);
  if (kind === "hammer") {
    ctx.fillStyle = steel;
    ctx.fillRect(length - 9, -10, 11, 20);
    ctx.fillStyle = "#b58a41";
    ctx.fillRect(length - 8, -3, 9, 6);
  } else {
    const base = kind === "blade" ? 6 : length - 12;
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.moveTo(base, -3);
    ctx.lineTo(length - 4, -2);
    ctx.lineTo(length + 2, 0);
    ctx.lineTo(length - 4, 2);
    ctx.lineTo(base, 3);
    ctx.fill();
    line(base, length, 1, "#fffbea");
  }
  ctx.restore();
}

type XY = { x: number; y: number };
export function arrowFlight(
  t: number,
  from: XY,
  goal: XY,
  side: number,
  stroke: (p: XY, q: XY, w: number, color: number, opacity?: number) => void,
  socket = 39,
) {
  if (t <= 0 || t > 0.48) return;
  const dx = goal.x - from.x,
    dy = goal.y - from.y;
  const u = Math.min(t / 0.42, 1),
    arc = Math.sin(Math.PI * u);
  const start = Math.min(socket, Math.abs(dx) * 0.65) * side;
  const x = from.x + start + (dx - start) * u;
  const y = from.y - 73 + (dy + 20) * u - arc * 14;
  const a = Math.atan2(dy + 20 - Math.cos(Math.PI * u) * 44, dx - start);
  const point = (d: number, w = 0) => ({
    x: x + d * Math.cos(a) - w * Math.sin(a),
    y: y + d * Math.sin(a) + w * Math.cos(a),
  });
  stroke(point(-57), point(-11), 5, 0xffcd72, 0.32);
  stroke(point(-38), point(0), 3, 0x482616);
  stroke(point(-38), point(0), 1.4, 0xffedb0);
  for (const sign of [-1, 1]) {
    stroke(point(-29), point(-39, sign * 4), 2.3, 0xdb6b39);
    stroke(point(-8, sign * 3), point(1), 2, 0xfffbee);
  }
}
