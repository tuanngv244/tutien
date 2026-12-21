import { test, expect, type Page } from "@playwright/test";

test("Hai người cùng trạm thấy đúng thú cưỡi khi lên, đánh và xuống thú", async ({
  page,
  browser,
  baseURL,
}) => {
  const friend = await browser.newPage({ baseURL });
  const errors: string[] = [];
  const tag = String(Date.now()).slice(-7);
  const name = "Mai " + tag;
  let appearance: string | undefined;
  page.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      const nearby = JSON.parse(payload.toString()).field?.players?.find(
        (p: { name: string }) => p.name === name,
      );
      if (nearby) appearance = nearby.ride;
    }),
  );
  async function arrive(p: Page, n: number) {
    p.on("pageerror", (error) => errors.push(error.message));
    await p.goto("/");
    await p.locator("#open-game").click();
    await p.locator(".origin-option input").nth(n).check();
    if (n) await p.locator("[name=body][value=female]").check();
    await p.locator("#character-name").fill(n ? name : "Tân " + tag);
    await p.locator("#review-button").click();
    await p.locator("#enter-button").click();
    await expect(p.locator("#network-status")).toHaveText("Đã kết nối");
    await p.locator("#transit").click();
    await p.locator("#approach").click();
    await expect(p.locator("#interact")).toContainText("Trạm truyền tống", {
      timeout: 10000,
    });
    await p.keyboard.press("e");
    await p.locator('[data-jump="outskirts:0"]').click();
    await expect(p.locator("#location-name")).toHaveText("Ngoại ô Vọng Khê");
  }
  try {
    await arrive(page, 0);
    await arrive(friend, 1);
    await expect.poll(() => appearance).toBe("");
    await friend.keyboard.press("n");
    await friend.locator("#saddle").click();
    await expect.poll(() => appearance).toBe("mount0");
    await friend.keyboard.press("Escape");
    await friend.keyboard.down("d");
    await friend.waitForTimeout(460);
    await friend.keyboard.up("d");
    await friend.keyboard.press("z");
    await page.bringToFront();
    await page.waitForTimeout(250);
    await page.screenshot({ path: "test-results/riding-visitor.png" });
    await friend.bringToFront();
    await friend.keyboard.press("n");
    await friend.locator("#saddle").click();
    await expect.poll(() => appearance).toBe("");
    expect(errors).toEqual([]);
  } finally {
    await friend.close();
  }
});
