import { TerrainPainter, type Ground } from "./terrain-paint";

type Request =
  | {
      size: number;
      region: Ground;
      brush: ImageBitmap;
      base: ImageBitmap;
      surface?: ImageBitmap;
      east?: ImageBitmap;
    }
  | { x: number; y: number; id: string };

let painter: TerrainPainter;
self.onmessage = ({ data }: MessageEvent<Request>) => {
  if ("brush" in data) {
    painter = new TerrainPainter(
      data.size,
      data.region,
      data.brush,
      data.base,
      data.surface,
      data.east,
    );
    data.brush.close();
    return;
  }
  const pixels = painter.paint(data.x, data.y);
  self.postMessage({ ...data, pixels }, { transfer: [pixels.data.buffer] });
};
