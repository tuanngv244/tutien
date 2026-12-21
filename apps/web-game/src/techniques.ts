import {
  castDuration,
  centered,
  arrival,
  stride,
  drawCast,
  movement,
  prepareLight,
  type Cast,
} from "./casting";
import { prepareLook } from "./actors/paint";
import { combatSound, castCue } from "./sound";
import {
  arrowFlight,
  gripAt,
  weaponKind,
  release,
  type Grip,
  type Weapon,
} from "./actors/weapon";
import Phaser from "phaser";
import { entries, prepareItem, type Entry } from "./collection";
import type {
  CharacterSnapshot,
  Visitor,
  Point,
} from "../../../packages/protocol";
import { reduced } from "./preferences";

const tau = Math.PI * 2;
const pigments = {
  strike: ["#ffe496", "#dd761e"],
  dodge: ["#c3faff", "#33888a"],
  guard: ["#fff8c2", "#b17625"],
  ORG_HERBALIST_FAMILY: ["#eaffae", "#2a9862"],
  ORG_CARAVAN_HAND: ["#ffdf83", "#c95410"],
  ORG_FALLEN_CLAN: ["#c8ffdf", "#168675"],
  ORG_REFUGEE_HUNTER: ["#ffd493", "#bc3416"],
};
type Effect = keyof typeof pigments;

