// Measure source silhouettes, never rewrite art. Re-run when replacing an atlas.
const { PNG } = require("../node_modules/playwright-core/lib/utilsBundle.js");
const fs = require("fs");
const result = {};
for (const name of fs
  .readdirSync("art/generated/mounts")
  .filter((n) => n.endsWith(".png"))) {
  const id = name.split(".")[0],
    animal = /^ride\d/.test(id),
    rows = animal ? 4 : 2;
  const {
    width: w,
    height: h,
    data,
  } = PNG.sync.read(fs.readFileSync("art/generated/mounts/" + name));
  const threshold =
    {
      ride0: 183,
      ride4: 232,
      ride5: 110,
      ride9: 203,
      ride10: 168,
      ride11: 120,
      ride14: 96,
      ride15: 100,
      ride16: 191,
      ride17: 190,
      ride19: 190,
    }[id] ?? 35;
  const alpha = (x, y) => {
    const p = (y * w + x) * 4;
    return id === "ride11"
      ? Math.min(
          255,
          Math.max(0, 249 - Math.min(data[p], data[p + 1], data[p + 2])) * 12,
        )
      : data[p + 3];
  };
  const output = [];
  const valleys = (start, end, size, count, vertical) => {
    const lines = [];
    for (let i = 0; i < size; i++) {
      let sum = 0;
      for (let j = start; j < end; j++)
        if ((vertical ? alpha(i, j) : alpha(j, i)) > threshold) sum++;
      lines.push(sum);
    }
    return Array.from({ length: count + 1 }, (_, n) => {
      if (!n || n === count) return n ? size : 0;
      const center = Math.round((size * n) / count);
      let k = center;
      for (
        let i = center - Math.floor((size / count) * 0.26);
        i <= center + (size / count) * 0.26;
        i++
      )
        if (
          lines[i] * 10 + Math.abs(center - i) * 0.1 <
          lines[k] * 10 + Math.abs(center - k) * 0.1
        )
          k = i;
      return k;
    });
  };
  const ys = valleys(0, w, h, rows, false);
  for (let r = 0; r < rows; r++) {
    const xs = valleys(ys[r], ys[r + 1], w, 4, true);
    for (let c = 0; c < 4; c++) {
      let minX = w,
        maxX = 0,
        minY = h,
        maxY = 0;
      const contour = [];
      for (let x = xs[c]; x < xs[c + 1]; x++) {
        let first = 0,
          last = 0,
          total = 0;
        for (let y = ys[r]; y < ys[r + 1]; y++)
          if (alpha(x, y) > threshold) {
            if (!total) first = y;
            last = y;
            total++;
          }
        if (total < 5) continue;
        minX = Math.min(minX, x);
        maxX = x;
        minY = Math.min(first, minY);
        maxY = Math.max(last, maxY);
        contour[x] = first;
      }
      const width = maxX - minX + 1,
        height = maxY - minY + 1;
      // The seat lies in the dip between the pommel and cantle.
      const middle = minX + width * (animal ? 0.51 : 0.46);
      let sx = Math.round(middle),
        score = -Infinity;
      if (animal)
        for (
          let i = sx - Math.floor(width * 0.1);
          i < middle + width * 0.1;
          i++
        ) {
          const v = contour[i] - 0.26 * Math.abs(i - middle);
          if (contour[i] === undefined || contour[i] < minY + height * 0.14)
            continue;
          if (v > score) {
            score = v;
            sx = i;
          }
        }
      // Antlers and a raised paw cross the saddle in the rearing silhouettes.
      if (id === "ride8" && r === 3 && c === 2) sx = 926;
      if (id === "ride7" && r === 3 && c === 2) sx = 923;
      let sy =
        id === "ride7" && r === 3 && c === 2
          ? 842
          : id === "ride8" && r === 3 && c === 2
            ? 852
            : animal
              ? contour[sx] + 3
              : minY + Math.round(height * 0.64);
      // Flowering branches cover the upper contour of the saddle.
      if (id === "ride17" && r >= 2) {
        [sx, sy] = [
          [210, 573],
          [590, 563],
          [963, 557],
          [1353, 568],
          [207, 851],
          [574, 882],
          [949, 846],
          [1366, 850],
        ][4 * (r - 2) + c];
      }
      output.push([minX, minY, width, height, sx - minX, sy - minY]);
    }
  }
  console.log(
    id,
    ys.join(","),
    output.map(([x, y, w, h, s, t]) => w + "x" + h + "@" + (h - t)).join(" "),
  );
  result[id] = { threshold, frames: output };
}
fs.writeFileSync(
  "apps/web-game/src/actors/mounts.json",
  JSON.stringify(result, null, 0) + "\n",
);
