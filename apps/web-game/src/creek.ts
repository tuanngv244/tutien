import { beastPose } from "./beast-motion";
import { Techniques } from "./techniques";
import Phaser from "phaser";
import type {
  CharacterSnapshot,
  Point,
  OriginDefinition,
} from "../../../packages/protocol";
import { Actor } from "./actors/actor";
import valley from "../../../art/generated/intro/valley.png";
import props from "../../../art/generated/creek/props.png";
import rat from "../../../art/generated/creek/rat.png";

import herbs from "../../../art/generated/intro/terrain.png";
import courtyard from "../../../art/generated/creek/courtyard.png";
import logistics from "../../../art/generated/creek/caravan.png";
import tracks from "../../../art/generated/creek/hunter.png";
import garden from "../../../art/generated/creek/garden.png";
import granary from "../../../art/generated/creek/granary.png";
import silk from "../../../art/generated/creek/silk.png";
import pine from "../../../art/generated/creek/pine.png";
export const east = {
  herbs: garden,
  logistics: granary,
  courtyard: silk,
  tracks: pine,
};
export const landscapes = { herbs, courtyard, logistics, tracks };
import { reduced } from "./preferences";
export function preloadCreek(scene: Phaser.Scene) {
  scene.load.spritesheet("props", props, { frameWidth: 418, frameHeight: 418 });
  scene.load.spritesheet("rock-rat", rat, {
    frameWidth: 512,
    frameHeight: 512,
  });
  scene.load.image("ridge", valley);
  for (const [key, url] of Object.entries(east))
    scene.load.image(key + "-east", url);
  for (const [key, url] of Object.entries(landscapes))
    scene.load.image(key, url);
}

export function fieldObject(scene: Phaser.Scene, index: number, size: number) {
  const shadow = scene.add.ellipse(
    0,
    0,
    size * 0.78,
    size * 0.21,
    0x1f271d,
    0.36,
  );
  const plant = scene.add
    .image(0, 2, "props", index)
    .setOrigin(0.5, 0.91)
    .setDisplaySize(size, size);
  return scene.add.container(0, 0, [shadow, plant]);
}

