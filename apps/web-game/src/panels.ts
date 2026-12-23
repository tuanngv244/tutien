import province from "../../../art/generated/creek/province.png";
import { east, landscapes, visibleCart } from "./creek";
import { mixSound, cue } from "./sound";
import { preferences, applyPreferences, resetPreferences } from "./preferences";
import type {
  CharacterSnapshot,
  OriginDefinition,
  WorldDefinition,
} from "../../../packages/protocol";
import type { CreekScene } from "./world";

export type OpenPanel = (
  title: string,
  subtitle: string,
  content: string,
) => void;
const el = (id: string) => document.getElementById(id)!;
const destinations = [
  [
    "herbs",
    "Vụ Sơn hạ",
    19,
    40,
    "Nhà phơi thuốc nằm dưới chân núi, bên dòng suối đổ về đồng bằng.",
  ],
  [
    "tracks",
    "Bến Bắc",
    51,
    27,
    "Thuyền nhỏ neo dưới rừng thông. Dấu thú in trên bùn ven bến.",
  ],
  [
    "courtyard",
    "Ngoại viện Vân Trúc",
    84,
    36,
    "Sau hàng trúc là sân đá và những máng dẫn nước của ngoại viện.",
  ],
  [
    "logistics",
    "Trạm Bách Tế",
    29,
    74,
    "Đoàn xe nghỉ dưới mái hiên đỏ trước khi qua cầu.",
  ],
  [
    "town",
    "Vọng Khê Trấn",
    63,
    62,
    "Trấn ven sông, nơi các ngả đường gặp nhau. Khu vực chung chưa mở.",
  ],
] as const;

export function atlas(
  open: OpenPanel,
  s: CharacterSnapshot,
  o: OriginDefinition,
  world: WorldDefinition,
  local = false,
  visitCity: () => void,
) {
  const current = destinations.find((p) => p[0] === o.lens)!;
  const tabs = `<div class="map-tabs"><button id="world-tab" aria-pressed="${!local}">Thế giới</button><button id="local-tab" aria-pressed="${local}">Khu vực</button></div>`;
  const region = `<div class="province"><img src="${province}" alt="Núi và sông tại Thanh Khê Phủ"/>${destinations.map(([id, label, x, y]) => `<button class="map-pin ${o.lens === id ? "here" : ""}" data-place="${id}" style="left:${x}%;top:${y}%" aria-pressed="${o.lens === id}"><span>${label}</span></button>`).join("")}</div><div class="place-info" id="place-info"></div>`;
  const px = (x: number) => (100 * x) / world.width,
    py = (y: number) => (100 * y) / world.height;
  const mark = (point: { x: number; y: number }, type: string, title: string) =>
    `<i class="local-pin ${type}" style="left:${px(point.x)}%;top:${py(point.y)}%" title="${title}"></i>`;
  const available = visibleCart(s) && !s.encounter.metCourier;
  const near = `<div class="map-window"><div class="province local-view"><img src="${landscapes[o.lens]}" alt="${o.location}"/><img src="${east[o.lens]}" alt="${world.vendor.shop}"/>${mark(world.vendor, "trader", world.vendor.shop)}
    ${mark(world.contact, "guide", o.contactName)}${mark(world.warden, "guide", "Tùng chân nhân")}
    ${s.story && !s.story.region ? mark(s.story.target, "goal", s.story.action) : ""}
    ${
      s.quest.state === "ACTIVE"
        ? world.targets
            .filter((p) => !s.quest.collected.includes(p.id))
            .map((p) => mark(p, "goal", o.targetName))
            .join("")
        : ""
    }
    ${available ? mark(world.cart, "cart", "Xe lương") : ""}
    ${mark(s, "you", "Vị trí của ngươi")}
    </div></div><div class="map-key"><button class="phone-only" id="map-zoom" aria-pressed="false">Phóng to</button><span class="trader">${world.vendor.shop}</span><span class="you">Vị trí của ngươi</span><span class="guide">${o.contactName}</span>${s.story && !s.story.region ? `<span class="goal">${s.story.action}</span>` : s.quest.state === "ACTIVE" ? `<span class="goal">${o.targetName}</span>` : ""}${available ? '<span class="cart">Xe lương</span>' : ""}</div>`;
  open(
    local ? o.location : "Thanh Khê Phủ",
    "CỬU KHÊ GIỚI · ĐỊA ĐỒ",
    tabs +
      (local
        ? near
        : region +
          '<button class="city-gate" id="visit-city">Tham Lang Thành · Cấm PK <strong>Truyền tống →</strong></button>'),
  );
  el("drawer").classList.add("atlas");
  el("world-tab").onclick = () => atlas(open, s, o, world, false, visitCity);
  el("local-tab").onclick = () => atlas(open, s, o, world, true, visitCity);
  if (local) {
    const zoom = el("map-zoom");
    const map = el("drawer").querySelector<HTMLElement>(".map-window")!;
    zoom.onclick = () => {
      const enlarged = map.classList.toggle("enlarged");
      zoom.setAttribute("aria-pressed", String(enlarged));
      zoom.textContent = enlarged ? "Thu nhỏ" : "Phóng to";
      map.scrollTo({
        left: (map.scrollWidth * s.x) / world.width - map.clientWidth / 2,
        top: (map.scrollHeight * s.y) / world.height - map.clientHeight / 2,
        behavior: "instant",
      });
    };
    return;
  }
  el("visit-city").onclick = visitCity;
  function select(place: (typeof destinations)[number]) {
    const [id, name, , , info] = place;
    const here = id === o.lens;
    el("place-info").innerHTML =
      `<div><h3>${name} · ${here ? "Đang ở đây" : id === "town" ? "Chưa mở" : "Xuất thân khác"}</h3><p>${info}</p></div>${here ? '<button class="primary-button" id="view-area">Xem khu vực</button>' : ""}`;
    if (here)
      el("view-area").onclick = () => atlas(open, s, o, world, true, visitCity);
    document
      .querySelectorAll<HTMLElement>("[data-place]")
      .forEach((pin) =>
        pin.setAttribute("aria-pressed", String(pin.dataset.place === id)),
      );
  }
  select(current);
  document
    .querySelectorAll<HTMLElement>("[data-place]")
    .forEach(
      (pin) =>
        (pin.onclick = () =>
          select(destinations.find((p) => p[0] === pin.dataset.place)!)),
    );
}

