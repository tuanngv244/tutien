import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";

test("Giữ ảnh nhân vật gốc khi đứng, sau chuyển động và trong hội thoại", async ({
  page,
}) => {
  await page.goto("/health");
  const result = await page.evaluate(async () => {
    const moduleAt = (name: string) => import("/src/actors/" + name + ".ts");
    const { Motion } = await moduleAt("motion");
    const { loadArtwork, sources, selectFrame, paint, paintPortrait } =
      await moduleAt("paint");
    await loadArtwork();
    const canvas = document.createElement("canvas");
    canvas.width = 288;
    canvas.height = 320;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const still = [];
    const steps = [];
    const blank = [];
    for (const body of [
      "male",
      "female",
      "herbs",
      "logistics",
      "tracks",
      "courtyard",
      "porter",
      "villager",
    ]) {
      const motion = new Motion();
      const rest = { x: 0, y: 0 };
      const initial = selectFrame(body, motion.advance(16, rest));
      const walking = ["male", "female", "porter", "villager"].includes(body);
      if (walking) {
        for (const y of [0, -1]) {
          const cells = new Set();
          for (let n = 0; n < 160; n++) {
            const pose = motion.advance(16, { x: 1, y });
            const cell = selectFrame(body, pose);
            if (cells.has(cell)) continue;
            cells.add(cell);
            paint(ctx, body, pose);
            const pixels = ctx.getImageData(0, 0, 288, 320).data;
            let ink = 0,
              edge = 0;
            for (let x = 0; x < 288; x++)
              for (let y = 0; y < 320; y++) {
                if (pixels[4 * (288 * y + x) + 3] < 128) continue;
                ink++;
                if (x < 3 || x >= 285 || y < 3 || y >= 317) edge++;
              }
            if (ink < 3000 || edge) blank.push([body, cell.id, cell.r, cell.c]);
          }
          steps.push(cells.size);
        }
      }
      for (let i = 0; i < 30; i++) motion.advance(16, rest);
      motion.play(walking ? "gather" : "offer");
      for (let i = 0; i < 80; i++) motion.advance(16, rest);
      const final = selectFrame(body, motion.advance(16, rest));
      still.push([initial.id, initial.c, initial === final]);
    }
    const source = new Image();
    source.src = sources.people;
    await source.decode();
    canvas.width = 310;
    canvas.height = 475;
    paintPortrait(ctx);
    const portrait = canvas.toDataURL();
    ctx.clearRect(0, 0, 310, 475);
    ctx.drawImage(source, 1570, 0, 310, 475, 0, 0, 310, 475);
    return {
      url: source.src,
      still,
      steps,
      blank,
      samePortrait: portrait === canvas.toDataURL(),
    };
  });
  const source = await page.request.get(result.url);
  expect(
    createHash("sha256")
      .update(await source.body())
      .digest("hex"),
  ).toBe("a421962a93aeb11a566e98adf27020a83227bc61a7e97366a8d8bb01bb83ef89");
  expect(result.samePortrait).toBe(true);
  expect(result.still.slice(0, 6)).toEqual([
    ...[0, 1, 2].map((i) => ["people", i, true]),
    ...[0, 2, 1].map((i) => ["contacts", i, true]),
  ]);
  expect(result.steps).toEqual([8, 6, 8, 6, 4, 4, 4, 4]);
  expect(result.blank).toEqual([]);
});

