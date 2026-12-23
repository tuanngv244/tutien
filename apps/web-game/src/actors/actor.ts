import Phaser from "phaser";
import type { Point, OriginId } from "../../../../packages/protocol";
import { Motion, type Body, type Action } from "./motion";
import { frame, paintFrame, selectFrame } from "./paint";

import type { Grip } from "./weapon";
import { wear } from "../collection";
import { mounts, paintRide, attackPose } from "./riding";
import { reduced } from "../preferences";

export class Actor {
  readonly image: Phaser.GameObjects.Image;
  readonly motion: Motion;
  private texture: Phaser.Textures.CanvasTexture;
  private drawn?: ReturnType<typeof selectFrame>;
  stance?: number;
  grip?: Grip;
  gear: string[] = [];
  ride = "";
  private gait = 0;
  private attackMs = 550;
  private striking = false;
  private appearance = "";
  private drawnLeft = false;
  private last: Point;
  constructor(
    scene: Phaser.Scene,
    pos: Point,
    public body: Body,
    angle: number,
    seed = 0,
    public originId?: OriginId,
  ) {
    this.motion = new Motion(angle, seed);
    this.last = { x: pos.x, y: pos.y };
    const width = body === "male" || body === "female" ? 216 : frame.width;
    this.texture = scene.textures.createCanvas(
      Phaser.Utils.String.UUID(),
      width * frame.scale,
      frame.height * frame.scale,
    )!;
    this.image = scene.add
      .image(pos.x, pos.y, this.texture)
      .setOrigin(0.5, frame.floor / frame.height)
      .setDisplaySize(width, frame.height)
      .setDepth(pos.y);
    this.image.once("destroy", () => scene.textures.remove(this.texture.key));
    this.draw(0, true);
  }
  play(action: Action, target?: Point) {
    this.motion.play(
      action,
      target && { x: target.x - this.image.x, y: target.y - this.image.y },
    );
  }
  snap(pos: Point) {
    this.last = { x: pos.x, y: pos.y };
    this.image.setPosition(pos.x, pos.y);
    this.motion.resetTravel();
    this.draw(0, true);
  }
  draw(ms: number, immediate = false) {
    const { x, y } = this.image;
    const delta = { x: x - this.last.x, y: y - this.last.y };
    this.last.x = x;
    this.last.y = y;
    this.image.setDepth(y);
    const pose = this.motion.advance(ms, delta, reduced.matches);
    // Atlas cells are shared objects. No texture upload for a held pose.
    if (this.grip) pose.left = this.grip.left;
    if (
      this.ride &&
      this.originId &&
      (this.body === "male" || this.body === "female")
    ) {
      const index = mounts.findIndex((m) => m.id === this.ride);
      const strike = this.stance === 1 || this.stance === 2;
      if (strike && !this.striking) this.attackMs = 0;
      this.striking = strike;
      this.attackMs += ms;
      if (pose.travelling)
        this.gait = (this.gait + Math.hypot(delta.x, delta.y / 0.62) / 116) % 1;
      const step = reduced.matches
        ? 4
        : this.attackMs < 550
          ? attackPose(this.attackMs)
          : pose.travelling
            ? Math.floor(this.gait * 4)
            : 4;
      const key = [
        this.ride,
        this.originId,
        this.body,
        this.gear[11],
        step,
        this.grip?.phase,
        this.grip?.kind,
        this.grip?.item?.id,
        pose.left,
      ].join(":");
      if (!immediate && this.appearance === key) return;
      if (
        index >= 0 &&
        paintRide(
          this.texture.getContext(),
          index,
          step,
          { body: this.body, originId: this.originId, robe: this.gear[11] },
          pose.left,
          this.grip,
        )
      ) {
        this.appearance = key;
        this.texture.refresh();
        return;
      }
      // Hold the previous mounted pose during the first decode of a new cell.
      if (this.appearance.startsWith(this.ride + ":")) return;
    }
    const cell = selectFrame(
      this.body,
      pose,
      this.stance,
      this.originId,
      this.gear[11],
      this.grip,
    );
    const look =
      (this.originId ?? "") +
      this.gear.slice(7).join(":") +
      (this.grip?.kind ?? "") +
      (this.grip?.item?.id ?? "");
    if (
      !immediate &&
      this.appearance === look &&
      cell === this.drawn &&
      this.drawnLeft === pose.left
    )
      return;
    this.drawn = cell;
    this.drawnLeft = pose.left;
    const ctx = this.texture.getContext();
    paintFrame(ctx, this.body, pose, cell, this.grip);
    this.appearance = wear(
      ctx,
      this.gear,
      pose.left,
      pose.travelling,
      pose.hips.z < 45 || this.stance === 4,
      cell.id === "people" || cell.id === "heroes",
      this.originId,
      this.body === "female" ? "female" : "male",
      !!this.grip,
    )
      ? look
      : "pending";
    this.texture.refresh();
  }
}

// Local scenery only. These passers-by never own interaction points, quest
// state or collision. Their paths stay clear of the buildings and river.
export class Pedestrian {
  private elapsed: number;
  private readonly actor: Actor;
  private resting = false;
  constructor(
    scene: Phaser.Scene,
    body: Body,
    private from: Point,
    private to: Point,
    private seconds: number,
    seed: number,
  ) {
    this.elapsed = seed;
    this.actor = new Actor(scene, from, body, Math.PI / 2, seed);
    this.actor.snap(this.position());
  }
  private position() {
    const leg = this.seconds + 3.8;
    const t = this.elapsed % (leg * 2);
    const progress = Math.min(1, (t % leg) / this.seconds);
    // Ease in over just the first and last 8% of the path.
    const ramp = 0.08;
    const distance =
      progress < ramp
        ? progress ** 2 / (2 * ramp)
        : progress > 1 - ramp
          ? 1 - ramp - (1 - progress) ** 2 / (2 * ramp)
          : progress - ramp / 2;
    const f = t < leg ? distance / (1 - ramp) : 1 - distance / (1 - ramp);
    return {
      x: this.from.x + (this.to.x - this.from.x) * f,
      y: this.from.y + (this.to.y - this.from.y) * f,
    };
  }
  update(ms: number) {
    if (!reduced.matches) this.elapsed += Math.min(100, ms) / 1000;
    const p = this.position();
    const resting = this.elapsed % (this.seconds + 3.8) > this.seconds;
    if (resting && !this.resting)
      this.actor.play("work", { x: p.x + 40, y: p.y + 50 });
    this.resting = resting;
    this.actor.image.setPosition(p.x, p.y);
    const view = this.actor.image.scene.cameras.main.worldView;
    if (
      p.x >= view.left - 90 &&
      p.x <= view.right + 90 &&
      p.y >= view.top - 30 &&
      p.y <= view.bottom + 130
    )
      this.actor.draw(ms);
  }
}
