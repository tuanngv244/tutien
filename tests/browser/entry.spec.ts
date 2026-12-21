import { test, expect } from "@playwright/test";
test("Trang đầu, tạo mới, xem thử y phục và đổi nhân vật đã lưu", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const el = (id: string) => page.locator("#" + id);
  const shot = async (name: string) => {
    await page.waitForTimeout(180);
    await page.screenshot({
      path: "test-results/" + name + ".png",
      animations: "disabled",
    });
  };
  const name = "Lâm " + Date.now().toString().slice(-6);
  await page.goto("/");
  await expect(el("open-game")).toBeVisible({ timeout: 15000 });
  await expect(el("creator")).toBeHidden();
  await shot("welcome");
  await el("open-game").click();
  await el("character-name").fill(name);
  await el("review-button").click();
  await expect(el("full-body")).toHaveAttribute("data-model", "male");
  expect(
    await page.evaluate(() => localStorage.getItem("ck.characters")),
  ).toBeNull();
  await shot("preview");
  await el("preview-back").click();
  await expect(el("character-name")).toHaveValue(name);
  await el("review-button").click();
  await el("enter-button").click();
  await expect(el("network-status")).toHaveText("Đã kết nối");
  await page.keyboard.press("1");
  await expect(el("mp-amount")).toHaveText("176 / 200");
  await expect(el("player-mana")).toHaveAttribute("style", /88%/);
  const life = await el("health-orb").boundingBox(),
    mana = await el("mana-orb").boundingBox();
  expect(Math.abs(mana!.x - life!.x - life!.width)).toBeLessThan(12);
  await shot("gauges");
  await page.keyboard.press("k");
  await page.locator('[data-tab="6"]').click();
  await page.locator('[data-entry="robe8"]').click();
  const fit = page.locator(".robe-fit");
  await expect(fit).toHaveAttribute("data-model", "robe8");
  await page.setViewportSize({ width: 1047, height: 918 });
  await shot("fitting");
  await el("compare-robe").click();
  await expect(fit).toHaveAttribute("data-model", "male");
  await el("compare-robe").click();
  await expect(fit).toHaveAttribute("data-model", "robe8");
  for (let i = 0; i < 32; i++) {
    await page.locator('[data-entry="robe' + i + '"]').click();
    await expect(fit).toHaveAttribute("data-model", "robe" + i);
    const pixels = await fit.evaluate((c: HTMLCanvasElement) => {
      const data = c
        .getContext("2d")!
        .getImageData(0, 0, c.width, c.height).data;
      let ink = 0,
        edge = 0;
      for (let j = 3; j < data.length; j += 4) {
        if (data[j] < 130) continue;
        ink++;
        const x = ((j - 3) / 4) % c.width;
        if (x === 0 || x === c.width - 1) edge++;
      }
      return { ink, edge };
    });
    expect(pixels.ink).toBeGreaterThan(60000);
    expect(pixels.edge).toBe(0);
  }
  const close = page.locator("#drawer [data-close]");
  const rect = await close.boundingBox();
  expect(rect!.width).toBe(rect!.height);
  await close.click();
  await expect(el("drawer")).toBeHidden();
  await page.reload();
  await el("open-game").click();
  await el("new-character").click();
  await el("character-name").fill(name + " N");
  await page.locator("[name=body][value=female]").check();
  await el("review-button").click();
  await expect(el("full-body")).toHaveAttribute("data-model", "female");
  await shot("preview-female");
  await el("enter-button").click();
  await expect(el("network-status")).toHaveText("Đã kết nối");
  await page.reload();
  await el("open-game").click();
  await expect(el("saved-characters").locator("button")).toHaveCount(2);
  await shot("chooser");
  await el("saved-characters").locator("button").last().click();
  await expect(el("preview-name")).toHaveText(name);
  await expect(el("preview-mana")).toHaveText("176 / 200");
  await el("resume-button").click();
  await expect(el("network-status")).toHaveText("Đã kết nối");
  await expect(el("player-name")).toHaveText(name);
  expect(errors).toEqual([]);
});

test("Đổi tiền công lấy y phục và xem lại trước khi tiếp tục", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const el = (id: string) => page.locator("#" + id);
  await page.goto("/");
  await el("open-game").click();
  await page.locator(".origin-option input").nth(1).check();
  await el("character-name").fill("Khê " + Date.now().toString().slice(-6));
  await el("review-button").click();
  await el("enter-button").click();
  await expect(el("network-status")).toHaveText("Đã kết nối");
  for (const [i, target] of [
    "contact",
    "sample_a",
    "sample_b",
    "sample_c",
    "contact",
  ].entries()) {
    await page.keyboard.press("q");
    await el("travel-goal").click();
    const interact = page.locator(
      '#interact[data-target="' + target + '"]:visible',
    );
    await interact.click({ timeout: 8500 });
    if (i === 0 || i === 4)
      await el(i === 0 ? "accept-quest" : "claim-quest").click();
    await expect(el("quest-panel")).toContainText(
      ["thùng nước", "1 / 3", "2 / 3", "Trở về", "Nước còn lưu dấu"][i],
    );
  }
  await page.keyboard.press("h");
  await page.locator('#town [data-do="open"][data-id="city"]').click();
  await page.locator('[data-id="thamlang:3"]').click();
  await expect(page.locator("#interact-label")).toContainText("Lang Đài");
  await page.keyboard.press("e");
  await page.locator('[data-booth="6"]').click();
  await page.locator('[data-entry="robe0"]').click();
  await page.locator('[data-pick="learn"]').click();
  await expect(page.locator("#copper")).toHaveText("0");
  await page.keyboard.press("Escape");
  await page.keyboard.press("n");
  await page.locator('[data-slot="11"]').click();
  await page.locator('[data-entry="robe0"]').click();
  await page.locator('[data-pick="11"]').click();
  await expect(page.locator('[data-pick="remove"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(el("copper")).toHaveText("0");
  await page.waitForTimeout(420);
  await page.screenshot({ path: "test-results/robe-worn.png" });
  await page.reload();
  await page.setViewportSize({ width: 844, height: 390 });
  await el("open-game").click();
  await page.locator("#saved-characters button").first().click();
  await expect(el("preview-outfit")).toHaveText("Nâu Bến Lê");
  await expect(el("full-body")).toHaveAttribute("data-model", "robe0");
  await expect(el("resume-button")).toBeInViewport();
  await page.screenshot({ path: "test-results/preview-worn.png" });
  await el("resume-button").click();
  await expect(el("network-status")).toHaveText("Đã kết nối");
  await page.keyboard.press("k");
  await page.locator('[data-tab="6"]').click();
  await page.locator('[data-entry="robe8"]').click();
  await el("compare-robe").click();
  await expect(page.locator(".robe-fit")).toHaveAttribute(
    "data-model",
    "robe0",
  );
  await expect(page.locator(".fitting > span")).toHaveText("Nâu Bến Lê");
  await page.screenshot({ path: "test-results/small-fitting.png" });
  await el("compare-robe").click();
  await expect(page.locator(".robe-fit")).toHaveAttribute(
    "data-model",
    "robe8",
  );
  await expect(page.locator(".fitting > span")).not.toHaveText("Nâu Bến Lê");
  expect(errors).toEqual([]);
});