export class CreekBanks {
  private reflection: Phaser.GameObjects.Graphics;
  private branches: Phaser.GameObjects.Image[] = [];
  private lastWater = 0;
  private drift: Phaser.GameObjects.Graphics;
  private herbsOnly: Phaser.GameObjects.Container[] = [];
  private lens: OriginDefinition["lens"] = "herbs";
  select(lens: OriginDefinition["lens"]) {
    this.lens = lens;
    this.herbsOnly.forEach((o) => o.setVisible(lens === "herbs"));
    this.branches.forEach((b) =>
      b.setVisible(lens === "herbs" || lens === "courtyard"),
    );
  }
  constructor(scene: Phaser.Scene) {
    // Blend the skyline into the unwalkable upper bank, behind the treeline.
    const skyline = scene.textures.createCanvas("skyline", 1672, 410)!;
    const ctx = skyline.getContext();
    ctx.drawImage(
      scene.textures.get("ridge").getSourceImage() as HTMLImageElement,
      0,
      0,
    );
    ctx.globalCompositeOperation = "destination-in";
    const fade = ctx.createLinearGradient(0, 268, 0, 410);
    fade.addColorStop(0, "#fff");
    fade.addColorStop(1, "transparent");
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 1672, 410);
    skyline.refresh();
    scene.add
      .image(0, -284, "skyline")
      .setOrigin(0)
      .setDisplaySize(1920, 471)
      .setScrollFactor(0.78, 1)
      .setDepth(-97);
    this.drift = scene.add.graphics().setDepth(2900);
    this.reflection = scene.add.graphics().setDepth(-90);
    for (const [x, y, i, size] of [
      [1325, 621, 6, 116],
      [1323, 692, 8, 80],
      [1299, 981, 8, 106],
      [1329, 1055, 6, 123],
      [1636, 987, 8, 86],
      [1644, 583, 6, 128],
      [1650, 654, 8, 68],
      [1315, 420, 8, 68],
      [508, 1037, 6, 96],
      [448, 1096, 8, 88],
      [306, 680, 6, 93],
      [354, 729, 8, 83],
    ]) {
      const prop = fieldObject(scene, i, size).setPosition(x, y).setDepth(y);
      if (x < 1100) this.herbsOnly.push(prop);
    }
    for (const [x, y, size, flip] of [
      [160, 836, 245, 0],
      [195, 1190, 293, 0],
      [1673, 1228, 360, 1],
      [1745, 748, 260, 1],
      [505, 1330, 209, 0],
    ]) {
      const b = scene.add
        .image(x, y, "props", 7)
        .setDisplaySize(size, size)
        .setOrigin(0.5, 0.8)
        .setFlipX(!!flip)
        .setDepth(y)
        .setScrollFactor(1.035, 1.025)
        .setTint(0x829b82);
      this.branches.push(b);
    }
  }
  update(ms: number) {
    if (reduced.matches) {
      this.drift.clear();
      return;
    }
    if (ms - this.lastWater < 46) return;
    this.lastWater = ms;
    this.branches.forEach(
      (b, i) => (b.rotation = Math.sin(ms * 0.0014 + i) * 0.018),
    );
    const dust = this.drift.clear();
    if (dust.scene.cameras.main.worldView.right > 1750) {
      const hue = {
        herbs: 0xe8cc73,
        logistics: 0xffdc9a,
        courtyard: 0xfffae5,
        tracks: 0xef974b,
      }[this.lens];
      // Wind carries blossom and chaff across the yard. The shadow converges
      // with each falling petal as it approaches its own landing point.
      for (let i = 0; i < 34; i++) {
        const t = (ms / (4300 + (i % 6) * 380) + 0.618 * i) % 1;
        const a = t * 11 + i * 4.7;
        const x = 1840 + ((i * 443) % 1370) + t * 170 + 27 * Math.sin(a);
        const ground = 650 + ((i * 119) % 346);
        const y = ground - 380 * (1 - t) + 9 * Math.cos(a);
        const alpha = Math.sin(Math.PI * t);
        const size = this.lens === "logistics" ? 2 : 4;
        dust
          .fillStyle(0x291e0b, 0.25 * alpha * t)
          .fillEllipse(x, ground, size * 2, 2);
        dust
          .fillStyle(hue, 0.92 * alpha)
          .fillTriangle(
            x - size,
            y - 1,
            x + size,
            y + Math.sin(a) * size,
            x,
            y + size * Math.cos(a * 2),
          );
      }
    }
    const g = this.reflection.clear();
    // Two separate stretches keep moving highlights off the wooden deck.
    for (let i = 0; i < 93; i++) {
      const lower = i >= 60;
      const length = lower ? 382 : 660;
      const t = (i * 137 + ms * (0.025 + (i % 4) * 0.006)) % length;
      const y = (lower ? 851 : 64) + t;
      if (this.lens === "tracks" && y > 290 && y < 460) continue;
      const x =
        (lower ? 1470 : 1438 + y * 0.043) +
        Math.sin(i * 1.84) * 57 +
        Math.cos(ms * 0.0018 + i) * 4;
      const light =
        (0.45 + 0.38 * Math.sin(ms * 0.003 + i * 1.3)) *
        Math.sin((t / length) * Math.PI);
      g.lineStyle(1.25, 0xfff3ca, light).lineBetween(
        x - 5,
        y,
        x + 4 + (i % 9),
        y - 1,
      );
    }
    for (const [x, y] of [
      [1440, 417],
      [1504, 688],
      [1413, 1003],
      [1507, 1091],
    ]) {
      const p = (ms / 2200 + x / 80) % 1;
      g.lineStyle(1.5, 0xb9e0d4, (1 - p) * 0.62).strokeEllipse(
        x,
        y + p * 8,
        9 + 49 * p,
        3 + 17 * p,
      );
    }
  }
}

export function visibleCart(s: CharacterSnapshot) {
  return s.quest.state === "READY_TO_COMPLETE" || s.quest.state === "COMPLETED";
}

