import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("Sổ quản thành · xác thực, kiểm duyệt và cáo thị trực tiếp", async ({
  page,
  request,
  browser,
}) => {
  const headers = { "X-CK-Admin": "1" };
  expect((await request.get("/admin/api/overview")).status()).toBe(401);
  expect(
    (
      await request.post("/admin/login", {
        data: { username: "admin", password: "abc" },
      })
    ).status(),
  ).toBe(403);
  const name = "Kha " + Date.now().toString().slice(-7);
  const p = await browser.newPage({ baseURL: "http://127.0.0.1:5174" });
  await p.goto("/");
  await p.locator("#open-game").click();
  await p.locator("#character-name").fill(name);
  await p.locator("#review-button").click();
  await p.locator("#enter-button").click();
  await expect(p.locator("#network-status")).toHaveText("Đã kết nối");
  await p.keyboard.press("h");
  await p.locator("#letter").fill("Khách từ bến đò");
  await p.locator("#town form button").click();
  await expect(p.locator(".letters")).toContainText("Khách từ bến đò");
  await p.keyboard.press("Escape");
  await page.goto("/admin");
  await expect(page.locator("#login")).toBeVisible();
  await page.screenshot({ path: "test-results/admin-login.png" });
  await page.getByLabel("Tài khoản").fill("admin");
  await page.getByLabel("Mật khẩu").fill("wrong");
  await page.locator("#login button").click();
  await expect(page.locator("#status")).toContainText("chưa đúng");
  await page.getByLabel("Tài khoản").fill("admin");
  await page.getByLabel("Mật khẩu").fill("isolated-browser-test-only");
  await page.locator("#login button").click();
  await expect(page.locator("#roster")).toContainText(name);
  await page.screenshot({ path: "test-results/admin.png" });
  const info = await page.request.get("/admin/api/overview");
  expect(await info.text()).not.toMatch(/"token"|"receipts"|"inventory"/i);
  const revision = (await info.json()).adminRevision;
  await page.locator("#query").fill(name);
  await page.locator("#roster button").click();
  await page.locator("#confirm [value=yes]").click();
  await expect(page.locator("#roster button")).toHaveText("Mở truyền âm");
  await p.keyboard.press("h");
  await p.locator("#letter").fill("Không gửi được");
  await p.locator("#town form button").click();
  await expect(p.locator("#town [role=status]")).toContainText("bị khóa");
  await p.keyboard.press("Escape");
  await page.locator("#roster button").click();
  await page.locator("#confirm [value=yes]").click();
  await expect(page.locator("#roster button")).toHaveText("Khóa truyền âm");
  expect(
    (
      await page.request.post("/admin/api/update", {
        headers,
        data: { action: "clear", revision },
      })
    ).status(),
  ).toBe(409);
  await page.locator("[data-tab=chat]").click();
  await page
    .locator("#letters .line")
    .filter({ hasText: name })
    .first()
    .locator("button")
    .click();
  await page.locator("#confirm [value=yes]").click();
  await expect(page.locator("#letters")).not.toContainText("Khách từ bến đò");
  await page.locator("[data-tab=notices]").click();
  await page.locator("#publish input").fill("Mở hội <b>Tham Lang</b>");
  await page.locator("#publish button").first().click();
  await page.locator("#confirm [value=yes]").click();
  await expect(p.locator("#toast")).toContainText("Mở hội <b>Tham Lang</b>");
  await expect(p.locator("#toast b")).toHaveCount(0);
  await expect(p.locator("#imperial-post")).toContainText(
    "Mở hội <b>Tham Lang</b>",
  );
  await page.locator("[data-tab=fest]").click();
  await page.locator("#launch [name=title]").fill("Hội đèn Bến Lê");
  await page
    .locator("#launch [name=text]")
    .fill(
      "Thả một ngọn đèn xuống dòng Khê. Tống An gửi chút lộ phí để bạn lên đường.",
    );
  await page.locator("#gift").selectOption("copper");
  await page.locator("#launch [name=quantity]").fill("38");
  await page.locator("#launch button").click();
  await page.locator("#confirm [value=yes]").click();
  await expect(page.locator("#festivals")).toContainText("Hội đèn");
  await page.screenshot({ path: "test-results/festival-admin.png" });
  await p.bringToFront();
  await expect(p.locator("#imperial-post")).toContainText("Hội đèn");
  await p.waitForTimeout(1300);
  await p.screenshot({ path: "test-results/festival-header.png" });
  await p.locator("#imperial-post").click();
  await expect(p.locator("#announcements .decree b")).toHaveCount(0);
  await p.waitForTimeout(400);
  await p.screenshot({ path: "test-results/festival.png" });
  await p.setViewportSize({ width: 844, height: 390 });
  await expect(p.locator("[data-join]")).toBeInViewport();
  await p.screenshot({ path: "test-results/festival-mobile.png" });
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.locator("[data-join]").click();
  await expect(p.locator("#copper")).toHaveText("38");
  await expect(p.locator("[data-join]")).toBeDisabled();
  await p.keyboard.press("Escape");
  await p.keyboard.press("l");
  await expect(p.locator("[data-join]")).toHaveText("Đã nhận");
  await p.keyboard.press("Escape");
  await p.keyboard.press("g");
  await p.locator("#to-lang").click();
  await expect(p.locator("#interact-label")).toContainText("Lang Đài");
  await p.keyboard.press("e");
  await p.locator("[data-booth='9']").click();
  await p.locator("[data-beast='1']").click();
  await p.locator("#buy-mount").click();
  await expect(p.locator("#copper")).toHaveText("3");
  await p.keyboard.press("Escape");
  await p.keyboard.press("c");
  await p.locator("#owned-mount").selectOption("mount1");
  await p.locator("#saddle").click();
  await expect(p.locator("#portrait")).toHaveAttribute("data-ride", "mount1");
  await expect(p.locator(".ride-note")).toContainText("Đang cưỡi");
  await p.keyboard.press("Escape");
  await page.bringToFront();
  await page.locator("#reload").click();
  await expect(page.locator("#festivals")).toContainText("Đã nhận 1");
  await page.locator("#festivals button").click();
  await page.locator("#confirm [value=yes]").click();
  await expect(page.locator("#festivals button")).toHaveCount(0);
  await page.locator("[data-tab=notices]").click();
  await page.locator("#clear").click();
  await page.locator("#confirm [value=yes]").click();
  await expect(page.locator("#current")).toContainText("Chưa có");
  await expect(p.locator("#imperial-post")).toContainText("00:00");
  await expect(p.locator("#imperial-post")).not.toContainText("Hội đèn");
  await p.locator("#imperial-post").click();
  await expect(p.locator("#hunt-calendar li")).toHaveCount(5);
  await expect(p.locator("#hunt-calendar")).toContainText("Hoàng Kim Hạt Đế");
  await page.locator("[data-tab=events]").click();
  await expect(page.locator("#history")).toContainText("Gỡ tin thế giới");
  await page.locator("#logout").click();
  await expect(page.locator("#login")).toBeVisible();
  expect((await page.request.get("/admin/api/overview")).status()).toBe(401);
  await p.close();
});

