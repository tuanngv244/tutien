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
      "art-slot4",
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
