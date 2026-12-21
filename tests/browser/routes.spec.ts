import { test, expect } from "@playwright/test";
import type { Content } from "../../packages/protocol";

test("Đi giữa các trạm và thoát góc cầu phía nam ở nhiều nhịp mạng", async ({
  page,
}) => {
  await page.goto("/health");
  const report = await page.evaluate(async () => {
    const moduleName = "world";
    const { CreekScene } = await import("/src/" + moduleName + ".ts");
    const data: Content = await fetch("/v1/bootstrap").then((r) => r.json());
    const s = new CreekScene(data);
    let checked = 0;
    const failed = [];
    // Include a live coordinate where a caravan once stalled before the turn.
    // Sample the server's axis collision rules between consecutive snapshots.
    for (const [key, region] of Object.entries(data.regions)) {
      s.frontier = { region };
      const posts = region.posts.map((p) => ({ x: p.x - 48, y: p.y + 44 }));
      const origins =
        key === "outskirts"
          ? [...posts, { x: 2593.871594902446, y: 2665.6346993833595 }]
          : posts;
      for (const a of origins)
        for (const b of posts) {
          if (a === b) continue;
          s.remote = a;
          const route = s.pathTo(b);
          for (const dt of [1, 2, 3, 4]) {
            checked++;
            let { x, y } = a;
            const points = [...route];
            for (let frame = 0; frame < 1900 && points.length; frame++) {
              const goal = points[0],
                delta = Math.hypot(goal.x - x, goal.y - y);
              const turn = points.length > 1;
              if (delta < (turn ? 10 : 24)) {
                points.shift();
                continue;
              }
              const d = turn ? Math.max(43, delta) : delta;
              const dx = ((goal.x - x) * 9) / d,
                dy = ((goal.y - y) * 9) / d;
              for (let tick = 0; tick < dt; tick++) {
                if (!s.blocked(x + dx, y, 14)) x += dx;
                if (!s.blocked(x, y + dy, 14)) y += dy;
              }
            }
            if (Math.hypot(x - b.x, y - b.y) > 30)
              failed.push({ key, a, b, x, y, dt });
          }
        }
    }
    return { checked, failures: failed.length, failed: failed.slice(0, 6) };
  });
  expect(report.checked).toBe(980);
  expect(report.failed).toEqual([]);
});
