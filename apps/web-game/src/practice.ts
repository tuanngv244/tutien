import type { CharacterSnapshot } from "../../../packages/protocol";
import { entries, type Entry, prepareItem, trim, wear } from "./collection";
import {
  castDuration,
  stride,
  arrival,
  drawCast,
  flightTime,
  movement,
  practiceCast,
  prepareLight,
} from "./casting";
import { prepareLook, prepareHero, paint } from "./actors/paint";
import { weaponKind, release } from "./actors/weapon";
import { prepareStandingRobe } from "./wardrobe";
import { Motion } from "./actors/motion";
import { reduced } from "./preferences";
import { castCue, cue } from "./sound";
import backdrop from "../../../art/generated/practice/court.png";
import target from "../../../art/generated/practice/dummy.png";
import "./practice.css";

const images = new Map<string, Promise<HTMLImageElement>>();
function load(url: string) {
  const existing = images.get(url);
  if (existing) return existing;
  const image = new Image();
  image.src = url;
  const ready = image
    .decode()
    .then(() => image)
    .catch((error) => {
      images.delete(url);
      throw error;
    });
  images.set(url, ready);
  return ready;
}
const scaleByPattern: Record<string, number> = {
  fist: 1.7,
  shot: 1.15,
  line: 1.1,
  fan: 1.31,
  field: 1.18,
  self: 1.33,
  nova: 1.22,
  twin: 1.16,
  chain: 1.12,
  passive: 1.72,
};
const homeX: Record<string, number> = {
  fist: 184,
  shot: 103,
  line: 82,
  fan: 113,
  field: 102,
  self: 280,
  nova: 280,
  twin: 106,
  chain: 97,
  passive: 162,
};
const limit = (x: number) => Math.max(0, Math.min(1, x));
const { sin, PI } = Math;
type Context = CanvasRenderingContext2D;
function shadow(ctx: Context, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  fade.addColorStop(0, "#1f130ae0");
  fade.addColorStop(0.55, "#26190e62");
  fade.addColorStop(1, "#21160d00");
  ctx.fillStyle = fade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

// Position each foot at the measured pivot of the wooden base. The four
// drawings have different silhouettes when the practice post is struck.
function post(
  ctx: Context,
  img: HTMLImageElement,
  x: number,
  y: number,
  elapsed: number,
  reverse: boolean,
) {
  const k =
    elapsed < 0
      ? 0
      : elapsed < 0.042
        ? 1
        : elapsed < 0.12
          ? 2
          : elapsed < 0.17
            ? 1
            : elapsed < 0.265
              ? 3
              : 0;
  const pivot = [252, 800, 1341, 1890][k],
    w = img.width / 4;
  const size = 0.124;
  ctx.save();
  ctx.translate(x, y);
  if (reverse) ctx.scale(-1, 1);
  shadow(ctx, -3, 0, 34, 7);
  ctx.drawImage(
    img,
    k * w,
    0,
    w,
    img.height,
    (k * w - pivot) * size,
    -691 * size,
    w * size,
    img.height * size,
  );
  ctx.restore();
}

// Use a fixed camera for the entire cast. Include the final position after
// knockback as well as the head and foot of every target.
export function staging(item: Entry) {
  const cast = practiceCast(item);
  const x = homeX[item.pattern];
  let top = -108,
    bottom = 7,
    size = scaleByPattern[item.pattern];
  const posts = cast.hits
    .map((p, i) => {
      const d = Math.hypot(p.x, p.y);
      const shift =
        item.effect === "pull"
          ? -Math.min(74, d - 24)
          : item.effect === "push"
            ? 96
            : 0;
      const dx = (shift * p.x) / d,
        dy = (shift * p.y) / d;
      top = Math.min(top, p.y - 86, p.y + dy - 86);
      bottom = Math.max(bottom, p.y + 7, p.y + dy + 7);
      const width = Math.max(Math.abs(p.x), Math.abs(p.x + dx)) + 31;
      size = Math.min(size, (p.x < 0 ? x : 560 - x) / width);
      return { ...p, dx, dy, when: arrival(item, cast, i) };
    })
    .sort((a, b) => a.y - b.y);
  size = Math.min(size, 268 / (bottom - top));
  const y = Math.max(
    35 - top * size,
    Math.min(
      303 - bottom * size,
      item.pattern === "fist" || item.pattern === "passive" ? 247 : 214,
    ),
  );
  return { x, y, size, posts, cast };
}
function plinth(ctx: Context, item: Entry, t: number) {
  const art = trim(item);
  if (!art) return;
  shadow(ctx, 395, 235, 86, 15);
  ctx.save();
  ctx.translate(392, 151 + 2 * sin(2 * PI * t));
  ctx.shadowColor = "#1c110ad9";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 7;
  ctx.drawImage(art, -76, -76, 152, 152);
  ctx.restore();
}

export async function rehearsal(item: Entry, s: CharacterSnapshot) {
  const gear = [...s.practice.gear];
  const slot = ["weapon", "head", "armor", "wings"].indexOf(item.slot);
  if (slot >= 0) gear[slot + 7] = item.id;
  // Outer robes hide armour on the map. Show the underlying cut while fitting.
  if (item.slot === "armor") gear[11] = "";
  const passive = item.pattern === "passive";
  const { x, y, size, posts: ordered, cast } = staging(item);
  const [court, wood] = await Promise.all([
    load(backdrop),
    load(target),
    prepareLight(),
    prepareItem(item),
    passive && gear[11]
      ? prepareStandingRobe(s.body, entries.get(gear[11])!, s.originId)
      : undefined,
    prepareHero(s.originId, s.body),
    prepareLook(s.body, gear[11], weaponKind(item)),
    ...gear.slice(7).map((id) => {
      const e = entries.get(id);
      if (e) return prepareItem(e);
    }),
  ]);
  const actor = document.createElement("canvas");
  actor.width = 432;
  actor.height = 320;
  const sprite = actor.getContext("2d")!;
  const still = new Motion(0.75).advance(0, { x: 0, y: 0 }, true);
  let cached = "";
  function frame(ctx: Context, t: number) {
    ctx.save();
    ctx.setTransform(
      ctx.canvas.width / 560,
      0,
      0,
      ctx.canvas.height / 315,
      0,
      0,
    );
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(court, 0, 0, 560, 315);
    const shade = ctx.createLinearGradient(0, 0, 0, 315);
    shade.addColorStop(0, "#0b262363");
    shade.addColorStop(0.49, "#1c241c20");
    shade.addColorStop(1, "#17190f5c");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 560, 315);
    if (passive) plinth(ctx, item, t);
    const u = flightTime(t);
    ctx.translate(x, y);
    ctx.scale(size, size);
    const { stance, grip } = movement(item, t);
    const key = [stance, grip?.phase].join(":");
    if (cached !== key) {
      const cell = paint(
        sprite,
        s.body,
        still,
        stance,
        s.originId,
        gear[11],
        grip,
      );
      if (
        wear(
          sprite,
          gear,
          false,
          false,
          stance === 4,
          cell.id === "heroes",
          s.originId,
          s.body,
          !!grip,
        )
      )
        cached = key;
    }
    function drawPost(p: (typeof ordered)[number]) {
      const elapsed = u - p.when;
      const recoil = limit(elapsed / 0.17);
      const restore = limit((t - 0.88) / 0.12);
      const impact =
        (1 - (1 - recoil) ** 3) * (1 - restore * restore * (3 - 2 * restore));
      post(
        ctx,
        wood,
        p.x + p.dx * impact,
        p.y + p.dy * impact,
        elapsed,
        p.x < 0,
      );
    }
    for (const p of ordered) if (p.y < 0) drawPost(p);
    const lean = stride(item, t);
    shadow(ctx, lean, 0, 38, 6);
    ctx.drawImage(actor, lean - 108, -124, 216, 160);
    for (const p of ordered) if (p.y >= 0) drawPost(p);
    if (!passive) drawCast(ctx, item, cast, t);
    ctx.restore();
  }
  return frame;
}

