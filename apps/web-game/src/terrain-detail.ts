import Phaser from "phaser";
import type { Region } from "../../../packages/protocol";
import earth from "../../../art/generated/gallery/earth.png";

export function preloadGround(scene: Phaser.Scene) {
  scene.load.image("ground-brush", earth);
}
// A phone paints a quarter of the usual pixels per animation frame.
const size =
  navigator.maxTouchPoints > 0 || matchMedia("(pointer:coarse)").matches
    ? 240
    : 480;
const pad = 6;
const stride = size + 2 * pad;
let materials: Int16Array[] | undefined;
// Preserve the painted light of the large map. Only the small scale variations
// of the tile contribute to the surface. Mirror edges in world coordinates.
function materialRelief(scene: Phaser.Scene) {
  if (materials) return materials;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const image = scene.textures
    .get("ground-brush")
    .getSourceImage() as HTMLImageElement;
  materials = Array.from({ length: 6 }, (_, n) => {
    ctx.drawImage(
      image,
      (n % 3) * 512 + 3,
      Math.floor(n / 3) * 512 + 3,
      506,
      506,
      0,
      0,
      512,
      512,
    );
    const data = ctx.getImageData(0, 0, 512, 512).data;
    const relief = new Int16Array(512 * 512);
    for (let y = 0; y < 512; y++)
      for (let x = 0; x < 512; x++) {
        const p = y * 512 + x;
        const l = (dx: number, dy: number) =>
          data[
            4 *
              (Math.min(511, Math.max(0, y + dy)) * 512 +
                Math.min(511, Math.max(0, x + dx))) +
              1
          ];
        relief[p] =
          l(0, 0) -
          (l(-9, -3) + l(5, -12) + l(-2, 10) + l(11, 4) + l(-5, 5) + l(3, -4)) /
            6;
      }
    return relief;
  });
  return materials;
}
const reflect = (n: number) => (n & 512 ? 511 - (n & 511) : n & 511);

// Build near-camera tiles at one world unit per texel on both WebGL and Canvas.
// The base painting remains visible during loads and distant jumps.
export class GroundDetail {
  private tiles = new Map<string, Phaser.GameObjects.Image>();
  private maps: Int16Array[];
  private canvas = document.createElement("canvas");
  private ctx: CanvasRenderingContext2D;
  private base: HTMLImageElement | HTMLCanvasElement;
  constructor(
    private scene: Phaser.Scene,
    private region: Region,
    key: string,
    painting?: HTMLCanvasElement,
    private surface?: HTMLImageElement,
  ) {
    this.maps = materialRelief(scene);
    this.base =
      painting ??
      (scene.textures.get(key).getSourceImage() as HTMLImageElement);
    this.canvas.width = this.canvas.height = stride;
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true })!;
  }
  private paint(x: number, y: number, id: string) {
    const { width, height, art } = this.region;
    this.ctx.clearRect(0, 0, stride, stride);
    this.ctx.drawImage(this.base, pad - x, pad - y, width, height);
    const patch = this.ctx.getImageData(0, 0, stride, stride);
    const data = patch.data;
    let detail: Uint8ClampedArray | undefined;
    if (this.surface) {
      // Mirrored boundaries stay fixed under the camera, including partial tiles.
      const sw = this.surface.width,
        sh = this.surface.height;
      for (let a = Math.floor(x / sw); a <= Math.floor((x + size) / sw); a++)
        for (
          let b = Math.floor(y / sh);
          b <= Math.floor((y + size) / sh);
          b++
        ) {
          this.ctx.setTransform(
            a % 2 ? -1 : 1,
            0,
            0,
            b % 2 ? -1 : 1,
            (a + (a % 2)) * sw - x,
            (b + (b % 2)) * sh - y,
          );
          this.ctx.drawImage(this.surface, 0, 0);
        }
      this.ctx.resetTransform();
      detail = this.ctx.getImageData(0, 0, size, size).data;
    }
    const tile = this.scene.textures.createCanvas(id, size, size)!;
    const pixels = tile.getContext().createImageData(size, size);
    const out = pixels.data;
    for (let j = 0; j < size; j++) {
      const row = reflect(Math.floor((y + j) * 1.24)) * 512;
      for (let i = 0; i < size; i++) {
        const p = 4 * ((j + pad) * stride + i + pad),
          q = 4 * (j * size + i);
        const r = data[p],
          g = data[p + 1],
          b = data[p + 2];
        const v = row + reflect(x + i + Math.floor((y + j) * 0.09));
        // Let the original pigment choose grass, track, rock, sand or water.
        const plant = Math.min(1, Math.max(0, (g - r + 14) / 22));
        const water = Math.min(1, Math.max(0, (b - r + 4) / 32));
        const soil = this.maps[5][v];
        const local = this.region.peaceful
          ? this.maps[2][v] * 0.62
          : art === 0 || art === 3
            ? soil + (this.maps[0][v] - soil) * plant
            : this.maps[art][v];
        const roughness = Math.min(1, (r + g + b) / 185);
        const grain =
          (local * (1 - water) + this.maps[3][v] * water * 0.28) * roughness;
        const edge =
          g -
          (data[p + 17] +
            data[p - 15] +
            data[p + 16 * stride + 1] +
            data[p - 16 * stride + 1]) *
            0.25;
        const contrast = Math.max(
          -36,
          Math.min(36, edge * 0.88 + grain * 0.68),
        );
        // Blend native-size ground into open clearings. Retain water, masonry
        // edges and deep shadows from the regional painting.
        if (detail) {
          const mix =
            (art === 0 || art === 3
              ? 0.15 + 0.52 * plant * (1 - water)
              : art === 1
                ? 0.4
                : art === 2
                  ? 0.34
                  : 0.53) *
            Math.min(1, (r + g + b) / 215) *
            (1 - Math.min(0.85, Math.abs(edge) / 52));
          const light = (g - detail[q + 1]) * 0.46;
          out[q] = r + (detail[q] + light - r) * mix + contrast * 0.68;
          out[q + 1] = g + (detail[q + 1] + light - g) * mix + contrast * 0.68;
          out[q + 2] = b + (detail[q + 2] + light - b) * mix + contrast * 0.64;
        } else {
          out[q] = r + contrast;
          out[q + 1] = g + contrast;
          out[q + 2] = b + contrast * 0.93;
        }
        out[q + 3] = data[p + 3];
      }
    }
    tile.getContext().putImageData(pixels, 0, 0);
    tile.refresh();
    this.tiles.set(
      id,
      this.scene.add.image(x, y, id).setOrigin(0).setDepth(-99.5),
    );
  }
  private coverage = "";
  update() {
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
    for (const [id, obj] of this.tiles) this.release(id, obj);
  }
}
