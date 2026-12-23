export type Ground = {
  width: number;
  height: number;
  art: number;
  peaceful: boolean;
  home?: boolean;
};
type Source = HTMLImageElement | HTMLCanvasElement | ImageBitmap;
function context(size: number) {
  const canvas =
    typeof document === "undefined"
      ? new OffscreenCanvas(size, size)
      : document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas.getContext("2d", { willReadFrequently: true })!;
}
const pad = 6;

let materials: Int16Array[] | undefined;
// Preserve the painted light of the large map. Only the small scale variations
// of the tile contribute to the surface. Mirror edges in world coordinates.
function materialRelief(image: Source) {
  if (materials) return materials;
  const ctx = context(512);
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

export class TerrainPainter {
  private maps: Int16Array[];
  private ctx: ReturnType<typeof context>;
  constructor(
    private size: number,
    private region: Ground,
    brush: Source,
    private base: Source,
    private surface?: Source,
    private east?: Source,
  ) {
    this.maps = materialRelief(brush);
    this.ctx = context(size + 2 * pad);
  }
  paint(x: number, y: number) {
    const size = this.size,
      stride = size + 2 * pad;
    const { width, height, art } = this.region;
    this.ctx.clearRect(0, 0, stride, stride);
    if (this.east) {
      this.ctx.drawImage(this.base, pad - x, pad - y, 1920, height);
      this.ctx.drawImage(this.east, 1760 + pad - x, pad - y, 1920, height);
    } else this.ctx.drawImage(this.base, pad - x, pad - y, width, height);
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
    const pixels = new ImageData(size, size);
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
          Math.min(
            36,
            this.region.home
              ? edge * 0.37 + grain * 0.38
              : edge * 0.88 + grain * 0.68,
          ),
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
    return pixels;
  }
}
