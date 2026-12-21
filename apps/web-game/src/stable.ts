import type { CharacterSnapshot } from "../../../packages/protocol";
import { mounts, paintRide, thumbnail, attackPose } from "./actors/riding";
import { quote } from "./pricing";
import { reduced } from "./preferences";
import { entries } from "./collection";
import { showModel } from "./wardrobe";

const tiers = ["Phàm thú", "Linh thú", "Huyền thú", "Thần thú", "Thái cổ"];
type Act = (action: string, id: string) => Promise<void>;
type Mount = (typeof mounts)[number];
function traits(m: Mount) {
  const b = m.bonus;
  return [
    "Tốc độ +" + m.speed + "%",
    b.attack && "Công +" + b.attack,
    b.defense && "Thủ +" + b.defense,
    b.skill && "Uy lực +" + b.skill,
    b.recovery && "Giảm hồi +" + b.recovery + "%",
  ]
    .filter(Boolean)
    .join(" · ");
}

function animate(
  canvas: HTMLCanvasElement,
  s: CharacterSnapshot,
  index: number,
  options?: NodeListOf<HTMLButtonElement>,
) {
  const ctx = canvas.getContext("2d")!;
  const animal = mounts[index];
  let motion = 0,
    start = 0,
    last = -1,
    frame = 0;
  function play(n: number) {
    motion = n;
    start = performance.now();
    options?.forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  }
  options?.forEach((b, i) => (b.onclick = () => play(i)));
  function draw(time: number) {
    if (!canvas.isConnected || !canvas.closest("dialog[open]")) return;
    const t = Math.max(0, time - start);
    if (motion === 2 && t >= 670) return play(0);
    const pose =
      motion === 0
        ? 4
        : reduced.matches
          ? motion === 1
            ? 3
            : 6
          : motion === 1
            ? Math.floor(t / 115) % 4
            : attackPose(t);
    if (
      (last !== pose || (!reduced.matches && animal.tier === 4)) &&
      paintRide(
        ctx,
        index,
        pose,
        { body: s.body, originId: s.originId, robe: s.practice.gear[11] },
        false,
        undefined,
        t,
      )
    ) {
      last = pose;
      canvas.dataset.pose = String(pose);
      canvas.dataset.ride = animal.id;
    }
    if (
      last < 0 ||
      motion === 2 ||
      (!reduced.matches && (motion === 1 || animal.tier === 4))
    )
      frame = requestAnimationFrame(draw);
  }
  play(reduced.matches ? 0 : 1);
}
export function portrait(s: CharacterSnapshot, act: Act) {
  const p = s.practice;
  const choices = mounts.filter(
    (m) => p.mounts.includes(m.id) && m.price !== null,
  );
  const aside = document.querySelector<HTMLElement>("#drawer .identity")!;
  const select = aside.querySelector<HTMLSelectElement>("#owned-mount");
  if (!select || !choices.length) {
    void showModel(
      aside.querySelector("canvas")!,
      s.body,
      entries.get(p.gear[11]),
      s.originId,
    );
    return;
  }
  select.innerHTML = choices
    .map((m) => `<option value="${m.id}">${m.name}</option>`)
    .join("");
  select.value = p.ride || choices[0].id;
  const button = aside.querySelector<HTMLButtonElement>("#saddle")!;
  const look = aside.querySelector<HTMLButtonElement>("#show-rider")!;
  let show = true;
  function update() {
    const index = mounts.findIndex((m) => m.id === select!.value),
      animal = mounts[index],
      active = p.ride === animal.id;
    const canvas = document.createElement("canvas");
    canvas.id = "portrait";
    aside.querySelector("canvas")!.replaceWith(canvas);
    if (show) {
      canvas.width = 864;
      canvas.height = 640;
      canvas.setAttribute(
        "aria-label",
        (active ? "Đang cưỡi " : "Thử cưỡi ") + animal.name,
      );
      animate(canvas, s, index);
    } else void showModel(canvas, s.body, entries.get(p.gear[11]), s.originId);
    look.textContent = show ? "Xem người" : "Xem thú";
    button.textContent = active
      ? "Xuống thú"
      : s.journey.room
        ? "Trong nhà"
        : p.ride
          ? "Đổi thú"
          : "Lên thú";
    button.disabled = !!s.journey.room && !active;
    aside.querySelector(".ride-note")!.textContent =
      (active
        ? s.journey.room
          ? "Tạm xuống · "
          : "Đang cưỡi · "
        : "Xem thử · ") + traits(animal);
    button.onclick = async () => {
      button.disabled = true;
      await act("ride", active ? "" : animal.id);
    };
  }
  select.onchange = () => {
    show = true;
    update();
  };
  look.onclick = () => {
    show = !show;
    update();
  };
  update();
}