// A cast has its own clock. Never restart the brush stroke on a network tick.
export class Techniques {
  private texture: Phaser.Textures.CanvasTexture;
  private image: Phaser.GameObjects.Image;
  private start = -2000;
  private effect: Effect = "strike";
  private last = "";
  private side = 1;
  private duration = 0;
  private previousFrame = -1;
  private art?: Entry;
  private weapon?: Weapon;
  private held?: Entry;
  grip?: Grip;
  private impacts: Point[] = [];
  private source: Point = { x: 0, y: 0 };
  private traces: Phaser.GameObjects.Graphics;
  private lastRecovery = 0;
  private lastCast = 0;
  constructor(scene: Phaser.Scene) {
    void prepareLight();
    this.traces = scene.add.graphics().setDepth(6099);
    this.texture = scene.textures.createCanvas(
      Phaser.Utils.String.UUID(),
      480,
      368,
    )!;
    this.image = scene.add
      .image(0, 0, this.texture)
      .setOrigin(0.5, 240 / 368)
      .setDepth(6100)
      .setVisible(false);
  }
  destroy() {
    this.traces.destroy();
    this.image.destroy();
    this.texture.manager.remove(this.texture.key);
  }
  // A cast is anchored to the server snapshot. Travelling, pushing or killing
  // a target must never redirect the current spell toward a different enemy.
  private aim?: Point;
  private arrow(t: number) {
    if (t <= 0 || t > 0.48) return;
    const from = this.source;
    const goal = this.aim ?? {
      x: from.x + this.side * (this.art?.reach ?? 123),
      y: from.y,
    };
    const stroke = (
      p: Point,
      q: Point,
      w: number,
      color: number,
      opacity = 1,
    ) =>
      this.traces.lineStyle(w, color, opacity).lineBetween(p.x, p.y, q.x, q.y);
    arrowFlight(t, from, goal, this.side, stroke);
  }
  stance?: number;
  private cast?: Cast;
  get firstContact() {
    return this.art && this.cast?.hits.length
      ? this.duration *
          (release + (1 - release) * arrival(this.art, this.cast, 0))
      : 135;
  }
  // Size the existing effect texture around both the frozen origin and
  // destination. Long diagonals and remote chain hops stay on the map.
  private paintCast(ctx: CanvasRenderingContext2D, item: Entry, t: number) {
    const cast = this.cast!;
    const { aim, hits } = cast;
    const d = Math.hypot(aim.x, aim.y);
    const points = [{ x: 0, y: 0 }, aim, ...hits];
    if (item.pattern === "line" && d > 0)
      points.push({ x: (aim.x * item.reach) / d, y: (aim.y * item.reach) / d });
    const pad =
      centered(item) || item.pattern === "fan"
        ? item.reach
        : item.pattern === "field"
          ? 158
          : 109;
    const x = points.map((p) => p.x),
      y = points.map((p) => p.y);
    const left = Math.min(...x) - pad,
      top =
        Math.min(...y) - Math.max(pad, item.pattern === "field" ? 238 : 184);
    const width = Math.max(...x) + pad - left,
      height = Math.max(...y) + pad - top;
    this.image
      .setOrigin(0, 0)
      .setDisplaySize(width, height)
      .setPosition(this.source.x + left, this.source.y + top);
    ctx.save();
    ctx.clearRect(0, 0, 480, 368);
    ctx.scale(480 / width, 368 / height);
    ctx.translate(-left, -top);
    drawCast(ctx, item, cast, t);
    ctx.restore();
    this.texture.refresh();
  }
  update(
    s: CharacterSnapshot | Visitor,
    p: Phaser.GameObjects.Image,
    side: number,
    now: number,
    tutorialTarget?: Point,
  ) {
    const move = "encounter" in s ? s.encounter.response : s.response;
    const recovery = "encounter" in s ? s.encounter.recovery : s.recovery;
    const serial = "encounter" in s ? s.encounter.castNumber : s.castNumber;
    const form = "encounter" in s ? s.encounter.form : s.form;
    const castAgain =
      recovery > this.lastRecovery ||
      serial !== this.lastCast ||
      form !== (this.art?.id ?? "");
    this.lastCast = serial;
    this.lastRecovery = recovery;
    if (move && (this.last !== move || castAgain)) {
      this.art = entries.get(form);
      const cast = "encounter" in s ? s.encounter : s;
      this.impacts =
        tutorialTarget && this.art ? [tutorialTarget] : (cast.impacts ?? []);
      this.source = cast.castFrom ?? { x: p.x, y: p.y };
      this.aim = cast.aimAt ?? tutorialTarget;
      this.image
        .setOrigin(0.5, 240 / 368)
        .setRotation(0)
        .setDisplaySize(480, 368);
      this.traces.clear();
      this.start = now;
      this.side = this.aim
        ? Math.sign(this.aim.x - this.source.x) || side
        : side;
      if (this.art) {
        const relative = (point: Point) => ({
          x: point.x - this.source.x,
          y: point.y - this.source.y,
        });

        this.cast = {
          aim: this.aim
            ? relative(this.aim)
            : { x: centered(this.art) ? 0 : this.art.reach * this.side, y: 0 },
          hits: this.impacts.map(relative),
          side: this.side,
        };
        void prepareLight();
        void prepareItem(this.art).catch(() => {});
      }
      this.previousFrame = -1;
      this.duration = this.art
        ? castDuration
        : move === "strike"
          ? 620
          : move === "dodge"
            ? 540
            : move === "guard"
              ? 1020
              : 1050;
      this.effect = move === "talent" ? s.originId : move;
      const local = "encounter" in s;
      const gear = local ? s.practice.gear : s.gear;
      const item =
        this.art ?? (move === "strike" ? entries.get(gear[7]) : undefined);
      this.held = item;
      this.weapon = weaponKind(item);
      if (local && this.weapon) void prepareLook(s.body, gear[11], this.weapon);
      if (
        local ||
        Phaser.Math.Distance.BetweenPoints(p, p.scene.cameras.main.midPoint) <
          720
      ) {
        combatSound(castCue(item, this.weapon, move), local, item?.cell);
      }
    }
    this.last = move;
    const t = (now - this.start) / this.duration;
    const motion =
      this.art && t >= 0 && t < 1 && !reduced.matches
        ? movement(this.art, t, this.side)
        : undefined;
    this.stance = motion?.stance;
    // Move the painted silhouette only. Map coordinates remain authoritative.
    const lean =
      this.art && this.stance !== undefined
        ? stride(this.art, t) * this.side
        : 0;
    const pivot = 0.5 - lean / p.displayWidth;
    if (p.originX !== pivot) p.setOrigin(pivot, p.originY);
    this.grip = motion
      ? motion.grip
      : gripAt(
          this.weapon,
          reduced.matches && t < 0.65 ? 0.51 : t,
          this.side < 0,
          this.held,
        );
    if (reduced.matches || t >= 1 || t < 0) {
      if (this.image.visible) this.traces.clear();
      this.image.setVisible(false);
      return;
    }
    this.image.setVisible(true);
    if (!this.art) this.image.setPosition(p.x, p.y);
    const frame = Math.floor((now - this.start) / 20);
    if (frame === this.previousFrame) return;
    this.previousFrame = frame;
    const ctx = this.texture.getContext(),
      kind = this.effect;
    if (this.art) {
      this.paintCast(ctx, this.art, t);
      return;
    }
    const [light, ink] = pigments[kind];
    const fade = Math.min(1, t * 12, (1 - t) * 3);
    const lift = 1 - (1 - t) ** 3;
    ctx.clearRect(0, 0, 480, 368);
    ctx.save();
    ctx.translate(240, 240);
    ctx.scale(this.side, 1);
    const flight = this.weapon ? Math.max(0, (t - release) / (1 - release)) : t;
    if (this.weapon === "blade" && flight > 0 && flight < 0.58) {
      ctx.save();
      ctx.translate(14, -61);
      ctx.rotate(0.35);
      ctx.scale(1, 0.69);
      const q = flight / 0.58;
      for (let i = 0; i < 12; i++) {
        ctx.strokeStyle = i === 0 ? "#fffcdc" : "#f6bf64";
        ctx.lineWidth = i === 0 ? 2.3 : 1.6;
        ctx.globalAlpha = (1 - q) * (1 - i / 12);
        ctx.beginPath();
        ctx.arc(
          0,
          0,
          79 - i * 1.5,
          -2.35 + q * 2.7,
          -2.35 + Math.sqrt(q) * 3.91,
        );
        ctx.stroke();
      }
      ctx.restore();
    }
    if (this.weapon === "arrow") {
      this.traces.clear();
      this.arrow(flight);
      ctx.restore();
      this.texture.refresh();
      return;
    }
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    function ring(
      x: number,
      y: number,
      w: number,
      h: number,
      alpha: number,
      width = 1,
      color = light,
      a = 0,
      b = tau,
    ) {
      ctx.globalAlpha = fade * alpha;
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0, a, b);
      ctx.stroke();
    }
    function glow(x: number, y: number, r: number, power: number) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, light);
      g.addColorStop(0.4, ink + "96");
      g.addColorStop(1, ink + "00");
      ctx.globalAlpha = power * fade;
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    function stroke(
      x: number,
      y: number,
      bend: number,
      r: number,
      h: number,
      a: number,
      span: number,
      width: number,
      alpha: number,
    ) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(bend);
      ctx.shadowColor = ink;
      ctx.shadowBlur = 9;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        for (let j = 0; j <= 64; j++) {
          const q = j < 33 ? j / 32 : (64 - j) / 32;
          const b = a + q * span,
            d =
              (j > 32 ? 1 : -1) *
              Math.sin(Math.PI * q) ** 0.7 *
              width *
              [1, 0.5, 0.115][i];
          ctx.lineTo(Math.cos(b) * (r + d), Math.sin(b) * (h + d * 0.78));
        }
        ctx.fillStyle = [ink, light, "#fffff2"][i];
        ctx.globalAlpha = fade * alpha * (i ? 0.96 : 0.66);
        ctx.fill();
      }
      ctx.restore();
    }
    function leaf(x: number, y: number, a: number, size: number) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.scale(size, size);
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.quadraticCurveTo(-5, -8, 12, -1);
      ctx.quadraticCurveTo(-4, 8, -10, 0);
      ctx.globalAlpha = fade;
      ctx.fillStyle = ink;
      ctx.fill();
      ctx.strokeStyle = light;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, -1);
      ctx.stroke();
      ctx.restore();
    }
    const slash = kind === "strike",
      step = kind === "dodge",
      guard = kind === "guard";
    if (slash) {
      const q = Math.max(0, (flight - 0.14) / 0.86);
      glow(47, -63, 55, 0.5);
      if (q > 0) {
        const a = -2.7 + q * 2.95;
        stroke(
          17,
          -52,
          0.43,
          123,
          57,
          a,
          Math.min(3.7, 14 * q),
          13 * (1 - q) + 3,
          1,
        );
        stroke(
          23,
          -53,
          0.43,
          137,
          64,
          a - 0.32,
          Math.min(3.3, 14 * q),
          2.1,
          0.92,
        );
        stroke(18, -55, 0.43, 91, 48, a + 0.68, 2.32, 3, 0.89);
        glow(84, -32, 68, Math.max(0, 1 - Math.abs(q - 0.31) * 4));
      }
    } else if (step) {
      for (let i = 0; i < 5; i++)
        stroke(
          -28 - t * 29,
          -8 - i * 13,
          -0.13,
          108 + i * 4,
          18 + i * 3,
          -2.95 + t,
          2.6,
          3.8 - i * 0.55,
          0.94 - i * 0.1,
        );
    } else if (guard) {
      glow(38, -52, 70, 0.44);
      ctx.save();
      ctx.translate(38, -52);
      ctx.rotate(0.17);
      for (let j = 0; j < 3; j++)
        ring(
          0,
          0,
          (25 + j * 4) * lift,
          (61 + j * 6) * lift,
          0.85,
          1.7 - j * 0.4,
        );
      for (let i = 0; i < 8; i++)
        stroke(0, 0, 0, 32 * lift, 68 * lift, (i * tau) / 8 + t, 0.55, 2, 1);
      ctx.restore();
    } else {
      const r = 53 + lift * 62;
      glow(0, -6, r, 0.4);
      ring(0, 0, r, r * 0.34, 0.75, 1.6);
      ring(0, 0, r - 8, (r - 8) * 0.34, 0.6);
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8 + t * 1.2;
        stroke(0, 1, 0, r - 4, r * 0.34, a, 0.61, 2, 0.83);
      }
      if (kind === "ORG_HERBALIST_FAMILY") {
        for (let i = 0; i < 17; i++) {
          const a = t * 5 + i * 2.4,
            rad = 40 + (i % 4) * 17;
          leaf(
            Math.cos(a) * rad,
            Math.sin(a) * 24 - 8 - ((i % 7) + 6) * t * 15,
            a * 0.8,
            0.67 + (i % 4) * 0.17,
          );
        }
        for (let j = 0; j < 3; j++)
          stroke(
            0,
            -22 - j * 39 * t,
            -0.22,
            85 + j * 9,
            25 + j * 7,
            t * 6 + j * 2.1,
            3.8,
            3,
            0.87,
          );
        glow(0, -78 * lift, 78, 0.32);
      } else if (kind === "ORG_CARAVAN_HAND") {
        for (let i = 0; i < 4; i++) {
          const q = Math.max(0, t - i * 0.12),
            r = 18 + q * 190;
          ring(9, -46, r, r * 0.53, 1 - q, 4 * (1 - q));
          ring(9, -46, r + 6, r * 0.53 + 4, 0.65 * (1 - q));
        }
        for (let i = 0; i < 6; i++)
          stroke(
            0,
            -46,
            0,
            70 + 60 * t,
            53 + t * 45,
            (i * tau) / 6 + t * 2,
            0.73,
            4,
            0.9,
          );
      } else if (kind === "ORG_FALLEN_CLAN") {
        for (let j = 0; j < 9; j++) {
          const a = (j - 4) * 0.33 * lift;
          ctx.save();
          ctx.translate(12, -40);
          ctx.rotate(a);
          const h = (76 + 35 * Math.cos(a)) * lift;
          stroke(h * 0.5, 0, -0.09, h * 0.5, 3, Math.PI, Math.PI, 2.6, 0.9);
          leaf(h, -2, 0.2, 1.25);
          ctx.restore();
        }
        stroke(13, -43, 0, 118 * lift, 125 * lift, -1.44, 2.85, 5, 0.9);
      } else {
        for (let j = 0; j < 3; j++)
          stroke(86, -48 + j * 19, -0.87, 103 * lift, 16, 2.8, 2.8, 7, 0.98);
        for (let j = 0; j < 4; j++)
          ring(
            78,
            -42,
            53,
            53,
            1,
            2.5,
            light,
            t * 4 + (j * tau) / 4,
            t * 4 + (j * tau) / 4 + 1.05,
          );
        glow(81, -44, 45, 0.55);
      }
    }
    ctx.globalCompositeOperation = "lighter";
    for (let j = 0; j < 36; j++) {
      const a = j * 2.4,
        q = (t * 1.18 + j * 0.079) % 1,
        speed = 34 + (j % 8) * 15;
      const x =
        (slash ? 74 : guard ? 46 : 0) + (step ? -1.4 : Math.cos(a)) * q * speed;
      const y =
        -(slash || guard ? 47 : 10) +
        Math.sin(a) * q * speed * 0.59 -
        (step ? 19 : 61) * q +
        q * q * 28;
      ctx.globalAlpha = fade * Math.sin(Math.PI * q);
      ctx.strokeStyle = j % 2 ? light : ink;
      ctx.lineWidth = (j % 3) + 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (step ? -12 : Math.cos(a) * 5), y + Math.sin(a) * 4 - 3);
      ctx.stroke();
    }
    ctx.restore();
    this.texture.refresh();
  }
}
