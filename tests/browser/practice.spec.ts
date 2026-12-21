import { expect, test } from "@playwright/test";

for (const phone of [false, true])
  test.describe(phone ? "Điện thoại" : "Máy tính", () => {
    if (phone)
      test.use({
        isMobile: true,
        hasTouch: true,
        viewport: { width: 852, height: 393 },
        reducedMotion: "reduce",
      });
    test("Sân luyện giữ nguyên nhân vật, tua và phóng to độc lập", async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto("/");
      await page.locator("#open-game").click({ timeout: 15000 });
      await page
        .locator("#character-name")
        .fill("Lâm " + Date.now().toString().slice(-6));
      await page.locator("#review-button").click();
      await page.locator("#enter-button").click();
      await expect(page.locator("#network-status")).toHaveText("Đã kết nối");
      const mp = await page.locator("#mp-amount").textContent();
      if (phone) await page.locator("#menu-toggle").tap();
      await page.locator("#library-button").click();
      await page.locator('[data-tab="4"]').click();
      const screen = page.locator("#demonstrate"),
        timeline = page.locator(".rehearsal input");
      const shot = async (name: string) =>
        page.screenshot({
          path:
            "test-results/practice-" +
            (phone ? "phone-" : "desktop-") +
            name +
            ".png",
        });
      const choose = async (id: string, t: number) => {
        await page.locator('#tiles [data-entry="' + id + '"]').click();
        await expect(screen).toHaveAttribute("data-preview", id, {
          timeout: 12000,
        });
        await timeline.fill(String(t));
        await expect(page.locator(".play")).toHaveAttribute(
          "aria-label",
          "Phát",
        );
      };
      await expect(screen).toHaveAttribute("data-preview", "art0", {
        timeout: 12000,
      });
      await expect(page.locator(".play")).toHaveAttribute(
        "aria-label",
        phone ? "Phát" : "Tạm dừng",
      );
      await choose("art1", 476);
      const parts = await page.locator(".move-desc").innerText();
      const tooltip = await page.locator("#art-slot1").getAttribute("title");
      for (const line of parts.split("\n")) expect(tooltip).toContain(line);
      await choose("art4", 560);
      const pixels = () =>
        screen.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
      const impact = await pixels();
      await timeline.fill("205");
      expect((await pixels()) === impact).toBe(false);
      await timeline.fill("560");
      expect((await pixels()) === impact).toBe(true);
      await shot("chain");
      await page.locator(".pace").click();
      await expect(page.locator(".pace")).toHaveText("½×");
      await page.locator(".replay").click();
      await expect(page.locator(".play")).toHaveAttribute(
        "aria-label",
        "Tạm dừng",
      );
      await expect.poll(() => timeline.inputValue()).not.toBe("0");
      await page.locator(".play").click();
      await page.locator('[data-tab="5"]').click();
      await choose("relic0", 604);
      await page.locator(".enlarge").click();
      await expect(page.locator("dialog.practice-wide")).toBeVisible();
      const bounds = await page.locator(".practice-wide").boundingBox();
      expect(bounds!.y).toBeGreaterThanOrEqual(0);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(
        page.viewportSize()!.height,
      );
      await shot("ding");
      if (phone) await page.locator(".practice-wide .enlarge").tap();
      else await page.keyboard.press("Escape");
      await expect(page.locator(".practice-wide")).toHaveCount(0);
      await expect(screen).toBeVisible();
      await expect(timeline).toHaveValue("604");
      await choose("relic12", 465);
      await shot("bow");
      if (phone) {
        await page.setViewportSize({ width: 568, height: 320 });
        await page.locator(".pace").click();
        for (const id of ["grade", "category"]) {
          const width = await page
            .locator("#" + id)
            .evaluate((e) => e.clientWidth);
          expect(width).toBeGreaterThan(76);
        }
        await shot("compact");
        await page.setViewportSize({ width: 852, height: 393 });
      }
      await choose("relic8", 300);
      await expect(page.locator(".practice-controls output")).toHaveText(
        "Mặc thử",
      );
      await shot("passive");
      await page.keyboard.press("Escape");
      await expect(page.locator("#drawer")).toBeHidden();
      await expect(page.locator("#mp-amount")).toHaveText(mp!);
      expect(errors).toEqual([]);
    });
  });
