import { TouchPrediction } from "./joystick-motion";
import { GroundDetail } from "./terrain-detail";
import { cue } from "./sound";
import { entries } from "./collection";
import { Frontier, preloadFrontier, distance } from "./frontier";
import Phaser from "phaser";
import { preferences } from "./preferences";

import {
  CreekBanks,
  Roadside,
  fieldObject,
  preloadCreek,
  visibleCart,
} from "./creek";
import { Actor, Pedestrian } from "./actors/actor";
import { loadArtwork, paintPortrait } from "./actors/paint";
import type {
  CharacterSnapshot,
  Content,
  OriginDefinition,
  Point,
} from "../../../packages/protocol";

export interface Nearby {
  id: string;
  action:
    | "decipher"
    | "story"
    | "post"
    | "warden"
    | "shop"
    | "contact"
    | "gather"
    | "inspect"
    | "engage"
    | "courier";
  name: string;
  distance: number;
}
export class CreekScene extends Phaser.Scene {
  private resolveReady!: () => void;
  readonly ready = new Promise<void>((resolve) => {
    this.resolveReady = resolve;
  });
  private content!: Content;
  private origin!: OriginDefinition;
  private snapshot: CharacterSnapshot | null = null;
  private player!: Phaser.GameObjects.Image;
  private hero!: Actor;
  private get zone() {
    return this.content.worlds[this.origin.lens];
  }
  frontier!: Frontier;
  private homeObjects: Phaser.GameObjects.GameObject[] = [];
  private get land() {
    return this.frontier?.region ?? this.zone;
  }
  private vendor!: Actor;
  private shopLabel!: Phaser.GameObjects.Text;
  private shopWaveAt = 0;
  private extension!: Phaser.Textures.CanvasTexture;
  private detail?: GroundDetail;
  private floor!: Phaser.GameObjects.Image;
  private eave!: Phaser.GameObjects.Image;
  private banks!: CreekBanks;
  private roadside!: Roadside;
  private passers: Pedestrian[] = [];
  private sampleAge = 0;
  private sampleTick?: number;
  private velocity = { x: 0, y: 0 };
  private stepDistance = 0;
  private density = 1;
  private mobile = false;
  private prediction = new TouchPrediction();
  private movementAck = -1;
  private speaking = false;
  private nextGesture = 0;
  private closeToNpc = false;
  private storyLabel!: Phaser.GameObjects.Text;
  private scholar!: Actor;
  private cairn!: Phaser.GameObjects.Container;
  private contactLabel!: Phaser.GameObjects.Text;
  private marker!: Phaser.GameObjects.Graphics;
  private npc!: Actor;
  private targets = new Map<string, Phaser.GameObjects.Container>();
  private clues!: Phaser.GameObjects.Container;
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  private waypoints: Point[] = [];
  private lastProgress?: Point;
  private stalledSince = 0;
  private trackedPoint?: Point;
  private stopRange = 128;
  private nextTrack = 0;
  private remote: Point = { x: 680, y: 855 };
  private touch: Point = { x: 0, y: 0 };
  private direction: Point = { x: 0, y: 0 };
  private activePlayer = false;
  locked = false;
  onHallDoor: () => void = () => {};
  onNearby: (nearby: Nearby | null, anchor?: Point) => void = () => {};
  constructor(content: Content) {
    super("Creek");
    this.content = content;
    this.origin = content.origins[0];
  }
  preload() {
    preloadCreek(this);
    preloadFrontier(this);
  }
  create() {
    this.cameras.main.setBackgroundColor("#536254");
    const world = this.zone;
    this.floor = this.add
      .image(0, 0, "herbs")
      .setOrigin(0)
      .setDisplaySize(1920, world.height)
      .setDepth(-100);
    this.extension = this.textures.createCanvas("east-bank", 1536, 1024)!;
    this.add
      .image(1760, 0, this.extension)
      .setOrigin(0)
      .setDisplaySize(1920, 1280)
      .setDepth(-99.5);
    this.vendor = new Actor(this, world.vendor, "herbalist", -0.72, 4);
    this.shopLabel = this.add
      .text(0, 0, "", {
        fontFamily: "Georgia, serif",
        fontSize: "17px",
        resolution: 2,
        color: "#ffe2a0",
        stroke: "#231708",
        strokeThickness: 4,
        align: "center",
      })
      .setDepth(3500)
      .setOrigin(0.5, 1);
    this.paintEastBank();

    this.add
      .rectangle(0, 0, world.width, world.height, 0x153333, 0.13)
      .setOrigin(0)
      .setDepth(-99);
    // Reuse the painted roof at foreground depth where the eave overhangs the path.
    this.eave = this.add
      .image(0, 0, "herbs")
      .setOrigin(0)
      .setDisplaySize(1920, world.height)
      .setCrop(210, 678, 204, 94)
      .setDepth(858)
      .setTint(0xe2e6e6);
    this.banks = new CreekBanks(this);
    this.roadside = new Roadside(this, world.cart);
    this.hero = new Actor(this, world.spawn, "male", 0.68);
    this.player = this.hero.image;
    this.npc = new Actor(this, world.contact, this.origin.lens, 0.65, 1.3);
    this.passers = [
      new Pedestrian(
        this,
        "villager",
        { x: 2220, y: 812 },
        { x: 2520, y: 694 },
        6.9,
        1.9,
      ),
      new Pedestrian(
        this,
        "porter",
        { x: 2750, y: 746 },
        { x: 3290, y: 705 },
        8.2,
        5.6,
      ),
      new Pedestrian(
        this,
        "villager",
        { x: 2550, y: 936 },
        { x: 3110, y: 877 },
        10.2,
        17.1,
      ),
      new Pedestrian(
        this,
        "porter",
        { x: 916, y: 582 },
        { x: 1232, y: 546 },
        6.3,
        3.5,
      ),
      new Pedestrian(
        this,
        "villager",
        { x: 580, y: 1082 },
        { x: 1210, y: 1040 },
        9.7,
        20.6,
      ),
    ];
    this.contactLabel = this.add
      .text(world.contact.x, world.contact.y - 112, this.origin.contactName, {
        fontFamily: "Georgia, serif",
        fontSize: "17px",
        resolution: 2,
        color: "#fff0c3",
        stroke: "#20190e",
        strokeThickness: 4,
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0.5, 1)
      .setDepth(4500);
    this.scholar = new Actor(this, { x: 2200, y: 788 }, "male", -0.6);
    this.scholar.gear = [...Array(11).fill(""), "robe8"];
    this.cairn = fieldObject(this, 6, 76).setPosition(3305, 824).setDepth(824);
    this.storyLabel = this.add
      .text(0, 0, "", {
        fontFamily: "Georgia, serif",
        fontSize: "17px",
        resolution: 2,
        color: "#ffe6a3",
        stroke: "#21170f",
        strokeThickness: 4,
        backgroundColor: "#162b25cc",
        padding: { x: 10, y: 5 },
      })
      .setDepth(4501)
      .setOrigin(0.5, 1);
    this.marker = this.add.graphics().setDepth(10000);
    this.buildTargets();
    const keyNames = ["W", "A", "S", "D", "UP", "DOWN", "LEFT", "RIGHT"];
    keyNames.forEach((name) => {
      this.keys[name] = this.input.keyboard!.addKey(name, false);
    });
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (!this.activePlayer || this.locked) return;
      const click = { x: p.worldX, y: p.worldY };
      if (
        !this.frontier.region &&
        distance(click, {
          x: this.frontier.warden.x,
          y: this.frontier.warden.y - 50,
        }) < 67
      ) {
        this.goToPost(this.frontier.warden);
        return;
      }
      const clue = this.localClue();
      if (
        clue &&
        Math.abs(clue.point.x - click.x) < 65 &&
        click.y > clue.point.y - 140 &&
        click.y < clue.point.y + 30
      ) {
        this.goToClue();
        return;
      }
      const hall = this.frontier.hall;
      if (hall && Math.abs(click.x - hall.x) < 129 && click.y > hall.y + 310) {
        this.onHallDoor();
        return;
      }
      const post = this.frontier.posts.find(
        (v) =>
          Math.abs(v.x + 32 - click.x) < 115 &&
          click.y > v.y - 183 &&
          click.y < v.y + 35,
      );
      const victim = this.frontier.region
        ? this.frontier.pick(click)
        : undefined;
      if (
        post &&
        !hall &&
        this.snapshot?.journey.region === "thamlang" &&
        distance(this.remote, post) <= 98 &&
        click.y < post.y - 123
      ) {
        this.onHallDoor();
        return;
      }
      if (post && !victim) {
        this.goToPost(post);
        return;
      }
      if (this.frontier.region) {
        if (victim) this.goToTarget(victim.id);
        else {
          this.frontier.selected = "";
          this.trackedPoint = undefined;
          this.navigate(click);
        }
        return;
      }
      const world = this.zone;
      const step = this.snapshot?.story;
      if (
        step &&
        !step.region &&
        Math.abs(step.target.x - click.x) < 66 &&
        click.y > step.target.y - 153 &&
        click.y < step.target.y + 30
      ) {
        this.goToObjective();
        return;
      }
      const object = [
        world.vendor,
        world.contact,
        world.clue,
        ...(this.snapshot && visibleCart(this.snapshot) ? [world.cart] : []),
        ...world.targets,
      ].find(
        (point) =>
          Math.abs(point.x - p.worldX) < (point === world.cart ? 90 : 36) &&
          p.worldY >
            point.y -
              (point === world.vendor ||
              point === world.contact ||
              point === world.cart
                ? 120
                : 68) &&
          p.worldY < point.y + (point === world.cart ? 40 : 20),
      );
      // Stop beside the NPC so the player does not hide their portrait.
      const destination =
        object === world.vendor
          ? this.shopApproach()
          : object === world.contact
            ? { x: object.x + 68, y: object.y + 8 }
            : object === world.cart
              ? { x: object.x - 68, y: object.y }
              : (object ?? { x: p.worldX, y: p.worldY });
      this.waypoints = this.pathTo(destination);
    });
    this.cameras.main.setBounds(0, 0, this.zone.width, this.zone.height);
    this.scale.on("resize", () => this.resizeCamera());
    this.resolveReady();
    this.resizeCamera();
  }
  private paintEastBank() {
    const { lens } = this.origin,
      v = this.zone.vendor;
    const ctx = this.extension.getContext();
    ctx.clearRect(0, 0, 1536, 1024);
    ctx.drawImage(
      this.textures.get(lens + "-east").getSourceImage() as HTMLImageElement,
      0,
      0,
      1536,
      1024,
    );
    ctx.save();
    ctx.globalCompositeOperation = "destination-in";
    const fade = ctx.createLinearGradient(0, 0, 126, 0);
    fade.addColorStop(0, "transparent");
    fade.addColorStop(1, "black");
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 1536, 1024);
    ctx.restore();
    this.extension.refresh();
    this.vendor.body = (
      {
        herbs: "herbalist",
        logistics: "grocer",
        courtyard: "weaver",
        tracks: "fisher",
      } as const
    )[lens];
    this.vendor.snap(v);
    this.shopLabel
      .setText([v.name, "〔 " + v.shop + " 〕"])
      .setPosition(v.x, v.y - 109);
  }
  private shopApproach() {
    const v = this.zone.vendor;
    return { x: v.x - 46, y: v.y + 54 };
  }
  goToShop() {
    if (!this.locked) this.waypoints = this.pathTo(this.shopApproach());
  }
  setOrigin(origin: OriginDefinition) {
    this.origin = origin;
    if (this.npc) {
      this.floor.setTexture(origin.lens).setDisplaySize(1920, this.zone.height);
      this.paintEastBank();
      this.eave.setVisible(origin.lens === "herbs");
      this.banks.select(origin.lens);
      this.roadside.relocate(this.zone.cart);
      this.npc.body = origin.lens;
      this.npc.snap(this.zone.contact);
      this.contactLabel.setPosition(
        this.zone.contact.x,
        this.zone.contact.y - 112,
      );
      this.buildTargets();
      this.contactLabel.setText(origin.contactName);
    }
  }
  setSnapshot(snapshot: CharacterSnapshot, tick?: number) {
    const changed =
      this.snapshot?.journey.region !== snapshot.journey.region ||
      this.snapshot?.journey.room !== snapshot.journey.room;
    this.snapshot = snapshot;
    const step = snapshot.story?.region ? null : snapshot.story;
    this.scholar.image.setVisible(step?.index === 2);
    this.cairn.setVisible(step?.index === 4);
    this.storyLabel.setVisible(!!step);
    if (step)
      this.storyLabel
        .setText(
          "◆ " +
            [
              "Mẫu nước",
              this.origin.contactName,
              "Tống Vi",
              "Trạm Bắc",
              "Khe Cạn",
            ][step.index],
        )
        .setPosition(
          step.target.x,
          step.target.y - ([1, 2].includes(step.index) ? 115 : 78),
        );
    this.contactLabel.setVisible(step?.index !== 1);
    this.hero.body = snapshot.body;
    this.hero.originId = snapshot.originId;
    this.hero.gear = snapshot.practice.gear;
    this.hero.ride = snapshot.journey.room ? "" : snapshot.practice.ride;
    if (changed) {
      this.stop();
      this.detail?.destroy();
      this.detail = undefined;
      if (!this.frontier)
        this.homeObjects = this.children.list.filter(
          (o) => o !== this.player && o !== this.marker,
        );
      else this.frontier.destroy();
      for (const obj of this.homeObjects)
        obj.cameraFilter = snapshot.journey.region ? this.cameras.main.id : 0;
      this.frontier = new Frontier(
        this,
        this.content,
        snapshot.journey.region,
        this.zone.warden,
        snapshot.journey.room,
      );
      if (
        !snapshot.journey.region &&
        document.documentElement.classList.contains("touch-game")
      ) {
        this.detail = new GroundDetail(
          this,
          {
            width: this.zone.width,
            height: this.zone.height,
            art: 0,
            peaceful: false,
            home: true,
          },
          this.origin.lens,
          this.extension.getContext().canvas,
        );
      }
      this.hero.stance = undefined;
      this.marker.clear();
    }
    if (changed || !this.activePlayer) {
      this.remote = { x: snapshot.x, y: snapshot.y };
      this.sampleTick = tick;
      this.velocity = { x: 0, y: 0 };
      this.prediction.reset(snapshot);
      this.hero.snap(snapshot);
      this.activePlayer = true;
      this.resizeCamera();
    } else this.setPosition(snapshot.x, snapshot.y, tick);
    for (const [id, node] of this.targets) {
      node.setVisible(
        !snapshot.quest.collected.includes(id) || this.origin.lens !== "herbs",
      );
      (node.getAt(1) as Phaser.GameObjects.Graphics).setVisible(
        snapshot.quest.state === "ACTIVE" &&
          !snapshot.quest.collected.includes(id),
      );
      node.setAlpha(snapshot.quest.collected.includes(id) ? 0.5 : 1);
    }
    this.clues.setAlpha(
      snapshot.knowledge.some((k) => k.id === "K_VUSALT_OBSERVED") ? 0.45 : 1,
    );
  }
  movementFrame(seq: number, speed?: number) {
    this.movementAck = seq;
    this.prediction.speed = speed ?? this.prediction.speed;
  }
  sentMovement(seq: number, input: Point, now: number) {
    this.prediction.noteSent(seq, input, now);
  }
  setPosition(x: number, y: number, tick?: number) {
    // Simulation ticks are 50 ms. Never infer speed from packet arrival times.
    if (tick == null && x === this.remote.x && y === this.remote.y) return;
    const elapsed =
      tick != null && this.sampleTick != null
        ? (tick - this.sampleTick) * 50
        : 100;
    const dx = x - this.remote.x,
      dy = y - this.remote.y;
    this.sampleTick = tick;
    this.remote = { x, y };
    this.sampleAge = 0;
    this.prediction.confirm(
      this.remote,
      this.movementAck,
      this.prediction.speed,
      performance.now(),
    );
    const snap =
      distance(this.player, this.remote) >
      Math.max(160, this.prediction.speed * 0.6);
    this.velocity =
      !snap && elapsed > 0 && elapsed <= 200
        ? { x: dx / elapsed, y: dy / elapsed }
        : { x: 0, y: 0 };
    if (snap) {
      this.prediction.reset(this.remote);
      this.hero.snap(this.remote);
    }
  }

  private followPosition(delta: number) {
    this.sampleAge += delta;
    const p = this.player,
      v = this.velocity;
    // Continue a confirmed stride through a late packet, at most one extra
    // server tick. Never extend a stop, a turn, or a stride through a wall.
    const along = v.x * this.direction.x + v.y * this.direction.y;
    const lead = along > 0 ? Math.min(50, Math.max(0, this.sampleAge - 65)) : 0;
    let x = this.remote.x + v.x * lead,
      y = this.remote.y + v.y * lead;
    if (
      lead > 0 &&
      (x < 45 ||
        y < 45 ||
        x > this.land.width - 45 ||
        y > this.land.height - 45 ||
        this.blocked(x, y, 14))
    ) {
      ({ x, y } = this.remote);
    }
    const predicted = this.prediction.advance(
      delta,
      performance.now(),
      (from, dx, dy) => {
        let { x, y } = from;
        const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5));
        for (let i = 0; i < steps; i++) {
          const hall = this.frontier.hall;
          if (hall) {
            x = Phaser.Math.Clamp(x + dx / steps, hall.x - 360, hall.x + 360);
            y = Phaser.Math.Clamp(y + dy / steps, hall.y - 15, hall.y + 280);
          } else {
            const nx = Phaser.Math.Clamp(
              x + dx / steps,
              45,
              this.land.width - 45,
            );
            if (!this.blocked(nx, y, 14)) x = nx;
            const ny = Phaser.Math.Clamp(
              y + dy / steps,
              45,
              this.land.height - 45,
            );
            if (!this.blocked(x, ny, 14)) y = ny;
          }
        }
        return { x, y };
      },
    );
    if (predicted) {
      x = predicted.x;
      y = predicted.y;
    }
    const f = predicted ? 1 : 1 - Math.exp(-delta / 36);
    const dx = x - p.x,
      dy = y - p.y;
    const blend = Math.abs(dx) + Math.abs(dy) < 0.12 ? 1 : f;
    p.x += dx * blend;
    p.y += dy * blend;
    const moved = Math.hypot(dx, dy) * blend;
    if (moved > 0.1 && moved < 26) this.stepDistance += moved;
    if (this.stepDistance >= 52) {
      this.stepDistance %= 52;
      cue("step");
    }
  }
  navigate(point: Point) {
    if (this.locked) return;
    if (!this.frontier.selected) this.trackedPoint = undefined;
    this.lastProgress = undefined;
    this.waypoints = this.pathTo(point);
  }
  private localClue() {
    const step = this.snapshot?.story;
    return step?.region && step.region === this.snapshot?.journey.region
      ? step.clue
      : null;
  }
  goToClue() {
    const clue = this.localClue();
    if (!clue) return;
    this.frontier.selected = "";
    this.navigate({ x: clue.point.x - 46, y: clue.point.y + 39 });
  }
  goToPost(point: Point) {
    this.frontier.selected = "";
    this.navigate({ x: point.x - 48, y: point.y + 44 });
  }
  goToTarget(id: string, following = false) {
    const target = this.frontier.entities.find((v) => v.id === id);
    if (!target) return;
    const reach = Math.max(
      148,
      ...(this.snapshot?.practice.gear.slice(0, 8) ?? []).map(
        (k) => entries.get(k)?.reach ?? 0,
      ),
    );
    if (!following)
      this.stopRange = this.frontier.selected === id ? 128 : reach - 20;
    this.frontier.selected = id;
    this.trackedPoint = { x: target.x, y: target.y };
    this.nextTrack = this.time.now + 500;
    if (distance(this.remote, target) < this.stopRange) {
      this.stop();
      return;
    }
    const d = distance(this.remote, target);
    const near = {
      x: target.x + ((this.remote.x - target.x) * (this.stopRange - 35)) / d,
      y: target.y + ((this.remote.y - target.y) * (this.stopRange - 35)) / d,
    };
    this.navigate(this.blocked(near.x, near.y) ? target : near);
  }
  strikeTarget() {
    if (!this.frontier?.region) return;
    return this.frontier.target(this.remote)?.id;
  }
  goToCart() {
    if (this.locked) return;
    const { x, y } = this.zone.cart;
    this.waypoints = this.pathTo({ x: x - 68, y });
  }
  setTouch(x: number, y: number) {
    // Taking the stick cancels navigation even before it leaves the dead zone.
    // Keep the combat selection so the other thumb can still strike it.
    this.trackedPoint = undefined;
    this.waypoints = [];
    this.prediction.setInput({ x, y }, this.player, performance.now());
    this.touch = { x, y };
    this.direction = this.touch;
  }
  movement(): Point {
    return this.direction;
  }
  stop() {
    this.prediction.reset(this.remote);
    this.trackedPoint = undefined;
    this.waypoints = [];
    this.touch = { x: 0, y: 0 };
    this.direction = { x: 0, y: 0 };
  }
  afterRender() {
    return new Promise<void>((resolve) =>
      this.game.events.once(Phaser.Core.Events.POST_RENDER, () => resolve()),
    );
  }
  goToObjective() {
    if (this.locked || !this.snapshot) return;
    const q = this.snapshot.quest;
    if (q.state === "COMPLETED") {
      const step = this.snapshot.story;
      if (!step) return;
      if (step.region) {
        this.goToPost(
          step.region === this.snapshot.journey.region
            ? step.target
            : this.frontier.nearestPost(this.remote),
        );
        return;
      }
      const { x, y } = step.target;
      const near = { x: x + (step.index === 1 ? 64 : -55), y: y + 10 };
      this.waypoints = this.pathTo(near);
      if (!this.waypoints.length) this.waypoints = this.pathTo(step.target);
      return;
    }
    const target =
      q.state === "ACTIVE"
        ? this.zone.targets.find((t) => !q.collected.includes(t.id))
        : null;
    this.waypoints = this.pathTo(
      target ?? { x: this.zone.contact.x + 64, y: this.zone.contact.y + 10 },
    );
  }
  resizeCamera() {
    const camera = this.cameras.main;
    this.density = this.scale.width / Math.max(1, this.game.canvas.clientWidth);
    const width = this.scale.width / this.density;
    this.mobile = document.documentElement.classList.contains("touch-game");
    if (this.activePlayer) {
      const hall = this.frontier.hall;
      if (hall) {
        camera.setBounds(hall.x - 600, hall.y - 366, 1200, 800);
        camera.setZoom(
          Math.max(this.scale.width / 1200, this.scale.height / 800),
        );
        camera.centerOn(this.player.x, this.player.y);
        camera.startFollow(this.player, false, 0.14, 0.14);
        return;
      }
      camera.setBounds(0, 0, this.land.width, this.land.height);
      camera.setZoom(
        Math.max(
          this.scale.width / this.land.width,
          this.scale.height / this.land.height,
          (this.density * (width < 950 ? 0.75 : 1) * preferences.zoom) / 100,
        ),
      );
      camera.centerOn(this.player.x, this.player.y);
      camera.startFollow(this.player, false, 0.12, 0.12);
    } else {
      camera.stopFollow();
      camera.setZoom(Math.max(0.55 * this.density, this.scale.width / 2300));
      camera.centerOn(900, 650);
    }
  }
  update(time: number, delta: number) {
    if (!this.player) return;
    let dx = 0,
      dy = 0;
    if (
      this.activePlayer &&
      !this.locked &&
      document.visibilityState === "visible"
    ) {
      dx =
        (this.keys.D.isDown || this.keys.RIGHT.isDown ? 1 : 0) -
        (this.keys.A.isDown || this.keys.LEFT.isDown ? 1 : 0);
      dy =
        (this.keys.S.isDown || this.keys.DOWN.isDown ? 1 : 0) -
        (this.keys.W.isDown || this.keys.UP.isDown ? 1 : 0);
      if (dx || dy) this.waypoints = [];
      else if (this.touch.x || this.touch.y) {
        dx = this.touch.x;
        dy = this.touch.y;
      } else if (this.waypoints.length) {
        // Replan from the authoritative position if a collision or displacement
        // leaves a waypoint on the far side of a corner.
        if (this.frontier.region) {
          if (
            !this.lastProgress ||
            distance(this.lastProgress, this.remote) > 6
          ) {
            this.lastProgress = this.remote;
            this.stalledSince = time;
          } else if (time - this.stalledSince > 700) {
            this.waypoints = this.pathTo(
              this.waypoints[this.waypoints.length - 1],
            );
            this.stalledSince = time;
          }
        }
        // A moving quarry can cross the original route. Stop at striking range.
        if (this.trackedPoint && this.frontier.selected) {
          const prey = this.frontier.entities.find(
            (e) => e.id === this.frontier.selected,
          );
          if (
            !prey ||
            distance(this.remote, prey) <
              this.stopRange + (prey.id === "boss" ? 47 : 0)
          ) {
            this.stop();
          } else if (
            time >= this.nextTrack &&
            distance(prey, this.trackedPoint) > 90
          ) {
            this.goToTarget(prey.id, true);
          }
        }
        if (this.waypoints.length) {
          const target = this.waypoints[0],
            distance = Math.hypot(
              target.x - this.remote.x,
              target.y - this.remote.y,
            );
          const turn = this.frontier.region && this.waypoints.length > 1;
          if (distance < (turn ? 10 : 24)) this.waypoints.shift();
          else {
            // Ease into a turn while the next 10 Hz position is in flight.
            const divisor = turn ? Math.max(distance, 43) : distance;
            dx = (target.x - this.remote.x) / divisor;
            dy = (target.y - this.remote.y) / divisor;
          }
        }
      }
    }
    const length = Math.max(1, Math.hypot(dx, dy));
    this.direction = { x: dx / length, y: dy / length };
    if (this.activePlayer) {
      this.followPosition(delta);
      const follow = 1 - Math.exp(-delta / 108);
      const camera = this.cameras.main;
      camera.setLerp(follow, follow);
      // Leave room above a nearby boss for its antlers and windup. Keep the
      // hero above the bottom controls on the shortest landscape screens.
      if (
        this.mobile &&
        this.frontier.region &&
        !this.frontier.region.peaceful
      ) {
        const boss = this.frontier.field?.mobs.find((m) => m.id === "boss");
        const weight = boss
          ? Phaser.Math.Clamp((365 - distance(boss, this.remote)) / 125, 0, 1)
          : 0;
        const lift = Math.min(82, (camera.height * 0.155) / camera.zoom);
        camera.setFollowOffset(0, weight * lift);
      }
      if (this.snapshot)
        this.frontier.update(
          this.snapshot,
          this.hero,
          time,
          delta,
          this.mobile,
        );
      if (!this.frontier.region) {
        this.detail?.update();
        this.banks.update(time);
        if (this.snapshot)
          this.roadside.update(this.snapshot, this.hero, time, delta);
        this.animatePeople(time, delta);
        if (this.scholar.image.visible) this.scholar.draw(delta);
      }
      this.marker.clear();
      const nearby = this.nearest();
      let anchor: Point | undefined;
      if (nearby && !this.locked) {
        const target =
          nearby.action === "decipher"
            ? this.localClue()!.point
            : nearby.action === "story"
              ? this.snapshot!.story!.target
              : nearby.action === "warden"
                ? this.frontier.warden
                : nearby.action === "post"
                  ? this.frontier.nearestPost(this.remote)
                  : nearby.action === "shop"
                    ? this.zone.vendor
                    : nearby.action === "engage" || nearby.action === "courier"
                      ? this.zone.cart
                      : nearby.action === "contact"
                        ? this.zone.contact
                        : nearby.action === "inspect"
                          ? this.zone.clue
                          : this.zone.targets.find((t) => t.id === nearby.id)!;
        const cam = this.cameras.main;
        anchor = {
          x: Math.round(
            ((target.x - cam.worldView.x) * cam.zoom) / this.density,
          ),
          // The approach point at a station is south of its keeper.
          // Keep the interaction below both sets of feet, even during a cast.
          y: Math.round(
            (((nearby.action === "post" || nearby.action === "decipher"
              ? Math.max(target.y, this.player.y)
              : target.y) -
              cam.worldView.y) *
              cam.zoom) /
              this.density,
          ),
        };
        this.marker
          .lineStyle(1.5, 0xe7e0cc, 0.75)
          .strokeEllipse(target.x, target.y + 3, 58, 24);
      }
      this.onNearby(nearby, anchor);
    }
  }
  converse(
    active: boolean,
    portrait?: CanvasRenderingContext2D,
    courier = false,
  ) {
    if (active && portrait) paintPortrait(portrait, courier, this.origin.lens);
    this.roadside.speak(active && courier);
    if (active && courier) {
      this.hero.play("listen", this.zone.cart);
      return;
    }
    this.speaking = active;
    if (active) {
      this.hero.play("listen", this.npc.image);
      this.npc.play("speak", this.player);
    } else {
      this.hero.motion.stopTalking();
      this.npc.motion.stopTalking();
    }
  }
  async act(action: string, targetId?: string) {
    if (action === "claim" || action === "accept") {
      this.hero.play("offer", this.npc.image);
      this.npc.play("offer", this.player);
      this.nextGesture = this.time.now + 3200;
    } else if (action === "inspect" || action === "gather") {
      const world = this.zone;
      const source =
        action === "inspect"
          ? world.clue
          : world.targets.find((t) => t.id === targetId);
      this.hero.play(
        action === "gather" && this.origin.lens === "herbs"
          ? "gather"
          : "inspect",
        source,
      );
      // Only present the confirmed harvest when the reaching hand is down.
      await new Promise<void>((resolve) => this.time.delayedCall(430, resolve));
    }
  }
  private animatePeople(time: number, delta: number) {
    const relative = {
      x: this.player.x - this.npc.image.x,
      y: this.player.y - this.npc.image.y,
    };
    const near =
      Math.hypot(relative.x, relative.y) < (this.closeToNpc ? 158 : 112);
    if (!this.speaking) {
      if (near && !this.closeToNpc) {
        this.npc.play("greet", this.player);
        this.nextGesture = time + 4500;
      } else if (time > this.nextGesture) {
        this.npc.play("work");
        this.nextGesture = time + 6200;
      }
    }
    this.closeToNpc = near;
    if (near) this.npc.motion.face(relative);
    else this.npc.motion.face({ x: 1, y: 1 });
    const v = this.zone.vendor;
    if (
      Math.abs(v.x - this.player.x) <
      this.cameras.main.worldView.width / 2 + 140
    ) {
      const close = Math.hypot(v.x - this.player.x, v.y - this.player.y) < 175;
      this.vendor.motion.face(
        close
          ? { x: this.player.x - v.x, y: this.player.y - v.y }
          : { x: -1, y: 1 },
      );
      if (time > this.shopWaveAt) {
        this.vendor.play(close ? "greet" : "work");
        this.shopWaveAt = time + (close ? 3300 : 5400);
      }
      this.vendor.draw(delta);
    }
    this.hero.draw(delta);
    this.npc.draw(delta);
    this.passers.forEach((p) => p.update(delta));
  }
  nearest(): Nearby | null {
    if (!this.snapshot || this.snapshot.encounter.state === "ACTIVE")
      return null;
    const { x, y } = this.remote;
    const post = this.frontier.nearestPost(this.remote);
    const clue = this.localClue();
    if (clue && distance(this.remote, clue.point) <= 98)
      return {
        id: "clue" + this.snapshot.story!.index,
        action: "decipher",
        name: "Xem " + clue.name,
        distance: distance(this.remote, clue.point),
      };
    const d = distance(this.remote, post);
    if (d <= 98)
      return {
        id: "post:" + post.name,
        action: "post",
        name: post.name,
        distance: d,
      };
    if (this.frontier.region) return null;
    const step = this.snapshot.story;
    if (step && !step.region) {
      const d = distance(this.remote, step.target);
      if (d <= 98)
        return {
          id: "story" + step.index,
          action: "story",
          name: step.action,
          distance: d,
        };
    }
    const candidates: Nearby[] = [
      {
        id: "warden",
        action: "warden",
        name: "Gặp người giữ động",
        distance: distance(this.remote, this.frontier.warden),
      },
      {
        id: "vendor",
        action: "shop",
        name: this.zone.vendor.shop,
        distance: Math.hypot(x - this.zone.vendor.x, y - this.zone.vendor.y),
      },
      {
        id: "contact",
        action: "contact",
        name: this.origin.contactName,
        distance: Math.hypot(x - this.zone.contact.x, y - this.zone.contact.y),
      },
    ];
    if (this.snapshot.quest.state === "ACTIVE")
      for (const t of this.zone.targets) {
        if (!this.snapshot.quest.collected.includes(t.id))
          candidates.push({
            id: t.id,
            action: "gather",
            name: this.origin.targetName,
            distance: Math.hypot(x - t.x, y - t.y),
          });
      }
    if (visibleCart(this.snapshot) && !this.snapshot.encounter.metCourier) {
      const waiting = this.snapshot.encounter.state === "WAITING";
      const cart = this.zone.cart;
      candidates.push({
        id: "cart",
        action: waiting ? "engage" : "courier",
        name: waiting ? "Cứu xe lương" : "Trò chuyện với Diệp Ninh",
        distance: Math.hypot(x - cart.x, y - cart.y),
      });
    }
    if (!this.snapshot.knowledge.some((k) => k.id === "K_VUSALT_OBSERVED"))
      candidates.push({
        id: "silver_clue",
        action: "inspect",
        name: "Dấu vết trắng",
        distance: Math.hypot(x - this.zone.clue.x, y - this.zone.clue.y),
      });
    return (
      candidates
        .filter((n) => n.distance <= 98)
        .sort((a, b) => a.distance - b.distance)[0] ?? null
    );
  }
  private blocked(x: number, y: number, margin = 18) {
    const hall = this.frontier.hall;
    if (hall)
      return Math.abs(x - hall.x) > 360 || y < hall.y - 15 || y > hall.y + 280;
    return this.land.obstacles.some(
      (r) =>
        x > r.x - margin &&
        x < r.x + r.width + margin &&
        y > r.y - margin &&
        y < r.y + r.height + margin,
    );
  }
  private pathTo(target: Point): Point[] {
    const hall = this.frontier.hall;
    if (hall)
      return [
        {
          x: Phaser.Math.Clamp(target.x, hall.x - 360, hall.x + 360),
          y: Phaser.Math.Clamp(target.y, hall.y - 15, hall.y + 280),
        },
      ];
    // Keep bridge turns clear of the collision edge. Narrow paths and clicks
    // near walls can still use the normal walking clearance.
    if (this.frontier.region) {
      const wide = this.route(target, 40);
      if (wide.length) return wide;
    }
    return this.route(target, 18);
  }
  private route(target: Point, margin: number): Point[] {
    if (
      target.x < 45 ||
      target.y < 45 ||
      target.x > this.land.width - 45 ||
      target.y > this.land.height - 45 ||
      this.blocked(target.x, target.y, margin)
    )
      return [];
    // Most taps are a clear, short segment. Avoid searching the world grid.
    const segments = Math.ceil(distance(this.remote, target) / 8);
    let direct = true;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      if (
        this.blocked(
          Phaser.Math.Linear(this.remote.x, target.x, t),
          Phaser.Math.Linear(this.remote.y, target.y, t),
          margin,
        )
      ) {
        direct = false;
        break;
      }
    }
    if (direct) return [target];
    const step = 24,
      start = {
        x: Math.round(this.remote.x / step),
        y: Math.round(this.remote.y / step),
      },
      end = { x: Math.round(target.x / step), y: Math.round(target.y / step) };
    const key = (p: Point) => `${p.x},${p.y}`,
      parents = new Map<string, Point>(),
      open = [start],
      visited = new Set([key(start)]);
    let found: Point | undefined;
    for (let i = 0; i < open.length; i++) {
      const p = open[i];
      if (p.x === end.x && p.y === end.y) {
        found = p;
        break;
      }
      const neighbors = [
        { x: p.x + 1, y: p.y },
        { x: p.x - 1, y: p.y },
        { x: p.x, y: p.y + 1 },
        { x: p.x, y: p.y - 1 },
      ];
      neighbors.sort(
        (a, b) =>
          Math.hypot(a.x - end.x, a.y - end.y) -
          Math.hypot(b.x - end.x, b.y - end.y),
      );
      for (const n of neighbors) {
        const id = key(n);
        if (
          visited.has(id) ||
          n.x * step < 45 ||
          n.y * step < 45 ||
          n.x * step > this.land.width - 45 ||
          n.y * step > this.land.height - 45 ||
          this.blocked(n.x * step, n.y * step, margin)
        )
          continue;
        visited.add(id);
        parents.set(id, p);
        open.push(n);
      }
    }
    if (!found) return [];
    if (key(found) === key(start)) return [target];
    const path: Point[] = [{ x: found.x * step, y: found.y * step }];
    let cursor = found;
    while (parents.has(key(cursor))) {
      cursor = parents.get(key(cursor))!;
      path.push({ x: cursor.x * step, y: cursor.y * step });
    }
    // Follow clear straight segments instead of stopping at every grid cell.
    const route = path.reverse().slice(1);
    route.push(target);
    const result: Point[] = [];
    let from = this.remote;
    while (route.length) {
      let i = route.length - 1;
      for (; i > 0; i--) {
        const to = route[i];
        const steps = Math.ceil(Math.hypot(from.x - to.x, from.y - to.y) / 8);
        let clear = true;
        for (let n = 1; n <= steps; n++) {
          if (
            this.blocked(
              from.x + ((to.x - from.x) * n) / steps,
              from.y + ((to.y - from.y) * n) / steps,
              margin,
            )
          ) {
            clear = false;
            break;
          }
        }
        if (clear) break;
      }
      from = route[i];
      result.push(from);
      route.splice(0, i + 1);
    }
    return result;
  }
  private buildTargets() {
    for (const target of this.targets.values()) target.destroy();
    this.targets.clear();
    if (this.clues) this.clues.destroy();
    for (const t of this.zone.targets) {
      const c = this.add.container(t.x, t.y).setDepth(t.y).setScale(1.12);
      const index = { herbs: 0, logistics: 2, courtyard: 3, tracks: 4 }[
        this.origin.lens
      ];
      c.add(fieldObject(this, index, index === 3 ? 68 : 51));
      const marker = this.add.graphics().setY(index === 3 ? -22 : -9);
      c.add(marker);
      marker.fillStyle(0x20352b, 0.87).fillCircle(0, -51, 9);
      marker.lineStyle(1.5, 0xeee3b5).strokeCircle(0, -51, 7);
      marker.fillStyle(0xf8efcd).fillCircle(0, -51, 2.6);
      this.targets.set(t.id, c);
    }
    const clue = this.zone.clue;
    this.clues = this.add.container(clue.x, clue.y).setDepth(clue.y);
    const g = this.add.graphics();
    this.clues.add([fieldObject(this, 1, 58), g]);
    g.lineStyle(2, 0xefffea, 0.95).strokePoints(
      [
        { x: 0, y: -64 },
        { x: 6, y: -54 },
        { x: 0, y: -44 },
        { x: -6, y: -54 },
      ],
      true,
    );
    g.fillStyle(0xd8e1db, 0.8);
    for (let i = 0; i < 6; i++) g.fillCircle(i * 5 - 12, 4 + (i % 2) * 4, 2);
  }
}

