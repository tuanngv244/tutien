import Phaser from "phaser";
import { TerrainPainter, type Ground } from "./terrain-paint";
import earth from "../../../art/generated/gallery/earth.png";

export function preloadGround(scene: Phaser.Scene) {
  scene.load.image("ground-brush", earth);
}
// A phone paints a quarter of the usual pixels per animation frame.
const size =
  navigator.maxTouchPoints > 0 || matchMedia("(pointer:coarse)").matches
    ? 240
    : 480;
// Limit work to one outstanding tile. Both renderers keep the base painting
// visible during a jump and while the material textures are decoding.
export class GroundDetail {
  private tiles = new Map<string, Phaser.GameObjects.Image>();
  private worker?: Worker;
  private fallback?: TerrainPainter;
  private busy = true;
  private closed = false;
  constructor(
    private scene: Phaser.Scene,
    private region: Ground,
    key: string,
    east?: HTMLCanvasElement,
    surface?: HTMLImageElement,
  ) {
    const image = (id: string) =>
      scene.textures.get(id).getSourceImage() as HTMLImageElement;
    const brush = image("ground-brush"),
      base = image(key);
    const fallback = () => {
      this.worker?.terminate();
      this.worker = undefined;
      if (this.closed) return;
      this.fallback = new TerrainPainter(
        size,
        region,
        brush,
        base,
        surface,
        east,
      );
      this.busy = false;
      this.coverage = "";
    };
    if (
      typeof OffscreenCanvas === "undefined" ||
      typeof createImageBitmap === "undefined" ||
      typeof Worker === "undefined"
    ) {
      fallback();
      return;
    }
    const { width, height, art, peaceful, home } = region;
    const config = { width, height, art, peaceful, home };
    void Promise.all(
      [brush, base, surface, east].map((img) =>
        img ? createImageBitmap(img) : undefined,
      ),
    )
      .then((bitmaps) => {
        const transfer = bitmaps.filter((im): im is ImageBitmap => !!im);
        if (this.closed) {
          transfer.forEach((im) => im.close());
          return;
        }
        const worker = (this.worker = new Worker(
          new URL("./terrain-worker.ts", import.meta.url),
          { type: "module" },
        ));
        worker.onerror = fallback;
        worker.onmessage = ({ data }) => {
          if (this.closed || this.worker !== worker) return;
          this.install(data.x, data.y, data.id, data.pixels);
          this.busy = false;
        };
        const [brush, base, surface, east] = bitmaps;
        worker.postMessage(
          { size, region: config, brush, base, surface, east },
          transfer,
        );
        this.busy = false;
      })
      .catch(fallback);
  }
  private paint(x: number, y: number, id: string) {
    if (this.worker) {
      this.busy = true;
      this.worker.postMessage({ x, y, id });
    } else this.install(x, y, id, this.fallback!.paint(x, y));
  }
  private install(x: number, y: number, id: string, pixels: ImageData) {
    const tile = this.scene.textures.createCanvas(id, size, size)!;
    tile.getContext().putImageData(pixels, 0, 0);
    tile.refresh();
    this.tiles.set(
      id,
      this.scene.add.image(x, y, id).setOrigin(0).setDepth(-99.5),
    );
  }
  private coverage = "";
  update() {
    if (this.busy || this.closed) return;
    const view = this.scene.cameras.main.worldView;
    if (!view.width) return;
    // The tile set only changes when a camera edge crosses a tile boundary.
    const coverage = [
      view.left - 100,
      view.top - 100,
      view.right + 100,
      view.bottom + 100,
    ]
      .map((v) => Math.floor(v / size))
      .join("/");
    if (coverage === this.coverage) return;
    const missing: { id: string; x: number; y: number; d: number }[] = [];
    const left = Math.max(0, Math.floor((view.left - 100) / size) * size);
    const top = Math.max(0, Math.floor((view.top - 100) / size) * size);
    for (
      let x = left;
      x < Math.min(this.region.width, view.right + 100);
      x += size
    )
      for (
        let y = top;
        y < Math.min(this.region.height, view.bottom + 100);
        y += size
      ) {
        const id = "ground-" + x + "-" + y;
        if (!this.tiles.has(id))
          missing.push({
            x,
            y,
            id,
            d: Math.hypot(
              view.centerX - x - size / 2,
              view.centerY - y - size / 2,
            ),
          });
      }
    for (const [id, obj] of this.tiles) {
      if (
        obj.x + size < view.left - 350 ||
        obj.y + size < view.top - 350 ||
        obj.x > view.right + 350 ||
        obj.y > view.bottom + 350
      )
        this.release(id, obj);
    }
    const first = missing.sort((a, b) => a.d - b.d)[0];
    if (first) this.paint(first.x, first.y, first.id);
    if (missing.length <= 1) this.coverage = coverage;
    else this.coverage = "";
  }
  private release(id: string, obj: Phaser.GameObjects.Image) {
    obj.destroy();
    this.scene.textures.remove(id);
    this.tiles.delete(id);
  }
  destroy() {
    this.closed = true;
    this.worker?.terminate();
    for (const [id, obj] of this.tiles) this.release(id, obj);
  }
}
