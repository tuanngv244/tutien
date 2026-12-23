import { beastPose } from "./beast-motion";
import { Wilds } from "./realm-terrain";
import sanmon from "../../../art/generated/society/sect.png";
import dongphu from "../../../art/generated/society/cave.png";
import people from "../../../art/generated/society/people.png";
import { GroundDetail, preloadGround } from "./terrain-detail";
import Phaser from "phaser";
import type {
  Beast,
  CharacterSnapshot,
  Content,
  Field,
  Point,
  Region,
  Visitor,
} from "../../../packages/protocol";
import { Actor, Pedestrian } from "./actors/actor";
import { Techniques } from "./techniques";
import { reduced } from "./preferences";
import outskirts from "../../../art/generated/realm17/outskirts.webp";
import grotto from "../../../art/generated/realm17/grotto.webp";
import seal from "../../../art/generated/realm17/seal.webp";
import cascade from "../../../art/generated/realm17/cascade.webp";
import dunes from "../../../art/generated/realm17/dunes.webp";
import champions from "../../../art/generated/gallery/champions.png";
import claw from "../../../art/generated/atlas14/claw.png";
import pounce from "../../../art/generated/atlas14/pounce.png";
import beasts from "../../../art/generated/regions/beasts.png";
import travel from "../../../art/generated/regions/travel.png";

