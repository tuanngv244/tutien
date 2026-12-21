import { expect, test } from "@playwright/test";
test("Y phục đi cùng nhân vật khi chạy, làm việc, né và dùng vũ khí", async ({
  page,
}) => {
  await page.goto("/health");
  const issues = await page.evaluate(async () => {
    const load = (key: string) => import("/src/actors/" + key + ".ts");
    const { paint, prepareLook, loadArtwork } = await load("paint");
    const { Motion } = await load("motion");
    const { gripAt } = await load("weapon");
    const { wear } = await import("/src/" + "collection.ts");
    await loadArtwork();
    const board = document.createElement("canvas");
    board.width = 144 * 9;
    board.height = 127 * 40;
    document.body.replaceChildren(board);
    document.body.style.margin = "0";
    const out = board.getContext("2d")!;
    out.fillStyle = "#819485";
    out.fillRect(0, 0, board.width, board.height);
    const canvas = document.createElement("canvas");
    canvas.width = 288;
    canvas.height = 320;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const origins = [
      "ORG_HERBALIST_FAMILY",
      "ORG_CARAVAN_HAND",
      "ORG_FALLEN_CLAN",
      "ORG_REFUGEE_HUNTER",
    ];
    const errors: string[] = [];
    const base = new Motion().advance(0, { x: 0, y: 0 });
    for (let i = 0; i < 40; i++) {
      const body = i % 2 ? "female" : "male",
        origin = origins[Math.floor(i / 2) % 4];
      const robe = i < 32 ? "robe" + i : undefined;
      const gear = Array(12).fill("");
      gear[11] = robe ?? "";
      await prepareLook(body, robe, "arrow");
      const frames = new Set<string>();
      const entry = robe ? "pair" + Math.floor(i / 2) : "arms-" + body;
      const record = (
        pos: number,
        pose = base,
        stance?: number,
        grip?: unknown,
      ) => {
        const cell = paint(ctx, body, pose, stance, origin, robe, grip);
        if (entry !== cell.id) errors.push(i + " #" + pos + " " + cell.id);
        frames.add(cell.id + "-" + cell.r + "-" + cell.c);
        if (robe)
          wear(
            ctx,
            gear,
            pose.left,
            pose.travelling,
            false,
            false,
            origin,
            body,
            !!grip,
          );
        const data = ctx.getImageData(0, 0, canvas.width, 224).data;
        let solid = 0;
        for (let a = 3; a < data.length; a += 4) if (data[a] > 145) solid++;
        if (solid < 1300 || solid > 28500)
          errors.push(i + " #" + pos + " pixels " + solid);
        if (pos >= 0) out.drawImage(canvas, 144 * pos, 127 * i - 5, 144, 160);
      };
      if (robe) {
        for (let j = 0; j < 8; j++)
          record(j % 4 < 1 ? j / 4 : -1, {
            ...base,
            travelling: true,
            rear: j >= 4,
            phase: (j % 4) / 4,
          });
        record(-1, { ...base, action: "inspect", hips: { z: 43 } });
        record(2, { ...base, action: "gather", hips: { z: 28 } });
        record(3, { ...base, action: "offer", power: 1 });
        record(4, base, 4);
        record(5, base, 2, gripAt("arrow", 0.18));
      }
      for (const [j, t] of [0.04, 0.22, 0.41].entries()) {
        if (!robe) record(j, base, 2, gripAt("arrow", t));
        record(6 + j, base, 2, gripAt("blade", t));
      }
      if (frames.size !== (robe ? 16 : 6))
        errors.push(i + " frames " + frames.size);
    }
    return errors;
  });
  for (let i = 0; i < 5; i++)
    await page.screenshot({
      path: "test-results/motion-" + i + ".png",
      clip: { x: 0, y: 127 * 8 * i, width: 1296, height: 127 * 8 },
      fullPage: true,
    });
  expect(issues).toEqual([]);
});
