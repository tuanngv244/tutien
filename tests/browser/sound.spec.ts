import { expect, test } from "@playwright/test";

test("Âm thanh mở sau tương tác, phát nhạc và hiệu ứng, tôn trọng tắt tiếng", async ({
  page,
}) => {
  await page.goto("/health");
  await page.evaluate(async () => {
    const lib = (file: string) => import("/src/" + file + ".ts");
    const { initSound, combatSound, mixSound, cue, wildlife } =
      await lib("sound");
    const { preferences } = await lib("preferences");
    const start = OscillatorNode.prototype.start;
    const play = AudioBufferSourceNode.prototype.start;
    let notes = 0,
      wind = 0;
    OscillatorNode.prototype.start = function (t) {
      notes++;
      start.call(this, t);
    };
    AudioBufferSourceNode.prototype.start = function (t) {
      wind++;
      play.call(this, t);
    };
    const test = document.createElement("button");
    test.textContent = "Âm thanh";
    document.body.replaceChildren(test);
    initSound();
    Object.assign(window, {
      bank: () => {
        const before = { notes, wind };
        combatSound("arrow", true, 2);
        combatSound("blade", true, 5);
        wildlife(
          { mobs: [{ id: "boss", kind: 2, x: 4, y: 8, windup: 8 }] },
          { x: 10, y: 18 },
        );
        const voiced = { notes, wind };
        for (let i = 0; i < 8; i++) {
          combatSound("thunder", false, i);
          cue("step");
          cue("beast");
        }
        const crowd = { notes, wind };
        preferences.muted = true;
        mixSound();
        cue("quest");
        cue("dodge");
        return { before, voiced, crowd, after: { notes, wind } };
      },
    });
  });
  await page.getByRole("button").click();
  await page.waitForTimeout(600);
  const { before, voiced, crowd, after } = await page.evaluate(() =>
    (
      window as typeof window & {
        bank: () => Record<string, { notes: number; wind: number }>;
      }
    ).bank(),
  );
  expect(before.notes).toBeGreaterThan(2);
  expect(before.wind).toBeGreaterThan(0);
  expect(voiced.notes - before.notes).toBeGreaterThanOrEqual(3);
  expect(voiced.wind - before.wind).toBeGreaterThanOrEqual(3);
  expect(crowd).toEqual(voiced);
  expect(after).toEqual(voiced);
});
