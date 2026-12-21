import type { Point } from "../../../../packages/protocol";

// Local space: x across the shoulders, y forward, z up. One unit = one
// horizontal world pixel. The ground plane is foreshortened by the camera.
export const depthScale = 0.62;
const heightScale = Math.sqrt(1 - depthScale ** 2);
export type Joint = Point & { z: number };
export const joint = (x: number, y: number, z: number): Joint => ({ x, y, z });
export const mix = (a: number, b: number, f: number) => a + (b - a) * f;
export function between(a: Joint, b: Joint, f: number): Joint {
  return joint(mix(a.x, b.x, f), mix(a.y, b.y, f), mix(a.z, b.z, f));
}
export function offset(a: Joint, x: number, y: number, z: number) {
  return joint(a.x + x, a.y + y, a.z + z);
}
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const cycle = 2 * Math.PI;
export function project(p: Joint, angle: number) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return {
    x: p.x * c + p.y * s,
    y: (p.y * c - p.x * s) * depthScale - p.z * heightScale,
  };
}
export function bearing(delta: Point) {
  return Math.atan2(delta.x, delta.y / depthScale);
}
// Two equal bones. Bend along the pole projected onto the plane perpendicular
// to the limb. Knee poles point forward, elbow poles back and out.
function hinge(a: Joint, b: Joint, pole: Joint, length: number) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z;
  const sq = dx * dx + dy * dy + dz * dz;
  const dot = (dx * pole.x + dy * pole.y + dz * pole.z) / Math.max(0.001, sq);
  const x = pole.x - dx * dot,
    y = pole.y - dy * dot,
    z = pole.z - dz * dot;
  const scale =
    Math.sqrt(Math.max(0, length * length - sq * 0.25)) /
    Math.max(0.001, Math.hypot(x, y, z));
  return offset(between(a, b, 0.5), x * scale, y * scale, z * scale);
}

export type Action =
  "gather" | "inspect" | "offer" | "greet" | "listen" | "speak" | "work";
const durations = {
  gather: 950,
  inspect: 1120,
  offer: 920,
  greet: 1300,
  listen: 1600,
  speak: 2200,
  work: 2600,
};
export type Body =
  | "male"
  | "female"
  | "herbs"
  | "tracks"
  | "logistics"
  | "courtyard"
  | "herbalist"
  | "grocer"
  | "weaver"
  | "fisher"
  | "courier"
  | "porter"
  | "villager";
export interface Limb {
  side: number;
  hip: Joint;
  knee: Joint;
  ankle: Joint;
  toe: Joint;
  shoulder: Joint;
  elbow: Joint;
  hand: Joint;
}
export interface Pose {
  phase: number;
  travelling: boolean;
  left: boolean;
  rear: boolean;
  action?: Action;
  progress: number;
  power: number;
  angle: number;
  headAngle: number;
  head: Joint;
  neck: Joint;
  hips: Joint;
  chest: Joint;
  limbs: Limb[];
  flutter: number;
  blink: boolean;
  talking: boolean;
  tilt: number;
}

// Contact portion has exactly unit negative slope w.r.t. travelled distance.
// Swing uses a Hermite return with matching velocity at toe-off and landing.
function step(t: number, stride: number, stance: number) {
  const distance = stride * stance;
  if (t < stance)
    return { forward: distance / 2 - stride * t, lift: 0, roll: 0 };
  const f = (t - stance) / (1 - stance);
  const arc = Math.sin(Math.PI * f);
  return {
    forward: stride * (smooth(f) - f * (1 - stance) - stance / 2),
    lift: arc * arc * (1.24 - 0.52 * f),
    roll: arc * Math.cos(f * Math.PI),
  };
}

