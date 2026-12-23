import type Phaser from "phaser";
import type { Point, Region, FieldClue } from "../../../packages/protocol";
import { GroundDetail } from "./terrain-detail";
import { reduced } from "./preferences";

const urls = import.meta.glob<string>(
  "../../../art/generated/realm16/web/{soil,props}*.webp",
  { eager: true, query: "?url", import: "default" },
);
async function decode(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
const layer = (kind: string, n: number) =>
  decode(urls["../../../art/generated/realm16/web/" + kind + n + ".webp"]);
export class Wilds {
  private objects: Phaser.GameObjects.Image[] = [];
  private textures: string[] = [];
  private detail?: GroundDetail;
  private closed = false;
  private evidence?: Phaser.GameObjects.Image;
  private caption?: Phaser.GameObjects.Text;
  private base: Phaser.GameObjects.Image;
  constructor(
    private scene: Phaser.Scene,
    private region: Region,
    key: string,
  ) {
    this.base = scene.add
      .image(0, 0, key)
      .setOrigin(0)
      .setDisplaySize(region.width, region.height)
      .setDepth(-100);
    const i = region.art;
    // A single painting supplies world, minimap and atlas. Local detail loads independently.
    void Promise.all([layer("soil", i), layer("props", i)])
      .then(([soil, props]) => {
        if (this.closed) return;
        this.detail = new GroundDetail(scene, region, key, undefined, soil);
        this.scenery(props);
      })
      .catch(() => {
        /* Keep the painting playable if a detail layer is unavailable. */
      });
  }
  private add(name: string, canvas: HTMLCanvasElement) {
    this.scene.textures.addCanvas(name, canvas);
    this.textures.push(name);
  }
  private scenery(image: HTMLImageElement) {
    const { art, rocks } = this.region;
    const atlas = document.createElement("canvas");
    atlas.width = image.width;
    atlas.height = image.height;
    const ctx = atlas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, image.width, image.height);
    const low = art === 0 ? 226 : 28;
    for (let i = 3; i < pixels.data.length; i += 4)
      pixels.data[i] = ((pixels.data[i] - low) * 255) / (244 - low);
    ctx.putImageData(pixels, 0, 0);
    this.add("wild-props", atlas);
    const tex = this.scene.textures.get("wild-props");
    for (let i = 0; i < 6; i++)
      tex.add(i, 0, 512 * (i % 3) + 2, 512 * Math.floor(i / 3) + 2, 508, 508);
    rocks.forEach(({ x, y }, i) => {
      const n = (i * 5 + art) % 6;
      const w = (n === 0 || n === 4 ? 257 : 168) + ((i * 31) % 65);
      const prop = this.scene.add
        .image(x, y + 24, "wild-props", n)
        .setOrigin(0.5, 0.92)
        .setDisplaySize(w, w)
        .setDepth(y);
      this.objects.push(prop);
    });
  }
  update(
    p: Point,
    time: number,
    g: Phaser.GameObjects.Graphics,
    fx: Phaser.GameObjects.Graphics,
    clue?: FieldClue | null,
  ) {
    this.detail?.update();
    if (clue) {
      const { x, y } = clue.point;
      if (!this.caption)
        this.caption = this.scene.add
          .text(0, 0, "", {
            fontFamily: "Georgia, serif",
            fontSize: "17px",
            fontStyle: "bold",
            resolution: 2,
            color: "#ffeaad",
            stroke: "#23170e",
            strokeThickness: 4,
          })
          .setOrigin(0.5, 1)
          .setDepth(6500);
      if (!this.evidence && this.scene.textures.exists("wild-props"))
        this.evidence = this.scene.add
          .image(x, y, "wild-props", clue.frame)
          .setOrigin(0.5, 0.9)
          .setDisplaySize(126, 126);
      if (
        this.caption.x !== x ||
        this.caption.y !== y - 112 ||
        this.caption.text !== "◆ " + clue.name
      )
        this.caption.setPosition(x, y - 112).setText("◆ " + clue.name);
      // The nearby interaction already names the object. Keep the second
      // label clear of both the top controls and the player's silhouette.
      const showCaption = Math.hypot(p.x - x, p.y - y) > 100;
      if (this.caption.visible !== showCaption)
        this.caption.setVisible(showCaption);
      if (
        this.evidence &&
        (!this.evidence.visible ||
          this.evidence.depth !== y ||
          this.evidence.x !== x)
      ) {
        this.evidence
          .setFrame(clue.frame)
          .setPosition(x, y + 6)
          .setDepth(y)
          .setVisible(true);
      }
      g.fillStyle(0x26160c, 0.28)
        .fillEllipse(x, y, 96, 24)
        .lineStyle(2, 0xffdb7b, 0.95)
        .strokeEllipse(x, y, 118, 35);
    } else if (this.caption?.visible || this.evidence?.visible) {
      this.caption?.setVisible(false);
      this.evidence?.setVisible(false);
    }
    const art = this.region.art,
      view = this.scene.cameras.main.worldView;
    for (const [i, obj] of this.objects.entries()) {
      const { x, y, displayWidth: w } = obj;
      if (
        x < view.left - w ||
        x > view.right + w ||
        y < view.top - 40 ||
        y > view.bottom + w
      )
        continue;
      const shade = Math.abs(x - p.x) < w * 0.39 && p.y < y - 18 && p.y > y - w;
      obj.setAlpha(shade ? 0.42 : 1);
      g.fillStyle(0x131207, 0.28).fillEllipse(x, y - 23, w * 0.71, w * 0.18);
      if (reduced.matches || shade) continue;
      const phase = i * 2.6 + time;
      const plant = [0, 2, 3].includes(art) && Number(obj.frame.name) === 0;
      if (plant) obj.rotation = 0.009 * Math.sin(phase * 1.6);
      for (let k = 0; k < 4; k++) {
        const u = (phase * 0.23 + k * 0.25) % 1;
        const color = [0xfff0c5, 0x85eaff, 0xfb6034, 0xc2ffeb, 0xffcd7a][art];
        const dx = (k - 1.5) * w * 0.145 + 15 * Math.sin(phase + 7 * k);
        fx.fillStyle(color, Math.sin(u * Math.PI) * 0.74).fillEllipse(
          x + dx,
          y - w * (plant ? 0.76 - 0.6 * u : 0.18 + 0.5 * u),
          plant ? 6 : 3,
          plant ? 3 : 4,
        );
      }
    }
  }
  destroy() {
    this.closed = true;
    this.detail?.destroy();
    for (const o of this.objects) o.destroy();
    this.evidence?.destroy();
    this.caption?.destroy();
    this.base.destroy();
    for (const id of this.textures) this.scene.textures.remove(id);
  }
}