import lang0 from "../../../art/generated/atlas14/quarter0.png";
import lang1 from "../../../art/generated/atlas14/quarter1.png";
import lang2 from "../../../art/generated/atlas14/quarter2.png";
import lang3 from "../../../art/generated/atlas14/quarter3.png";
import halls0 from "../../../art/generated/atlas14/halls0.png";
import halls1 from "../../../art/generated/atlas14/halls1.png";
import halls2 from "../../../art/generated/atlas14/halls2.png";
export const cityTiles = [lang0, lang1, lang2, lang3];
const residents = [
  "Lục Yên · Đan sư",
  "Mộc Tâm · Dược sư",
  "A Nhu · Chủ quầy",
  "Tống An · Quản chợ",
];
export const terrain: Record<string, string> = {
  outskirts,
  grotto,
  seal,
  cascade,
  dunes,
  thamlang: lang0,
  sanmon,
  dongphu,
};
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
export function preloadFrontier(scene: Phaser.Scene) {
  preloadGround(scene);
  scene.load.image("townsfolk", people);
  [halls0, halls1, halls2].forEach((url, i) =>
    scene.load.image("hall" + i, url),
  );
  cityTiles.forEach((url, i) => scene.load.image("lang" + i, url));
  for (const [key, url] of Object.entries(terrain))
    if (key !== "thamlang") scene.load.image(key, url);
  scene.load.image("beasts", beasts);
  scene.load.image("claw", claw);
  scene.load.image("pounce", pounce);
  scene.load.image("champions", champions);
  scene.load.spritesheet("travel", travel, {
    frameWidth: 512,
    frameHeight: 512,
  });
}
type Entity = Beast | Visitor;
type Model = {
  sprite: Phaser.GameObjects.Image;
  actor?: Actor;
  label: Phaser.GameObjects.Text;
  cart?: Phaser.GameObjects.Image;
  effects?: Techniques;
  life: number;
  strikeTick?: number;
  contact?: number;
  windup?: number;
  tickStart?: number;
  direction?: number;
};
function stance(move: string, recovery: number) {
  switch (move) {
    case "strike":
      return recovery > 12 ? 1 : recovery > 5 ? 2 : 0;
    case "dodge":
      return 4;
    case "talent":
    case "guard":
      return 3;
    default:
      return undefined;
  }
}
export class Frontier {
  field?: Field;
  selected = "";
  private models = new Map<string, Model>();
  private visuals: Phaser.GameObjects.GameObject[] = [];
  private keepers: Phaser.GameObjects.Image[] = [];
  private wilds?: Wilds;
  private details?: GroundDetail;
  private ground: Phaser.GameObjects.Graphics;
  private bars: Phaser.GameObjects.Graphics;
  private cart?: Phaser.GameObjects.Image;
  private effects?: Techniques;
  private citizens: Actor[] = [];
  private walkers: Pedestrian[] = [];
  readonly region?: Region;
  readonly posts: (Point & { name: string })[];
  readonly warden: Point;
  readonly hallMap?: string;
  get hall() {
    return this.posts[this.room - 1];
  }
  private attendants: Phaser.GameObjects.Image[] = [];
  constructor(
    private scene: Phaser.Scene,
    content: Content,
    private key: string,
    warden: Point,
    readonly room = 0,
  ) {
    const start = new Set(scene.children.list);
    this.warden = warden;
    const attend = ({ x, y }: Point, n: number, name: string) => {
      const tex = scene.textures.get("townsfolk"),
        frame = "keeper" + n,
        row = Math.floor(n / 4),
        cut = [0, 356, 720, 1086];
      if (!tex.has(frame))
        tex.add(
          frame,
          0,
          (n % 4) * 362,
          cut[row],
          362,
          cut[row + 1] - cut[row],
        );
      scene.add.ellipse(x, y, 52, 14, 0x17190c, 0.36).setDepth(y - 1);
      this.attendants.push(
        scene.add
          .image(x, y, "townsfolk", frame)
          .setOrigin(0.5, 0.97)
          .setDisplaySize(117, 117)
          .setDepth(y),
      );
      this.title(name, 0xffe8ad).setPosition(x, y - 119);
    };
    if (!key) attend(this.warden, 0, "Tùng chân nhân · Giữ động");
    this.region = content.regions[key];
    if (terrain.thamlang === lang0) {
      const map = document.createElement("canvas");
      map.width = 804;
      map.height = 536;
      const ctx = map.getContext("2d")!;
      cityTiles.forEach((_, i) => {
        ctx.drawImage(
          scene.textures.get("lang" + i).getSourceImage() as HTMLImageElement,
          (i % 2) * 402,
          Math.floor(i / 2) * 268,
          402,
          268,
        );
      });
      terrain.thamlang = map.toDataURL("image/jpeg", 0.94);
    }
    this.posts = this.region?.posts ?? [
      { ...content.homeGate, name: "Trạm truyền tống" },
    ];
    const elite = scene.textures.get("champions");
    if (!elite.has("0")) {
      for (let i = 0; i < 15; i++) {
        const col = i % 5,
          row = Math.floor(i / 5),
          x = Math.round((col * 1774) / 5),
          ys = [0, 298, 583, 887];
        elite.add(
          String(i),
          0,
          x,
          ys[row],
          Math.round(((col + 1) * 1774) / 5) - x,
          ys[row + 1] - ys[row],
        );
      }
    }
    for (const key of ["claw", "pounce"]) {
      const atlas = scene.textures.get(key);
      if (atlas.has("0")) continue;
      const { width, height } = atlas.getSourceImage();
      for (let frame = 0; frame < 15; frame++) {
        const col = frame % 5,
          row = Math.floor(frame / 5);
        const cuts =
          key === "claw" ? [0, 310, 628, height] : [0, 296, 582, height];
        const start = Math.round((col * width) / 5);
        atlas.add(
          String(frame),
          0,
          start,
          cuts[row],
          Math.round(((col + 1) * width) / 5) - start,
          cuts[row + 1] - cuts[row],
        );
      }
    }
    const sheet = scene.textures.get("beasts");
    if (!sheet.has("0")) {
      const cuts = [0, 289, 590, 927];
      for (let r = 0; r < 3; r++)
        for (let i = 0; i < 5; i++) {
          const x = Math.round((i * 1619) / 5);
          sheet.add(
            String(i + r * 5),
            0,
            x,
            cuts[r],
            Math.round(((i + 1) * 1619) / 5) - x,
            cuts[r + 1] - cuts[r],
          );
        }
    }
    if (this.region) {
      const region = this.region;
      if (this.hall) {
        const n = this.room - 1,
          atlas = "hall" + Math.floor(n / 4),
          frame = "room" + n;
        const sheet = scene.textures.get(atlas);
        const { width, height } = sheet.getSourceImage(),
          w = Math.floor(width / 2),
          h = Math.floor(height / 2);
        if (!sheet.has(frame))
          sheet.add(
            frame,
            0,
            (n % 2) * w + 2,
            (Math.floor(n / 2) % 2) * h + 2,
            w - 4,
            h - 4,
          );
        const plan = document.createElement("canvas");
        plan.width = 440;
        plan.height = 280;
        plan
          .getContext("2d")!
          .drawImage(
            sheet.getSourceImage() as HTMLImageElement,
            (n % 2) * w,
            (Math.floor(n / 2) % 2) * h,
            w,
            h,
            0,
            0,
            440,
            280,
          );
        this.hallMap = plan.toDataURL("image/jpeg", 0.9);
        scene.add
          .image(this.hall.x, this.hall.y + 34, atlas, frame)
          .setDisplaySize(1200, 800)
          .setDepth(-100);
      } else if (region.peaceful && key !== "thamlang") {
        scene.add
          .image(0, 0, key)
          .setOrigin(0)
          .setDisplaySize(region.width, region.height)
          .setDepth(-100);
        if (key === "sanmon") {
          this.details = new GroundDetail(scene, region, key);
          this.walkers.push(
            new Pedestrian(
              scene,
              "courtyard",
              { x: 2160, y: 784 },
              { x: 2160, y: 2530 },
              23,
              22,
            ),
            new Pedestrian(
              scene,
              "herbalist",
              { x: 2690, y: 1550 },
              { x: 3320, y: 2180 },
              12,
              7,
            ),
            new Pedestrian(
              scene,
              "porter",
              { x: 1190, y: 1070 },
              { x: 3470, y: 1070 },
              30,
              4,
            ),
            new Pedestrian(
              scene,
              "villager",
              { x: 1280, y: 2040 },
              { x: 2400, y: 1510 },
              15,
              1,
            ),
          );
        }
      } else if (region.peaceful) {
        // Short paths follow the paved lanes between the four markets.
        const paths = [
          [533, 877, 1124, 828],
          [699, 1431, 1045, 558],
          [1310, 690, 2200, 721],
          [2860, 537, 3420, 734],
          [4022, 680, 3590, 806],
          [3588, 1088, 3647, 1470],
          [182, 2647, 992, 2302],
          [958, 2410, 1176, 1635],
          [976, 2868, 2139, 2829],
          [3334, 2685, 3400, 2191],
          [4070, 2620, 3870, 2945],
          [2592, 1906, 3164, 2220],
        ];
        const bodies = ["villager", "weaver", "porter", "fisher"] as const;
        paths.forEach(([x, y, u, v], i) =>
          this.walkers.push(
            new Pedestrian(
              scene,
              bodies[i % 4],
              { x, y },
              { x: u, y: v },
              14 + (i % 7),
              3 + 1.6 * i,
            ),
          ),
        );
        cityTiles.forEach((_, i) => {
          const u = i % 2,
            v = Math.floor(i / 2),
            tile = "lang" + i;
          scene.add
            .image((u * region.width) / 2, (v * region.height) / 2, tile)
            .setOrigin(0)
            .setDisplaySize(region.width / 2, region.height / 2)
            .setDepth(-100);
        });
      } else {
        this.wilds = new Wilds(scene, region, key);
      }
      this.cart = this.makeCart();
      this.effects = new Techniques(scene);
    }
    this.ground = scene.add.graphics().setDepth(-50);
    this.bars = scene.add.graphics().setDepth(6600);
    this.posts.forEach(({ x, y, name }, i) => {
      if (this.room && this.room !== i + 1) return;
      if (this.region?.peaceful) {
        if (key === "dongphu") {
          this.title(name, 0xffe7ac).setPosition(x, y - 78);
          return;
        }
        if (key === "sanmon" || i >= 4) {
          attend(
            { x, y },
            key === "sanmon" ? [9, 8, 6, 10, 11, 5][i] : i - 3,
            name,
          );
          return;
        }
        const bodies = ["herbs", "herbalist", "grocer", "courtyard"] as const;
        const npc = new Actor(scene, { x, y }, bodies[i], -0.5, i);
        this.citizens[i] = npc;
        this.title(residents[i], 0xffe5ac).setPosition(x, y - 116);
        return;
      }
      scene.add
        .image(x + 86, y - 12, "travel", 0)
        .setDisplaySize(163, 163)
        .setOrigin(0.5, 0.94)
        .setDepth(y - 20);
      this.keepers.push(
        scene.add
          .image(x, y, "travel", 1)
          .setOrigin(0.5, 0.98)
          .setDisplaySize(114, 114)
          .setDepth(y),
      );
      this.title(name, 0xffe2a0).setPosition(x + 20, y - 162);
    });
    this.visuals = scene.children.list.filter((o) => !start.has(o));
  }
  private title(text: string, color: number) {
    return this.scene.add
      .text(0, 0, text, {
        fontFamily: "Georgia, serif",
        fontStyle: "bold",
        fontSize: "16px",
        resolution: 2,
        color: "#" + color.toString(16).padStart(6, "0"),
        stroke: "#201b16",
        strokeThickness: 4,
      })
      .setOrigin(0.5, 1)
      .setDepth(6500);
  }
  private makeCart() {
    return this.scene.add
      .image(0, 0, "travel", 3)
      .setDisplaySize(110, 110)
      .setOrigin(0.5, 0.85)
      .setVisible(false);
  }
  private create(e: Entity) {
    const peer = "body" in e,
      boss = e.id === "boss";
    const actor = peer
      ? new Actor(this.scene, e, e.body, -0.7, 0, e.originId)
      : undefined;
    const kind = peer ? 0 : e.kind;
    const w = boss ? 232 : kind ? 105 + kind * 17 : 98;
    const sprite =
      actor?.image ??
      this.scene.add
        .image(
          e.x,
          e.y,
          kind ? "champions" : "beasts",
          String(this.region!.art + (kind ? (kind - 1) * 5 : boss ? 10 : 0)),
        )
        .setDisplaySize(w, w * 0.88)
        .setOrigin(0.5, 0.91);
    const label = this.title(
      peer
        ? e.name
        : boss
          ? this.region!.boss
          : kind
            ? this.region!.elites[kind - 1]
            : this.region!.beast,
      peer ? 0xffd1a1 : boss ? 0xffba69 : 0xffeed1,
    );
    const model: Model = {
      actor,
      sprite,
      label,
      life: e.hp,
      strikeTick: peer ? undefined : e.strikeTick,
      cart: peer ? this.makeCart() : undefined,
      effects: peer ? new Techniques(this.scene) : undefined,
    };
    this.models.set(e.id, model);
    return model;
  }
  private remove(id: string, model: Model) {
    model.sprite.destroy();
    model.label.destroy();
    model.cart?.destroy();
    model.effects?.destroy();
    this.models.delete(id);
    if (this.selected === id) this.selected = "";
  }
  destroy() {
    for (const [id, model] of this.models) this.remove(id, model);
    this.wilds?.destroy();
    this.wilds = undefined;
    this.details?.destroy();
    this.effects?.destroy();
    for (const v of this.visuals) if (v.scene) v.destroy();
  }
  get entities(): Entity[] {
    return this.field ? [...this.field.players, ...this.field.mobs] : [];
  }
  sync(field: Field) {
    this.field = field;
    const all = this.entities;
    for (const [id, m] of this.models)
      if (!all.some((e) => e.id === id)) this.remove(id, m);
    for (const e of all) {
      const m = this.models.get(e.id) ?? this.create(e);
      if (m.sprite.visible && e.hp < m.life && !reduced.matches) {
        const hit = this.title("−" + (m.life - e.hp), 0xffb083).setPosition(
          m.label.x + Math.max(m.label.width * 0.5, 42) + 20,
          m.label.y,
        );
        this.scene.tweens.add({
          targets: hit,
          y: hit.y - 55,
          alpha: 0,
          duration: 580,
          onComplete: () => hit.destroy(),
        });
      }
      m.life = e.hp;
    }
  }
  nearestPost(p: Point) {
    return (
      this.hall ??
      this.posts.reduce((a, b) => (distance(a, p) < distance(b, p) ? a : b))
    );
  }
  pick(p: Point): Entity | undefined {
    if (this.region?.peaceful) return;
    return this.entities
      .filter(
        (e) =>
          Math.abs(p.x - e.x) < (e.id === "boss" ? 110 : 52) &&
          p.y >= e.y - (e.id === "boss" ? 215 : 115) &&
          p.y < e.y + 24,
      )
      .sort(
        (a, b) =>
          distance(p, { x: a.x, y: a.y - 45 }) -
          distance(p, { x: b.x, y: b.y - 45 }),
      )[0];
  }
  target(p: Point) {
    if (this.region?.peaceful) return;
    const entities = this.entities,
      chosen = entities.find((e) => e.id === this.selected);
    if (chosen) return chosen;
    return entities
      .filter((e) => distance(e, p) <= (e.id === "boss" ? 190 : 142))
      .sort((a, b) => distance(a, p) - distance(b, p))[0];
  }
  private drawCart(cart: Phaser.GameObjects.Image, hauling: boolean, p: Point) {
    if (!hauling) {
      cart.setVisible(false);
      return;
    }
    if (!cart.visible || distance(cart, p) > 240)
      cart.setPosition(p.x - 78, p.y + 14);
    const d = distance(cart, p);
    if (d > 80)
      cart.setPosition(
        p.x + ((cart.x - p.x) * 80) / d,
        p.y + ((cart.y - p.y) * 80) / d,
      );
    cart
      .setVisible(true)
      .setDepth(cart.y - 10)
      .setFlipX(cart.x > p.x);
  }
  // World-relative motes keep their position when the camera crosses a bridge.
  private weather(t: number) {
    if (reduced.matches) return;
    const kind = this.region!.peaceful ? 0 : this.region!.art;
    const view = this.scene.cameras.main.worldView;
    const pigment = [0xffe79e, 0x7fe6ff, 0xff723d, 0xe5ffff, 0xffda89][kind];
    const dx = [23, 4, 13, -18, 128][kind],
      dy = [12, -9, -31, 42, 6][kind];
    const period = 1560;
    const wrap = (n: number) => ((n % period) + period) % period;
    for (let i = 0; i < 78; i++) {
      const phase = t * 0.9 + i * 3.69;
      const x =
        view.left + wrap(i * 811 + t * dx + 12 * Math.sin(phase) - view.left);
      const y =
        view.top + wrap(i * 353 + t * dy + 7 * Math.cos(phase) - view.top);
      const alpha = 0.25 + 0.2 * Math.cos(phase);
      if (kind === 4)
        this.bars
          .lineStyle(1.3, pigment, alpha)
          .lineBetween(x, y, x + 9 + (i % 24), y + 1);
      else {
        if (kind === 1 || kind === 2)
          this.bars.fillStyle(pigment, alpha * 0.25).fillCircle(x, y, 6);
        this.bars
          .fillStyle(pigment, alpha + 0.12)
          .fillEllipse(x, y, kind === 0 ? 5 : 2.5, kind === 3 ? 5 : 3);
      }
    }
  }
  // The server owns contact. A stun can set rest without an attack, so
  // never infer a hit from the recovery timer. The shadow stays on the hitbox.
  private animateBeast(
    m: Model,
    e: Beast,
    x: number,
    y: number,
    time: number,
    player: Point,
  ) {
    const boss = e.id === "boss",
      art = this.region!.art,
      k = e.kind;
    const reach = boss ? 175 : [105, 126, 207, 156][k];
    const total = boss ? 11 : [8, 5, 15, 8][k];
    const slam = boss || k === 2;
    if (e.strikeTick !== m.strikeTick) {
      m.strikeTick = e.strikeTick;
      m.contact = time;
    }
    if (e.windup !== m.windup) {
      m.windup = e.windup;
      m.tickStart = time;
    }
    const age = time - (m.contact ?? -Infinity);
    const preparing = e.windup > 0;
    const remaining = preparing
      ? Math.max(1, e.windup * 100 - (time - m.tickStart!))
      : 0;
    const progress = preparing ? 1 - remaining / (total * 100) : 0;
    const target = (preparing || age < 550) && e.aimAt ? e.aimAt : player;
    if (Math.abs(target.x - x) > 2 || Math.abs(target.y - y) > 2)
      m.direction = Math.atan2(target.y - y, target.x - x);
    const theta = m.direction ?? 0,
      dx = Math.cos(theta),
      dy = Math.sin(theta);
    const motion = !reduced.matches;
    const width = boss ? 232 : k ? 105 + k * 17 : 98;
    const pose = beastPose(
      slam ? "slam" : k === 3 ? "drain" : k === 1 ? "pounce" : "bite",
      remaining,
      age,
      Math.max(0, distance(target, e) - width * 0.32),
      !motion,
    );
    const lunge = pose.extended;
    const attackArt = k
      ? lunge
        ? "pounce"
        : "champions"
      : boss
        ? lunge || preparing
          ? "claw"
          : "beasts"
        : !lunge && preparing
          ? "claw"
          : "beasts";
    const frame =
      art +
      5 * (k ? k - 1 : boss ? (preparing && !lunge ? 1 : 2) : lunge ? 1 : 0);
    const sprite = m.sprite;
    if (sprite.texture.key !== attackArt || sprite.frame.name !== String(frame))
      sprite.setTexture(attackArt, String(frame));
    const footX = x + dx * pose.offset,
      footY = y + dy * pose.offset;
    const height = width * 0.88 * (1 - pose.compression);
    // Keep the logical position at the creature's server location. The shadow
    // follows the feet across the ground and shrinks with their height.
    sprite
      .setDisplaySize(width, height)
      .setDepth(footY)
      .setFlipX(k ? dx > 0 : dx < 0)
      .setOrigin(
        0.5 - (dx * pose.offset) / width,
        0.91 + (pose.lift - dy * pose.offset) / height,
      )
      .setRotation(dx * pose.lean);
    const g = this.ground;
    const shade = 1 - pose.lift / 82;
    g.fillStyle(0x100e0b, 0.37 * shade).fillEllipse(
      footX,
      footY,
      width * 0.8 * shade,
      width * 0.22 * shade,
    );
    if (k)
      m.label.setText(
        this.region!.elites[k - 1] +
          (preparing
            ? " · " + ["", "Vồ nhanh", "Chấn địa", "Hút sinh lực"][k]
            : ""),
      );
    if (preparing) {
      g.fillStyle(0xba3217, 0.18)
        .fillCircle(x, y, reach)
        .lineStyle(2, 0xffbb82, 0.9)
        .strokeCircle(x, y, reach);
      if (motion) {
        g.lineStyle(3, 0xffc373, 0.95)
          .beginPath()
          .arc(
            x,
            y,
            reach,
            theta - progress * Math.PI,
            theta + progress * Math.PI,
          )
          .strokePath();
        if (!slam) {
          const d = reach * 0.87;
          g.fillStyle(0xffd18b, 0.65).fillTriangle(
            x + dx * d,
            y + dy * d,
            x + dx * (d - 16) - dy * 7,
            y + dy * (d - 16) + dx * 7,
            x + dx * (d - 16) + dy * 7,
            y + dy * (d - 16) - dx * 7,
          );
        }
      }
    }
    if (age >= 360) return;
    const u = motion ? age / 360 : 0,
      alpha = 1 - age / 360;
    const color = slam ? 0xffc362 : k === 3 ? 0xec7078 : 0xfff1c3;
    if (slam) {
      g.lineStyle(4 * alpha, color, alpha).strokeCircle(
        x,
        y,
        reach * (0.18 + 0.82 * Math.sqrt(u)),
      );
      if (motion)
        for (let n = 0; n < 14; n++) {
          const a = n * 2.4,
            d = reach * (0.55 + 0.4 * u) * (1 - 0.06 * (n % 4));
          g.fillStyle(color, 0.8 * alpha).fillEllipse(
            x + Math.cos(a) * d,
            y + Math.sin(a) * d - 28 * Math.sin(u * Math.PI),
            7,
            4,
          );
        }
    } else if (k === 3) {
      // Blood threads coil back toward the caster from the committed aim.
      for (let i = -1; i <= 1; i++) {
        this.bars.lineStyle(2, color, alpha).beginPath();
        for (let n = 0; n <= 10; n++) {
          const f = Math.min(1, u + n * 0.05);
          const curl = i * 18 * Math.sin(f * Math.PI);
          const px = target.x + (footX - target.x) * f - dy * curl;
          const py =
            target.y +
            (footY - target.y) * f +
            dx * curl -
            32 -
            17 * Math.sin(f * Math.PI);
          if (!n) this.bars.moveTo(px, py);
          else this.bars.lineTo(px, py);
        }
        this.bars.strokePath();
      }
    } else {
      const d = Math.min(distance(e, target), reach);
      const cx = x + dx * d,
        cy = y + dy * d - 28;
      for (let i = -1; i <= 1; i++) {
        const a = theta + i * 0.22;
        const length = (1 - u) * (i === 0 ? 31 : 22);
        this.bars
          .fillStyle(color, alpha)
          .fillTriangle(
            cx + dx * length,
            cy + dy * length,
            cx - Math.cos(a) * length - dy * 2,
            cy - Math.sin(a) * length + dx * 2,
            cx - Math.cos(a) * length + dy * 2,
            cy - Math.sin(a) * length - dx * 2,
          );
      }
    }
  }
  update(
    s: CharacterSnapshot,
    hero: Actor,
    time: number,
    delta: number,
    mobile: boolean,
  ) {
    const p = hero.image,
      g = this.ground.clear(),
      b = this.bars.clear(),
      t = reduced.matches ? 0 : time * 0.001;
    this.attendants.forEach((npc, i) => {
      if (Math.abs(p.x - npc.x) > 15) npc.setFlipX(p.x < npc.x);
      const phase = t * 2 + i;
      npc.setDisplaySize(
        117,
        117 + (reduced.matches ? 0 : Math.sin(phase) * 1.15),
      );
      if (distance(p, npc) < 150)
        g.lineStyle(1.5, 0xffd081, 0.85).strokeEllipse(
          npc.x,
          npc.y,
          76 + 4 * Math.sin(phase),
          26,
        );
    });
    this.posts.forEach(({ x, y }, i) => {
      if (this.room && this.room !== i + 1) return;
      const close = distance(p, { x, y }) < 180;
      const npc = this.citizens[i];
      if (npc) {
        if (close) npc.motion.face({ x: p.x - x, y: p.y - y });
        npc.draw(delta);
        g.lineStyle(1.3, 0xffdb89, 0.75).strokeEllipse(
          x,
          y,
          68 + Math.sin(t * 3) * 6,
          24,
        );
        return;
      }
      if (this.region?.peaceful) {
        if (this.key === "dongphu")
          g.lineStyle(2, 0xffdd75, 0.72).strokeEllipse(
            x,
            y,
            127 + Math.sin(2 * t) * 10,
            49,
          );
        return;
      }
      this.keepers[i].setFrame(close && t % 4 < 1.5 ? 2 : 1).setFlipX(p.x < x);
      g.fillStyle(0x1c1e16, 0.33).fillEllipse(x, y, 43, 13);
      b.fillStyle(0x45d8c9, 0.18 + 0.06 * Math.sin(t * 2)).fillEllipse(
        x + 92,
        y - 93,
        62,
        73,
      );
      for (let n = 0; n < 12; n++) {
        const a = n * 2.4 + t * 0.7;
        b.fillStyle(0xc9fff4, 0.78).fillCircle(
          x + 92 + Math.cos(a) * 27,
          y - 92 + Math.sin(a) * 34,
          1.65,
        );
      }
    });
    if (!this.region) return;
    for (const walker of this.walkers) walker.update(delta);
    this.wilds?.update(
      p,
      t,
      g,
      b,
      s.story?.region === this.key ? s.story.clue : null,
    );
    this.details?.update();
    this.weather(t);
    const target = this.target(p);
    const focus = s.encounter.aimAt ?? target;
    if (focus && s.encounter.response === "strike")
      hero.motion.face({ x: focus.x - p.x, y: focus.y - p.y });
    hero.stance = stance(s.encounter.response, s.encounter.recovery);
    this.effects!.update(
      s,
      p,
      focus
        ? focus.x < p.x
          ? -1
          : 1
        : Math.sin(hero.motion.angle) < 0
          ? -1
          : 1,
      time,
    );
    hero.stance = this.effects!.stance ?? hero.stance;
    hero.grip = this.effects!.grip;
    hero.draw(delta);
    this.drawCart(this.cart!, s.journey.job === "escort", p);
    // Labels test against each other, so exclude distant monsters before
    // placing them. Keep the full entity list for navigation and minimap.
    const view = this.scene.cameras.main.worldView;
    const visible = this.entities.filter((e) => {
      if ("body" in e) return true;
      const m = this.models.get(e.id)!;
      const near =
        e.x >= view.left - 260 &&
        e.x <= view.right + 260 &&
        e.y >= view.top - 260 &&
        e.y <= view.bottom + 310;
      if (near !== m.sprite.visible) {
        m.sprite.setVisible(near).setPosition(e.x, e.y);
        m.label.setVisible(near);
        m.windup = undefined;
        m.contact = undefined;
      }
      if (!near) m.strikeTick = e.strikeTick;
      return near;
    });
    // Keep the name, skill warning and health bar together. Reserve the
    // characters' silhouettes before placing labels, even during melee.
    const occupied = [
      {
        x: p.x,
        top: p.y - (hero.ride ? 132 : 98),
        bottom: p.y + 6,
        r: hero.ride ? 63 : 34,
      },
    ];
    for (const e of visible) {
      const player = "body" in e,
        big = e.id === "boss",
        riding = player && !!e.ride;
      occupied.push({
        x: e.x,
        top:
          e.y - (big ? 194 : player ? (riding ? 128 : 97) : 75 + e.kind * 13),
        bottom: e.y + 6,
        r: big ? 85 : riding ? 63 : 39,
      });
    }
    for (const e of visible) {
      const m = this.models.get(e.id)!;
      const { sprite, label } = m,
        boss = e.id === "boss",
        peer = "body" in e;
      const factor = distance(sprite, e) > 180 ? 1 : Math.min(1, delta / 78);
      sprite.x += (e.x - sprite.x) * factor;
      sprite.y += (e.y - sprite.y) * factor;
      const x = sprite.x,
        y = sprite.y,
        h = boss
          ? 211
          : peer
            ? e.ride && !s.journey.room
              ? 139
              : 112
            : e.kind
              ? 100 + e.kind * 13
              : 90;
      if (peer) {
        const actor = m.actor!;
        actor.originId = e.originId;
        actor.gear = e.gear;
        actor.ride = s.journey.room ? "" : e.ride;
        actor.stance = stance(e.response, e.recovery);
        if (e.response === "strike")
          actor.motion.face({
            x: (e.aimAt?.x ?? p.x) - x,
            y: (e.aimAt?.y ?? p.y) - y,
          });

        this.drawCart(m.cart!, e.job === "escort", sprite);
        m.effects!.update(e, sprite, p.x < x ? -1 : 1, time);
        actor.stance = m.effects!.stance ?? actor.stance;
        actor.grip = m.effects!.grip;
        actor.draw(delta);
        label.setText(
          (e.job === "escort"
            ? "〔Tiêu〕"
            : e.job === "raid"
              ? "〔Cướp〕"
              : "") + e.name,
        );
      } else {
        this.animateBeast(m, e, x, y, time, p);
      }
      if (target?.id === e.id)
        g.lineStyle(2.6, 0xffda83, 0.93).strokeEllipse(
          x,
          y,
          boss ? 212 : 104,
          boss ? 72 : 39,
        );
      // A selected boss already has its name and health on the phone HUD.
      if (boss) {
        label.setVisible(!mobile || target?.id !== e.id);
        if (!label.visible) continue;
      }
      const width = boss ? 154 : 82;
      const r = Math.max(label.width, width) * 0.5 + 5;
      let left = x,
        bar = y - h;
      const hits = (cx: number, cy: number) =>
        occupied.some(
          (o) =>
            Math.abs(o.x - cx) < o.r + r &&
            cy + 9 > o.top &&
            cy - label.height - 2 < o.bottom,
        );
      if (hits(left, bar)) {
        const sign = x < p.x ? -1 : 1;
        const shifts = [sign * (r + 49), -sign * (r + 49), 0];
        outer: for (let row = 0; row < 10; row++) {
          for (const shift of shifts) {
            if (hits(x + shift, bar - row * 36)) continue;
            left = x + shift;
            bar -= row * 36;
            break outer;
          }
        }
        b.lineStyle(1, 0xf7df9c, 0.7).lineBetween(x, y - h + 14, left, bar + 7);
      }
      label.setPosition(left, bar);
      occupied.push({
        x: left,
        top: bar - label.height - 3,
        bottom: bar + 10,
        r,
      });
      b.fillStyle(0x241910, 0.95).fillRect(
        left - width / 2 - 1,
        bar,
        width + 2,
        7,
      );
      b.fillStyle(peer ? 0xed9e4a : 0xdd5245).fillRect(
        left - width / 2,
        bar + 1,
        (width * e.hp) / (peer ? e.maxHp : e.max),
        5,
      );
    }
  }
}
