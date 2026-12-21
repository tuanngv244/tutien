import { test, expect, type Page } from "@playwright/test";
async function join(page: Page) {
  await page.goto("/");
  await page.locator("#open-game").click();
  await page
    .locator("#character-name")
    .fill("Thu " + Date.now().toString().slice(-8));
  await page.locator("#review-button").click();
  await page.locator("#enter-button").click();
  await expect(page.locator("#network-status")).toHaveText("Đã kết nối", {
    timeout: 15000,
  });
}
test("Truyền âm, quầy giao dịch và Lò Vụ Hỏa", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await join(page);
  await page.waitForTimeout(320);
  await page.screenshot({ path: "test-results/town-hud.png" });
  await page.locator("#community-button").click();
  await page.locator("#letter").fill("<b>Bên bến</b>");
  await page.locator("#smiles").click();
  await expect(page.locator("#stamps button")).toHaveCount(16);
  await page.locator("#stamps [data-stamp='9']").click();
  await expect(page.locator("#letter")).toHaveValue("<b>Bên bến</b>🦊");
  await page.locator("#town form button").click();
  await expect(
    page.locator(".letters .mine .chat-stamp").last(),
  ).toHaveAttribute("title", "Hồ ly vui vẻ");
  await expect(page.locator(".letters .mine canvas").last()).toHaveAttribute(
    "data-face",
    /HERBALIST/,
  );
  await expect(page.locator(".letters")).toContainText("<b>Bên bến</b>");
  await expect(page.locator(".letters b b")).toHaveCount(0);
  await page.waitForTimeout(320);
  await page.screenshot({ path: "test-results/town-chat.png" });
  await page.locator('#town [data-do="open"][data-id="city"]').click();
  await page.locator('[data-id="thamlang:10"]').click();
  await expect(page.locator("#interact-label")).toContainText("Kho Khoáng");
  await page.waitForTimeout(400);
  await page.waitForTimeout(320);
  await page.screenshot({ path: "test-results/town-shop.png" });
  await page.keyboard.press("e");
  await expect(page.locator("#town [data-do=ore]")).toHaveCount(3);
  await page.locator('#town [data-id="thamlang:9"]').click();
  await expect(page.locator("#interact-label")).toContainText("Lò Vụ Hỏa");
  await page.locator("#interact").click();
  await expect(page.locator("[data-do=forge]")).toHaveCount(10);
  await page.waitForTimeout(320);
  await page.screenshot({ path: "test-results/town-forge.png" });
  await page.locator("#drawer .dialog-close").click();
  await page.keyboard.press("m");
  await expect(page.locator('[data-jump^="thamlang:"]')).toHaveCount(11);
  await expect(
    page.locator("[data-region=sanmon],[data-region=dongphu]"),
  ).toHaveCount(0);
  await page.waitForTimeout(320);
  await page.screenshot({ path: "test-results/town-map.png" });
  await page.locator('[data-jump="thamlang:6"]').click();
  await expect(page.locator("#interact-label")).toContainText("Trấn Yêu Ty");
  await page.keyboard.press("e");
  await page.locator('[data-do="bounty"]').first().click();
  await expect(page.locator('[data-do="cancelBounty"]')).toBeVisible();
  await page.locator('[data-do="cancelBounty"]').click();
  await expect(page.locator('[data-do="bounty"]')).toHaveCount(5);
  expect(errors).toEqual([]);
});
test.describe("Màn hình ngang", () => {
  test.use({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  test("Truyền âm cảm ứng", async ({ page }) => {
    await join(page);
    await page.locator("#community-button").tap();
    await page.locator("#smiles").tap();
    await expect(page.locator("[data-stamp='15']")).toBeInViewport();
    await page.screenshot({ path: "test-results/stamps.png" });
    await page.locator("[data-stamp='15']").tap();
    await expect(page.locator("#letter")).toHaveValue("🧧");
    await page.locator("#letter").focus();
    await page.evaluate(() => {
      Object.defineProperty(window.visualViewport, "height", {
        configurable: true,
        value: 152,
      });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    });
    await expect(page.locator("html")).toHaveClass(/keyboard-open/);
    expect(
      await page
        .locator("#letter")
        .evaluate((n) => n.getBoundingClientRect().bottom),
    ).toBeLessThanOrEqual(152);
    await page.locator("#town form button").tap();
    await expect(page.locator("#letter")).toHaveValue("");
    await page.evaluate(() => {
      Reflect.deleteProperty(window.visualViewport!, "height");
      window.visualViewport!.dispatchEvent(new Event("resize"));
    });
    await expect(page.locator("html")).not.toHaveClass(/keyboard-open/);
    await page.locator("#letter").fill("🧧");
    await page.locator("#town [data-id=stranger]").tap();
    await page.locator("[data-do='channel'][data-id='world']").tap();
    await expect(page.locator("#letter")).toHaveValue("🧧");
    await page.locator("#town [data-id=stranger]").tap();
    await expect(page.locator("#recipient")).toBeVisible();
    await page.waitForTimeout(320);
    await page.screenshot({ path: "test-results/town-phone.png" });
    await page.locator("#town [data-do=open][data-id=city]").tap();
    await page.locator('[data-id="thamlang:8"]').tap();
    await expect(page.locator("#interact-label")).toContainText("Sơn Môn Đài");
    await page.locator("#interact").tap();
    await expect(page.locator('[data-do="found"]')).toBeDisabled();
    await page.waitForTimeout(320);
    await page.screenshot({ path: "test-results/town-phone-sect.png" });
  });
});
test("Hai người kết bạn và tiếp tục cuộc trò chuyện riêng", async ({
  page,
  browser,
  baseURL,
}) => {
  const peer = await browser.newPage({ baseURL });
  try {
    await join(page);
    await join(peer);
    const id = (p: Page) =>
      p.evaluate(
        () =>
          JSON.parse(localStorage.getItem("ck.session")!).characterId as string,
      );
    const a = await id(page),
      b = await id(peer);
    for (const [p, target] of [
      [page, b],
      [peer, a],
    ] as const) {
      await p.bringToFront();
      await p.keyboard.press("h");
      await p.locator("[data-id=stranger]").click();
      await p.locator("#recipient").selectOption(target);
    }
    await peer.locator("#letter").fill("Gặp ở bến cũ");
    await peer.locator("#letter").press("Enter");
    await expect(peer.locator(".letters")).toContainText("Gặp ở bến cũ");
    await peer.locator("[data-do=friend]").click();
    await expect(peer.locator("#town [role=status]")).toContainText("Đã gửi");
    await peer.locator("#letter").fill("Vẫn đang viết");
    await page.bringToFront();
    await expect(page.locator(".letters")).toContainText("Gặp ở bến cũ");
    await page.locator("[data-do=accept]").click();
    await expect(page.locator("[data-id=friend]")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.locator("#letter").fill("Hẹn giờ Dậu");
    await page.locator("#letter").press("Enter");
    await expect(page.locator(".letters")).toContainText("Hẹn giờ Dậu");
    await peer.bringToFront();
    await expect(peer.locator("[data-id=friend]")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(peer.locator("#letter")).toHaveValue("Vẫn đang viết");
    await expect(peer.locator(".letters")).toContainText("Hẹn giờ Dậu");
    await expect(peer.locator("#community-button")).not.toHaveAttribute(
      "data-waiting",
      /.+/,
    );
    await expect(peer.locator(".letters")).toContainText("Gặp ở bến cũ");
  } finally {
    await peer.close();
  }
});

test("Thông báo thư riêng chỉ hết sau khi mở đúng người gửi", async ({
  page,
  request,
}) => {
  await join(page);
  const me = await page.evaluate(
    () => JSON.parse(localStorage.getItem("ck.session")!).characterId,
  );
  const senders: string[] = [];
  for (const n of [1, 2]) {
    const res = await request.post("/v1/characters", {
      data: {
        requestId: crypto.randomUUID(),
        name: "Vân " + n + Date.now().toString().slice(-6),
        originId: "ORG_HERBALIST_FAMILY",
        body: "female",
      },
    });
    expect(res.ok()).toBeTruthy();
    const { characterId, token } = await res.json();
    senders.push(characterId);
    const sent = await request.post("/v1/chat", {
      headers: {
        "X-Character-Id": characterId,
        Authorization: "Bearer " + token,
      },
      data: {
        channel: "stranger",
        target: me,
        text: "Lời nhắn " + n,
        requestId: crypto.randomUUID(),
      },
    });
    expect(sent.ok()).toBeTruthy();
  }
  const alert = page.locator("#community-button");
  await expect(alert).toHaveAttribute("data-waiting", "2");
  await alert.click();
  const tab = page.locator("[data-id=stranger]");
  await expect(tab).toContainText("(2)");
  await tab.click();
  await page.locator("#recipient").selectOption(senders[1]);
  await expect(page.locator(".letters")).toContainText("Lời nhắn 2");
  await expect(alert).toHaveAttribute("data-waiting", "1");
  await expect(tab).toContainText("(1)");
  await page.locator("#recipient").selectOption(senders[0]);
  await expect(page.locator(".letters")).toContainText("Lời nhắn 1");
  await expect(alert).not.toHaveAttribute("data-waiting", /.+/);
  await expect(tab).toHaveText("Người lạ");
});

test("Vào Sơn Môn Đài, đi trong điện và trở ra đúng bậc thềm", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() =>
    Object.defineProperty(crypto, "randomUUID", { value: undefined }),
  );
  await join(page);
  await page.locator("#community-button").click();
  await page.locator('#town [data-do="open"][data-id="city"]').click();
  await page.locator('[data-id="thamlang:8"]').click();
  const door = page.locator("#hall-door");
  await expect(door).toHaveText("Vào Sơn Môn Đài");
  await door.click();
  await expect(door).toHaveText("Ra phố");
  await expect(page.locator("#interact")).toBeHidden();
  await page.waitForTimeout(450);
  await page.screenshot({ path: "test-results/interior.png" });
  await page.keyboard.down("w");
  await expect(page.locator("#interact-label")).toContainText("Sơn Môn Đài");
  await page.keyboard.up("w");
  await page.keyboard.press("e");
  await expect(page.locator('[data-do="found"]')).toBeVisible();
  await page.locator("#drawer .dialog-close").click();
  await page.keyboard.press("y");
  await expect(door).toHaveText("Vào Sơn Môn Đài");
  await page.keyboard.press("k");
  await page.locator('[data-tab="6"]').click();
  await page.locator('[data-entry="robe8"]').click();
  await page.waitForTimeout(520);
  await page.screenshot({ path: "test-results/robe14.png" });
  expect(errors).toEqual([]);
});
