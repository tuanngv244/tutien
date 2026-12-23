import { expect, test } from "@playwright/test";
import {
  Motion,
  project,
  type Pose,
} from "../../apps/web-game/src/actors/motion";

test("Chân trụ giữ điểm tiếp xúc khi đi và chạy, kể cả khi đổi tốc độ khung hình", () => {
  for (const speed of [76, 210]) {
    for (const angle of [0, 0.785, 1.57, 2.35, 3.14, 3.92, 4.71, 5.49]) {
      const motion = new Motion();
      let previous: Pose | undefined;
      let samples = 0,
        maxSlip = 0;
      const heights = [0, 0];
      for (let frame = 0; frame < 180; frame++) {
        const ms = [16, 17, 33, 15][frame % 4];
        const delta = {
          x: (Math.sin(angle) * ms * speed) / 1000,
          y: (Math.cos(angle) * ms * speed) / 1000,
        };
        const current = motion.advance(ms, delta);
        if (previous && frame > 50) {
          for (const [i, limb] of current.limbs.entries()) {
            heights[i] = Math.max(heights[i], limb.ankle.z);
            const last = previous.limbs[i];
            if (last.ankle.z !== 5 || limb.ankle.z !== 5) continue;
            const p = project(last.ankle, previous.angle),
              q = project(limb.ankle, current.angle);
            maxSlip = Math.max(
              maxSlip,
              Math.hypot(delta.x + q.x - p.x, delta.y + q.y - p.y),
            );
            samples++;
          }
        }
        previous = current;
      }
      expect(samples).toBeGreaterThan(25);
      expect(Math.min(...heights)).toBeGreaterThan(15);
      expect(maxSlip).toBeLessThan(0.15);
      for (let i = 0; i < 30; i++)
        previous = motion.advance(16, { x: 0, y: 0 });
      expect(previous!.limbs.map((l) => l.ankle.z)).toEqual([5, 5]);
    }
  }
});

test("Người đi đường bước chậm ở 120 Hz vẫn quay đúng hướng và giữ nhịp qua một khung hình chờ", () => {
  const motion = new Motion(Math.PI / 2);
  const dt = 1000 / 120;
  const step = () => motion.advance(dt, { x: -0.5, y: 0 });
  for (let i = 0; i < 90; i++) step();
  const pose = step();
  expect(Math.sin(pose.angle)).toBeCloseTo(-1, 5);
  const held = motion.advance(dt, { x: 0, y: 0 });
  expect(held.limbs.map((l) => l.ankle)).toEqual(
    pose.limbs.map((l) => l.ankle),
  );
  expect(step().limbs[0].ankle).not.toEqual(held.limbs[0].ankle);
});

test("Cúi hái thuốc hạ bàn tay, hai chân đứng vững, kết thúc trở lại nghỉ", () => {
  const motion = new Motion();
  const idle = motion.advance(16, { x: 0, y: 0 });
  motion.play("gather", { x: 12, y: 40 });
  let lowest = Infinity,
    pose = idle;
  for (let i = 0; i < 80; i++) {
    pose = motion.advance(16, { x: 0, y: 0 });
    lowest = Math.min(lowest, ...pose.limbs.map((l) => l.hand.z));
    expect(pose.limbs.map((l) => l.ankle)).toEqual(
      idle.limbs.map((l) => l.ankle),
    );
  }
  expect(lowest).toBeLessThan(15);
  expect(Math.abs(pose.head.z - idle.head.z)).toBeLessThan(3);
});

test("Quái chỉ tiếp đất sau xác nhận, ngắt đòn và giảm chuyển động đều đứng vững", async () => {
  const { beastPose } = await import("../../apps/web-game/src/beast-motion");
  for (const style of ["pounce", "bite", "drain", "slam"] as const) {
    const pose = (time: number, age = Infinity, reduce = false) =>
      beastPose(style, time, age, 80, reduce);
    expect(pose(320).offset).toBeLessThan(0);
    expect(pose(100).lift).toBeGreaterThan(0);
    expect(pose(1).offset).toBeCloseTo(pose(0, 0).offset, 1);
    expect(pose(0, 0).lift).toBe(0);
    expect(pose(0, 75).compression).toBeGreaterThan(0);
    expect(pose(0, 600).offset).toBe(0);
    expect(pose(0).extended).toBeFalsy();
    expect(pose(0).offset).toBe(0);
    expect(pose(100, Infinity, true)).toMatchObject({
      lift: 0,
      offset: 0,
      lean: 0,
      compression: 0,
    });
  }
});
