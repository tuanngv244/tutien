import { test, expect } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
test("Điện thoại · xoay, đi, né đỡ, nhận nhiệm vụ và mở thư viện", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const el = (id: string) => page.locator("#" + id);
  const shot = async (name: string) => {
    await page.waitForTimeout(320);
    await page.screenshot({
      path: "test-results/phone-" + name + ".png",
      animations: "disabled",
    });
  };
  // Simulate the browser declining fullscreen and orientation lock.
  await page.addInitScript(() => {
    Object.defineProperty(Element.prototype, "requestFullscreen", {
      value: () => Promise.reject(new Error("unavailable")),
    });
  });
  await page.goto("/");
  await el("open-game").tap();
  await expect(el("rotate-game")).toBeVisible();
  await shot("rotate");
  await el("rotate-now").tap();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(el("rotate-game")).toBeHidden();
  await el("character-name").fill("An " + Date.now().toString().slice(-6));
  await shot("create");
  await el("review-button").tap();
  await el("enter-button").tap();
  await expect(el("network-status")).toHaveText("Đã kết nối");
  for (const [width, height] of [
    [568, 320],
    [667, 375],
    [932, 430],
    [852, 393],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await shot(String(width));
    const overlap = await page.evaluate(() => {
      const rect = (id: string) =>
        document.getElementById(id)!.getBoundingClientRect();
      const news = rect("imperial-post");
      return (
        news.left < rect("profile-button").right ||
        news.right > rect("transit").left
      );
    });
    expect(overlap, "Dòng tin chồng HUD " + width).toBeFalsy();
    for (const id of [
      "touch-stick",
      "mobile-map",
      "mobile-tasks",
      "menu-toggle",
      "transit",
      "imperial-post",
      "community-button",
      "strike",
      "talent",
      "evade-touch",
      "block-touch",
      "art-slot1",
      "art-slot2",
      "art-slot3",
      "art-slot4",
      "charm1",
      "charm2",
      "charm3",
      "armed",
      "fold-quest",
      "blood",
      "vigor",
    ]) {
      const visible = await el(id).evaluate((t) => {
        const b = t.getBoundingClientRect();
        const hit = document.elementFromPoint(
          b.left + b.width / 2,
          b.top + b.height / 2,
        );
        return (
          hit &&
          t.contains(hit) &&
          b.top >= 0 &&
          b.left >= 0 &&
          b.right <= innerWidth &&
          b.bottom <= innerHeight
        );
      });
      expect(visible, id + " " + width).toBeTruthy();
    }
  }
  await el("imperial-post").tap();
  await expect(page.locator("#hunt-calendar li")).toHaveCount(5);
  await page.locator("#drawer [data-close]").tap();
  await el("evade-touch").tap();
  await expect(el("evade-touch")).toBeDisabled();
  await el("block-touch").tap();
  await el("mobile-tasks").tap();
  await shot("tasks");
  await el("travel-goal").tap();
  await expect(el("interact")).toBeVisible({ timeout: 5000 });
  await shot("interact");
  await el("interact").tap();
  await el("accept-quest").tap();
  await expect(el("quest-panel")).toContainText("Hái ba");
  await el("menu-toggle").tap();
  await shot("menu");
  await el("library-button").tap();
  await page.locator('[data-tab="6"]').tap();
  await page.locator('[data-entry="robe8"]').tap();
  await shot("fitting");
  const rows = await page
    .locator("#tiles button")
    .evaluateAll((nodes) =>
      nodes.slice(0, 5).map((b) => b.getBoundingClientRect()),
    );
  expect(rows[0].bottom).toBeLessThanOrEqual(rows[4].top);
  await page.locator('[data-entry="robe31"]').tap();
  await expect(el("inspect-item")).toContainText("Thái Hư");
  await page.locator('[data-entry="robe8"]').tap();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(el("rotate-game")).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(el("rotate-game")).toBeHidden();
  await expect(el("inspect-item")).toContainText("Lam Khói");
  await page.locator("#drawer [data-close]").tap();
  await expect(el("quest-panel")).toContainText("Hái ba");
  expect(errors).toEqual([]);
});
test.describe("Khung thử trên máy tính", () => {
  test.use({
    viewport: { width: 1366, height: 768 },
    hasTouch: false,
    isMobile: false,
  });
  test("Đổi kích thước và xoay không tải lại nhân vật", async ({ page }) => {
    await page.goto("/mobile.html");
    const game = page.frameLocator("iframe");
    await game.locator("#open-game").click();
    await game.locator("#character-name").fill("Hoài An");
    await game.locator("#review-button").click();
    await page.locator("header button").click();
    await expect(game.locator("#rotate-game")).toBeVisible();
    await page.locator("select").selectOption({ index: 3 });
    await page.locator("header button").click();
    await expect(game.locator("#rotate-game")).toBeHidden();
    await expect(game.locator("#preview-name")).toHaveText("Hoài An");
    await game.locator("#enter-button").click();
    await expect(game.locator("#network-status")).toHaveText("Đã kết nối");
    await page.locator("select").selectOption({ index: 0 });
    await game.locator("#menu-toggle").click();
    await game.locator("#library-button").click();
    await expect(game.locator("#tiles button")).toHaveCount(100);
    await game.locator("#drawer [data-close]").click();
    await page.screenshot({
      path: "test-results/phone-preview.png",
      animations: "disabled",
    });
  });
});

