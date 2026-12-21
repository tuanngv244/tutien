import { test, expect } from "@playwright/test";

test("Tham Lang Thành · luyện bình, dùng liên chiêu và trở về", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const node = (id: string) => page.locator("#" + id);
  const mana = (value: number) =>
    expect(node("mana-orb")).toHaveAttribute("aria-valuenow", String(value));
  const shot = (name: string) =>
    page.screenshot({
      path: "test-results/" + name + ".png",
      animations: "disabled",
    });
  await page.goto("/");
  await node("open-game").click();
  await node("character-name").fill("Vân " + Date.now().toString().slice(-7));
  await node("review-button").click();
  await node("enter-button").click();
  await expect(node("network-status")).toHaveText("Đã kết nối");
  await expect(node("blood")).toBeDisabled();
  await expect(node("vigor")).toBeDisabled();
  await page.keyboard.press("k");
  await page.locator('[data-tab="7"]').click();
  await expect(node("total")).toHaveText("248 mục");
  await expect(node("tiles").locator(".ingredient")).toHaveCount(248);
  await expect(page.locator("#forward,#back,.pager")).toHaveCount(0);
  await page.locator('[data-herb="247"]').click();
  expect(await node("tiles").evaluate((t) => t.scrollTop)).toBeGreaterThan(0);
  await node("lookup").fill("huyet lang nha");
  await expect(node("total")).toHaveText("1 mục");
  await expect(node("inspect-item")).toContainText("Huyết Lang Nha");
  await node("lookup").fill("");
  await node("grade").selectOption("17");
  await expect(node("total")).toHaveText("8 mục");
  await node("grade").selectOption("-1");
  await page.waitForTimeout(350);
  await shot("herbs");
  await page.keyboard.press("Escape");
  await page.keyboard.press("m");
  await node("visit-city").click();
  await expect(node("location-name")).toHaveText("Tham Lang Thành");
  await expect(node("chapter")).toContainText("Cấm PK");
  await expect(node("interact")).toContainText("Đan Các");
  await expect(node("find-boss")).toHaveCount(0);
  await page.waitForTimeout(450);
  await shot("city");
  await page.keyboard.press("e");
  await page.locator('[data-flask="1"]').click();
  await expect(page.locator('[data-alchemy="brew"]')).toBeDisabled();
  await page.locator('[data-district="1"]').click();
  await expect(node("interact")).toContainText("Dược Viên");
  await page.keyboard.press("e");
  await page.locator('[data-alchemy="forage"]').click();
  await expect(node("trade-status")).toContainText("Đã hái đủ");
  await page.locator('[data-district="0"]').click();
  await expect(node("interact")).toContainText("Đan Các");
  await page.keyboard.press("e");
  await expect(page.locator(".mixture li")).toHaveCount(4);
  await shot("brew");
  await page.locator('[data-alchemy="brew"]').click();
  await expect(node("trade-status")).toContainText("thành công");
  await expect(node("vigor").locator("strong")).toHaveText("4");
  await page.keyboard.press("Escape");
  // A burst of inputs inside a single frame must retain the original order.
  await page.evaluate(() => {
    for (const i of [1, 2, 1, 2, 1, 2, 1, 1, 1])
      document.getElementById("art-slot" + i)!.click();
  });
  await mana(2);
  for (const n of [3, 4])
    await expect(node("art-slot" + n)).toHaveAttribute("data-entry", "");
  for (const n of [1, 2]) await expect(node("art-slot" + n)).toBeDisabled();
  await page.keyboard.press("v");
  await mana(102);
  await expect(node("vigor").locator("strong")).toHaveText("3");
  await expect(node("art-slot2")).toBeEnabled();
  await page.keyboard.press("2");
  await mana(84);
  await page.keyboard.press("m");
  await expect(page.locator("[data-job]")).toHaveCount(0);
  await shot("city-map");
  await page.locator('[data-jump="home"]').click();
  await expect(node("chapter")).toContainText("Chương mở");
  await mana(84);
  expect(errors).toEqual([]);
});

test("Màn hình ngang · vào thành, mở quầy và dùng bình", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await p.goto("/");
    await p.locator("#open-game").click();
    await p
      .locator("#character-name")
      .fill("Mai " + Date.now().toString().slice(-7));
    await p.locator("#review-button").click();
    await p.locator("#enter-button").tap();
    await expect(p.locator("#network-status")).toHaveText("Đã kết nối");
    await p.locator("#mobile-map").tap();
    await p.locator("#visit-city").tap();
    await expect(p.locator("#interact")).toContainText("Đan Các");
    await p.locator("#interact").tap();
    await p.locator('[data-district="2"]').tap();
    await expect(p.locator("#interact")).toContainText("Dược Phường");
    await p.locator("#interact").tap();
    await expect(p.locator('[data-alchemy="apothecary"]')).toHaveCount(2);
    await expect(
      p.locator('[data-alchemy="apothecary"]').first(),
    ).toBeDisabled();
    await p.locator("#drawer [data-close]").tap();
    await p.locator("#art-slot1").tap();
    await expect(p.locator("#mana-orb")).toHaveAttribute(
      "aria-valuenow",
      "176",
    );
    await p.locator("#vigor").tap();
    await expect(p.locator("#mana-orb")).toHaveAttribute(
      "aria-valuenow",
      "200",
    );
    await p.screenshot({ path: "test-results/city-small.png" });
  } finally {
    await p.close();
  }
});

test("Hai lữ khách cùng thành · tập chiêu an toàn và đổi bình", async ({
  page,
  browser,
  baseURL,
}) => {
  const second = await browser.newPage({ baseURL });
  const errors: string[] = [];
  try {
    for (const [i, p] of [page, second].entries()) {
      p.on("pageerror", (err) => errors.push(err.message));
      await p.goto("/");
      await p.locator("#open-game").click();
      await p.locator(".origin-option input").nth(i).check();
      await p
        .locator("#character-name")
        .fill("An " + Date.now().toString().slice(-7));
      await p.locator("#review-button").click();
      await p.locator("#enter-button").click();
      await expect(p.locator("#network-status")).toHaveText("Đã kết nối");
      await p.keyboard.press("m");
      await p.locator("#visit-city").click();
      await expect(p.locator("#interact")).toContainText("Đan Các");
    }
    await page.bringToFront();
    await expect(page.locator("#field-pins circle")).toHaveCount(12);
    await expect(page.locator("#field-aim")).toBeHidden();
    await page.keyboard.press("2");
    await expect(page.locator("#mana-orb")).toHaveAttribute(
      "aria-valuenow",
      "182",
    );
    await page.waitForTimeout(350);
    await expect(second.locator("#hp-amount")).toHaveText("200 / 200");
    await page.keyboard.press("g");
    await page.locator("[data-tab=sell]").click();
    await page.locator("#consign [name=item]").selectOption("blood");
    await page.locator("#consign [name=currency]").selectOption("vigor");
    await page.locator("#consign button").click();
    await expect(page.locator("#offers")).toContainText("Bình Tinh Huyết");
    await page.keyboard.press("Escape");
    await second.bringToFront();
    await second.keyboard.press("g");
    await second
      .locator("#offers li")
      .filter({ hasText: "Bình Tinh Huyết" })
      .locator("[data-action=take]")
      .click();
    await expect(second.locator("#blood strong")).toHaveText("4");
    await expect(second.locator("#vigor strong")).toHaveText("2");
    await expect(page.locator("#vigor strong")).toHaveText("4");
    await expect(page.locator("#blood strong")).toHaveText("2");
    expect(errors).toEqual([]);
  } finally {
    await second.close();
  }
});
