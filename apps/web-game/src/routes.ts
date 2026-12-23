import { entries } from "./collection";
import type {
  CharacterSnapshot,
  Content,
  Point,
  Region,
} from "../../../packages/protocol";
import { distance, terrain } from "./frontier";
import type { CreekScene } from "./world";
import type { OpenPanel } from "./panels";

const jobs = {
  hunt: "Lệnh săn",
  escort: "Vận tiêu",
  raid: "Cướp tiêu",
  "": "Bảng treo thưởng",
};
const el = (id: string) => document.getElementById(id)!;
const mapPos = (p: Point, m: Region) =>
  `left:${(100 * p.x) / m.width}%;top:${(100 * p.y) / m.height}%`;
const order = (s: CharacterSnapshot, r: Region) =>
  ({
    hunt: `Hạ ${r.beast} · ${s.journey.count} / 3`,
    escort: "Giao bảo vật tại " + r.posts[s.journey.destination]?.name,
    raid: "Hạ người kéo xe để cướp bảo vật",
    "": "Gặp người giữ trạm để nhận việc.",
  })[s.journey.job];

export function guide(scene: CreekScene, s: CharacterSnapshot, mode: string) {
  const view = scene.frontier,
    r = view.region!;
  const closest = <T extends Point>(rows: T[]) =>
    rows.sort((a, b) => distance(a, s) - distance(b, s))[0];
  if (mode === "boss") scene.goToTarget("boss");
  else if (mode === "escort") scene.goToPost(r.posts[s.journey.destination]);
  else if (mode === "hunt" || mode === "raid") {
    const mark = closest<Point & { id: string }>(
      mode === "raid"
        ? (view.field?.players.filter((p) => p.job === "escort") ?? [])
        : (view.field?.mobs.filter((m) => m.id !== "boss") ?? []),
    );
    if (mark) scene.goToTarget(mark.id);
  } else scene.goToPost(view.nearestPost(s));
}

let lastPins = "";
function updatePins(markup: string) {
  const pins = el("field-pins");
  if (lastPins === markup && pins.hasChildNodes()) return;
  lastPins = markup;
  pins.innerHTML = markup;
}

