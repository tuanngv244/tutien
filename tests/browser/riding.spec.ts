import { test, expect } from "@playwright/test";
test("Tài khoản, trang bị và thú cưỡi đồng bộ qua phiên chơi", async ({
  page,
  browser,
}) => {
  test.setTimeout(95000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const el = (selector: string) => page.locator(selector);
  const shot = async (id: string) => {
    await page.waitForTimeout(270);
    await page.screenshot({
      path: "test-results/riding-" + id + ".png",
      animations: "disabled",
    });
  };
  const tag = Date.now().toString().slice(-8);
  const account = "thu_" + tag,
    name = "Lam " + tag,
    password = "taikhoan" + tag;
  await page.goto("/");
  await el("#register-mode").click();
  await el("[name=username]").fill(account);
  await el("[name=password]").fill(password);
  await el("[name=repeat]").fill("12345678");
  await el("#account-submit").click();
  await expect(el("#auth-error")).toContainText("khớp");
  await el("[name=repeat]").fill(password);
  await el("#account-submit").click();
  await el("#character-name").fill(name);
  await el("#review-button").click();
  await el("#enter-button").click();
  await expect(el("#network-status")).toHaveText("Đã kết nối");
  expect(await page.evaluate(() => localStorage.getItem("ck.characters"))).toBe(
    null,
  );
  await el("#profile-button").click();
  await expect(el("[data-slot]")).toHaveCount(0);
  await shot("profile");
  await el("[data-tab='8']").click();
  await expect(el(".outfit button")).toHaveCount(12);
  await shot("gear");
  await el("[data-slot='7']").click();
  await expect(el("#category")).toHaveValue("weapon");
  await el("[data-tab='8']").click();
  await expect(el(".outfit button")).toHaveCount(12);
  await page.keyboard.press("Escape");
  await page.keyboard.press("k");
  await el("[data-tab='9']").click();
  for (let tier = 0; tier < 5; tier++) {
    await el("[data-rank='" + tier + "']").click();
    for (let i = tier * 8; i < tier * 8 + 8; i++) {
      await el("[data-beast='" + i + "']").click();
      await expect(el("#ridden")).toHaveAttribute("data-ride", "mount" + i);
    }
    await shot("rank" + tier);
  }
  await expect(el(".mount-info")).toContainText("Phong ấn");
  await expect(el("#saddle,#buy-mount")).toHaveCount(0);
  await el("[data-rank='0']").click();
  await el("[data-motion='0']").click();
  await expect(el("#ridden")).toHaveAttribute("data-pose", "4");
  await el("[data-motion='2']").click();
  await expect(el("#ridden")).toHaveAttribute("data-pose", /[567]/);
  await page.keyboard.press("Escape");
  await page.keyboard.press("c");
  await expect(el("#portrait")).toHaveAttribute("data-ride", "mount0");
  await el("#saddle").click();
  await expect(el("#saddle")).toHaveText("Xuống thú");
  await page.keyboard.press("Escape");
  await page.keyboard.down("d");
  await shot("run");
  await page.keyboard.up("d");
  await shot("still");
  await page.keyboard.press("z");
  await shot("attack");
  const owner = await (await page.request.get("/v1/account")).json();
  const headers = {
    "X-Character-Id": owner.characters[0].characterId,
    Authorization: "Bearer account",
  };
  await page.reload();
  await expect(el("#signed-in")).toContainText(account);
  await el("#logout").click();
  await expect(el("#login-mode")).toBeVisible();
  expect(
    (await page.request.get("/v1/character", { headers })).status(),
  ).toEqual(401);
  const phone = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  phone.on("pageerror", (e) => errors.push(e.message));
  await phone.goto("/");
  await phone.locator("#register-mode").tap();
  await phone.screenshot({
    path: "test-results/riding-register.png",
    animations: "disabled",
  });
  await phone.locator("#login-mode").tap();
  await phone.locator("[name=username]").fill(account);
  await phone.locator("[name=password]").fill(password);
  await phone.locator("#account-submit").tap();
  await phone.locator("#saved-characters button").tap();
  await phone.locator("#resume-button").tap();
  await expect(phone.locator("#network-status")).toHaveText("Đã kết nối");
  await phone.locator("#profile-button").tap();
  for (const id of [0, 8]) {
    await phone.locator("[data-tab='" + id + "']").tap();
    await phone.waitForTimeout(390);
    await phone.screenshot({
      path: "test-results/riding-phone" + id + ".png",
      animations: "disabled",
    });
  }
  await expect(phone.locator("#saddle")).toHaveText("Xuống thú");
  await phone.locator("#saddle").tap();
  await expect(phone.locator("#saddle")).toHaveText("Lên thú");
  await phone.locator("#drawer .dialog-close").tap();
  await phone.locator("#menu-toggle").tap();
  await phone.locator("#library-button").tap();
  await phone.locator("[data-tab='9']").tap();
  await phone.locator("[data-rank='4']").tap();
  await expect(phone.locator("#ridden")).toHaveAttribute(
    "data-ride",
    "mount32",
  );
  await phone.screenshot({ path: "test-results/riding-phone9.png" });
  await phone.close();
  expect(errors).toEqual([]);
});

test("320 tư thế thú cưỡi và 40 tạo hình người cưỡi không tràn ô", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#open-game")).toBeVisible();
  const clipped = await page.evaluate(async () => {
    const path = "/src/actors/riding.ts";
    const { paintRide } = await import(path);
    const sheet = document.createElement("canvas");
    sheet.id = "audit";
    sheet.width = 8 * 174;
    sheet.height = 40 * 124;
    const target = sheet.getContext("2d")!;
    target.fillStyle = "#233b33";
    target.fillRect(0, 0, sheet.width, sheet.height);
    const tile = document.createElement("canvas");
    tile.width = 432;
    tile.height = 320;
    const ctx = tile.getContext("2d", { willReadFrequently: true })!;
    const clipped: string[] = [];
    const origin = [
      "ORG_HERBALIST_FAMILY",
      "ORG_CARAVAN_HAND",
      "ORG_FALLEN_CLAN",
      "ORG_REFUGEE_HUNTER",
    ];
    for (let i = 0; i < 40; i++) {
      for (let p = 0; p < 8; p++) {
        const rider = {
          body: (p === 0 ? i % 2 : p >= 4) ? "female" : "male",
          originId: origin[(i + p) % 4],
          robe: p === 0 && i < 32 ? "robe" + i : undefined,
        };
        let tries = 0;
        while (!paintRide(ctx, i, p, rider)) {
          if (++tries > 100) throw Error("missing " + i + " pose " + p);
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
        const pixels = ctx.getImageData(0, 0, 432, 320).data;
        let count = 0,
          edge = 0;
        for (let k = 3; k < pixels.length; k += 4) {
          if (pixels[k] < 128) continue;
          count++;
          const x = ((k - 3) / 4) % 432;
          if (x === 0 || x === 431 || k < 432 * 4) edge++;
        }
        if (count < 7000 || edge > 4)
          clipped.push([i, p, count, edge].join("/"));
        target.drawImage(tile, p * 174, i * 124, 174, 129);
      }
    }
    document.body.replaceChildren(sheet);
    document.body.style.cssText = "margin:0;height:auto;overflow:visible";
    return clipped;
  });
  await page
    .locator("#audit")
    .screenshot({ path: "test-results/riding-audit.png" });
  expect(clipped).toEqual([]);
});