export function settings(open: OpenPanel, scene: CreekScene) {
  const toggles = [
    ["tracker", "Theo dõi nhiệm vụ"],
    ["minimap", "Bản đồ nhỏ"],
    ["shortcuts", "Phím tắt trên thanh kỹ năng"],
    ["effects", "Hiệu ứng chuyển động"],
  ] as const;
  open(
    "Thiết lập",
    "GIAO DIỆN & CAMERA",
    `<div class="options">
    <label>Độ phóng đại<select id="zoom">${[85, 100, 115, 130].map((v) => `<option ${preferences.zoom === v ? "selected" : ""} value="${v}">${v}%</option>`).join("")}</select></label>
    ${toggles.map(([id, label]) => `<label>${label}<input type="checkbox" role="switch" id="opt-${id}" ${preferences[id] ? "checked" : ""}/></label>`).join("")}
    </div><fieldset class="audio-settings"><legend>Âm thanh</legend><label>Tắt mọi âm thanh<input id="mute" type="checkbox" ${preferences.muted ? "checked" : ""}></label>
    ${(["music", "sfx", "ambient"] as const).map((id, i) => `<label>${["Nhạc nền", "Hiệu ứng", "Môi trường"][i]}<input id="volume-${id}" type="range" min="0" max="100" value="${preferences[id]}"><output id="amount-${id}">${preferences[id]}%</output></label>`).join("")}</fieldset>
    <p class="drawer-note">Lưu trên trình duyệt này. Hiệu ứng cũng tuân theo chế độ giảm chuyển động của thiết bị.</p><div class="settings-footer"><button id="defaults">Khôi phục mặc định</button><a href="/">Chọn nhân vật</a></div>`,
  );
  const mute = el("mute") as HTMLInputElement;
  mute.onchange = () => {
    preferences.muted = mute.checked;
    applyPreferences();
    mixSound();
    cue("click");
  };
  for (const id of ["music", "sfx", "ambient"] as const) {
    const slider = el("volume-" + id) as HTMLInputElement;
    slider.oninput = () => {
      preferences[id] = slider.valueAsNumber;
      el("amount-" + id).textContent = slider.value + "%";
      applyPreferences();
      mixSound();
    };
    if (id === "sfx") slider.onchange = () => cue("equip");
  }
  el("zoom").onchange = () => {
    preferences.zoom = Number((el("zoom") as HTMLSelectElement).value);
    applyPreferences();
    scene.resizeCamera();
  };
  for (const [key] of toggles) {
    const input = el("opt-" + key) as HTMLInputElement;
    input.onchange = () => {
      preferences[key] = input.checked;
      applyPreferences();
    };
  }
  el("defaults").onclick = () => {
    resetPreferences();
    mixSound();
    scene.resizeCamera();
    settings(open, scene);
  };
}