export class Roadside {
  private techniques: Techniques;
  private rat: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Ellipse;
  private courier: Actor;
  private label: Phaser.GameObjects.Text;
  private paint: Phaser.GameObjects.Graphics;
  private wagon: Phaser.GameObjects.Container;
  private lastImpact = -1000;
  private previous = 0;
  private countdownAt = 0;
  private lastStrike = -1000;
  private specialAt = -1000;
  private usingTalent = false;
  private recovering = false;
  private lastCast = 0;
  private arrival = false;
  constructor(
    scene: Phaser.Scene,
    private at: Point,
  ) {
    const { x, y } = at;
    this.techniques = new Techniques(scene);
    this.wagon = fieldObject(scene, 5, 138)
      .setPosition(x + 33, y - 52)
      .setDepth(y - 52)
      .setVisible(false);
    this.shadow = scene.add
      .ellipse(x, y, 63, 16, 0x191b15, 0.41)
      .setVisible(false);
    this.rat = scene.add
      .image(x, y, "rock-rat", 0)
      .setDisplaySize(103, 103)
      .setOrigin(0.47, 0.745)
      .setVisible(false);
    this.courier = new Actor(scene, { x: x + 45, y: y + 12 }, "courier", -0.8);
    this.courier.image.setVisible(false);
    this.label = scene.add
      .text(x, y - 70, "Nham Thử", {
        fontFamily: "Be Vietnam Pro",
        fontSize: "14px",
        color: "#fff3cf",
        backgroundColor: "#3e291cde",
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5, 1)
      .setDepth(3100)
      .setVisible(false);
    this.paint = scene.add.graphics().setDepth(3050);
  }
  relocate(at: Point) {
    this.at = at;
    this.label.setPosition(at.x, at.y - 70);
    this.wagon.setPosition(at.x + 33, at.y - 52).setDepth(at.y - 52);
    this.shadow.setPosition(at.x, at.y);
  }
  speak(active: boolean) {
    if (active) this.courier.play("speak");
    else this.courier.motion.stopTalking();
  }
  update(s: CharacterSnapshot, hero: Actor, now: number, dt: number) {
    const show = visibleCart(s);
    const e = s.encounter,
      active = e.state === "ACTIVE",
      finished = e.state === "WON" || e.state === "ASSISTED";
    const { x, y } = this.at,
      p = hero.image;
    this.wagon.setVisible(show);
    this.courier.image.setVisible(finished);
    this.rat.setVisible(show && !finished);
    this.shadow.setVisible(show && !finished);
    const g = this.paint.clear();
    const side = active
      ? p.x > x
        ? -1
        : 1
      : Math.sin(hero.motion.angle) < 0
        ? -1
        : 1;
    // The opening rat is staged beside the cart and has no map entity.
    const ratAim =
      active && e.response === "strike"
        ? { x: p.x + side * 78, y: p.y + 4 }
        : undefined;
    this.techniques.update(s, p, side, now, ratAim);
    hero.grip = this.techniques.grip;
    hero.stance = this.techniques.stance;
    if (finished) {
      if (!this.arrival) {
        this.arrival = true;
        this.courier.snap({ x: x + (p.x > x ? -58 : 58), y: y + 10 });
        this.courier.play("speak", p);
      }
      this.courier.motion.face({ x: p.x - this.courier.image.x, y: p.y - y });
      this.courier.draw(dt);
      this.label
        .setVisible(!e.metCourier)
        .setText("Diệp Ninh")
        .setPosition(this.courier.image.x, y - 98);
    } else {
      this.label.setVisible(show && !active);
      if (show && !active) {
        this.rat
          .setPosition(x, y)
          .setDepth(y)
          .setFrame(!reduced.matches && now % 2350 < 820 ? 1 : 0);
        this.shadow.setDepth(y - 1);
      }
    }
    if (!active && !e.response && !e.deflect && !e.readTracks) {
      this.previous = 0;
      this.lastImpact = -1000;
      this.recovering = false;
      this.usingTalent = false;
      return;
    }
    const strike = e.response === "strike";
    if (strike && (!this.recovering || e.castNumber !== this.lastCast))
      this.lastStrike = now;
    this.lastCast = e.castNumber;
    this.recovering = strike;
    if (e.nextHit !== this.previous) this.countdownAt = now;
    if (
      active &&
      this.previous > 0 &&
      this.previous <= 18 &&
      e.nextHit >= 33 &&
      e.impact
    )
      this.lastImpact = now;
    this.previous = e.nextHit;
    const since = now - this.lastImpact,
      slash = now - this.lastStrike;
    const charging = active && e.nextHit <= 18;
    const remaining = charging
      ? Math.max(1, e.nextHit * 50 - (now - this.countdownAt))
      : 0;
    const attack = beastPose(
      "bite",
      remaining,
      since,
      e.impact === "blocked" && !charging ? 35 : 44,
      reduced.matches,
    );
    const rx = p.x + side * (78 - attack.offset),
      ry = p.y + 4;
    const hit =
      slash > this.techniques.firstContact &&
      slash < this.techniques.firstContact + 235;
    const pose = hit
      ? 5
      : since < 150
        ? 4
        : attack.extended
          ? 3
          : charging
            ? 2
            : now % 1450 > 880
              ? 1
              : 0;
    if (active) {
      this.rat
        .setFrame(pose)
        .setFlipX(side < 0)
        .setDisplaySize(103, 103 * (1 - attack.compression))
        .setRotation(-side * attack.lean)
        .setPosition(rx, ry - attack.lift)
        .setDepth(ry);
      this.shadow
        .setPosition(rx, ry)
        .setDepth(ry - 1)
        .setScale(1 - attack.lift / 52)
        .setAlpha(0.41 - attack.lift / 65);
      if (since < 180 && e.impact === "hit") {
        const u = reduced.matches ? 0 : since / 180;
        for (let n = -2; n <= 2; n++) {
          const a = n * 0.55,
            d = 8 + u * 23;
          g.lineStyle(2, 0xffca82, 1 - since / 180).lineBetween(
            p.x + side * 8 + side * Math.cos(a) * d,
            p.y - 28 + Math.sin(a) * d,
            p.x + side * 8 + side * Math.cos(a) * (d + 8),
            p.y - 28 + Math.sin(a) * (d + 8),
          );
        }
      }
      hero.motion.face({ x: side * 78, y: 4 });
    }
    hero.stance = strike
      ? slash < 135
        ? 1
        : slash < 490
          ? 2
          : 0
      : e.response === "guard"
        ? 3
        : e.response === "dodge"
          ? 4
          : active
            ? 0
            : undefined;
    if (e.response === "talent" && !this.usingTalent) this.specialAt = now;
    this.usingTalent = e.response === "talent";
    const t = Math.min(1, (now - this.specialAt) / 750);
    if (t < 1) hero.stance = s.originId === "ORG_REFUGEE_HUNTER" ? 4 : 3;
    if (e.deflect > 0) hero.stance = 3;
    hero.stance = this.techniques.stance ?? hero.stance;
    if (!reduced.matches) {
      if (e.readTracks > 0) {
        for (const a of [0, Math.PI])
          g.lineStyle(2.5, 0xffd397, 0.88)
            .beginPath()
            .arc(rx, ry - 27, 40, a + now * 0.002, a + now * 0.002 + 1.66)
            .strokePath();
      }
      if (e.deflect > 0) {
        for (let i = 0; i < 9; i++) {
          const a = (i - 4) * 0.27;
          g.lineStyle(2, 0xebfadd, 0.85).lineBetween(
            p.x + side * 15,
            p.y - 44,
            p.x + side * (15 + Math.cos(a) * 32),
            p.y - 44 + Math.sin(a) * 37,
          );
        }
      }
    }
    if (charging)
      g.lineStyle(2, 0xffb077, 0.92)
        .strokeEllipse(rx, ry, 80, 26)
        .fillStyle(0xc45b38, 0.22)
        .fillEllipse(rx, ry, 80, 26);
    if (
      (active && since < 350 && e.impact === "blocked") ||
      (!active && e.response === "guard")
    )
      g.lineStyle(3, 0xafddd0, active ? 1 - since / 350 : 0.62).strokeEllipse(
        p.x + side * 21,
        p.y - 45,
        27,
        66,
      );
  }
}
