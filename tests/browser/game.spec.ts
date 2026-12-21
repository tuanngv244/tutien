import { test, expect, type Page } from "@playwright/test";

async function enter(page: Page, origin: number) {
  await page.goto("/");
  await page.locator("#open-game").click();
  await expect(page.locator("#creator")).toBeVisible({ timeout: 12000 });
  await page.locator(".origin-option input").nth(origin).check();
  const pair = [
    ["Bạt Sào", "Sen Đầu Bãi"],
    ["Bạt Sào", "Thủ Bến"],
    ["Nhạn Qua Sông", "Thủ Bến"],
    ["Bạt Sào", "Nhạn Qua Sông"],
  ][origin];
  await expect(page.locator(".origin-forms span")).toContainText(pair);
  await page
    .locator("#character-name")
    .fill("Hạ " + Date.now().toString().slice(-8));
  await page.screenshot({ path: "test-results/creator-" + origin + ".png" });
  await page.locator("#review-button").click();
  await page.locator("#enter-button").click();
  await expect(page.locator("#network-status")).toHaveText("Đã kết nối");
  for (const [i, name] of pair.entries())
    await expect(page.locator("#art-slot" + (i + 1))).toContainText(name);
  for (const i of [3, 4])
    await expect(page.locator("#art-slot" + i)).toHaveAttribute(
      "data-entry",
      "",
    );
}
async function walk(page: Page, key: string, axis: "x" | "y", dest: number) {
  const pos = async () =>
    Number(await page.locator("#map-player").getAttribute("c" + axis)) *
    (axis === "x" ? 1920 / 220 : 1280 / 140);
  const sign = Math.sign(dest - (await pos()));
  await page.keyboard.down(key);
  try {
    await expect
      .poll(async () => (dest - (await pos())) * sign, {
        intervals: [40],
        timeout: 6000,
      })
      .toBeLessThan(21);
  } finally {
    await page.keyboard.up(key);
  }
}
test("Thanh kỹ năng ngoài trận, địa đồ, thiết lập và dẫn đường", async ({
  page,
}) => {
  await enter(page, 0);
  await expect(page.locator("#duel")).toBeHidden();
  await expect(page.locator(".skills [data-kind=art]")).toHaveCount(4);
  await expect(page.locator(".skills [data-kind=art] .specimen")).toHaveCount(
    2,
  );
  await expect(page.locator("#dodge,#guard")).toHaveCount(0);
  await expect(page.locator("#mana-orb")).toHaveAttribute(
    "aria-valuenow",
    "200",
  );
  await expect(page.locator("#hp-amount")).toHaveText("200 / 200");
  await page.keyboard.press("1");
  await expect(page.locator("#art-slot1")).toBeEnabled();
  await expect(page.locator("#mana-orb")).not.toHaveAttribute(
    "aria-valuenow",
    "200",
  );
  await page.waitForTimeout(180);
  await page.screenshot({ path: "test-results/field.png" });
  await page.locator("#talent").click();
  await expect(page.locator("#talent")).toBeDisabled();
  await expect(page.locator("#duel")).toBeHidden();
  await page.locator("#small-map").click();
  await expect(page.locator(".map-pin")).toHaveCount(5);
  await page
    .locator(".province img")
    .evaluate((img: HTMLImageElement) => img.decode());
  await page.screenshot({
    path: "test-results/atlas.png",
    animations: "disabled",
  });
  await page.locator('[data-place="town"]').click();
  await expect(page.locator("#place-info")).toContainText("Chưa mở");
  await page.locator("#local-tab").click();
  await expect(page.locator(".local-pin.you")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator("#settings").click();
  await page.locator("#volume-music").fill("18");
  await expect(page.locator("#amount-music")).toHaveText("18%");
  await page.locator("#mute").check();
  await page.locator("#opt-tracker").uncheck();
  await page.locator("#zoom").selectOption("115");
  await page.keyboard.press("Escape");
  await expect(page.locator("#quest-panel")).toBeHidden();
  await expect(page.locator("#talent")).toBeEnabled({ timeout: 8000 });
  await page.reload();
  await page.locator("#open-game").click();
  await page.locator("#saved-characters button").first().click();
  await page.locator("#resume-button").click();
  await expect(page.locator("#network-status")).toHaveText("Đã kết nối");
  await expect(page.locator("#quest-panel")).toBeHidden();
  await page.keyboard.press("p");
  await expect(page.locator("#zoom")).toHaveValue("115");
  await expect(page.locator("#volume-music")).toHaveValue("18");
  await expect(page.locator("#mute")).toBeChecked();
  await page.locator("#defaults").click();
  await expect(page.locator("#mute")).not.toBeChecked();
  await page.keyboard.press("Escape");
  await expect(page.locator("#quest-panel")).toBeVisible();
  await page.locator("#profile-button").click();
  await expect(page.locator("#portrait")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator("#guide").click();
  await expect(page.locator("#drawer")).toContainText("Thiết lập");
  await page.keyboard.press("Escape");
  await page.locator("#tasks-button").click();
  await page.locator("#travel-goal").click();
  await expect(page.locator("#interact")).toBeVisible();
});
test("Hái thuốc, quan sát, giao việc, tiếp tục và giao thương hai người", async ({
  page,
  browser,
}) => {
  test.setTimeout(105000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, 0);
  await page.screenshot({ path: "test-results/world.png" });
  await walk(page, "a", "x", 580);
  await walk(page, "w", "y", 750);
  await page.locator("#interact").click();
  await page.locator("#accept-quest").click();
  await expect(page.locator("#quest-panel")).toContainText("Hái ba");
  for (const [x, y, count] of [
    [800, 700, 1],
    [1010, 790, 2],
    [1120, 610, 3],
  ]) {
    await walk(page, "d", "x", x);
    await walk(page, count === 2 ? "s" : "w", "y", y);
    await expect(page.locator("#interact")).toContainText("Thanh Diệp");
    await page.keyboard.press("e");
    await expect(page.locator("#quest-panel")).toContainText(
      count === 3 ? "Trở về" : count + " / 3",
    );
  }
  await walk(page, "s", "y", 990);
  await page.locator("#interact").click();
  await expect(page.locator("#toast")).toContainText("hạt trắng");
  await page.keyboard.press("j");
  await expect(page.locator("#drawer")).toContainText("Chưa xác minh");
  await page.keyboard.press("Escape");
  await walk(page, "a", "x", 580);
  await walk(page, "w", "y", 750);
  await page.locator("#interact").click();
  await page.locator("#claim-quest").click();
  await expect(page.locator("#copper")).toHaveText("8");
  await page.reload();
  await page.locator("#open-game").click();
  await page.locator("#saved-characters button").first().click();
  await page.locator("#resume-button").click();
  await expect(page.locator("#network-status")).toHaveText("Đã kết nối");
  await expect(page.locator("#copper")).toHaveText("8");
  await page.locator("#bag-button").click();
  await expect(page.locator("#drawer")).toContainText("Băng vải");
  await page.keyboard.press("Escape");
  await page.locator("#find-cart").click();
  await expect(page.locator("#interact")).toContainText("Cứu xe lương", {
    timeout: 8000,
  });
  await page.keyboard.press("e");
  await expect(page.locator("#duel")).toBeVisible();
  await expect(page.locator("#talent")).toContainText("Lướt lá");
  await expect(page.locator("#rat-cue")).toContainText("Sắp vồ");
  await page.screenshot({ path: "test-results/duel.png" });
  await expect(page.locator("#hp-amount")).toContainText("179 / 200");
  await page.keyboard.press("r");
  await expect(page.locator("#hp-amount")).toContainText("200 / 200");
  await page.waitForTimeout(340);
  await page.screenshot({ path: "test-results/heal.png" });
  for (let i = 0; i < 5; i++) {
    await page.locator("#strike").click();
    if (i < 4)
      await expect(page.locator("#enemy-life")).toHaveAttribute(
        "style",
        new RegExp(79 - i * 21 + "%"),
      );
  }
  await expect(page.locator("#duel")).toBeHidden();
  await expect(page.locator("#interact")).toContainText("Diệp Ninh");
  await page.locator("#interact").click();
  await expect(page.locator("#finish-cart")).toContainText("bụi bạc");
  await page.screenshot({ path: "test-results/courier.png" });
  await page.locator("#finish-cart").click();
  await page.locator("#finish-cart").click();
  await expect(page.locator("#dialogue")).toBeHidden();
  await page.keyboard.press("j");
  await expect(page.locator("#drawer")).toContainText("Bụi trên lông Nham Thử");
  await page.keyboard.press("Escape");
  await page.keyboard.press("b");
  await expect(page.locator("#drawer")).toContainText("Lông Nham Thử");
  await page.keyboard.press("Escape");
  await page.keyboard.press("g");
  await page.locator("#travel-shop").click();
  await expect(page.locator("#interact")).toContainText("Dược quán", {
    timeout: 15000,
  });
  await page.waitForTimeout(400);
  // Detect a transparent terrain texture even when the interaction still works.
  const eastView = await page.screenshot({ path: "test-results/east.png" });
  const colours = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const surface = document.createElement("canvas");
    const ctx = surface.getContext("2d")!;
    ctx.drawImage(image, 450, 145, 140, 120, 0, 0, 140, 120);
    return new Set(
      new Uint32Array(ctx.getImageData(0, 0, 140, 120).data.buffer),
    ).size;
  }, eastView.toString("base64"));
  expect(colours).toBeGreaterThan(400);
  await page.keyboard.press("e");
  await expect(page.locator('[data-action="shopBuy"]')).toHaveCount(0);
  await page.locator("#to-lang").click();
  await expect(page.locator("#location-name")).toContainText("Tham Lang");
  await page.keyboard.press("e");
  await page.locator('[data-action="shopBuy"][data-id="stone:copper"]').click();
  await expect(page.locator(".wallet")).toContainText("4 đồng");
  await page.screenshot({
    path: "test-results/shop.png",
    animations: "disabled",
  });
  await page.locator('[data-action="shopBuy"][data-id="flower:stone"]').click();
  await expect(page.locator(".wallet")).toContainText("0 linh thạch");
  await page.locator("[data-tab=sell]").click();
  await page.locator("#consign button").click();
  await expect(page.locator("#offers")).toContainText("Kim cúc khô");
  await page.locator("[data-action=withdraw]").click();
  await expect(page.locator("#trade-status")).toContainText("trả hàng");
  await page.keyboard.press("Escape");
  await page.keyboard.press("b");
  await expect(page.locator("#drawer")).toContainText("Kim cúc khô");
  await page.keyboard.press("Escape");
  await page.keyboard.press("g");
  await page.locator("[data-tab=sell]").click();
  await page.locator("#consign button").click();
  await expect(page.locator("#offers")).toContainText("Kim cúc khô");
  const buyer = await browser.newPage({ baseURL: new URL(page.url()).origin });
  try {
    await enter(buyer, 1);
    for (const stage of ["accept", "1", "2", "3", "claim"]) {
      await buyer.keyboard.press("q");
      await buyer.locator("#travel-goal").click();
      const target = ["accept", "claim"].includes(stage)
        ? "contact"
        : "sample_" + "abc"[Number(stage) - 1];
      const interaction = buyer.locator(
        `#interact[data-target="${target}"]:visible`,
      );
      await expect(interaction).toContainText(
        ["accept", "claim"].includes(stage)
          ? "Người quản chuyến"
          : "Thùng nước",
        { timeout: 6500 },
      );
      await interaction.click();
      if (stage === "accept" || stage === "claim")
        await buyer.locator("#" + stage + "-quest").click();
      await expect(buyer.locator("#quest-panel")).toContainText(
        (
          {
            accept: "thùng nước",
            "1": "1 / 3",
            "2": "2 / 3",
            "3": "Trở về",
            claim: "Nước còn lưu dấu",
          } as Record<string, string>
        )[stage],
      );
    }
    await buyer.keyboard.press("g");
    await buyer.locator("[data-tab=market]").click();
    await expect(buyer.locator("#offers")).toContainText("Kim cúc khô");
    await buyer.screenshot({
      path: "test-results/market.png",
      animations: "disabled",
    });
    await buyer.locator("[data-action=take]").click();
    await expect(buyer.locator("#copper")).toHaveText("7");
    await buyer.keyboard.press("Escape");
    await buyer.keyboard.press("b");
    await expect(buyer.locator("#drawer")).toContainText("Kim cúc khô");
    await page.bringToFront();
    await expect(page.locator("#copper")).toHaveText("5");
    await expect(page.locator("#offers")).toContainText("Chưa ký gửi");
  } finally {
    await buyer.close();
  }
  expect(errors).toEqual([]);
});
test("Di chuyển bằng chuột và khôi phục khi mất kết nối", async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.WebSocket;
    window.WebSocket = class extends Original {
      constructor(url: string | URL, proto?: string | string[]) {
        super(url, proto);
        if (String(url).includes("/world/connect"))
          Object.assign(window, { dropGame: () => this.close() });
      }
    };
  });
  await enter(page, 1);
  await page.screenshot({ path: "test-results/caravan.png" });
  const label = page.locator("#interact");
  await page.mouse.click(570, 223);
  await expect(label).toBeVisible();
  await label.click();
  await page.screenshot({
    path: "test-results/dialogue.png",
    animations: "disabled",
  });
  await page.locator("#accept-quest").click();
  await expect(page.locator("#quest-panel")).toContainText("thùng nước");
  await page.evaluate(() =>
    (window as Window & { dropGame?: () => void }).dropGame?.(),
  );
  await expect(page.locator("#connection-banner")).toBeVisible();
  await expect(page.locator("#connection-banner")).toBeHidden({
    timeout: 8000,
  });
  await expect(page.locator("#quest-panel")).toContainText("thùng nước");
  await page.locator("#bag-button").click();
  await expect(page.locator("#drawer")).toContainText("Bình Tinh Lực");
});
test("Bến Bắc dùng bản đồ, dấu chân và sở trường riêng", async ({ page }) => {
  await enter(page, 3);
  await expect(page.locator("#minimap-art")).toHaveAttribute("href", /hunter/);
  await page.screenshot({ path: "test-results/hunter.png" });
  await page.keyboard.press("j");
  await expect(page.locator("#drawer")).toContainText("Đọc dấu");
});
for (const [index, name] of [
  "",
  "Kho gạo Bách Tế",
  "Phường dệt Vân Trúc",
  "Lò hong Bến Bắc",
].entries()) {
  if (!index) continue;
  test("Đường qua cầu tới " + name, async ({ page }) => {
    await enter(page, index);
    await page.keyboard.press("g");
    await page.locator("#travel-shop").click();
    await expect(page.locator("#interact")).toContainText(name, {
      timeout: 16500,
    });
    await page.keyboard.press("x");
    await expect(page.locator("#talent")).toBeDisabled();
    await page.waitForTimeout(385);
    await page.screenshot({ path: "test-results/east-" + index + ".png" });
    await page.keyboard.press("e");
    await expect(page.locator("#drawer-title")).toHaveText(name);
  });
}
test.describe("Màn hình ngang", () => {
  test.use({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  test("Ngoại viện và cần di chuyển", async ({ page }) => {
    await enter(page, 2);
    await expect(page.locator("#location-name")).toHaveText(
      "Ngoại viện Vân Trúc",
    );
    await page.screenshot({ path: "test-results/mobile.png" });
    await page.locator("#menu-toggle").tap();
    await page.locator("#trade-button").tap();
    await expect(page.locator("#drawer")).toContainText("Lụa Vân Trúc");
    await page.locator("#drawer [data-close]").tap();
    await page.locator("#talent").tap();
    await expect(page.locator("#talent")).toBeDisabled();
    await page.locator("#mobile-map").tap();
    await page.locator('[data-place="town"]').tap();
    await expect(page.locator("#place-info")).toContainText("Chưa mở");
    await page.locator("#local-tab").tap();
    await expect(page.locator(".local-pin.you")).toBeVisible();
    await page.locator("#drawer [data-close]").tap();
    const stick = await page.locator("#touch-stick").boundingBox();
    await page.mouse.move(stick!.x + 15, stick!.y + 15);
    await page.mouse.down();
    try {
      await expect(page.locator("#interact")).toBeVisible({ timeout: 3000 });
    } finally {
      await page.mouse.up();
    }
    await page.locator("#interact").tap();
    await page.locator("#accept-quest").tap();
    await expect(page.locator("#quest-panel")).toContainText("dẫn nước");
    await page.locator("#menu-toggle").tap();
    await page.locator("#journal-button").tap();
    await expect(page.locator("#drawer")).toContainText("Chưa gia nhập");
  });
});

test("Truyền tống, PvP giữa hai xuất thân, cướp tiêu và về quê", async ({
  page,
  browser,
}) => {
  test.setTimeout(95000);
  const errors: string[] = [];
  async function join(p: Page, n: number) {
    p.on("pageerror", (e) => errors.push(e.message));
    await enter(p, n);
    await p.locator("#transit").click();
    await p.locator("#approach").click();
    await expect(p.locator("#interact")).toContainText("Trạm truyền tống", {
      timeout: 10000,
    });
    await p.keyboard.press("e");
    await p.locator('[data-jump="outskirts:0"]').click();
    await expect(p.locator("#location-name")).toHaveText("Ngoại ô Vọng Khê");
    await expect(p.locator("#find-boss")).toBeEnabled();
  }
  await join(page, 0);
  await page.keyboard.press("t");
  await page.screenshot({
    path: "test-results/routes.png",
    animations: "disabled",
  });
  await page.locator('[data-job="raid"]').click();
  await expect(page.locator("#open-orders")).toContainText("Cướp tiêu");
  const merchant = await browser.newPage({
    baseURL: new URL(page.url()).origin,
  });
  try {
    await join(merchant, 1);
    await merchant.keyboard.press("m");
    await merchant.locator('[data-job="escort"]').click();
    await expect(merchant.locator("#open-orders")).toContainText("Vận tiêu");
    await merchant.screenshot({ path: "test-results/cargo.png" });
    await page.bringToFront();
    await expect(page.locator("#follow-order")).toContainText("Dò xe tiêu");
    await page.locator("#follow-order").click();
    for (let i = 1; i <= 10; i++) {
      await page.locator("#strike").click();
      if (i < 10)
        await expect(merchant.locator("#hp-amount")).toHaveText(
          200 - i * 20 + " / 200",
        );
      if (i === 1) await page.screenshot({ path: "test-results/pvp.png" });
    }
    await expect(page.locator("#copper")).toHaveText("9");
    await expect(merchant.locator("#open-orders")).toContainText(
      "Bảng treo thưởng",
    );
  } finally {
    await merchant.close();
  }
  for (const [id, title] of Object.entries({
    grotto: "Động Hàn Tinh",
    seal: "Cấm địa Xích Phong",
    cascade: "Liên Thác Ngọc Khê",
    dunes: "Sa mạc Lưu Kim",
  })) {
    await page.keyboard.press("t");
    await page.locator('[data-region="' + id + '"]').click();
    await page.locator('[data-jump="' + id + ':1"]').click();
    await expect(page.locator("#location-name")).toHaveText(title);
    await expect(page.locator("#find-boss")).toBeEnabled();
    await page.waitForTimeout(900);
    await page.screenshot({ path: "test-results/field-" + id + ".png" });
  }
  await page.keyboard.press("q");
  await page.locator('[data-jump="home"]').click();
  await expect(page.locator("#open-orders")).toHaveCount(0);
  await expect(page.locator("#interact")).toContainText("Trạm truyền tống");
  expect(errors).toEqual([]);
});

test("Dẫn xe tiêu qua cầu, giao hàng và đánh đại yêu", async ({ page }) => {
  test.setTimeout(85000);
  await enter(page, 1);
  await page.keyboard.press("t");
  await page.locator("#approach").click();
  await expect(page.locator("#interact")).toContainText("Trạm truyền tống", {
    timeout: 10000,
  });
  await page.keyboard.press("e");
  await page.locator('[data-jump="outskirts:0"]').click();
  await expect(page.locator("#find-boss")).toBeEnabled();
  await page.keyboard.press("t");
  await page.locator('[data-job="escort"]').click();
  await expect(page.locator("#open-orders")).toContainText("Vận tiêu");
  await page.locator("#follow-order").click();
  await expect(page.locator("#interact")).toContainText("Trạm Đông Điền", {
    timeout: 43000,
  });
  await page.keyboard.press("e");
  await page.locator("#deliver").click();
  await expect(page.locator("#copper")).toHaveText("12");
  await page.locator("#find-boss").click();
  await expect(page.locator("#field-aim")).toContainText(
    "Kim Nha Vương · 420 HP",
  );
  await page.locator("#find-boss").click();
  await expect(page.locator("#field-aim")).toContainText(
    "Kim Nha Vương · 420 HP · Trong tầm",
    { timeout: 15000 },
  );
  await expect(page.locator("#field-aim")).toContainText(
    "Công 23 · Thủ 0 · Chiêu +8",
  );
  await page.keyboard.press("z");
  await expect(page.locator("#find-boss")).toContainText("400 / 420");
  await page.locator("#art-slot1").click();
  await expect(page.locator("#field-aim")).toContainText("Chậm");
  await page.waitForTimeout(275);
  await page.screenshot({ path: "test-results/boss.png" });
});

test("Đồ giám, hồ sơ, tám ô chiêu và lưu trang bị", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, 0);
  const shot = async (name: string) =>
    page.screenshot({
      path: "test-results/" + name + ".png",
      animations: "disabled",
    });
  const tab = async (n: number) =>
    page.locator('[data-tab="' + n + '"]').click();
  await page.keyboard.press("c");
  await expect(page.locator("#portrait")).toBeVisible();
  await shot("identity");
  const nickname = "Lam " + Date.now().toString().slice(-6);
  await page.locator("#rename").fill(nickname);
  await page.locator("#bio").fill("Đợi trăng ở bến cũ.");
  await page.locator("#inscribe button").click();
  await expect(page.locator("#player-name")).toHaveText(nickname);
  await tab(1);
  await expect(page.locator(".levels li")).toHaveCount(6);
  await tab(2);
  await expect(page.locator("#drawer")).toContainText("Đạo lữ");
  await expect(page.locator(".folio-tabs button")).toHaveCount(5);
  await page.keyboard.press("Escape");
  await page.locator("#library-button").click();
  await expect(page.locator(".folio-tabs button")).toHaveCount(5);
  await tab(4);
  await expect(page.locator("#total")).toHaveText("100 mục");
  await page.waitForTimeout(550);
  await shot("arts");
  await page.locator("#category").selectOption("chain");
  await page.locator("#lookup").fill("khắc ấn");
  await page.locator('[data-entry="art4"]').click();
  await expect(page.locator(".move-desc")).toContainText("Tầm 296");
  await expect(page.locator(".move-desc")).toContainText("Tối đa 3");
  await page.locator("#category").selectOption("");
  await page.locator("#lookup").fill("");
  await expect(page.locator("[data-pick]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("n");
  await page.locator('[data-slot="0"]').click();
  await page.locator('[data-entry="art0"]').click();
  await page.locator('[data-pick="learn"]').click();
  await page.locator('[data-pick="0"]').click();
  await expect(page.locator("#art-slot1")).toContainText("Thiết Thủ");
  await page.locator("#grade").selectOption("6");
  await expect(page.locator("#tiles button")).toHaveCount(4);
  await expect(page.locator(".equip button")).toHaveCount(0);
  await page.locator('[data-entry="art97"]').click();
  await page.waitForTimeout(660);
  await shot("sealed-art");
  await tab(5);
  await expect(page.locator("#total")).toHaveText("123 mục");
  await page.waitForTimeout(400);
  await shot("treasures");
  await page.locator("#category").selectOption("wings");
  await expect(page.locator(".move-desc")).toContainText("áp tiêu");
  await page.locator("#category").selectOption("");
  await page.locator('[data-entry="relic2"]').click();
  await expect(page.locator(".price-slip")).toContainText("10 đồng");
  await expect(page.locator('[data-pick="learn"]')).toBeDisabled();
  await page.locator('[data-entry="relic0"]').click();
  await page.locator('[data-pick="learn"]').click();
  await page.locator('[data-pick="4"]').click();
  await expect(page.locator("#charm1")).toContainText("Cổ Đồng Đỉnh");
  await page.locator("#grade").selectOption("5");
  await expect(page.locator("#tiles button")).toHaveCount(3);
  await tab(6);
  await expect(page.locator("#total")).toHaveText("32 mục");
  await page.locator("#grade").selectOption("2");
  await page.waitForTimeout(260);
  await shot("costumes");
  await page.keyboard.press("Escape");
  await page.keyboard.press("5");
  await expect(page.locator("#charm1")).toBeEnabled();
  await page.waitForTimeout(260);
  await shot("equipped");
  await page.reload();
  await page.locator("#open-game").click();
  await page.locator("#saved-characters button").first().click();
  await page.locator("#resume-button").click();
  await expect(page.locator("#network-status")).toHaveText("Đã kết nối");
  await expect(page.locator("#art-slot1")).toContainText("Thiết Thủ");
  await page.keyboard.press("c");
  await expect(page.locator("#bio")).toHaveValue("Đợi trăng ở bến cũ.");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.keyboard.press("Escape");
  await page.keyboard.press("k");
  await tab(5);
  await page.waitForTimeout(550);
  await shot("folio-small");
  expect(errors).toEqual([]);
});

test("Liên chiêu khắc ấn và phá ấn trên hai máy khách", async ({
  page,
  browser,
}) => {
  test.setTimeout(65000);
  const errors: string[] = [];
  const peer = await browser.newPage({ baseURL: "http://127.0.0.1:5174" });
  const join = async (p: Page, origin: number) => {
    p.on("pageerror", (e) => errors.push(e.message));
    await enter(p, origin);
    await p.keyboard.press("t");
    await p.locator("#approach").click();
    await expect(p.locator("#interact")).toContainText("Trạm truyền tống", {
      timeout: 10000,
    });
    await p.keyboard.press("e");
    await p.locator('[data-jump="outskirts:0"]').click();
    await expect(p.locator("#location-name")).toHaveText("Ngoại ô Vọng Khê");
  };
  try {
    await join(page, 0);
    await page.keyboard.press("n");
    await page.locator('[data-slot="0"]').click();
    for (const [id, slot] of [
      ["art4", "0"],
      ["relic1", "4"],
    ]) {
      if (slot === "4") await page.locator('[data-tab="5"]').click();
      await page.locator('#tiles [data-entry="' + id + '"]').click();
      await page.locator('[data-pick="learn"]').click();
      await page.locator('[data-pick="' + slot + '"]').click();
      await expect(
        page.locator('#inspect-item [data-pick="remove"]'),
      ).toBeVisible();
    }
    await page.keyboard.press("Escape");
    await join(peer, 1);
    await page.bringToFront();
    await expect(page.locator("#field-aim")).toContainText("200 HP");
    await page.locator("#art-slot1").click();
    await expect(peer.locator("#hp-amount")).toHaveText("173 / 200");
    await expect(peer.locator("#skill-tip")).toBeVisible();
    await expect(peer.locator("#skill-tip")).toContainText("Khắc ấn");
    await expect(page.locator("#field-aim")).toContainText("Khắc ấn");
    await page.waitForTimeout(240);
    await page.screenshot({ path: "test-results/mark.png" });
    await page.locator("#charm1").click();
    await expect(peer.locator("#hp-amount")).toHaveText("114 / 200");
    await expect(peer.locator("#skill-tip")).toBeHidden();
    expect(errors).toEqual([]);
  } finally {
    await peer.close();
  }
});
