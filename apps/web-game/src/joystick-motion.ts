import type { Point } from "../../../packages/protocol";

const length = (p: Point) => Math.hypot(p.x, p.y);
const same = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < 0.001;

// Visual prediction only. The server position remains the source for navigation,
// targeting and interactions. Bound both the time and distance of extrapolation.
export class TouchPrediction {
  position: Point = { x: 0, y: 0 };
  private confirmed: Point = { x: 0, y: 0 };
  private input: Point = { x: 0, y: 0 };
  private correction: Point = { x: 0, y: 0 };
  private received = -Infinity;
  private changed = -Infinity;
  private transitionSeq = Infinity;
  private sent = new Map<number, number>();
  private enabled = false;
  speed = 210;
  reset(point: Point, now = performance.now()) {
    this.position = { x: point.x, y: point.y };
    this.confirmed = { x: point.x, y: point.y };
    this.correction = { x: 0, y: 0 };
    this.input = { x: 0, y: 0 };
    this.enabled = false;
    this.sent.clear();
    this.transitionSeq = Infinity;
    this.received = now;
  }
  setInput(input: Point, position: Point, now: number) {
    if (!this.enabled) {
      this.position = { x: position.x, y: position.y };
      this.enabled = true;
    }
    if (!same(input, this.input)) {
      this.changed = now;
      this.transitionSeq = Infinity;
      this.correction = { x: 0, y: 0 };
    }
    this.input = { ...input };
  }
  noteSent(seq: number, input: Point, now: number) {
    this.sent.set(seq, now);
    if (this.sent.size > 48) this.sent.delete(this.sent.keys().next().value!);
    if (this.transitionSeq === Infinity && same(input, this.input))
      this.transitionSeq = seq;
  }
  confirm(point: Point, seq: number, speed: number, now: number) {
    this.confirmed = { ...point };
    this.received = now;
    this.speed = Math.max(0, speed);
    if (!this.enabled) return;
    if (
      Math.hypot(point.x - this.position.x, point.y - this.position.y) >
      Math.max(160, speed * 0.6)
    ) {
      this.reset(point);
      return;
    }
    // An old walking packet must not pull the hero back after a fresh turn or
    // release. Once the new input is acknowledged, reconcile any remaining gap.
    if (seq < this.transitionSeq && now - this.changed < 250) return;
    const sentAt = this.sent.get(seq);
    const lead =
      sentAt == null ? 0 : Math.min(100, Math.max(0, (now - sentAt) * 0.5));
    this.correction = {
      x: point.x + (this.input.x * speed * lead) / 1000 - this.position.x,
      y: point.y + (this.input.y * speed * lead) / 1000 - this.position.y,
    };
  }
  advance(
    delta: number,
    now: number,
    move: (from: Point, dx: number, dy: number) => Point,
  ): Point | null {
    if (!this.enabled) return null;
    const dt = Math.min(50, Math.max(0, delta));
    const fresh = now - this.received < 300;
    const factor = 1 - Math.exp(-dt / 120);
    const cx = this.correction.x * factor,
      cy = this.correction.y * factor;
    this.correction.x -= cx;
    this.correction.y -= cy;
    const dx = (fresh ? (this.input.x * this.speed * dt) / 1000 : 0) + cx;
    const dy = (fresh ? (this.input.y * this.speed * dt) / 1000 : 0) + cy;
    this.position = move(this.position, dx, dy);
    // Even a long delay or an unacknowledged input stays close to the server.
    const offset = {
      x: this.position.x - this.confirmed.x,
      y: this.position.y - this.confirmed.y,
    };
    const distance = length(offset),
      limit = Math.max(28, this.speed * 0.25);
    if (distance > limit)
      this.position = move(
        this.position,
        this.confirmed.x + (offset.x * limit) / distance - this.position.x,
        this.confirmed.y + (offset.y * limit) / distance - this.position.y,
      );
    if (
      !length(this.input) &&
      now - this.changed > 350 &&
      Math.hypot(
        this.position.x - this.confirmed.x,
        this.position.y - this.confirmed.y,
      ) < 0.4
    ) {
      this.enabled = false;
      return { ...this.confirmed };
    }
    return this.position;
  }
}

// Starts immediately, coalesces changes within 40 ms, and refreshes held input
// every 100 ms. This stays below the server's 30 messages/second limit.
export class MovementSender {
  private last = -Infinity;
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(
    private send: () => void,
    private now = () => performance.now(),
  ) {}
  request() {
    if (this.timer !== undefined) return;
    const delay = Math.max(0, 40 - (this.now() - this.last));
    if (delay === 0) {
      this.last = this.now();
      this.send();
      return;
    }
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.last = this.now();
      this.send();
    }, delay);
  }
  heartbeat() {
    if (this.now() - this.last >= 100) this.request();
  }
}