test.describe("Màn hình mật độ cao", () => {
  test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3 });
  test("Kích thước tranh, bàn phím, thu gọn và phóng bản đồ quanh nhân vật", async ({
    page,
  }) => {
    await page.goto("/");
    const field = async (selector: string) => {
      const input = page.locator(selector);
      await input.tap();
      await expect(input).toBeFocused();
      await expect(input).toHaveCSS("font-size", "16px");
      await page.evaluate(() => {
        const view = visualViewport!;
        Object.defineProperty(view, "height", {
          value: 164,
          configurable: true,
        });
        Object.defineProperty(view, "offsetTop", {
          value: 36,
          configurable: true,
        });
        view.dispatchEvent(new Event("resize"));
      });
      await expect(page.locator("html")).toHaveClass(/keyboard-open/);
      await expect
        .poll(() =>
          input.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return r.top >= 36 && r.bottom <= 200;
          }),
        )
        .toBeTruthy();
      await expect(input).toBeFocused();
      await page.screenshot({
        path:
          "test-results/phone-input-" +
          selector.replace(/[^a-z]/g, "") +
          ".png",
        scale: "css",
      });
      await page.evaluate(() => {
        const view = visualViewport!;
        Reflect.deleteProperty(view, "height");
        Reflect.deleteProperty(view, "offsetTop");
        view.dispatchEvent(new Event("resize"));
      });
      await expect(page.locator("html")).not.toHaveClass(/keyboard-open/);
      await input.blur();
    };
    await field("[name=password]");
    await page.locator("#open-game").tap();
    await field("#character-name");
    await page
      .locator("#character-name")
      .fill("Sơn " + String(Date.now()).slice(-6));
    await page.locator("#review-button").tap();
    await page.locator("#enter-button").tap();
    await expect(page.locator("#network-status")).toHaveText("Đã kết nối");
    const canvas = page.locator("#world canvas");
    await expect
      .poll(() =>
        canvas.evaluate((c: HTMLCanvasElement) => [
          c.width,
          c.height,
          c.clientWidth,
          c.clientHeight,
        ]),
      )
      .toEqual([1688, 780, 844, 390]);
    await expect.poll(() => page.workers().length).toBeGreaterThan(0);
    await page.locator("#fold-quest").tap();
    await expect(page.locator("#quest-panel")).toBeHidden();
    await page.screenshot({ path: "test-results/phone-retina.png" });
    // Tap the contact's painted position, measured in CSS pixels at 3x DPR.
    await page.touchscreen.tap(338, 78);
    await expect(page.locator("#interact")).toContainText("Lương Tế An");
    await page.locator("#fold-quest").tap();
    await expect(page.locator("#quest-panel")).toBeVisible();
    await page.locator("#mobile-map").tap();
    await page
      .locator(".province img")
      .first()
      .evaluate((e: HTMLImageElement) => e.decode());
    await page.screenshot({
      animations: "disabled",
      path: "test-results/phone-world-map.png",
      scale: "css",
    });
    await page.locator("#local-tab").tap();
    await page.locator("#map-zoom").tap();
    await expect(page.locator(".local-pin.you")).toBeInViewport();
    await expect(
      page
        .locator(".map-window")
        .evaluate((e) => e.scrollWidth > 2 * e.clientWidth),
    ).resolves.toBeTruthy();
    await page.screenshot({
      path: "test-results/phone-near.png",
      scale: "css",
    });
    await page.locator("#drawer [data-close]").tap();
    await page.locator("#menu-toggle").tap();
    await page.locator("#library-button").tap();
    await field("#lookup");
    await page.locator("#drawer [data-close]").tap();
    await page.locator("#community-button").tap();
    await field("#letter");
    await page.locator("#drawer [data-close]").tap();
    await page.setViewportSize({ width: 568, height: 320 });
    await expect
      .poll(() =>
        canvas.evaluate((c: HTMLCanvasElement) => [c.width, c.height]),
      )
      .toEqual([1136, 640]);
    await page.locator("#mobile-map").tap();
    await page
      .locator(".province img")
      .first()
      .evaluate((e: HTMLImageElement) => e.decode());
    const labels = await page
      .locator(".map-pin span")
      .evaluateAll((items) =>
        items.map((item) => item.getBoundingClientRect().toJSON()),
      );
    for (const [i, box] of labels.entries()) {
      for (const other of labels.slice(i + 1))
        expect(
          box.right <= other.left ||
            box.left >= other.right ||
            box.bottom <= other.top ||
            box.top >= other.bottom,
        ).toBeTruthy();
    }
    await page.screenshot({
      animations: "disabled",
      path: "test-results/phone-world-small.png",
      scale: "css",
    });
    await page.locator("#drawer [data-close]").tap();
    await page.locator("#transit").tap();
    await expect(page.locator("#approach")).toBeInViewport({ ratio: 1 });
    await expect
      .poll(() =>
        page.locator("#approach").evaluate((button) => {
          const rect = button.getBoundingClientRect();
          const bounds = (selector: string) =>
            document.querySelector(selector)!.getBoundingClientRect();
          return (
            rect.left >= bounds("#drawer-title").right &&
            rect.right <= bounds("#drawer [data-close]").left &&
            rect.bottom <= bounds(".route-layout").top
          );
        }),
      )
      .toBeTruthy();
  });
});