export function stable(
  host: HTMLElement,
  s: CharacterSnapshot,
  act: Act,
  initial: number,
  onSelect: (index: number) => void,
  shop: boolean,
) {
  const p = s.practice;
  function display(index: number) {
    const animal = mounts[index],
      tier = animal.tier;
    const owned = p.mounts.includes(animal.id),
      sealed = animal.price === null,
      locked = s.level < animal.level;
    const cost = quote(s, animal);
    const action = owned
      ? "Đã có"
      : locked
        ? "Cần cấp " + animal.level
        : "Mua thú";
    function status(m: Mount) {
      if (m.price === null) return "Chỉ trưng bày";
      if (m.id === p.ride) return "Đang chọn";
      if (p.mounts.includes(m.id)) return "Đã có";
      return shop ? quote(s, m).label : "Cấp " + m.level;
    }
    host.dataset.tier = String(tier);
    host.innerHTML = `<section class="herd"><nav class="ranks">${tiers
      .slice(0, shop ? 4 : 5)
      .map(
        (t, i) =>
          `<button data-rank="${i}" aria-pressed="${i === tier}">${t}</button>`,
      )
      .join("")}</nav>
   <div class="stalls">${mounts.map((m, i) => (m.tier !== tier ? "" : `<button data-beast="${i}" aria-pressed="${i === index}"><canvas width="240" height="146"></canvas><span>${m.name}</span><small>${status(m)}</small></button>`)).join("")}</div>
   <div class="stable-balance"><span>Đã có　${p.mounts.length}/${mounts.length}</span><span>${shop ? (cost.unit === "stone" ? (s.inventory.stone ?? 0).toLocaleString("vi-VN") + " linh thạch" : s.copper.toLocaleString("vi-VN") + " đồng") : sealed ? "Thần thú Thái cổ" : "Tham Lang Thành · Lang Đài"}</span></div></section>
   <section class="mount-focus"><div class="paddock"><canvas id="ridden" width="864" height="640" aria-label="${animal.name}"></canvas>
   <nav class="gaits">${["Đứng", "Chạy", "Tấn công"].map((label, i) => `<button data-motion="${i}">${label}</button>`).join("")}</nav></div>
   <div class="mount-info"><div><h3>${animal.name}</h3><span>${tiers[tier]} · ${animal.role}</span></div>
   ${shop && !sealed ? `<button class="primary-button" id="buy-mount" ${owned || locked || cost.missing ? "disabled" : ""}>${action}</button>` : sealed ? "<strong>Phong ấn</strong>" : ""}</div>
   ${!owned && !sealed ? cost.markup : ""}
   <div class="beast-bonus">${traits(animal)}</div><p class="beast-lore">${animal.lore}</p></section>`;
    host
      .querySelectorAll<HTMLButtonElement>("[data-rank]")
      .forEach((b, i) => (b.onclick = () => select(i * 8)));
    host.querySelectorAll<HTMLButtonElement>("[data-beast]").forEach((b) => {
      const i = Number(b.dataset.beast);
      b.onclick = () => select(i);
      void thumbnail(b.querySelector("canvas")!, i).catch(
        () => (b.title = "Chưa tải được hình"),
      );
    });
    function select(i: number) {
      onSelect(i);
      display(i);
    }
    const button = host.querySelector<HTMLButtonElement>("#buy-mount");
    if (button)
      button.onclick = async () => {
        button.disabled = true;
        await act("tame", animal.id);
      };
    animate(
      host.querySelector("#ridden")!,
      s,
      index,
      host.querySelectorAll("[data-motion]"),
    );
  }
  display(initial);
}