test("Tám kết nối · di chuyển, phiên mới, cùng nhà và khác phòng", async ({
  page,
  request,
}) => {
  await page.goto("/health");
  const accounts = await Promise.all(
    Array.from({ length: 8 }, async (_, i) => {
      const response = await request.post("/v1/characters", {
        data: {
          requestId: randomUUID(),
          originId: "ORG_HERBALIST_FAMILY",
          body: "male",
          name: "Đò " + i + " " + Date.now().toString().slice(-6),
        },
      });
      expect(response.ok()).toBeTruthy();
      const { characterId, token } = await response.json();
      return {
        "X-Character-Id": characterId,
        Authorization: "Bearer " + token,
      };
    }),
  );
  const results = await page.evaluate(async (auth) => {
    type Frame = {
      room: number;
      ackSeq: number;
      serverTick: number;
      field?: { self: unknown; players: { id: string; x: number }[] };
    };
    const latest: Frame[] = [],
      sizes: number[] = [],
      keys = auth.map((h) => h["X-Character-Id"]);
    const full: boolean[] = [],
      ticks = auth.map(() => 0);
    async function post(n: number, path: string, body: object) {
      const r = await fetch("/v1/" + path, {
        method: "POST",
        headers: { ...auth[n], "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw Error(await r.text());
      return r.json();
    }
    const send = (n: number, action: string, targetId?: string) =>
      post(n, "commands", { requestId: crypto.randomUUID(), action, targetId });
    const all = (fn: (i: number) => Promise<unknown>) =>
      Promise.all(auth.map((_, i) => fn(i)));
    await all((i) => send(i, "travel", "thamlang:8"));
    async function open(i: number) {
      const { ticket } = await post(i, "world/ticket", {});
      const ws = new WebSocket(
        "ws://" + location.host + "/world/connect?compact=1&ticket=" + ticket,
      );
      let first = true;
      ws.onmessage = (event) => {
        const frame = JSON.parse(event.data);
        if (first) {
          full[i] = !!frame.field?.self;
          first = false;
        }
        if (frame.field?.players.length === 7)
          sizes[frame.field.self ? 0 : 1] = event.data.length;
        latest[i] = frame;
        ticks[i]++;
      };
      await new Promise<void>((resolve, reject) => {
        ws.onopen = () => resolve();
        ws.onerror = () => reject(Error("ws"));
      });
      return ws;
    }
    let seq = 0;
    const sockets = await Promise.all(auth.map((_, i) => open(i)));
    let move = false;
    const timer = setInterval(() => {
      seq++;
      sockets.forEach((s, i) => {
        if (s.readyState === 1)
          s.send(
            JSON.stringify({
              t: "input.move",
              seq,
              dx: move && i === 0 ? 1 : 0,
              dy: 0,
            }),
          );
      });
    }, 70);
    async function until(fn: () => boolean, reason: string) {
      const end = performance.now() + 7000;
      while (!fn()) {
        if (performance.now() > end) throw Error(reason);
        await new Promise((r) => setTimeout(r, 55));
      }
    }
    const peers = (n: number) => latest[n]?.field?.players ?? [];
    try {
      await until(
        () =>
          auth.every((_, i) => peers(i).length === 7 && latest[i].ackSeq > 0),
        "presence",
      );
      const x = () => peers(1).find((p) => p.id === keys[0])!.x;
      const start = x();
      move = true;
      await until(() => x() > start + 25, "movement");
      move = false;
      await all((i) => send(i, "travel", "thamlang:8"));
      await all((i) => send(i, "enterHall"));
      await until(
        () =>
          auth.every((_, i) => latest[i]?.room === 9 && peers(i).length === 7),
        "same room",
      );
      await send(0, "leaveHall");
      await until(
        () =>
          latest[0].room === 0 &&
          peers(0).length === 0 &&
          peers(1).length === 6,
        "street isolation",
      );
      await send(0, "travel", "thamlang:4");
      await send(0, "enterHall");
      await until(
        () => latest[0].room === 5 && !peers(0).length,
        "other interior",
      );
      sockets[0].close();
      await until(() => sockets[0].readyState === 3, "close");
      full[0] = false;
      sockets[0] = await open(0);
      await until(
        () => full[0] && latest[0].room === 5,
        "full after reconnect",
      );
      return { sizes, full, ticks };
    } finally {
      clearInterval(timer);
      sockets.forEach((s) => s.close());
    }
  }, accounts);
  console.log("Realtime", results);
  expect(results.full.every(Boolean)).toBeTruthy();
  expect(results.sizes[1]).toBeLessThan(results.sizes[0]);
  expect(Math.min(...results.ticks)).toBeGreaterThan(4);
});