export function fieldHud(
  scene: CreekScene,
  s: CharacterSnapshot,
  open: () => void,
  missions: () => void,
  quickStory: () => void,
  bounty: () => void,
) {
  const view = scene.frontier,
    r = view.region!;
  const boss = view.field?.mobs.find((m) => m.id === "boss"),
    j = s.journey;
  const count =
    view.field?.players.filter((p) => p.job === "escort").length ?? 0;
  const key = [
    s.story?.index,
    s.story?.count,
    j.region,
    j.room,
    j.job,
    s.bounty,
    s.bountyWon,
    s.sectName,
    j.destination,
    j.count,
    boss?.hp,
    view.field?.slayer,
    count,
  ].join(":");
  const panel = el("quest-panel");
  if (panel.dataset.regionKey !== key) {
    panel.dataset.regionKey = key;
    if (r.peaceful) {
      panel.innerHTML = `<button id="open-orders"><span class="section-label">NGOẠI VỰC · CẤM PK</span><h2>${j.region === "sanmon" ? s.sectName : (view.hall?.name ?? r.name)}</h2></button><p>${j.region === "dongphu" ? "Đến bồ đoàn để đột phá." : j.region === "sanmon" ? "Đến từng điện để tu học và góp sức." : view.hall ? "Tới gần chủ quầy để trò chuyện. Chọn Ra phố để rời nhà." : j.region === "thamlang" ? "Đến gần chủ quầy rồi chọn nút vào nhà." : "Chọn người giữ quầy để giao dịch."}</p><button class="trail" id="follow-order">Xem các khu →</button>`;
      el("open-orders").onclick = open;
    } else {
      panel.innerHTML = `<button id="open-orders"><span class="section-label">VÙNG CHUNG · PVP</span><h2>${jobs[j.job]}</h2></button>
    <p>${order(s, r)}</p>
    <button class="trail" id="follow-order" ${j.job === "raid" && !count ? "disabled" : ""}>${j.job === "raid" ? (count ? "Dò xe tiêu · " + count : "Chưa có xe tiêu") : j.job ? "Theo dấu →" : "Tìm trạm →"}</button>
    <button class="trail boss" id="find-boss" ${boss ? "" : "disabled"}>${r.boss} · ${boss ? boss.hp + " / " + boss.max : view.field ? "Đã hạ" : "Đang dò"}</button>`;
      el("open-orders").onclick = open;

      el("find-boss").onclick = () => guide(scene, s, "boss");
    }
    if (s.bounty && (s.bounty === j.region || j.region === "thamlang")) {
      const chase = document.createElement("button");
      chase.className = "trail";
      chase.textContent = s.bountyWon
        ? "Báo công · Trấn Yêu Ty →"
        : j.region === "thamlang"
          ? "Đang giữ lệnh · Trấn Yêu Ty →"
          : "Lệnh trừ yêu · " + r.boss;
      chase.onclick = () =>
        s.bountyWon || j.region === "thamlang"
          ? bounty()
          : guide(scene, s, "boss");
      panel.append(chase);
    }
    if (s.story?.region) {
      const step = s.story;
      const row = document.createElement("div");
      row.className = "field-track";
      row.innerHTML =
        '<button class="trail story-link"><b></b><span></span></button><button id="story-next"></button>';
      const b = row.querySelector("button")!;
      b.querySelector("b")!.textContent = step.title;
      b.querySelector("span")!.textContent =
        step.region !== j.region
          ? step.area
          : step.count > 0
            ? step.action
            : (step.clue?.name ?? step.action);
      b.onclick = missions;
      const next = row.querySelector<HTMLButtonElement>("#story-next")!;
      next.onclick = quickStory;
      panel.prepend(row);
    }
  }
  el("follow-order").onclick = r.peaceful ? open : () => guide(scene, s, j.job);
  if (s.story?.region) {
    const step = s.story;
    const target = step.clue?.point ?? step.target;
    const here = step.region === j.region;
    const ready = step.count >= step.need;
    const near = distance(target, s) <= 98;
    const label = !here
      ? "Lộ trình"
      : step.clue
        ? near
          ? "Xem dấu"
          : "Tìm dấu"
        : ready
          ? near
            ? "Giao việc"
            : "Về trạm"
          : step.task === "hunt" || step.task === "elite"
            ? "Theo dấu"
            : "Xem việc";
    const next = el("story-next");
    if (next.textContent !== label) next.textContent = label;
  }
  const target = view.target(s);
  if (el("field-aim").hidden !== !target) el("field-aim").hidden = !target;
  if (target) {
    const aim = el("field-aim");
    const d = distance(target, s) - (target.id === "boss" ? 47 : 0);
    const usable = s.practice.gear
      .slice(0, 8)
      .map((k) => entries.get(k))
      .find((i) => i && i.reach >= d);
    const ready = d <= 148 || !!usable;
    const status = [
      target.bind > 0 && "Trói",
      target.mark > 0 && "Khắc ấn",
      target.slow > 0 && "Chậm",
      target.weak > 0 && "Suy yếu",
    ]
      .filter(Boolean)
      .join(" · ");
    if (aim.dataset.ready !== String(ready)) aim.dataset.ready = String(ready);
    const description =
      ("body" in target
        ? target.name
        : target.id === "boss"
          ? r.boss
          : target.kind
            ? r.elites[target.kind - 1]
            : r.beast) +
      " · " +
      target.hp +
      " HP · " +
      (d <= 148 ? "Trong tầm" : (usable?.name ?? "Ngoài tầm"));
    const stats =
      "Công " +
      target.stats.attack +
      " · Thủ " +
      target.stats.defense +
      " · Chiêu +" +
      target.stats.skill +
      (status ? " · " + status : "");
    if (aim.textContent !== description + " " + stats) {
      if (target.id === "boss" && "max" in target)
        aim.style.setProperty(
          "--boss-health",
          (100 * target.hp) / target.max + "%",
        );
      else aim.style.removeProperty("--boss-health");
      const detail = document.createElement("small");
      detail.textContent = stats;
      aim.replaceChildren(description + " ", detail);
    }
  }
  const svg = el("minimap-art").parentElement!;
  if (svg.getAttribute("viewBox") !== "0 0 220 140")
    svg.setAttribute("viewBox", "0 0 220 140");

  if (view.hall) {
    const center = view.hall;
    const x = (p: Point) => ((p.x - center.x + 600) * 220) / 1200;
    const y = (p: Point) => ((p.y - center.y + 366) * 140) / 800;
    el("map-player").setAttribute("cx", String(x(s)));
    el("map-player").setAttribute("cy", String(y(s)));
    updatePins(
      [center, ...(view.field?.players ?? [])]
        .map(
          (p) =>
            `<circle cx="${x(p)}" cy="${y(p)}" r="4" fill="${p === center ? "#72fff0" : "#e390db"}" stroke="#281408"/>`,
        )
        .join(""),
    );
    return;
  }
  el("map-player").setAttribute("cx", String((s.x * 220) / r.width));
  el("map-player").setAttribute("cy", String((s.y * 140) / r.height));
  const marker = (p: Point, color: string, size: number) =>
    `<circle cx="${(p.x * 220) / r.width}" cy="${(p.y * 140) / r.height}" r="${size}" fill="${color}" stroke="#231809" stroke-width="1"/>`;
  updatePins(
    r.posts
      .map((p, i) => marker(p, j.destination === i ? "#ffe453" : "#72fff0", 4))
      .join("") +
      (s.story?.region === j.region
        ? marker(s.story.clue?.point ?? s.story.target, "#ffcf49", 6)
        : "") +
      (boss ? marker(boss, "#ff5137", 5) : "") +
      (view.field?.players
        .map((p) => marker(p, p.job === "escort" ? "#ffa733" : "#e390db", 3))
        .join("") ?? ""),
  );
}

