import { expect, test } from "@playwright/test";

test("Tám tạo hình giữ đúng người khi đi, quay lưng, tương tác và giao đấu", async ({
  page,
}) => {
  await page.goto("/health");
  const errors = await page.evaluate(async () => {
    const moduleAt = (name: string) => import("/src/actors/" + name + ".ts");
    const { loadArtwork, prepareHero, paint, selectFrame } =
      await moduleAt("paint");
    const { Motion } = await moduleAt("motion");
    await loadArtwork();
    const canvas = document.createElement("canvas");
    canvas.width = 288;
    canvas.height = 320;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const board = document.createElement("canvas");
    document.body.replaceChildren(board);
    document.body.style.margin = "0";
    board.width = 9 * 144;
    board.height = 8 * 130;
    const out = board.getContext("2d")!;
    const issues: string[] = [];
    const pose = new Motion().advance(0, { x: 0, y: 0 });
    const origins = [
      "ORG_HERBALIST_FAMILY",
      "ORG_CARAVAN_HAND",
      "ORG_FALLEN_CLAN",
      "ORG_REFUGEE_HUNTER",
    ];
    for (const [i, origin] of origins.entries()) {
      for (const body of ["male", "female"]) {
        const r = body === "male" ? 0 : 1,
          y = (2 * i + r) * 130;
        const id =
          ["herbalist", "caravan", "clan", "hunter"][i] +
          (r ? "Female" : "Male");
        out.fillStyle = r ? "#465445" : "#263030";
        out.fillRect(0, y, board.width, 130);
        const walk = { ...pose, travelling: true };
        const cold = selectFrame(body, walk, undefined, origin);
        if (cold.id !== "heroes" || cold.r !== r || cold.c !== i)
          issues.push(id + " cold");
        await prepareHero(origin, body);
        const pixels = new Set<number>();
        function check(
          p: typeof pose,
          row: number,
          col: number,
          slot?: number,
          stance?: number,
        ) {
          const cell = selectFrame(body, p, stance, origin);
          if (
            cell.id !== (row < 0 ? "heroes" : id) ||
            cell.r !== (row < 0 ? r : row) ||
            cell.c !== col
          )
            issues.push(id + " wrong " + row + " " + col);
          paint(ctx, body, p, stance, origin);
          const data = ctx.getImageData(0, 0, 288, 320).data;
          let ink = 0,
            edge = 0,
            hash = 0;
          for (let j = 3; j < data.length; j += 4) {
            if (data[j] < 96) continue;
            hash = (Math.imul(hash, 31) + j) | 0;
            ink++;
            const x = (j >> 2) % 288,
              y = Math.floor(j / (288 * 4));
            if (x < 3 || x >= 285 || y < 4 || y > 263) edge++;
          }
          if (ink < 3500 || ink > 36000 || edge)
            issues.push(
              id + " bounds " + row + " " + col + " " + ink + " " + edge,
            );
          pixels.add(hash);
          if (slot !== undefined)
            out.drawImage(canvas, 0, 16, 288, 260, slot * 144, y, 144, 130);
        }
        check(pose, -1, i, 0);
        for (let c = 0; c < 6; c++) {
          const phase = (c + 0.5) / 6;
          check(
            { ...walk, phase },
            0,
            c,
            c === 0 ? 1 : c === 2 ? 2 : undefined,
          );
          check(
            { ...walk, phase, rear: true, left: true },
            1,
            c,
            c === 3 ? 3 : undefined,
          );
        }
        for (const [c, z] of [54, 46, 36, 27].entries())
          check(
            { ...pose, action: "gather", hips: { ...pose.hips, z } },
            2,
            c,
            c === 3 ? 4 : undefined,
          );
        check({ ...pose, action: "offer", power: 1 }, 2, 4, 5);
        check({ ...pose, action: "listen", tilt: 0.16 }, 2, 5);
        for (let c = 0; c < 5; c++)
          check(pose, 3, c, c === 2 ? 6 : c === 4 ? 7 : undefined, c);
        check(walk, 3, 5, 8, 4);
        if (pixels.size !== 25) issues.push(id + " frames " + pixels.size);
      }
    }
    return issues;
  });
  await page
    .locator("canvas")
    .screenshot({ path: "test-results/hero-motion.png" });
  expect(errors).toEqual([]);
});

test("Tạo nữ thợ săn rồi di chuyển trong cảnh thật", async ({ page }) => {
  await page.goto("/");
  await page.locator("#open-game").click();
  await page.locator('[name="body"][value="female"]').check();
  await page.locator(".origin-option input").nth(3).check();
  await page
    .locator("#character-name")
    .fill("Vân " + Date.now().toString().slice(-7));
  await page.locator("#review-button").click();
  await page.locator("#enter-button").click();
  await expect(page.locator("#network-status")).toHaveText("Đã kết nối");
  await page.keyboard.down("d");
  const seen = await page.evaluate(async () => {
    const moduleAt = (name: string) => import("/src/actors/" + name + ".ts");
    const { Actor } = await moduleAt("actor");
    const frames: string[] = [];
    const draw = Actor.prototype.draw;
    Actor.prototype.draw = function (...args: unknown[]) {
      const result = draw.apply(this, args);
      if (this.originId === "ORG_REFUGEE_HUNTER" && this.body === "female")
        frames.push(this.drawn.id);
      return result;
    };
    return new Promise<string[]>((resolve) => {
      const start = performance.now();
      function poll() {
        if (
          frames.includes("hunterFemale") ||
          performance.now() - start > 4000
        ) {
          Actor.prototype.draw = draw;
          resolve(frames);
        } else requestAnimationFrame(poll);
      }
      poll();
    });
  });
  await page.screenshot({ path: "test-results/hunter-walk.png" });
  await page.keyboard.up("d");
  expect(seen).toContain("hunterFemale");
  expect(seen.every((id) => id === "heroes" || id === "hunterFemale")).toBe(
    true,
  );
});