export function tasks(
  open: OpenPanel,
  s: CharacterSnapshot,
  o: OriginDefinition,
  travel: (cart: boolean) => void,
  trailAction?: string,
) {
  const q = s.quest,
    done = q.state === "COMPLETED",
    c = s.encounter;
  const step = s.story;
  const finished = done && !step;
  const chapters = [
    "Một bát nước đắng",
    "Nước còn lưu dấu",
    "Người bên sông",
    "Giấy đổi màu",
    "Khe Cạn",
  ];
  const line = (ok: boolean, what: string) =>
    `<li class="${ok ? "checked" : ""}">${what}</li>`;
  open(
    "Nhiệm vụ",
    finished ? "VỤ MẠCH · CẤP " + s.level + " / 60" : "CHƯƠNG MỞ · NƯỚC CÓ VỊ",
    `<section class="task-page">
    ${finished ? `<div class="chapter-progress"><strong>Đã khép hành trình</strong><progress max="60" value="60"></progress></div>` : `<div class="chapters">${chapters.map((title, i) => `<div class="${finished || i + 1 < s.level ? "passed" : i + 1 === s.level ? "current" : ""}"><small>Cấp ${i + 1}${finished || i + 1 < s.level ? " ✓" : ""}</small>${title}</div>`).join("")}</div>`}
    ${
      done
        ? step
          ? `<h3>${step.title}</h3><p><strong>${step.action}</strong></p><p>${step.index === 0 ? "Mang mẫu về cho " + o.contactName + ". " : ""}Phần công · ${step.reward} đồng</p>`
          : "<h3>Bát nước của ngày về · Cấp 60</h3><p>Chọn trạm truyền tống để nhận lệnh săn, vận tiêu hoặc cướp tiêu. Xem lại các lựa chọn trong Sổ tay.</p>"
        : `<h3>Một bát nước đắng</h3>
    <ol>${line(q.state !== "AVAILABLE", "Nhận việc từ " + o.contactName)}${line(q.collected.length === 3, o.objective + " · " + q.collected.length + "/3")}${line(done, "Trở về giao việc")}</ol>
    <p>Phần công · 8 đồng, 1 băng vải và Sổ thảo dược</p>`
    }
    ${finished ? "" : `<button class="primary-button" id="travel-goal">${trailAction ?? "Đi tới mục tiêu"}</button>`}
    ${!s.journey.region && visibleCart(s) ? `<h3>Xe lương bên cầu</h3><ol>${line(c.state === "WON" || c.state === "ASSISTED", "Giữ xe lương")}${line(c.metCourier, "Gặp Diệp Ninh")}</ol>${c.metCourier ? "" : '<button class="primary-button" id="travel-cart">Đi tới đầu cầu</button>'}` : ""}</section>`,
  );
  if (!finished) el("travel-goal").onclick = () => travel(false);
  if (el("travel-cart")) el("travel-cart").onclick = () => travel(true);
}
