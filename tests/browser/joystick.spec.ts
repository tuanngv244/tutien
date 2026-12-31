import { test, expect } from "@playwright/test";
import { TouchPrediction } from "../../apps/web-game/src/joystick-motion";

test("Cần di chuyển phản hồi trước gói tin, đổi hướng và thả tay không bị gói cũ kéo lại", () => {
  const p = new TouchPrediction();
  const move = (q: { x: number; y: number }, x: number, y: number) => ({
    x: q.x + x,
    y: q.y + y,
  });
  p.reset({ x: 0, y: 0 });
  p.confirm({ x: 0, y: 0 }, 0, 210, 0);
  p.setInput({ x: 1, y: 0 }, p.position, 0);
  p.noteSent(1, { x: 1, y: 0 }, 0);
  expect(p.advance(16, 16, move)!.x).toBeCloseTo(3.36);
  const before = p.position.x;
  p.setInput({ x: -1, y: 0 }, p.position, 16);
  p.noteSent(2, { x: -1, y: 0 }, 16);
  p.confirm({ x: 15, y: 0 }, 1, 210, 32);
  expect(p.advance(16, 32, move)!.x).toBeLessThan(before);
  p.setInput({ x: 0, y: 0 }, p.position, 32);
  p.noteSent(3, { x: 0, y: 0 }, 32);
  const stopped = { ...p.position };
  p.confirm({ x: 18, y: 0 }, 2, 210, 48);
  expect(p.advance(16, 48, move)).toEqual(stopped);
  // No snapshots means at most 300 ms of bounded visual travel.
  p.setInput({ x: 1, y: 0 }, p.position, 48);
  for (let n = 64; n < 1500; n += 16) p.advance(16, n, move);
  expect(p.position.x).toBeLessThanOrEqual(18 + 52.5);
  const stale = { ...p.position };
  p.advance(16, 1600, move);
  expect(p.position).toEqual(stale);
  p.reset({ x: 700, y: 800 });
  expect(p.advance(16, 1700, move)).toBeNull();
});