export function routeBook(
  open: OpenPanel,
  content: Content,
  scene: CreekScene,
  s: CharacterSnapshot,
  move: (action: () => void) => void,
  send: (action: string, id?: string) => void,
) {
  const view = scene.frontier,
    current = s.journey.region;
  const post = view.nearestPost(s),
    near = distance(s, post) <= 99;
  const job = s.journey.job;
  function page(key: string) {
    const r = content.regions[key],
      local = key === current;
    const field = local ? view.field : undefined;
    const direct = r.peaceful || view.region?.peaceful;
    const canJump =
      (near || direct) && job !== "escort" && (job === "" || local);
    const monster = field?.mobs.find((m) => m.id === "boss");
    const pin = (point: Point, cls: string, text: string, title: string) =>
      `<span class="road-mark ${cls}" title="${title}" style="${mapPos(point, r)}">${text}</span>`;
    const pins = r.posts
      .map(
        (p, i) =>
          `<button class="road-mark station" data-station="${i}" style="${mapPos(p, r)}">${p.name}</button>`,
      )
      .join("");
    const location = local
      ? pin(view.hall ?? s, "mine", "", "Vị trí của ngươi")
      : "";
    const evidence = s.story?.region === key ? s.story.clue : null;
    const cluePin = evidence
      ? pin(evidence.point, "evidence", "◆", evidence.name)
      : "";
    const dots =
      field?.mobs
        .filter((m) => m.id !== "boss")
        .map((m) => pin(m, "beast", "", "Yêu thú"))
        .join("") ?? "";
    const people =
      field?.players
        .map((p) =>
          pin(
            p,
            p.job === "escort" ? "convoy" : "other",
            p.job === "escort" ? "Xe tiêu" : "",
            "Lữ khách",
          ),
        )
        .join("") ?? "";
    const den =
      r.peaceful || field?.slayer
        ? ""
        : pin(monster ?? r.spawns[0], "den", r.boss, "Nơi đại yêu xuất hiện");
    const tabs = Object.entries(content.regions)
      .filter(([id]) => id === current || !["sanmon", "dongphu"].includes(id))
      .map(
        ([id, v]) =>
          `<button data-region="${id}" aria-pressed="${id === key}" style="--view:url('${terrain[id] ?? terrain.thamlang}')">${v.name}${current === id ? " ◈" : ""}</button>`,
      )
      .join("");
    let work = "";
    if (local && !r.peaceful) {
      const destination = r.posts[s.journey.destination];
      const actions = job
        ? `<strong>${jobs[job]} · ${order(s, r)}</strong>
        ${job === "escort" && post === destination && near ? '<button id="deliver">Giao bảo vật · 12 đồng</button>' : '<button id="track">Theo dấu</button>'}
        <button id="abandon">Bỏ việc</button>`
        : `<strong>Nhận việc tại trạm</strong>
        <button data-job="hunt">Săn 3 thú · 6 đồng</button>
        <button data-job="escort">Vận tiêu · 12 đồng</button>
        <button data-job="raid">Cướp tiêu · 9 đồng</button>`;
      work = `<div class="orders">${job || near ? actions : "Tới trạm gần nhất để nhận việc."}</div>
      <p>${job === "raid" ? "Xe tiêu hiện trên địa đồ. Phải tự đánh đòn kết liễu người áp tiêu để nhận thưởng." : job === "escort" ? "Đi đường bộ. Nếu bị hạ hoặc bỏ việc, ngươi mất kiện bảo vật." : "Xe tiêu phải đi đường bộ. Người nhận lệnh cướp có thể truy dấu và chặn xe."}</p>`;
    }
    open(
      r.name,
      "TRUYỀN TỐNG · " + (near ? post.name : "ĐANG Ở XA TRẠM"),
      `
      <div class="route-layout">
        <nav>${tabs}</nav>
        <div class="road-map" data-area="${key}"><img src="${terrain[key]}" alt="${r.name}"/>${dots}${pins}${den}${people}${location}${cluePin}</div>
      </div>
      <p class="road-caption">${r.description} ${local && !r.peaceful ? "Chấm vàng là ngươi, chấm đỏ là thú. Bấm tên trạm để đi bộ. Dùng các nút bên dưới để truyền tống." : ""}</p>
      <div class="route-actions">${!near && !direct ? '<button id="approach">Đi tới trạm gần nhất</button>' : key === "dongphu" ? "Bấm tên bồ đoàn trên bản đồ để đi bộ." : canJump ? r.posts.map((p, i) => `<button data-jump="${key}:${i}" ${local && near && p === post ? "disabled" : ""}>${p.name}</button>`).join("") : `<span>${job === "escort" ? "Đang áp tiêu · chỉ đi bộ" : "Hãy kết thúc việc trước khi rời vùng."}</span>`}${current && (near || view.region?.peaceful) && !job ? '<button data-jump="home">Về quê</button>' : ""}</div>
      ${work}
      ${
        key === "dongphu"
          ? '<p class="danger-note">Rời động trước khi đột phá sẽ cần xin mở cửa lại.</p>'
          : r.peaceful
            ? '<p class="danger-note">Truyền tống thẳng tới khu đã chọn. Chọn người giữ quầy để giao dịch.</p>'
            : `<p class="danger-note">PvP tự do, kể cả ở trạm và khi săn thú. Chọn người hoặc quái rồi ${document.documentElement.classList.contains("touch-game") ? "chạm nút đánh hoặc một ô công pháp" : "nhấn Z để đánh thường, 1–4 để dùng công pháp"}.</p>
      <p><b>${r.boss}</b> · ${field?.slayer ? "Đã bị hạ bởi <span id='slayer'></span>. " : ""}Mỗi ngày lúc 00 giờ Việt Nam. Đòn kết liễu nhận 1 Yêu đan, 2 linh thạch và 1 vật liệu hiếm. Trợ chiến nhận 1 đồng.</p>`
      }`,
    );
    el("drawer").classList.add("routes");
    if (!r.peaceful) {
      const img =
        el("drawer").querySelector<HTMLImageElement>(".road-map img")!;
      img.style.aspectRatio = r.width + "/" + r.height;
    }
    if (field?.slayer) el("slayer").textContent = field.slayer;
    const bind = (name: string, fn: (value: string) => void) =>
      el("drawer")
        .querySelectorAll<HTMLElement>("[data-" + name + "]")
        .forEach((b) => (b.onclick = () => fn(b.dataset[name]!)));
    bind("region", page);
    bind("station", (i) => {
      if (local && view.hall && Number(i) !== view.room - 1)
        send("travel", key + ":" + i);
      else if (local) move(() => scene.goToPost(r.posts[Number(i)]));
      else if (canJump) send("travel", key + ":" + i);
      else if (!near) move(() => scene.goToPost(post));
    });
    bind("jump", (id) => send("travel", id));
    bind("job", (id) => send("contract", id));
    if (el("approach"))
      el("approach").onclick = () => move(() => scene.goToPost(post));
    if (el("deliver")) el("deliver").onclick = () => send("deliver");
    if (el("abandon"))
      el("abandon").onclick = () => {
        el("abandon").textContent = "Xác nhận bỏ việc";
        el("abandon").onclick = () => send("abandon");
      };
    if (el("track"))
      el("track").onclick = () => move(() => guide(scene, s, job));
  }
  page(current || "outskirts");
}