export class Motion {
  angle: number;
  private left: boolean;
  private targetAngle: number;
  private phase = 0;
  private weight = 0;
  private running = 0;
  private time: number;
  private action?: Action;
  private elapsed = 0;
  private acting = 0;
  private releasing = false;
  private activeSide = -1;
  private travelling = false;
  private stationaryMs = 0;
  constructor(angle = 0, offsetSeconds = 0) {
    this.targetAngle = this.angle = angle;
    this.left = Math.sin(angle) < 0;
    this.time = offsetSeconds;
  }
  face(delta: Point) {
    if (Math.hypot(delta.x, delta.y) > 1) this.look(delta);
  }
  private look(delta: Point) {
    this.targetAngle = bearing(delta);
    // Keep the last profile on a vertical path, including joystick noise.
    if (Math.abs(delta.x) > Math.abs(delta.y) * 0.15) this.left = delta.x < 0;
  }
  play(action: Action, delta?: Point) {
    this.action = action;
    this.elapsed = 0;
    this.acting = 0;
    this.releasing = false;
    if (delta) this.face(delta);
    this.activeSide = Math.sin(this.targetAngle) >= 0 ? -1 : 1;
  }
  stopTalking() {
    if (this.action === "listen" || this.action === "speak")
      this.releasing = true;
  }
  resetTravel() {
    this.weight = 0;
    this.running = 0;
    this.stationaryMs = 0;
    this.travelling = false;
    this.phase = 0;
  }
  advance(ms: number, delta: Point, reduced = false): Pose {
    const dt = Math.min(ms, 100) / 1000;
    this.time += dt;
    this.elapsed += ms;
    const distance = Math.hypot(delta.x, delta.y / depthScale);
    const moving = distance > 0.01;
    this.stationaryMs = moving ? 0 : this.stationaryMs + ms;
    if (moving) {
      if (!this.travelling && this.weight < 0.04) this.phase = 0.1;
      // Don't turn away from an interaction during the last buffered movement.
      if (!this.action || this.elapsed > 210) {
        // A slow walk at 120 Hz can travel less than one pixel per frame.
        this.look(delta);
        this.releasing = true;
      }
      const speed = Math.hypot(delta.x, delta.y) / Math.max(0.001, dt);
      this.running = mix(
        this.running,
        smooth((speed - 100) / 85),
        1 - Math.exp(-dt * 22),
      );
    }
    this.travelling = moving;
    // A single frame between network samples shouldn't pull a planted
    // foot back to neutral. Freeze the stride until movement resumes.
    if (moving || this.stationaryMs > 34)
      this.weight = mix(
        this.weight,
        moving ? 1 : 0,
        1 - Math.exp(-dt * (moving ? 26 : 22)),
      );
    if (this.weight < 0.002) this.weight = 0;
    const run = this.running;
    const stride = mix(82, 135, run);
    const stance = mix(0.55, 0.32, run);
    if (moving) this.phase = (this.phase + distance / stride) % 1;
    const diff = this.targetAngle - this.angle;
    const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.angle += Math.sign(turn) * Math.min(Math.abs(turn), dt * 16);
    const w = this.weight;
    const a = this.action;
    const f = a ? this.elapsed / durations[a] : 1;
    const continuous = a === "speak" || a === "listen";
    if (!continuous && f >= 1) this.releasing = true;
    const progress = continuous ? f % 1 : f;
    const envelope = smooth(f * 5) * (continuous ? 1 : smooth((1 - f) * 4));
    this.acting = mix(
      this.acting,
      a && !this.releasing ? envelope : 0,
      1 - Math.exp(-dt * 24),
    );
    if (this.releasing && this.acting < 0.01) this.action = undefined;
    const power = this.acting * (1 - w);
    const beat = Math.sin(progress * Math.PI);
    const ambient = reduced ? 0 : 1;
    const bend =
      power *
      (a === "gather"
        ? 1
        : a === "inspect"
          ? 0.79 + 0.12 * beat
          : a === "work"
            ? 0.32 * ambient
            : 0);
    const offer =
      power *
      (a === "offer"
        ? 1
        : a === "speak"
          ? 0.72 * beat
          : a === "work"
            ? 0.56
            : 0.0);
    const greet = a === "greet" ? power : 0;
    const nod =
      (a === "listen"
        ? Math.pow(beat, 6)
        : a === "speak"
          ? 0.45 * beat
          : greet) * power;
    const swing = Math.cos((this.phase - stance / 2 + 0.25) * cycle);
    const bounce = -Math.cos((this.phase - stance / 2) * cycle * 2);
    const breathe = Math.sin(this.time * 2.3) * ambient * (1 - w);
    const hipHeight =
      57 + w * (-5 + run * 0.5 + bounce * (1.45 + run * 1.6)) - 31 * bend;
    const hips = joint(w * swing * 1.45 + 0.65 * breathe, -7 * bend, hipHeight);
    const lean = run * w * 7 + 18 * bend + greet * 4 + offer * 2;
    const chest = offset(
      hips,
      0.45 * breathe,
      lean,
      27 - 7 * bend + 0.7 * breathe,
    );
    const neck = offset(chest, 0, lean * 0.45, 13 - 4 * bend + 0.55 * breathe);
    const head = offset(
      neck,
      0,
      2 + nod * 2 + 4 * bend,
      11 - 3 * nod - 5 * bend,
    );
    const limbs: Limb[] = [];
    for (const side of [-1, 1]) {
      const foot = step(
        (this.phase + (side === 1 ? 0.5 : 0)) % 1,
        stride,
        stance,
      );
      const lift = foot.lift * w;
      const hip = offset(hips, side * 6, -side * swing * w * 2, 0);
      const ankle = joint(
        side * 6,
        mix(side * 2, foot.forward, w),
        5 + lift * mix(12, 23, run),
      );
      const toe = offset(ankle, side * 1.3, 10, -2 - foot.roll * w * 8);
      const knee = hinge(
        hip,
        ankle,
        joint(side * (0.1 + 0.32 * bend), 1, 0),
        27.5,
      );
      const shoulder = offset(
        chest,
        side * 11,
        side * swing * w * 4,
        5 + 0.65 * side * breathe - 3 * bend,
      );
      const active = side === this.activeSide;
      const reach = active ? offer : offer * 0.32;
      const hand = offset(
        shoulder,
        side * (3 + 0.7 * breathe - 6 * reach - 6 * bend + 2 * run * w),
        5 +
          w * (side * swing * 20 + run * 4) +
          reach * 24 +
          greet * (active ? 17 : 10) +
          bend * (active ? 10 + 5 * beat : 3),
        -38 +
          w * (6 + run * 7 + side * swing * 9) +
          reach * (24 + beat * 5) +
          greet * (active ? 39 : 19) +
          bend * (active ? 5 - 5 * beat : 15),
      );
      const reachLength = Math.hypot(
        hand.x - shoulder.x,
        hand.y - shoulder.y,
        hand.z - shoulder.z,
      );
      const palm =
        reachLength > 40.9 ? between(shoulder, hand, 40.9 / reachLength) : hand;
      const elbow = hinge(shoulder, palm, joint(side * 0.23, -1, -0.84), 20.5);
      limbs.push({ side, hip, knee, ankle, toe, shoulder, elbow, hand: palm });
    }
    return {
      phase: this.phase,
      travelling: moving || (this.stationaryMs <= 34 && w > 0),
      left: this.left,
      rear: Math.cos(this.targetAngle) < -0.55,
      action: a,
      progress,
      power,
      limbs,
      hips,
      chest,
      neck,
      head,
      angle: this.angle,
      headAngle:
        this.angle +
        Math.max(-0.45, Math.min(0.45, turn)) +
        0.115 * Math.sin(this.time * 1.14) * ambient * (1 - w),
      flutter: ambient * (w * (4 + run * 3 + swing * 3) + breathe),
      blink: !!ambient && this.time % 3.85 < 0.12,
      talking: a === "speak" && Math.sin(this.time * 19) > 0,
      tilt: nod * 0.18 + bend * 0.51 + run * w * 0.08,
    };
  }
}