test("Đủ 255 hình và 223 cảnh xem thử trong đồ giám", async ({ page }) => {
  await page.goto("/health");
  const result = await page.evaluate(async () => {
    const from = (name: string) => import("/src/" + name + ".ts");
    const { rehearsal, staging } = await from("practice");
    const { drawCast, practiceCast, arrival } = await from("casting");
    await (await from("actors/paint")).loadArtwork();
    const { catalog, prepareItem, drawCell } = await from("collection");
    const loaded = new Set();
    const cv = document.createElement("canvas");
    cv.width = 180;
    cv.height = 136;
    const ctx = cv.getContext("2d", { willReadFrequently: true })!;
    const images = new Set<number>(),
      effects = new Set<string>(),
      blank: string[] = [];
    function checksum() {
      const bytes = ctx.getImageData(0, 0, cv.width, cv.height).data;
      let sum = 2166136261,
        visible = 0;
      for (let i = 0; i < bytes.length; i += 4) {
        if (bytes[i + 3] > 15 && bytes[i] + bytes[i + 1] + bytes[i + 2] > 100)
          visible++;
        sum = Math.imul(
          sum ^
            bytes[i] ^
            (bytes[i + 1] << 8) ^
            (bytes[i + 2] << 16) ^
            (bytes[i + 3] << 24),
          16777619,
        );
      }
      return visible > 100 ? sum : 0;
    }
    for (const item of catalog) {
      if (!loaded.has(item.sheet)) {
        await prepareItem(item);
        loaded.add(item.sheet);
      }
      ctx.clearRect(0, 0, 180, 136);
      drawCell(ctx, item, 30, 8, 120, 120);
      const image = checksum();
      if (!image) blank.push(item.id);
      images.add(image);
      if (item.slot === "robe") continue;
      const render = await rehearsal(item, {
        originId: "ORG_HERBALIST_FAMILY",
        body: "male",
        practice: { gear: Object.freeze(Array(12).fill("")) },
      });
      const marks = [0.24, 0.46, 0.63, 0.8].map((t) => {
        render(ctx, t);
        return checksum();
      });
      if (marks.includes(0) || marks[0] === marks[2]) blank.push(item.id);
      effects.add(marks.join(":"));
      const cast = practiceCast(item);
      const frame = staging(item);
      for (const post of frame.posts)
        for (const t of [0, 1]) {
          const x = frame.x + frame.size * (post.x + t * post.dx),
            y = frame.y + frame.size * (post.y + t * post.dy);
          if (
            x - frame.size * 30 < 0 ||
            x + frame.size * 30 > 560 ||
            y - 86 * frame.size < 34 ||
            y + frame.size * 7 > 304
          )
            blank.push(item.id + " clipped post");
        }
      if (cast.hits.length !== item.limit)
        blank.push(item.id + " target count");
      for (const [i, p] of cast.hits.entries()) {
        const at = arrival(item, cast, i);
        if (
          !(at > 0 && at < 1) ||
          (i > 0 &&
            ["chain", "line"].includes(item.pattern) &&
            at <= arrival(item, cast, i - 1))
        )
          blank.push(item.id + " hit order");
        const d = (a: { x: number; y: number }) =>
          Math.hypot(p.x - a.x, p.y - a.y);
        const within =
          item.pattern === "chain" && i
            ? d(cast.hits[i - 1]) <= 180
            : item.pattern === "field" && i
              ? d(cast.aim) <= 125
              : Math.hypot(p.x, p.y) <= item.reach &&
                (item.pattern !== "fan" || Math.abs(p.y) <= p.x) &&
                (item.pattern !== "line" || Math.abs(p.y) <= 45);
        if (!within) blank.push(item.id + " invalid target " + i);
      }
      if (item.damage && !item.seal) {
        const worldFrames = [0.24, 0.63].map((t) => {
          ctx.clearRect(0, 0, 180, 136);
          ctx.save();
          ctx.translate(["self", "nova"].includes(item.pattern) ? 90 : 32, 90);
          ctx.scale(0.4, 0.4);
          drawCast(ctx, item, cast, t);
          ctx.restore();
          return checksum();
        });
        if (worldFrames.includes(0) || worldFrames[0] === worldFrames[1])
          blank.push(item.id + " in combat");
      }
    }
    return { blank, images: images.size, effects: effects.size };
  });
  expect(result).toEqual({ blank: [], images: 255, effects: 223 });
});