test.describe("Cần cảm ứng với mạng trễ", () => {
  test.use({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  test("Kéo giữ, đảo chiều, thả tay và chạm nút khác cùng lúc", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Inspect the live scene through a test-only change to Vite's response.
    await page.route("**/src/world.ts", async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      await route.fulfill({
        response,
        body: body.replace(
          "this.resolveReady();",
          "window.__stickScene = this; this.resolveReady();",
        ),
      });
    });
    let messages: number[] = [];
    await page.routeWebSocket("**/world/connect**", (ws) => {
      const server = ws.connectToServer();
      let tick = 0;
      ws.onMessage((data) => {
        messages.push(Date.now());
        setTimeout(() => server.send(data), 70);
      });
      // Delays preserve packet order while varying the interval between snapshots.
      server.onMessage((data) =>
        setTimeout(() => ws.send(data), [60, 100, 75, 95][tick++ % 4]),
      );
    });
    await page.goto("/");
    await page.locator("#open-game").tap();
    await page
      .locator("#character-name")
      .fill("Khê " + String(Date.now()).slice(-6));
    await page.locator("#review-button").tap();
    await page.locator("#enter-button").tap();
    await expect(page.locator("#network-status")).toHaveText("Đã kết nối");
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const w = window as any,
        s = w.__stickScene;
      w.__stickSamples = [];
      s.events.on("postupdate", () =>
        w.__stickSamples.push({
          t: performance.now(),
          x: s.player.x,
          y: s.player.y,
          rx: s.remote.x,
          ry: s.remote.y,
        }),
      );
    });
    const stick = (await page.locator("#touch-stick").boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const point = (dx: number, dy: number, id = 1) => ({
      x: stick.x + stick.width / 2 + dx,
      y: stick.y + stick.height / 2 + dy,
      id,
    });
    const touch = (
      type: "touchStart" | "touchMove" | "touchEnd",
      points: ReturnType<typeof point>[],
    ) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    const live = () =>
      page.evaluate(() => {
        const s = (window as any).__stickScene;
        return {
          x: s.player.x,
          y: s.player.y,
          rx: s.remote.x,
          ry: s.remote.y,
          at: performance.now(),
        };
      });
    const start = await live();
    messages = [];
    await touch("touchStart", [point(0, 0)]);
    await touch("touchMove", [point(38, 0)]);
    await page.waitForTimeout(60);
    const early = await live();
    expect(early.x - start.x).toBeGreaterThan(3);
    expect(early.rx - start.rx).toBeLessThan(2);
    await page.waitForTimeout(1300);
    const forward = await live();
    expect(forward.x - start.x).toBeGreaterThan(180);
    // A second finger can use a flask while the movement pointer stays captured.
    const flask = (await page.locator("#blood").boundingBox())!;
    const other = {
      x: flask.x + flask.width / 2,
      y: flask.y + flask.height / 2,
      id: 2,
    };
    await touch("touchStart", [point(38, 0), other]);
    await touch("touchEnd", [point(38, 0)]);
    const beforeReverse = await live();
    await touch("touchMove", [point(-38, 0)]);
    await page.waitForTimeout(60);
    const reverse = await live();
    expect(reverse.x).toBeLessThan(beforeReverse.x);
    await page.waitForTimeout(500);
    await touch("touchEnd", []);
    const released = await live();
    await page.waitForTimeout(90);
    const afterRelease = await live();
    expect(Math.abs(afterRelease.x - released.x)).toBeLessThan(4);
    await page.waitForTimeout(700);
    const settled = await live();
    expect(
      Math.hypot(settled.x - settled.rx, settled.y - settled.ry),
    ).toBeLessThan(2);
    const samples = await page.evaluate(
      () =>
        (window as any).__stickSamples as {
          t: number;
          x: number;
          y: number;
          rx: number;
          ry: number;
        }[],
    );
    const steady = samples.filter(
      (s) => s.t > start.at + 450 && s.t < forward.at - 120,
    );
    const steps = steady
      .slice(1)
      .map((s, i) => ({ dx: s.x - steady[i].x, ms: s.t - steady[i].t }));
    expect(Math.min(...steps.map((s) => s.dx))).toBeGreaterThanOrEqual(-0.1);
    expect(Math.max(...steps.map((s) => s.dx))).toBeLessThan(16);
    for (const t of messages)
      expect(
        messages.filter((n) => n >= t && n < t + 1000).length,
      ).toBeLessThanOrEqual(27);
    console.log(
      "Joystick audit",
      JSON.stringify({
        first60ms: early.x - start.x,
        server60ms: early.rx - start.rx,
        reverse60ms: reverse.x - beforeReverse.x,
        release90ms: afterRelease.x - released.x,
        settledGap: Math.abs(settled.x - settled.rx),
        minStep: Math.min(...steps.map((s) => s.dx)),
        maxStep: Math.max(...steps.map((s) => s.dx)),
        packets: messages.length,
      }),
    );
    await page.screenshot({
      path: "test-results/joystick-mobile.png",
      scale: "css",
    });
    // Taking the neutral stick must cancel a previously requested route.
    await page.evaluate(() => {
      const s = (window as any).__stickScene;
      s.trackedPoint = { x: s.remote.x + 200, y: s.remote.y };
      s.waypoints = [{ x: s.remote.x + 200, y: s.remote.y }];
    });
    await touch("touchStart", [point(0, 0)]);
    expect(
      await page.evaluate(() => {
        const s = (window as any).__stickScene;
        return s.waypoints.length === 0 && s.trackedPoint === undefined;
      }),
    ).toBeTruthy();
    await touch("touchMove", [point(38, 0)]);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator("#rotate-game")).toBeVisible();
    expect(
      await page.evaluate(() => {
        const s = (window as any).__stickScene;
        return s.touch.x === 0 && s.touch.y === 0;
      }),
    ).toBeTruthy();
    await touch("touchEnd", []);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator("#rotate-game")).toBeHidden();
    expect(errors).toEqual([]);
  });
});

test("Dự đoán chặn ở tường, nhận tốc độ mới và bỏ vị trí cũ khi chuyển vùng", () => {
  const p = new TouchPrediction();
  p.reset({ x: 50, y: 50 });
  p.confirm({ x: 50, y: 50 }, 0, 210, 0);
  p.setInput({ x: 1, y: 0 }, p.position, 0);
  p.noteSent(1, { x: 1, y: 0 }, 0);
  const wall = (q: { x: number; y: number }, x: number, y: number) => ({
    x: Math.min(60, q.x + x),
    y: q.y + y,
  });
  for (let n = 16; n <= 240; n += 16) p.advance(16, n, wall);
  expect(p.position.x).toBe(60);
  p.confirm({ x: 60, y: 50 }, 1, 0, 250);
  for (let n = 256; n <= 400; n += 16) p.advance(16, n, wall);
  expect(p.position.x).toBe(60);
  p.confirm({ x: 900, y: 850 }, 1, 210, 410);
  expect(p.advance(16, 426, wall)).toBeNull();
  expect(p.position).toEqual({ x: 900, y: 850 });
});