export function practicePanel(i: Entry, grade: string) {
  return `<div class="rehearsal">
    <div class="practice-view">
      <canvas id="demonstrate" width="1120" height="630" aria-label="Xem thử ${i.name}"></canvas>
      <div class="practice-label"><strong>${i.name}</strong><span>${grade} · ${i.style}</span></div>
      <div role="status" class="practice-status">Đang chuẩn bị…</div>
      <button type="button" class="enlarge" aria-label="Phóng to" title="Phóng to" aria-pressed="false"><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 7V2H7 M13 2H18V7 M18 13V18H13 M7 18H2V13"/></svg></button>
    </div>
    <div class="practice-controls">
      <button type="button" class="play"></button>
      <button type="button" class="replay" title="Xem lại" aria-label="Xem lại">↺</button>
      <input type="range" min="0" max="1000" step="1" value="0" aria-label="Tua động tác">
      <output></output>
      <button type="button" class="pace" aria-label="Chậm một nửa" aria-pressed="false">1×</button>
    </div>
  </div>`;
}
export function demonstrate(
  root: HTMLElement,
  item: Entry,
  s: CharacterSnapshot,
) {
  const get = <T extends HTMLElement = HTMLButtonElement>(q: string) =>
    root.querySelector<T>(q)!;
  const dialog = root.closest<HTMLDialogElement>("dialog")!;
  const canvas = get<HTMLCanvasElement>("canvas"),
    ctx = canvas.getContext("2d")!;
  const play = get(".play"),
    expand = get(".enlarge"),
    speed = get(".pace"),
    replay = get(".replay");
  const scrub = get<HTMLInputElement>("input"),
    label = get<HTMLOutputElement>("output"),
    status = get<HTMLElement>(".practice-status");
  const passive = item.pattern === "passive",
    still = reduced.matches;
  const cast = practiceCast(item);
  const hit = passive
    ? 0.5
    : release +
      (1 - release) *
        Math.min(...cast.hits.map((_, i) => arrival(item, cast, i)));
  let t = still ? hit + 0.048 : 0,
    playing = !still,
    pace = 1,
    prior = 0,
    raf = 0;
  let audible = false;
  const duration = passive ? 2500 : castDuration;
  const connected = () => root.isConnected && dialog.open && anchor.isConnected;
  const wide = document.createElement("dialog");
  wide.className = "practice-wide";
  wide.setAttribute("aria-label", item.name);
  const anchor = document.createComment("Sân luyện");
  root.before(anchor);
  function collapse() {
    if (wide.open) wide.close();
    if (anchor.isConnected) anchor.after(root);
    wide.remove();
    expand.setAttribute("aria-pressed", "false");
    expand.title = "Phóng to";
    expand.setAttribute("aria-label", expand.title);
  }
  expand.onclick = () => {
    if (wide.open) {
      collapse();
      expand.focus();
      return;
    }
    dialog.append(wide);
    wide.append(root);
    wide.showModal();
    wide.oncancel = (e) => {
      e.preventDefault();
      collapse();
      expand.focus();
    };
    expand.title = "Thu nhỏ";
    expand.setAttribute("aria-label", expand.title);
    expand.setAttribute("aria-pressed", "true");
    expand.focus();
  };
  function display() {
    play.textContent = playing ? "Ⅱ" : "▶";
    play.title = playing ? "Tạm dừng" : "Phát";
    play.setAttribute("aria-label", play.title);
    speed.textContent = pace === 1 ? "1×" : "½×";
    speed.setAttribute("aria-pressed", String(pace !== 1));
  }
  display();
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    if (wide.open) collapse();
    observer.disconnect();
    dialog.removeEventListener("close", stop);
  }
  dialog.addEventListener("close", stop, { once: true });
  // Detach immediately on changing tab, filter, item or character.
  const observer = new MutationObserver(() => {
    if (!anchor.isConnected) stop();
  });
  observer.observe(dialog, { subtree: true, childList: true });

  for (const c of [play, replay, scrub, speed]) c.disabled = true;
  rehearsal(item, s)
    .then((render) => {
      if (!connected()) return;
      for (const c of [play, replay, scrub, speed]) c.disabled = false;
      status.hidden = true;
      canvas.dataset.preview = item.id;
      function draw() {
        const at = Math.min(1, t);
        scrub.value = String(Math.round(at * 1000));
        const phase = passive
          ? "Mặc thử"
          : at < release
            ? "Lấy đà"
            : at < hit
              ? "Xuất chiêu"
              : at < 0.82
                ? "Chạm đích"
                : "Thu thế";
        if (label.value !== phase) {
          label.value = phase;
          scrub.setAttribute("aria-valuetext", phase);
        }
        render(ctx, at);
      }
      function tick(now: number) {
        raf = 0;
        if (!connected() || !playing) return;
        const delta = prior ? Math.min(60, now - prior) : 0;
        prior = now;
        if (!document.hidden) {
          const before = t;
          t += (delta * pace) / duration;
          if (audible && before < release && t >= release) {
            cue(castCue(item, weaponKind(item), "strike"));
            audible = false;
          }
          if (t > (passive ? 1 : 1.62)) t = 0;
          if (t <= 1 || before <= 1) draw();
        }
        raf = requestAnimationFrame(tick);
      }
      function run(value: boolean) {
        cancelAnimationFrame(raf);
        playing = value;
        prior = 0;
        display();
        draw();
        if (value) raf = requestAnimationFrame(tick);
      }
      play.onclick = () => {
        if (t >= 1) t = playing ? 1 : 0;
        run(!playing);
      };
      speed.onclick = () => {
        pace = pace === 1 ? 0.5 : 1;
        display();
      };
      scrub.oninput = () => {
        audible = false;
        t = scrub.valueAsNumber / 1000;
        run(false);
      };
      replay.onclick = () => {
        t = 0;
        run(true);
        audible = !passive;
      };
      run(playing);
    })
    .catch(() => {
      if (connected()) {
        status.hidden = false;
        status.textContent = "Chưa tải được hình. Chọn lại để thử.";
      }
    });
}