export async function createWorld(parent: HTMLElement, content: Content) {
  await loadArtwork();
  const scene = new CreekScene(content);
  // Keep CSS layout and input in logical pixels. Cap the backing buffer
  // independently so a 3x phone does not pay for nine full-screen passes.
  const size = () => {
    const w = parent.clientWidth,
      h = parent.clientHeight;
    const ratio = document.documentElement.classList.contains("touch-game")
      ? Math.max(1, Math.min(devicePixelRatio, 2, Math.sqrt(1450000 / (w * h))))
      : 1;
    return { width: Math.round(w * ratio), height: Math.round(h * ratio) };
  };
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    antialias: true,
    backgroundColor: "#536254",
    scene: [scene],
    scale: {
      mode: Phaser.Scale.NONE,
      ...size(),
    },
    render: { roundPixels: false, powerPreference: "low-power" },
    input: { activePointers: 3 },
    audio: { noAudio: true },
  });
  const observer = new ResizeObserver(() => {
    const { width, height } = size();
    if (
      width &&
      height &&
      (width !== game.scale.width || height !== game.scale.height)
    )
      game.scale.resize(width, height);
    else game.scale.refresh();
  });
  observer.observe(parent);
  game.events.once(Phaser.Core.Events.DESTROY, () => observer.disconnect());
  return { game, scene };
}
