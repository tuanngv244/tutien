import { test, expect } from "@playwright/test";

test("Năm ngoại vực có trạm và đường tiêu phía đông", async ({ page }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && /realm1[67]/.test(r.url())) errors.push(r.url());
  });
  await page.goto("/");
  await page.locator("#open-game").click();
  await page
    .locator("#character-name")
    .fill("Khê " + String(Date.now()).slice(-7));
  await page.locator("#review-button").click();
  await page.locator("#enter-button").click();
  await expect(page.locator("#network-status")).toHaveText("Đã kết nối");
  await page.keyboard.press("g");
  await page.locator("#to-lang").click();
  await expect(page.locator("#interact-label")).toContainText("Lang Đài");
  await page.keyboard.press("e");
  await page.locator("[data-booth='9']").click();
  await expect(page.locator("[data-rank]")).toHaveCount(4);
  await page.locator("[data-beast='1']").click();
  await expect(page.locator("#buy-mount")).toBeDisabled();
  await expect(page.locator(".price-slip")).toContainText("35 đồng");
  await page.locator('[data-rank="3"]').click();
  await page.locator('[data-beast="31"]').click();
  await expect(page.locator(".price-slip")).toContainText("36.000 linh thạch");
  await expect(page.locator(".price-slip")).toContainText("Thiếu 36.000");
  await expect(page.locator("#buy-mount")).toBeDisabled();
  await page.keyboard.press("Escape");
  for (const id of ["outskirts", "grotto", "seal", "cascade", "dunes"]) {
    for (const index of [3, 4]) {
      await page.setViewportSize(
        index === 3
          ? { width: 1366, height: 768 }
          : { width: 844, height: 390 },
      );
      await page.keyboard.press("t");
      await page.locator('[data-region="' + id + '"]').click();
      await expect(page.locator("[data-station]")).toHaveCount(5);
      await expect(page.locator(".road-map img")).toHaveAttribute(
        "src",
        new RegExp("realm17/" + id + "[.]webp"),
      );
      await page
        .locator(".road-map img")
        .evaluate((img: HTMLImageElement) => img.decode());
      const map = page.locator(".road-map");
      await expect
        .poll(
          () =>
            map.evaluate((root) => {
              const bounds = root.getBoundingClientRect();
              const picture = root
                .querySelector("img")!
                .getBoundingClientRect();
              const labels = [...root.querySelectorAll(".station,.den")].map(
                (n) => n.getBoundingClientRect(),
              );
              return (
                Math.abs(bounds.height - picture.height) <= 5 &&
                labels.every(
                  (r, i) =>
                    r.left >= bounds.left &&
                    r.right <= bounds.right &&
                    r.top >= bounds.top &&
                    r.bottom <= bounds.bottom &&
                    labels
                      .slice(i + 1)
                      .every(
                        (q) =>
                          r.left >= q.right ||
                          r.right <= q.left ||
                          r.top >= q.bottom ||
                          r.bottom <= q.top,
                      ),
                )
              );
            }),
          { message: "Kiểm tra tên trạm và đại yêu · " + id },
        )
        .toBeTruthy();
      if (index === 3)
        await page.screenshot({ path: "test-results/atlas-" + id + ".png" });
      await page.locator('[data-jump="' + id + ":" + index + '"]').click();
      await expect(page.locator("#drawer")).not.toBeVisible();
      await expect(page.locator("#minimap-art")).toHaveAttribute(
        "href",
        new RegExp("realm17/" + id + "[.]webp"),
      );
      await expect(page.locator("#find-boss")).toBeEnabled();
      await page.waitForTimeout(1100);
      await page.screenshot({
        path: "test-results/east-" + id + index + ".png",
      });
    }
  }
  await page.keyboard.press("t");
  await page.locator('[data-job="escort"]').click();
  await expect(page.locator("#open-orders")).toContainText("Vận tiêu");
  expect(errors).toEqual([]);
});
