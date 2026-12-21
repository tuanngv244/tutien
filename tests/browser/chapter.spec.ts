import { test, expect } from "@playwright/test";
test("Bốn giai thoại có chân dung và cảnh riêng ở cả hai giới", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#open-game").click();
  await page.locator("#character-name").fill("Lục An");
  const pictures = new Set<string>();
  for (const body of ["male", "female"]) {
    await page.locator('[name="body"][value="' + body + '"]').check();
    for (const [i, lens] of [
      "herbs",
      "logistics",
      "courtyard",
      "tracks",
    ].entries()) {
      await page.locator(".origin-option input").nth(i).check();
      await expect(page.locator("#app")).toHaveAttribute("data-lens", lens);
      const hero = page.locator("#origin-hero");
      await expect(hero).toHaveAttribute("data-model", body);
      await expect(hero).toHaveAttribute(
        "data-origin",
        await page.locator(".origin-option input").nth(i).inputValue(),
      );
      const photo = await hero.evaluate((c: HTMLCanvasElement) =>
        c.toDataURL(),
      );
      pictures.add(photo);
      await page.screenshot({
        path: "test-results/story-" + lens + "-" + body + ".png",
        animations: "disabled",
      });
      await page.locator("#review-button").click();
      await expect(page.locator("#full-body")).toHaveAttribute(
        "data-origin",
        (await hero.getAttribute("data-origin")) as string,
      );
      await page.locator("#preview-back").click();
    }
  }
  expect(pictures.size).toEqual(8);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.screenshot({ path: "test-results/story-mobile.png" });
});
test("Cấp 1–8 · chọn đường ở trạm Bắc, qua Khe Cạn đến Tham Lang Thành", async ({
  page,
}) => {
  test.setTimeout(105000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const el = (id: string) => page.locator("#" + id);
  const shot = async (name: string) => {
    await page.waitForTimeout(350);
    await page.screenshot({
      path: "test-results/" + name + ".png",
      animations: "disabled",
    });
  };
  await page.goto("/");
  await el("open-game").click();
  await page.locator(".origin-option input").nth(3).check();
  await el("character-name").fill("Vân " + Date.now().toString().slice(-6));
  await el("review-button").click();
  await el("enter-button").click();
  await expect(el("network-status")).toHaveText("Đã kết nối");
  for (const [i, target] of [
    "contact",
    "sample_a",
    "sample_b",
    "sample_c",
    "contact",
    "story0",
    "story1",
    "story2",
    "story3",
    "story4",
  ].entries()) {
    await page.keyboard.press("q");
    await expect(page.locator(".chapters div")).toHaveCount(5);
    if (i === 8) await shot("chapters");
    await el("travel-goal").click();
    const interact = page.locator(
      '#interact[data-target="' + target + '"]:visible',
    );
    await expect(interact).toBeVisible({ timeout: 14500 });
    if (i === 0) {
      await page.waitForTimeout(400);
      await shot("at-guide");
    }
    await interact.click({ timeout: 5000 });
    if (i === 0 || i === 4)
      await el(i === 0 ? "accept-quest" : "claim-quest").click();
    if (i >= 5) {
      const choice = page.locator('[data-story="' + (i === 8 ? 1 : 0) + '"]');
      await expect(choice).toBeVisible();
      if (i >= 7) await shot("quest-" + (i - 4));
      await choice.click();
    }
    await expect(el("quest-panel")).toContainText(
      [
        "dấu thú",
        "1 / 3",
        "2 / 3",
        "Trở về",
        "Lấy mẫu",
        "Đưa mẫu",
        "Tống Vi",
        "giấy",
        "tán tu",
        "Tham Lang Thành",
      ][i],
    );
  }
  await expect(el("copper")).toHaveText("46");
  await page.keyboard.press("c");
  await expect(
    page.locator(".dossier dl > div", { hasText: "Công kích" }).locator("dd"),
  ).toHaveText("24");
  await shot("attributes");
  await page.locator('[data-tab="1"]').click();
  await expect(page.locator('[data-pick="promote"]')).toBeDisabled();
  await expect(page.locator(".trial-panel")).toContainText("Nhận mạch");
  await shot("trial");
  await page.keyboard.press("Escape");
  await page.keyboard.press("q");
  await expect(el("travel-goal")).toContainText("Truyền tống");
  await el("travel-goal").click();
  await expect(page.locator(".story-link")).toBeVisible();
  await page.locator(".story-link").click();
  await expect(el("travel-goal")).toContainText("Giao nhiệm vụ");
  await el("travel-goal").click();
  await page.locator("[data-story]").first().click();
  await expect(el("player-realm")).toContainText("Cấp 7");
  await expect(page.locator(".story-link")).toContainText("0/1");
  const goal = async (label: string) => {
    await page.keyboard.press("q");
    await expect(el("travel-goal")).toContainText(label);
    await el("travel-goal").click();
  };
  await goal("Mở Dược Viên");
  await page.locator('[data-alchemy="forage"]').click();
  await expect(el("trade-status")).toContainText("Đã hái đủ");
  await page.keyboard.press("Escape");
  await goal("Đến Đan Các");
  await expect(el("interact")).toContainText("Đan Các");
  await goal("Mở Đan Các");
  await page.locator('[data-alchemy="brew"]').click();
  await expect(el("trade-status")).toContainText("thành công");
  await page.keyboard.press("Escape");
  await goal("Giao nhiệm vụ");
  await expect(page.locator(".story-ink")).toContainText("Đan Các");
  await shot("chapter-7");
  await page.locator("[data-story]").first().click();
  await expect(el("player-realm")).toContainText("Cấp 8");
  await page.keyboard.press("c");
  await page.locator('[data-tab="1"]').click();
  await page.locator('[data-pick="promote"]').click();
  await expect(el("player-realm")).toContainText("Trung kỳ");
  await expect(page.locator(".trial-panel")).toContainText("Tĩnh tức");
  await page.keyboard.press("Escape");
  const equip = async (tab: number, id: string, slot: number) => {
    if (tab === 6) {
      await page.keyboard.press("h");
      await page.locator('#town [data-do="open"][data-id="city"]').click();
      await page.locator('[data-id="thamlang:3"]').click();
      await expect(page.locator("#interact-label")).toContainText("Lang Đài");
      await page.keyboard.press("e");
      await page.locator('[data-booth="6"]').click();
      await page.locator('[data-entry="' + id + '"]').click();
      await page.locator('[data-pick="learn"]').click();
      await expect(page.locator('[data-pick="learn"]')).toHaveCount(0);
      await page.keyboard.press("Escape");
    }
    await page.keyboard.press("n");
    await page.locator('[data-slot="' + slot + '"]').click();
    await page.locator('[data-entry="' + id + '"]').click();
    if (tab !== 6) await page.locator('[data-pick="learn"]').click();
    await page.locator('[data-pick="' + slot + '"]').click();
    await expect(page.locator('[data-pick="remove"]')).toBeVisible();
    await page.keyboard.press("Escape");
  };
  await equip(5, "relic12", 7);
  await page.waitForTimeout(450);
  await page.keyboard.press("8");
  await page.waitForTimeout(155);
  await page.screenshot({ path: "test-results/hunter-bow.png" });
  await equip(6, "robe8", 11);
  await expect(el("character-glyph")).toHaveAttribute("data-face", /robe8$/);
  await page.keyboard.down("d");
  await shot("running-robe8");
  await page.keyboard.up("d");
  await equip(5, "relic10", 7);
  await page.keyboard.press("8");
  await page.waitForTimeout(270);
  await page.screenshot({ path: "test-results/robe8-sword.png" });
  await page.reload();
  await el("open-game").click();
  await page.locator("#saved-characters button").first().click();
  await expect(el("preview-realm")).toContainText(
    "Cấp 8 · Phàm nhân · Trung kỳ",
  );
  expect(errors).toEqual([]);
});
