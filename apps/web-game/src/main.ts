import { Society } from "./society";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "./style.css";
import "./onboarding.css";
import { alchemyShop, nextWorkshop } from "./alchemy";
import { mountCombat, talents } from "./combat";
import { noticeBoard } from "./notices";
import { tradeBoard, ware } from "./market";
import { visibleCart, landscapes, east } from "./creek";
import { weaponKind } from "./actors/weapon";
import { prepareLook, paintAvatar } from "./actors/paint";

import valley from "../../../art/generated/intro/valley.png";
document.documentElement.style.setProperty("--valley", "url(" + valley + ")");
import { atlas, settings, tasks } from "./panels";
import { applyPreferences } from "./preferences";
import "./hud.css";
import "./ink.css";
import { routeBook, fieldHud } from "./routes";
import { terrain } from "./frontier";
import "./routes.css";
import "./gallery.css";
import "./hotbar.css";
import "./entry.css";
import "./palace.css";
import "./journey.css";
import "./realm.css";
import { mountMobile } from "./mobile";
import { fieldTasks, illustrate, investigation } from "./field-book";
import { showModel, originFace } from "./wardrobe";
import { entryMarkup, mountEntry, type Account } from "./entry";
import { profile } from "./gallery";
import { requestId } from "./api";
import { entries, icon, rank } from "./collection";
import { initSound, cue, commandSound, wildlife, ambience } from "./sound";
import { distance } from "./frontier";
initSound();
import { GameApi, ApiError } from "./api";
import { createWorld, type CreekScene, type Nearby } from "./world";
import type {
  CharacterSnapshot,
  Content,
  OriginDefinition,
  OriginId,
  Session,
  WorldSnapshot,
} from "../../../packages/protocol";

const app = document.querySelector<HTMLElement>("#app")!;
const api = new GameApi();
let content: Content;
let scene: CreekScene;
let selected: OriginDefinition;
let character: CharacterSnapshot | null = null;
let socket: WebSocket | null = null;
let nearby: Nearby | null = null;
let connected = false;
let connecting = false;
let busy = false;
let seq = 0;
let lastNearby = "";
let toastTimer = 0;
let pending: { requestId: string; action: string; targetId?: string } | null =
  null;
const pendingKey = () => "ck.pending." + api.session?.characterId;
let creation: {
  requestId: string;
  name: string;
  originId: OriginId;
  body: string;
} | null = null;
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[c]!,
  );
function readStorage<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T;
  } catch {
    return null;
  }
}
function saveStorage(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    toast("Trình duyệt không cho lưu phiên. Hãy giữ cửa sổ này mở.");
  }
}
function byId<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}

app.innerHTML = `
  <div id="world" aria-label="Thế giới Vụ Mạch"></div>
  <div class="world-wash"></div>
  <header class="masthead" id="masthead">
    <a href="/" class="wordmark" aria-label="Cửu Khê Giới"><span class="seal" aria-hidden="true">溪</span><span>CỬU KHÊ GIỚI<small>VỤ MẠCH</small></span></a>
    <span class="chapter-marker">Thanh Khê Phủ<span class="hairline"></span>Một bát nước đắng</span>
    <button id="help-button" class="quiet-button">Cách chơi <kbd>?</kbd></button>
  </header>
  <section id="loading" class="loading-screen" aria-live="polite"><span class="loading-ripple"></span><p>Đang tìm đường về Thanh Khê…</p><button id="bootstrap-retry" hidden>Thử lại</button></section>
  ${entryMarkup}
  <section id="creator" class="creator" hidden aria-label="Tạo nhân vật">
    <div class="origin-panel">
      <button type="button" class="entry-back" id="create-back">‹ Quay lại</button>
      <h1>Chọn xuất thân</h1>

      <form id="create-form">
        <fieldset id="origin-options" class="origin-options"><legend class="sr-only">Chọn xuất thân</legend></fieldset>
        <div id="origin-detail" class="origin-detail"></div>
        <div class="identity-fields"><label for="character-name">Tên nhân vật</label><input id="character-name" name="name" enterkeyhint="done" autocomplete="off" maxlength="20" placeholder="Tên ngươi là gì?" required minlength="2" aria-describedby="name-help create-error"/><span id="name-help" class="field-help">2–14 ký tự</span>
        <fieldset class="body-options"><legend>Thân thể</legend><label><input type="radio" name="body" value="male" checked/> Nam</label><label><input type="radio" name="body" value="female"/> Nữ</label></fieldset></div>
        <p id="create-error" class="inline-error" role="alert"></p>
        <button type="submit" id="review-button" class="primary-button">Xem nhân vật <span aria-hidden="true">→</span></button>
      </form>
      

    </div>
    <figure class="mountain-model"><canvas id="origin-hero"></canvas></figure>
    <div class="landscape-caption" aria-hidden="true"><span id="preview-location">VỤ SƠN HẠ</span><span class="caption-line"></span></div>
  </section>
  <section id="hud" class="hud" hidden aria-label="Giao diện chơi">
    <div class="character-panel" role="button" tabindex="0" id="profile-button" aria-label="Hồ sơ nhân vật"><canvas class="character-glyph" id="character-glyph" width="128" height="128"></canvas><div><strong id="player-name"></strong><span><span id="player-realm">Phàm nhân</span> <i></i><span id="player-origin"></span></span><div class="health-track" role="img"><i id="player-life"></i><small id="hp-amount"></small></div><div class="health-track energy-track" role="img"><i id="player-mana"></i><small id="mp-amount"></small></div></div><span class="wealth"><i class="coin"></i><span id="copper">0</span> đồng</span></div>
    <button id="transit" title="Trạm truyền tống (T)"><i></i>Truyền tống</button><div id="field-aim" hidden></div><div class="game-tools"><button id="settings" title="Thiết lập (P)" aria-label="Thiết lập"><i class="menu-art menu4"></i></button><button id="guide" title="Hướng dẫn (?)" aria-label="Hướng dẫn"><i class="menu-art menu5"></i></button></div>
    <button id="imperial-post" title="Bảng tin (L)" hidden><b>Cáo thị</b><div></div></button>
    <div class="location-title"><span id="location-name"></span><small id="chapter">Chương mở · Nước Có Vị</small></div>
    <aside class="right-rail">
      <button class="minimap" id="minimap-button" aria-label="Mở bản đồ khu vực"><svg viewBox="0 0 220 140" aria-hidden="true"><image id="minimap-art" href="${landscapes.herbs}" width="220" height="140" preserveAspectRatio="none"/><image id="minimap-east" x="201.667" width="220" height="140" preserveAspectRatio="none"/><circle id="vendor-pin" r="4" fill="#ffce65" stroke="#60260c" stroke-width="1.5"/><circle id="cart-pin" visibility="hidden" r="4" fill="#f4ae53" stroke="#492b20" stroke-width="1.5"/><circle id="search-zone" cx="115" cy="80" r="27" fill="#ddd6af" opacity=".16" stroke="#ded5b1" stroke-width="1" stroke-dasharray="3 3"/><g id="field-pins"></g><circle id="home-pin" r="4" fill="#72fff0" stroke="#28170e"/><circle id="map-player" r="4" fill="#efe4bf" stroke="#17383b" stroke-width="1"/></svg><span id="minimap-label"></span><kbd>Bắc</kbd></button>
      
    </aside>
    <div class="quest-panel" id="quest-panel" aria-live="polite"></div>
    <div class="ambient-note"><span>Vụ Sơn · đầu thu</span><small>Tiếng nước vẫn chảy từ phía núi.</small></div>
    <div class="interaction-wrap"><button id="interact" class="interaction" hidden><kbd>E</kbd><span id="interact-label"></span></button><span id="walk-hint">W A S D để đi · Bấm vào đất để di chuyển</span></div>
    <div class="letters-hud"><button id="hall-door" hidden></button><button id="community-button" title="Truyền âm (H)">${ware(408)}Truyền âm</button><button id="trial-alert" hidden>Đã đủ sức đột phá</button></div>
    <nav class="game-menu" aria-label="Chức năng">
      <button id="trade-button" title="Giao thương (G)">${ware(5)}Chợ</button>
      <button id="bag-button" title="Túi đồ (B)"><i class="menu-art menu0"></i>Túi đồ</button>
      <button id="library-button" title="Thư viện (K)"><i class="menu-art library-art"></i>Thư viện</button>
      <button id="journal-button" title="Sổ tay (J)"><i class="menu-art menu1"></i>Sổ tay</button>
      <button id="tasks-button" title="Nhiệm vụ (Q)"><i class="menu-art menu2"></i>Nhiệm vụ</button>
      <button id="small-map" title="Bản đồ thế giới (M)"><i class="menu-art menu3"></i>Bản đồ</button>
    </nav>
    <div id="touch-stick" class="touch-stick" aria-label="Cần di chuyển"><span></span></div>
  </section>
  <div id="connection-banner" class="connection-banner" hidden role="alert"><span class="loading-ripple small"></span><div><strong>Đang nối lại hành trình</strong><p>Chờ máy chủ xác nhận trạng thái đã lưu.</p></div><button id="reconnect-button">Thử lại</button></div>
  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
  <dialog id="dialogue" class="dialogue-panel" aria-labelledby="speaker-name"><div class="speaker-portrait" aria-hidden="true"><canvas width="310" height="475" id="speaker-animation"></canvas></div><div class="dialogue-content"><span class="section-label" id="speaker-role"></span><h2 id="speaker-name"></h2><p id="speaker-text"></p><div id="dialogue-actions"></div></div><button class="dialog-close" data-close="dialogue" aria-label="Đóng hội thoại"></button></dialog>
  <dialog id="drawer" class="drawer" aria-labelledby="drawer-title"><header><div><span class="section-label" id="drawer-kicker"></span><h2 id="drawer-title"></h2></div><button class="dialog-close" data-close="drawer" aria-label="Đóng bảng"></button></header><div id="drawer-content"></div></dialog>
  <footer class="build-note"><span id="network-status">Đang kết nối</span></footer>`;

const town = new Society(
  api,
  drawer,
  () => character!,
  command,
  () => closeDialog("drawer"),
  () => content,
);
byId("community-button").onclick = () => town.open("chat");
byId("trial-alert").onclick = () => town.open("guide");
byId("drawer").addEventListener("click", (e) => {
  const page = (e.target as HTMLElement).closest<HTMLElement>("[data-town]")
    ?.dataset.town;
  if (page) town.open(page);
});
applyPreferences();
// Keep rapid key presses ordered through the single pending receipt.
let actions = Promise.resolve();
const combat = mountCombat(byId("hud"), (action, index) => {
  if (action === "browse") {
    openBook(index < 4 ? 4 : 5, index);
    return;
  }
  const target =
    action === "drink"
      ? index
        ? "vigor"
        : "blood"
      : action === "cast"
        ? index + ":" + (scene.strikeTarget() ?? "")
        : action === "strike"
          ? scene.strikeTarget()
          : undefined;
  const region = character?.journey.region;
  actions = actions.then(async () => {
    if (
      character?.journey.region === region &&
      !document.querySelector("dialog[open]")
    )
      await command(action, target);
  });
});
function toast(message: string, duration = 5200) {
  const modal = document.querySelector("dialog[open]");
  const element = byId("toast");
  (modal ?? app).append(element);
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    element.hidden = true;
  }, duration);
}
function lockWorld() {
  if (!scene) return;
  scene.locked =
    busy ||
    !connected ||
    character?.encounter.state === "ACTIVE" ||
    document.querySelector("dialog[open]") !== null;
  if (scene.locked) scene.stop();
}
function closeDialog(id: string) {
  (byId(id) as HTMLDialogElement).close();
  lockWorld();
}
document
  .querySelectorAll<HTMLElement>("[data-close]")
  .forEach((button) =>
    button.addEventListener("click", () => closeDialog(button.dataset.close!)),
  );
document
  .querySelectorAll("dialog")
  .forEach((dialog) => dialog.addEventListener("close", lockWorld));
byId("dialogue").addEventListener("close", () => scene.converse(false));
function showDialog(id: string) {
  cue("open");
  (byId(id) as HTMLDialogElement).showModal();
  lockWorld();
}

async function bootstrap() {
  byId("bootstrap-retry").hidden = true;
  try {
    const [bootstrapData, account] = await Promise.all([
      api.bootstrap(),
      api.request<Account>("/v1/account"),
    ]);
    content = bootstrapData;
    selected = content.origins[0];
    const world = await createWorld(byId("world"), content);
    scene = world.scene;
    await scene.ready;
    const prompt = byId("interact").parentElement!;
    scene.onHallDoor = () => byId("hall-door").click();
    scene.onNearby = (current, anchor) => {
      if (anchor) {
        prompt.classList.add("anchored");
        const edge = Math.min(175, innerWidth * 0.36);
        prompt.style.left =
          Math.max(edge, Math.min(innerWidth - edge, anchor.x)) + "px";
        prompt.style.top =
          Math.min(innerHeight - (innerHeight < 500 ? 127 : 168), anchor.y) +
          "px";
      } else if (!current && nearby) {
        prompt.classList.remove("anchored");
        prompt.style.removeProperty("left");
        prompt.style.removeProperty("top");
      }
      nearby = current;
      const door = byId<HTMLButtonElement>("hall-door");
      const hall = scene.frontier.hall;
      const hidden =
        !hall &&
        !(
          current?.action === "post" && character?.journey.region === "thamlang"
        );
      if (door.hidden !== hidden) door.hidden = hidden;
      if (!door.hidden) {
        const label = hall
          ? "Ra phố"
          : "Vào " + scene.frontier.nearestPost(character!).name;
        if (door.textContent !== label) door.textContent = label;
        door.title = label + " (Y)";
        door.disabled = busy || !connected;
      }
      const key = current
        ? `${current.action}:${current.id}:${busy}:${connected}`
        : "none";
      if (lastNearby === key) return;
      lastNearby = key;
      byId("interact").hidden = !current;
      byId("interact").dataset.target = current?.id ?? "";
      if (!current) byId("interact-label").textContent = "";
      if (current)
        byId("interact-label").textContent =
          current.action === "warden" ||
          current.action === "story" ||
          current.action === "decipher" ||
          current.action === "post" ||
          current.action === "shop" ||
          current.action === "engage" ||
          current.action === "courier"
            ? current.name
            : `${current.action === "contact" ? "Trò chuyện với" : current.action === "gather" && selected.lens === "herbs" ? "Hái" : "Quan sát"} ${current.name}`;
      (byId("interact") as HTMLButtonElement).disabled = busy || !connected;
    };
    renderOrigins();
    mountEntry(
      api,
      account,
      content,
      () => selected,
      readStorage,
      (session) => {
        api.session = session;
      },
      () => busy,
    );
    byId("loading").hidden = true;
    creation = readStorage("ck.creation." + (api.account ?? "guest"));
    byId("network-status").textContent = "Thanh Khê đang đợi";
  } catch (error) {
    byId("loading").querySelector("p")!.textContent =
      error instanceof Error ? error.message : "Chưa thể mở hành trình.";
    byId("bootstrap-retry").hidden = false;
  }
}
byId("bootstrap-retry").addEventListener("click", () => void bootstrap());
function renderOrigins() {
  byId("origin-options").innerHTML =
    '<legend class="sr-only">Chọn xuất thân</legend>' +
    content.origins
      .map(
        (origin, index) =>
          `<label class="origin-option ${origin.id === selected.id ? "selected" : ""}"><input type="radio" name="origin" value="${origin.id}" ${origin.id === selected.id ? "checked" : ""}/><span class="origin-index"><canvas width="96" height="96"></canvas></span><span>${esc(origin.title)}<small>${esc(origin.location)}</small></span><span class="origin-check" aria-hidden="true">◆</span></label>`,
      )
      .join("");
  byId("origin-options")
    .querySelectorAll<HTMLInputElement>("input")
    .forEach((input) =>
      input.addEventListener("change", () => {
        selected = content.origins.find((origin) => origin.id === input.value)!;
        document
          .querySelectorAll(".origin-option")
          .forEach((label) =>
            label.classList.toggle(
              "selected",
              label.querySelector("input")?.value === selected.id,
            ),
          );
        updateOrigin();
      }),
    );
  document
    .querySelectorAll("[name=body]")
    .forEach((r) => r.addEventListener("change", updateOrigin));
  updateOrigin();
}
function updateOrigin() {
  const body = document.querySelector<HTMLInputElement>("[name=body]:checked")!
    .value as "male" | "female";
  app.dataset.lens = selected.lens;
  document
    .querySelectorAll<HTMLCanvasElement>(".origin-index canvas")
    .forEach((c, i) => originFace(c, body, content.origins[i].id));
  void showModel(
    byId<HTMLCanvasElement>("origin-hero"),
    body,
    undefined,
    selected.id,
  );
  byId("origin-detail").innerHTML =
    `<p>${esc(selected.description)}</p><span>${esc(selected.advantage)}</span><div class="origin-skill"><i class="painted talent-art talent${talents[selected.lens][3]}"></i><div><strong>${talents[selected.lens][0]}</strong> · ${talents[selected.lens][1]}</div></div><div class="origin-forms" aria-label="Hai công pháp ban đầu">${selected.starters
      .map((id, i) => {
        const art = entries.get(id)!;
        return `<span>${icon(art)}<b>${i + 1}</b> ${art.name}</span>`;
      })
      .join("")}</div>`;
  byId("preview-location").textContent =
    selected.location.toLocaleUpperCase("vi");
  document.documentElement.style.setProperty(
    "--valley",
    "url(" +
      (selected.lens === "herbs" ? valley : landscapes[selected.lens]) +
      ")",
  );
  scene.setOrigin(selected);
}
byId("enter-button").addEventListener("click", async () => {
  if (busy) return;
  const name = (byId("character-name") as HTMLInputElement).value.trim();
  const body = new FormData(byId("create-form") as HTMLFormElement).get(
    "body",
  ) as string;
  if (
    !creation ||
    creation.name !== name ||
    creation.originId !== selected.id ||
    creation.body !== body
  )
    creation = {
      requestId: requestId(),
      name,
      originId: selected.id,
      body,
    };
  saveStorage("ck.creation." + (api.account ?? "guest"), creation);
  busy = true;
  (byId("enter-button") as HTMLButtonElement).disabled = true;
  byId("enter-button").textContent = "Đang nhập thế…";
  byId("create-error").textContent = "";
  try {
    const result = await api.create(
      creation.requestId,
      name,
      selected.id,
      body,
    );
    api.session = { characterId: result.characterId, token: result.token };
    if (!api.account) saveStorage("ck.session", api.session);
    const saves =
      readStorage<(Session & { name: string })[]>("ck.characters") ?? [];
    if (!api.account)
      saveStorage("ck.characters", [
        { ...api.session, name: result.snapshot.name },
        ...saves.filter((s) => s.characterId !== result.characterId),
      ]);
    creation = null;
    saveStorage("ck.creation." + (api.account ?? "guest"), null);
    startGame(result.snapshot);
    await connect();
  } catch (error) {
    byId("preview-error").textContent =
      error instanceof Error ? error.message : "Chưa thể tạo nhân vật.";
  } finally {
    busy = false;
    (byId("enter-button") as HTMLButtonElement).disabled = false;
    byId("enter-button").textContent = "Nhập thế";
    lockWorld();
  }
});
byId("resume-button").addEventListener("click", async () => {
  if (busy) return;
  busy = true;
  (byId("resume-button") as HTMLButtonElement).disabled = true;
  try {
    const snapshot = await api.snapshot();
    if (!api.account) saveStorage("ck.session", api.session);
    startGame(snapshot);
    await connect();
  } catch (error) {
    byId("preview-error").textContent =
      error instanceof Error ? error.message : "Chưa thể tiếp tục.";
  } finally {
    busy = false;
    (byId("resume-button") as HTMLButtonElement).disabled = false;
    lockWorld();
  }
});
function startGame(snapshot: CharacterSnapshot) {
  pending = readStorage(pendingKey());
  selected = content.origins.find((o) => o.id === snapshot.originId)!;
  scene.setOrigin(selected);
  combat.setOrigin(selected.lens);
  byId("minimap-art").setAttribute("href", landscapes[selected.lens]);
  byId("minimap-east").setAttribute("href", east[selected.lens]);
  const { vendor } = content.worlds[selected.lens];
  byId("home-pin").setAttribute(
    "cx",
    String((content.homeGate.x * 220) / 1920),
  );
  byId("home-pin").setAttribute(
    "cy",
    String((content.homeGate.y * 140) / 1280),
  );
  byId("vendor-pin").setAttribute("cx", String((vendor.x * 220) / 1920));
  byId("vendor-pin").setAttribute("cy", String((vendor.y * 140) / 1280));
  document.querySelector(".ambient-note span")!.textContent =
    selected.location + " · đầu thu";
  document.querySelector(".ambient-note small")!.textContent = {
    herbs: "Tiếng nước vẫn chảy từ phía núi.",
    logistics: "Bánh xe còn hằn trên đất ẩm.",
    courtyard: "Gió đưa tiếng trúc qua tường viện.",
    tracks: "Khói bếp quẩn dưới vòm thông.",
  }[selected.lens];
  byId("character-preview").hidden = true;
  delete app.dataset.entry;
  byId("hud").hidden = false;
  byId("masthead").classList.add("in-game");
  app.classList.add("playing");
  applySnapshot(snapshot);
  if (pending)
    toast("Có một hành động chưa xác nhận. Mở sổ tay để thử lại cùng yêu cầu.");
}
function applySnapshot(snapshot: CharacterSnapshot, tick?: number) {
  if (
    character &&
    character.id === snapshot.id &&
    snapshot.version < character.version
  )
    return;
  if (character?.id === snapshot.id) {
    if (
      snapshot.journey.events > character.journey.events &&
      snapshot.journey.notice.includes("Hồi sinh tại")
    )
      cue("defeat");
    else if (snapshot.hp < character.hp) cue(snapshot.hp ? "hurt" : "defeat");
    if (
      character.encounter.state === "ACTIVE" &&
      snapshot.encounter.state === "WON"
    )
      cue("kill");
  }
  const ready = snapshot.practice.layer === 2 && snapshot.trial?.ready;
  const alert = byId("trial-alert");
  alert.hidden = !ready;
  if (ready)
    alert.textContent =
      snapshot.journey.region === "dongphu"
        ? "Đột phá tại bồ đoàn"
        : "Đủ sức đột phá · Về quê";
  character = snapshot;
  scene.setSnapshot(snapshot, tick);
  const outdoors = scene.frontier.region;
  ambience(snapshot, selected.lens);
  app.classList.toggle("outside", !!outdoors);
  byId("chapter").textContent = outdoors
    ? outdoors.peaceful
      ? "Ngoại vực · Cấm PK"
      : "Vùng chung · PvP tự do"
    : snapshot.level >= 6
      ? "Vụ Mạch · Chính tuyến"
      : "Chương mở · Nước Có Vị";
  byId("minimap-art").setAttribute(
    "href",
    scene.frontier.hallMap ??
      (outdoors ? terrain[snapshot.journey.region] : landscapes[selected.lens]),
  );
  if (!outdoors) {
    byId("field-pins").innerHTML = "";
    byId("field-aim").hidden = true;
    delete byId("quest-panel").dataset.regionKey;
  }
  if (!api.account && byId("player-name").textContent !== snapshot.name) {
    const list =
      readStorage<(Session & { name: string })[]>("ck.characters") ?? [];
    saveStorage(
      "ck.characters",
      list.map((row) =>
        row.characterId === snapshot.id ? { ...row, name: snapshot.name } : row,
      ),
    );
  }
  byId("player-realm").textContent =
    "Cấp " + snapshot.level + " · " + rank(snapshot.practice);
  byId("player-realm").title =
    rank(snapshot.practice) + " · " + selected.shortTitle;
  byId("player-name").textContent = snapshot.name;
  paintAvatar(
    byId<HTMLCanvasElement>("character-glyph"),
    snapshot.body,
    snapshot.originId,
    entries.get(snapshot.practice.gear[11]),
  );
  const gear = snapshot.practice.gear;
  const armed = gear.slice(0, 8).some((k) => {
    const kind = weaponKind(entries.get(k));
    return kind === "arrow" || kind === "blade";
  });
  void prepareLook(snapshot.body, gear[11], armed ? "arrow" : undefined);
  combat.render(snapshot);
  byId("player-origin").textContent = selected.shortTitle;
  byId("location-name").textContent =
    scene.frontier.hall?.name ?? outdoors?.name ?? selected.location;
  byId("minimap-label").textContent =
    scene.frontier.hall?.name ?? outdoors?.name ?? selected.location;
  byId("copper").textContent = String(snapshot.copper);
  byId("minimap-button").hidden =
    !snapshot.capabilities.includes("UI_CAP_LOCAL_MAP");
  byId("small-map").hidden = byId("minimap-button").hidden;
  renderQuest();
  updateMap(snapshot.x, snapshot.y);
}
function renderQuest() {
  if (!character || character.journey.region) return;
  const state = character.quest.state,
    count = character.quest.collected.length;
  if (state !== "COMPLETED")
    byId("quest-panel").innerHTML =
      `<span class="section-label">CẤP 1 · CHÍNH TUYẾN</span><h2>Một bát nước đắng</h2><div class="quest-rule"></div>${state === "AVAILABLE" ? `<p>Hỏi chuyện ${esc(selected.contactName)}.</p><small>Đi chếch lên bên trái, về phía ${{ herbs: "nhà phơi thuốc", logistics: "mái hiên đỏ", courtyard: "cổng ngói", tracks: "lều vải" }[selected.lens]}.</small>` : state === "ACTIVE" ? `<p>${esc(selected.objective)}</p><div class="objective-progress"><span>${[0, 1, 2].map((i) => `<i class="${i < count ? "done" : ""}"></i>`).join("")}</span><strong>${count}<em> / 3</em></strong></div><small>Tìm trong vùng đánh dấu trên bản đồ.<br>Quan sát trước khi lấy.</small>` : `<p>Trở về gặp ${esc(selected.contactName)}.</p><small>Người giao việc vẫn đang đợi ở phía tây.</small>`}`;
  const targets = content.worlds[selected.lens].targets;
  const step = character.story;
  if (state === "COMPLETED") {
    byId("quest-panel").innerHTML = step
      ? `<span class="section-label">CẤP ${character.level} · CHÍNH TUYẾN</span><h2>${esc(step.title)}</h2><p>${step.area ? esc(step.area) + " · " : ""}${esc(step.action)}</p><button id="story-go">${step.region ? "Xem đường đi" : "Tới mục tiêu"} →</button>`
      : '<span class="section-label">CẤP 60 · VIỆC ĐÃ XONG</span><h2>Bát nước của ngày về</h2><p>Gặp người giữ trạm để nhận lệnh săn hoặc vận tiêu.</p>';
    byId("story-go")?.addEventListener("click", () =>
      step?.region ? missions() : scene.goToObjective(),
    );
  }
  const zone = byId("search-zone");
  const mx = targets.reduce((sum, p) => sum + p.x, 0) / 3,
    my = targets.reduce((sum, p) => sum + p.y, 0) / 3;
  zone.setAttribute("cx", String((mx * 220) / 1920));
  zone.setAttribute("cy", String((my * 140) / 1280));
  zone.setAttribute(
    "r",
    String(
      (Math.max(...targets.map((p) => Math.hypot(p.x - mx, p.y - my))) * 220) /
        1920 +
        5,
    ),
  );
  const cart = content.worlds[selected.lens].cart;
  byId("cart-pin").setAttribute("cx", String((cart.x * 220) / 1920));
  byId("cart-pin").setAttribute(
    "cy",
    String((cart.y * 140) / content.worlds[selected.lens].height),
  );
  const unlocked = visibleCart(character) && !character.encounter.metCourier;
  byId("cart-pin").setAttribute("visibility", unlocked ? "visible" : "hidden");
  if (unlocked) {
    const waiting = character.encounter.state === "WAITING";
    byId("quest-panel").insertAdjacentHTML(
      "beforeend",
      `<button class="cart-task" id="find-cart"><span>${waiting ? "Xe lương bên cầu" : "Gặp Diệp Ninh"}</span><small>${waiting ? "Một con Nham Thử đang cắn bao lương." : "Người đưa thư đang đợi ở đầu cầu."}</small><b>Đi tới đầu cầu →</b></button>`,
    );
    byId("find-cart").onclick = () => scene.goToCart();
  }
  byId("search-zone").setAttribute(
    "visibility",
    state === "ACTIVE" ? "visible" : "hidden",
  );
}
function updateMap(x: number, y: number) {
  if (character?.journey.region) {
    fieldHud(
      scene,
      character,
      travelPanel,
      missions,
      quickStory,
      () => void command("travel", "thamlang:6"),
    );
    return;
  }
  const offset = Math.min(1760, Math.max(0, x - 960));
  byId("minimap-art").parentElement!.setAttribute(
    "viewBox",
    `${(offset * 220) / 1920} 0 220 140`,
  );
  const location =
    x > 1920 ? content.worlds[selected.lens].vendor.shop : selected.location;
  if (byId("minimap-label").textContent !== location) {
    byId("minimap-label").textContent = location;
    byId("location-name").textContent = location;
  }
  byId<SVGElement & HTMLElement>("map-player").setAttribute(
    "cx",
    String((x / 1920) * 220),
  );
  byId<SVGElement & HTMLElement>("map-player").setAttribute(
    "cy",
    String((y / 1280) * 140),
  );
}

let refreshingWallet = false;
async function refreshSale() {
  if (refreshingWallet) return;
  refreshingWallet = true;
  try {
    const latest = await api.snapshot();
    if (
      character &&
      latest.version >= character.version &&
      (latest.tradeRevision > character.tradeRevision ||
        latest.journey.events > character.journey.events) &&
      !busy
    ) {
      const notice =
        latest.journey.events > character.journey.events
          ? latest.journey.notice
          : "Có người vừa đổi hàng. Đã cập nhật túi đồ.";
      applySnapshot(latest);
      const status = document.querySelector("#drawer[open] #trade-status");
      if (status) market("sell", notice);
      else toast(notice);
    }
  } catch {
    /* The next world snapshot retries the sync. */
  } finally {
    refreshingWallet = false;
  }
}
let connectAttempt = 0;
let bulletin = "";
const notices = noticeBoard(drawer, () => content, command);
async function connect() {
  if (connecting || connected || !api.session) return;
  connecting = true;
  connected = false;
  lockWorld();
  byId("connection-banner").hidden = false;
  byId("network-status").textContent = "Đang nối lại";
  (byId("reconnect-button") as HTMLButtonElement).disabled = true;
  try {
    const snapshot = await api.snapshot();
    applySnapshot(snapshot);
    await scene.afterRender();
    const { ticket } = await api.ticket();
    const ws = new WebSocket(
      `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/world/connect?compact=1&ticket=${encodeURIComponent(ticket)}`,
    );
    socket = ws;
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        ws.close();
        reject(new Error("Máy chủ chưa trả lời. Hãy thử kết nối lại."));
      }, 7000);
      ws.onopen = () => {
        clearTimeout(timeout);
        resolve();
      };
      ws.onerror = () => {
        clearTimeout(timeout);
        reject(new Error("Kết nối thế giới bị gián đoạn."));
      };
    });
    connected = true;
    seq = 0;
    connectAttempt = 0;
    byId("connection-banner").hidden = true;
    byId("network-status").textContent = "Đã kết nối";
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data) as WorldSnapshot;
      if (message.t === "snapshot") {
        if (socket !== ws || !character) return;
        notices.sync(message);
        if (message.bulletin != null && message.bulletin !== bulletin) {
          bulletin = message.bulletin;
          if (bulletin) toast("Cáo thị · " + bulletin);
          const notice = document.getElementById("board-notice");
          if (notice) {
            notice.textContent = bulletin;
            notice.hidden = !bulletin;
          }
        }
        if (
          message.region !== character.journey.region ||
          message.room !== character.journey.room ||
          message.version < character.version
        )
          return;
        town.signal(message.invitations, message.unread);
        if (message.field) {
          if (!message.field.self && message.version !== character.version)
            return;
          const next = message.field.self ?? {
            ...character,
            x: message.x,
            y: message.y,
            hp: message.hp,
            mana: message.mana,
            encounter: message.encounter,
          };
          const field = { ...message.field, self: next };
          const event = next.journey.events > character.journey.events;
          wildlife(field, next);
          scene.frontier.sync(field);
          if (next.version > character.version) {
            if (event) {
              if (next.journey.notice.includes("Hồi sinh tại")) {
                scene.stop();
                closeDialog("drawer");
              }
              toast(next.journey.notice);
            }
            const sale = next.tradeRevision > character.tradeRevision;
            applySnapshot(next, message.serverTick);
            if (sale) {
              const notice = "Đã nhận tiền hoặc hàng ký gửi.";
              if (document.querySelector("#drawer[open] #trade-status"))
                market("sell", notice);
              else toast(notice);
            }
          } else {
            character.x = next.x;
            character.y = next.y;
            character.encounter = next.encounter;
            character.hp = next.hp;
            character.mana = next.mana;
            scene.setPosition(next.x, next.y, message.serverTick);
            combat.render(character);
            fieldHud(
              scene,
              character,
              travelPanel,
              missions,
              quickStory,
              () => void command("travel", "thamlang:6"),
            );
          }
          return;
        }
        const moved = character.x !== message.x || character.y !== message.y;
        scene.setPosition(message.x, message.y, message.serverTick);
        if (character) {
          character.x = message.x;
          character.y = message.y;
          if (
            (message.tradeRevision > character.tradeRevision ||
              message.events > character.journey.events) &&
            !busy
          ) {
            void refreshSale();
          } else if (message.version >= character.version) {
            // A successful strike also grants inventory via its command result.
            // Never replace that full result with a partial world snapshot.
            const assisted =
              character.encounter.state === "ACTIVE" &&
              message.encounter.state === "ASSISTED";
            if (
              (message.version === character.version &&
                message.encounter.state === character.encounter.state) ||
              assisted ||
              (character.encounter.state === "ACTIVE" &&
                message.encounter.state === "ACTIVE")
            ) {
              if (message.hp < character.hp)
                cue(message.hp ? "hurt" : "defeat");
              if (
                message.encounter.state === "ACTIVE" &&
                message.encounter.nextHit <= 14 &&
                character.encounter.nextHit > 14
              )
                cue("beast");
              character.hp = message.hp;
              character.mana = message.mana;
              character.encounter = message.encounter;
              character.version = message.version;
              combat.render(character);
              if (assisted) {
                renderQuest();
                lockWorld();
                toast("Người hộ tống đã đuổi Nham Thử đi. Hãy gặp Diệp Ninh.");
              }
            }
          }
        }
        if (moved) updateMap(message.x, message.y);
      }
    };
    ws.onclose = () => {
      if (socket !== ws) return;
      connected = false;
      scene.stop();
      lockWorld();
      byId("connection-banner").hidden = false;
      byId("network-status").textContent = "Mất kết nối";
      if (connectAttempt++ < 3)
        setTimeout(() => void connect(), 1200 * connectAttempt);
    };
  } catch (error) {
    toast(error instanceof Error ? error.message : "Không thể nối lại.");
    if (connectAttempt++ < 3)
      setTimeout(() => void connect(), 1200 * connectAttempt);
  } finally {
    connecting = false;
    (byId("reconnect-button") as HTMLButtonElement).disabled = false;
    lockWorld();
  }
}
byId("reconnect-button").addEventListener("click", () => void connect());
let lastMove = -Infinity;
function sendMove() {
  if (!connected || socket?.readyState !== WebSocket.OPEN || !scene) return;
  lastMove = performance.now();
  const movement = scene.locked ? { x: 0, y: 0 } : scene.movement();
  socket.send(
    JSON.stringify({
      t: "input.move",
      seq: ++seq,
      dx: movement.x,
      dy: movement.y,
    }),
  );
}
// Coalesce pointer events and keep the heartbeat below the server input limit.
setInterval(() => {
  if (performance.now() - lastMove >= 75) sendMove();
}, 40);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    scene?.stop();
    if (socket?.readyState === WebSocket.OPEN)
      socket.send(
        JSON.stringify({ t: "input.move", seq: ++seq, dx: 0, dy: 0 }),
      );
  } else if (character && !connected) void connect();
});

async function command(action: string, targetId?: string) {
  if (busy || !connected) return;
  if (pending && (pending.action !== action || pending.targetId !== targetId)) {
    toast("Hành động trước chưa xác nhận. Mở sổ tay và chọn “Xác nhận lại”.");
    return;
  }
  pending ??= { requestId: requestId(), action, targetId };
  saveStorage(pendingKey(), pending);
  const casting = [
    "drink",
    "cast",
    "strike",
    "guard",
    "dodge",
    "talent",
  ].includes(action);
  busy = true;
  if (!casting) lockWorld();
  (byId("interact") as HTMLButtonElement).disabled = true;
  try {
    const result = await api.command(
      pending.requestId,
      pending.action,
      pending.targetId,
    );
    pending = null;
    saveStorage(pendingKey(), null);
    if (!casting) closeDialog("dialogue");
    commandSound(action);
    await scene.act(action, targetId);
    applySnapshot(result.snapshot);
    if (action === "engage") byId("toast").hidden = true;
    else if (
      result.message &&
      !(
        action === "decipher" &&
        document.querySelector("#drawer[open] .investigation")
      ) &&
      !(
        action.startsWith("town.") &&
        document.querySelector("#drawer[open] #town")
      ) &&
      !document.querySelector("#drawer[open] #trade-status")
    )
      toast(result.message, action === "travel" ? 1500 : undefined);
    return result.message;
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status >= 400 &&
      error.status < 500
    ) {
      pending = null;
      saveStorage(pendingKey(), null);
    }
    const reason =
      error instanceof Error ? error.message : "Hành động chưa được xác nhận.";
    cue("error");
    if (
      action !== "decipher" ||
      !document.querySelector("#drawer[open] .investigation")
    )
      toast(reason);
    return reason;
  } finally {
    busy = false;
    lastNearby = "";
    scene.onNearby(scene.nearest());
    lockWorld();
  }
}
byId("hall-door").onclick = () => {
  if (!byId("hall-door").hidden && connected && !busy) {
    scene.stop();
    void command(scene.frontier.hall ? "leaveHall" : "enterHall");
  }
};
function interact() {
  if (!nearby || busy || !connected || document.querySelector("dialog[open]"))
    return;
  scene.stop();
  if (
    nearby.action === "post" &&
    character &&
    scene.frontier.region?.peaceful
  ) {
    const index = scene.frontier.posts.indexOf(
      scene.frontier.nearestPost(character),
    );
    if (character.journey.region !== "thamlang" || index >= 4)
      town.open(character.journey.region + ":" + index);
    else if (index === 3) market("shop");
    else openWorkshop(index);
  } else if (nearby.action === "post") travelPanel();
  else if (nearby.action === "warden") town.open("warden");
  else if (nearby.action === "shop") market();
  else if (nearby.action === "story" && character?.story) storyPage();
  else if (nearby.action === "decipher") inspectClue();
  else if (nearby.action === "contact") openContact();
  else if (nearby.action === "courier") openCourier();
  else void command(nearby.action, nearby.id);
}
function openWorkshop(index: number) {
  alchemyShop(
    drawer,
    () => character!,
    command,
    index,
    (destination) => {
      closeDialog("drawer");
      void command("travel", "thamlang:" + destination);
    },
  );
}
function inspectClue() {
  const step = character?.story;
  if (!step?.clue) return;
  investigation(
    drawer,
    step,
    content,
    scene,
    async (answer) => {
      const message = await command("decipher", step.index + ":" + answer);
      const now = character?.story;
      return {
        finding: now?.index === step.index ? now.finding : undefined,
        error: message,
      };
    },
    () => {
      closeDialog("drawer");
      if (character?.story?.index === step.index) scene.goToPost(step.target);
    },
  );
}
function storyPage() {
  if (!character?.story) return;
  const step = character.story;
  drawer(
    step.title,
    "CẤP " + character.level + " · " + (step.area || step.questId.slice(0, 5)),
    `<article class="story-page ${step.region ? "field-page" : ""}"><div class="story-ink field-art scene-${character.level}">${step.region ? `<span>${esc(step.area)} · ${esc(step.station)}</span>` : ""}</div>
      <section><h3>${step.region ? (step.options.length > 1 ? "Ngươi chọn cách nào?" : "Chuyện ở " + esc(step.station)) : esc(step.action)}</h3><p>${esc(step.text)}</p><div class="${step.region ? "field-actions" : ""}">
      ${step.options.map((t, i) => `<button class="primary-button" data-story="${i}">${esc(t)}</button>`).join("")}
      </div><small>${step.index === 0 ? "Hãy mang mẫu về để nhận công." : "Phần công · " + step.reward + " đồng"}</small>${step.next ? `<small class="next-stop">Tiếp theo · ${esc(step.next)}</small>` : ""}</section></article>`,
  );
  if (step.region) illustrate(step, content);
  byId("drawer")
    .querySelectorAll<HTMLButtonElement>("[data-story]")
    .forEach((b) => {
      b.onclick = () => {
        closeDialog("drawer");
        void command("story", step.index + ":" + b.dataset.story);
      };
    });
}
byId("interact").addEventListener("click", interact);
function openCourier() {
  if (!character) return;
  const won = character.encounter.state === "WON";
  const clue =
    won && character.knowledge.some((k) => k.id === "K_VUSALT_OBSERVED");
  byId("speaker-name").textContent = "Diệp Ninh";
  byId("speaker-role").textContent = "Người đưa thư";
  byId("speaker-text").textContent = won
    ? "Lạ thật. Loài này ở sườn đá, sao xuống tận đây?"
    : "Người hộ tống vừa đuổi nó đi. Ngồi nghỉ một chút đi, để ta thu dọn thư từ.";
  const choices = byId("dialogue-actions");
  choices.innerHTML = `<button id="finish-cart" class="primary-button">${clue ? "Lông nó cũng có bụi bạc." : won ? "Ta cũng thấy lạ." : "Đa tạ."}</button>`;
  const finish = byId("finish-cart");
  finish.onclick = () => {
    if (!clue) {
      void command("courier");
      return;
    }
    byId("speaker-text").textContent =
      "Ngươi nhìn kỹ hơn người của Ty Tuần Khê đấy. Để ta lấy một tờ giấy gói lại.";
    finish.textContent = "Ghi vào sổ tay";
    finish.onclick = () => void command("courier");
  };
  scene.converse(
    true,
    byId<HTMLCanvasElement>("speaker-animation").getContext("2d")!,
    true,
  );
  showDialog("dialogue");
}
function openContact() {
  if (!character) return;
  byId("speaker-name").textContent = selected.contactName;
  byId("speaker-role").textContent = selected.contactRole;
  const state = character.quest.state;
  byId("speaker-text").textContent =
    state === "AVAILABLE"
      ? selected.opening
      : state === "COMPLETED"
        ? selected.completion
        : state === "READY_TO_COMPLETE"
          ? "Ngươi đã trở lại. Kể ta nghe những gì đã thấy."
          : `Cứ đi xem cho kỹ. ${selected.objective}. Ta ở đây đợi.`;
  byId("dialogue-actions").innerHTML =
    state === "AVAILABLE"
      ? '<button class="primary-button" id="accept-quest">Để ta đi xem</button>'
      : state === "READY_TO_COMPLETE"
        ? '<button class="primary-button" id="claim-quest">Giao việc · Nhận phần công</button>'
        : '<button class="secondary-button" id="leave-contact">Ta sẽ nhớ</button>';
  byId("accept-quest")?.addEventListener("click", () => void command("accept"));
  byId("claim-quest")?.addEventListener("click", () => void command("claim"));
  byId("leave-contact")?.addEventListener("click", () =>
    closeDialog("dialogue"),
  );
  scene.converse(
    true,
    byId<HTMLCanvasElement>("speaker-animation").getContext("2d")!,
  );
  showDialog("dialogue");
}
function drawer(title: string, kicker: string, html: string) {
  byId("drawer-title").textContent = title;
  byId("drawer-kicker").textContent = kicker;
  byId("drawer-content").innerHTML = html;
  if (byId("drawer").classList.contains("gallery")) byId("toast").hidden = true;
  byId("drawer").classList.remove(
    "atlas",
    "trading",
    "routes",
    "gallery",
    "society",
  );
  if (!byId<HTMLDialogElement>("drawer").open) showDialog("drawer");
  byId("drawer").scrollTop = 0;
}
function market(tab: "shop" | "market" | "sell" = "shop", notice = "") {
  if (!character || character.encounter.state === "ACTIVE") return;
  tradeBoard(
    drawer,
    api,
    content,
    selected,
    () => character!,
    command,
    () => {
      byId("drawer").addEventListener("close", () => scene.goToShop(), {
        once: true,
      });
      closeDialog("drawer");
    },
    (page) => openBook(page, undefined, () => market("shop")),
    () => {
      closeDialog("drawer");
      void command("travel", "thamlang:3");
    },
  )(tab, notice);
}
byId("trade-button").onclick = () => market();
function inventory() {
  if (!character) return;
  const labels: Record<string, [string, string]> = {
    sample_rock_rat: [
      "Lông Nham Thử",
      "Vài hạt trắng còn bám ở ngọn lông. Nhặt được bên xe lương.",
    ],
    herb_qingye: ["Thanh Diệp", "Lá xanh đã chọn, chờ giao cho đại phu."],
    item_bandage_plain: ["Băng vải", "Một cuộn vải sạch để giữ bên người."],
  };
  for (const [id, good] of Object.entries(content.goods))
    labels[id] = [good.name, good.description];
  const items = Object.entries(character.inventory);
  drawer(
    "Túi hành trang",
    "NHỮNG THỨ MANG THEO",
    `<div class="inventory-summary"><span>Vật dụng <strong>${items.length}</strong></span><span><span class="coin"></span> ${character.copper} đồng</span></div>${items.length ? `<div class="inventory-list">${items.map(([id, qty]) => `<div class="inventory-item">${content.goods[id] ? ware(content.goods[id].icon) : `<div class="item-picture painted ${id === "herb_qingye" ? "icon0" : id === "sample_rock_rat" ? "icon4" : "icon1"}" aria-hidden="true"></div>`}<div><h3>${esc(labels[id]?.[0] ?? "Vật dụng")}</h3><p>${esc(labels[id]?.[1] ?? "")}</p></div><strong>×${qty}</strong></div>`).join("")}</div>` : '<div class="empty-state"><span class="bag-symbol large"></span><h3>Túi vẫn còn nhẹ</h3><p>Vài thứ cần thiết sẽ theo ngươi<br>trên đường rời núi.</p></div>'}<p class="drawer-note">Một người phàm khởi hành với những thứ rất nhỏ.</p>`,
  );
}
function journal() {
  if (!character) return;
  const knowledge = character.knowledge;
  drawer(
    "Sổ tay hành trình",
    "ĐIỀU ĐÃ THẤY, VIỆC ĐÃ LÀM",
    `<section class="journal-section"><span class="section-label">${character.level >= 6 ? "VỤ MẠCH · CẤP " + character.level : "MỘT BÁT NƯỚC ĐẮNG"}</span><h3>${character.quest.state === "COMPLETED" ? (character.story?.title ?? "Bát nước của ngày về") : esc(selected.objective)}</h3><p>${character.quest.state === "AVAILABLE" ? `Chưa nhận việc. Hãy hỏi ${esc(selected.contactName)}.` : character.quest.state === "COMPLETED" ? (character.story ? esc([character.story.area, character.story.station, character.story.clue?.name ?? character.story.action].filter(Boolean).join(" · ")) : "Đã hoàn tất chính tuyến cấp 60.") : `${character.quest.collected.length}/3 điểm đã kiểm tra.`}</p></section>${
      character.capabilities.includes("UI_CAP_EVIDENCE")
        ? `<section class="journal-section"><span class="section-label">QUAN SÁT CÁ NHÂN</span>${[
            ...knowledge,
          ]
            .reverse()
            .map(
              (k) =>
                `<article class="knowledge-entry"><span class="knowledge-level">${k.id.startsWith("K_FORGE_") ? "Di cảo người giữ lò" : "Đã quan sát · Chưa xác minh"}</span><h3>${esc(k.title)}</h3><p>${esc(k.detail)}</p><small>Nguồn: ${esc(k.source)}</small></article>`,
            )
            .join("")}</section>`
        : '<section class="journal-section"><p class="muted">Chưa có dấu vết được ghi nhận.<br>Quan sát những điều khác thường bên đường.</p></section>'
    }${character.unlocks.includes("herbal_notebook") ? '<section class="journal-section"><span class="section-label">SỔ THẢO DƯỢC ĐÃ MỞ</span><i class="painted icon2 notebook-art"></i><h3>Thanh Diệp</h3><p>Biết hình dạng. Lá gân xanh được dùng làm thuốc; biến thể gân bạc cần để riêng.</p></section>' : ""}<section class="journal-section"><i class="painted talent-art talent${talents[selected.lens][3]} notebook-art"></i><span class="section-label">SỞ TRƯỜNG · HỒI 6 GIÂY</span><h3>${talents[selected.lens][0]}</h3><p>${talents[selected.lens][2]}</p></section><section class="journal-section"><span class="section-label">XUẤT THÂN VÀ QUAN HỆ</span><h3>${esc(selected.title)}</h3><p>${esc(selected.location)}</p><small>${character.sectName ? "Tông môn · " + esc(character.sectName) : "Chưa gia nhập tông môn."}</small></section>${pending ? '<button id="retry-command" class="primary-button">Xác nhận lại hành động đang chờ</button>' : ""}`,
  );
  byId("retry-command")?.addEventListener("click", () => {
    const retry = pending;
    closeDialog("drawer");
    if (retry) void command(retry.action, retry.targetId);
  });
}
function travelPanel() {
  if (
    !character ||
    busy ||
    !connected ||
    character.encounter.state === "ACTIVE"
  )
    return;
  routeBook(
    drawer,
    content,
    scene,
    character,
    (go) => {
      byId("drawer").addEventListener("close", go, { once: true });
      closeDialog("drawer");
    },
    (action, id) => {
      closeDialog("drawer");
      void command(action, id);
    },
  );
}
byId("transit").onclick = travelPanel;
function map(local = false) {
  if (character?.journey.region) return travelPanel();
  if (character?.capabilities.includes("UI_CAP_LOCAL_MAP"))
    atlas(
      drawer,
      character,
      selected,
      content.worlds[selected.lens],
      local,
      () => {
        closeDialog("drawer");
        void command("travel", "thamlang:0");
      },
    );
}
function missions() {
  followStory(false);
}
function quickStory() {
  followStory(true);
}
function followStory(quick: boolean) {
  if (!character) return;
  const s = character,
    step = s.story,
    current = s.journey.region;
  if (!step?.region && current && (step || s.quest.state !== "COMPLETED"))
    return travelPanel();
  const local = step?.region === current;
  const post = scene.frontier.nearestPost(s);
  const near = distance(s, post) <= 98;
  let title = "Đi tới mục tiêu",
    go = () => scene.goToObjective();
  if (step?.region) {
    if (!local) {
      if (s.journey.job) {
        title = "Hoàn tất hoặc bỏ lệnh trạm trước";
        go = travelPanel;
      } else if (
        near ||
        scene.frontier.region?.peaceful ||
        step.region === "thamlang"
      ) {
        title = "Truyền tống tới " + step.station;
        go = () => void command("travel", step.region + ":" + step.post);
      } else {
        title = "Đi tới trạm để chuyển vùng";
        go = () => scene.goToPost(post);
      }
    } else if (step.count >= step.need) {
      if (distance(s, step.target) <= 98) {
        title = "Giao nhiệm vụ · " + step.station;
        go = storyPage;
      } else title = "Đi đến " + step.station;
    } else if (step.task === "hunt" || step.task === "elite") {
      const mob = scene.frontier.field?.mobs
        .filter((m) => m.id !== "boss" && (step.task !== "elite" || m.kind > 0))
        .sort((a, b) => distance(a, s) - distance(b, s))[0];
      title = mob ? "Theo dấu yêu thú" : "Chờ yêu thú xuất hiện";
      go = () => {
        if (mob) scene.goToTarget(mob.id);
      };
    } else if (step.task === "brew") {
      const district = nextWorkshop(s);
      const name = content.regions.thamlang.posts[district].name;
      if (near && scene.frontier.posts.indexOf(post) === district) {
        title = "Mở " + name;
        go = () => openWorkshop(district);
      } else {
        title = "Đến " + name;
        go = () => void command("travel", "thamlang:" + district);
      }
    } else if (step.task === "escort") {
      const j = s.journey;
      if (j.job === "escort") {
        const dest = content.regions[current].posts[j.destination];
        if (distance(s, dest) <= 98) {
          title = "Giao bảo vật tại " + dest.name;
          go = () => void command("deliver", "");
        } else {
          title = "Theo đường tiêu tới " + dest.name;
          go = () => scene.goToPost(dest);
        }
      } else if (near || j.job) {
        title = j.job ? "Hoàn tất hoặc bỏ lệnh đang giữ" : "Nhận lệnh vận tiêu";
        go = j.job ? travelPanel : () => void command("contract", "escort");
      } else {
        title = "Tới trạm nhận lệnh vận tiêu";
        go = () => scene.goToPost(post);
      }
    } else title = "Đi tới " + step.station + " để luyện chiêu";
  }
  if (step?.region) {
    // A quick tap can walk or open a page. Require a labelled tap before
    // entering a PvP area, taking a contract or delivering anything.
    let other: { label: string; run: () => void } | undefined;
    if (local && step.clue) {
      const close = distance(step.clue.point, s) <= 98;
      if (step.task === "hunt") other = { label: title, run: go };
      title = close ? "Xem dấu vết" : "Tới " + step.clue.name;
      go = close ? inspectClue : () => scene.goToClue();
    }
    if (
      quick &&
      local &&
      (step.count >= step.need ||
        step.clue ||
        step.task === "hunt" ||
        step.task === "elite")
    ) {
      go();
      return;
    }
    if (
      local &&
      near &&
      !other &&
      !s.journey.job &&
      distance(s, step.target) > 850 &&
      (step.clue || step.count >= step.need)
    ) {
      other = {
        label: "Truyền tống tới " + step.station,
        run: () => void command("travel", step.region + ":" + step.post),
      };
    }
    const perform = (fn: () => void) => () => {
      closeDialog("drawer");
      fn();
    };
    fieldTasks(
      drawer,
      step,
      content,
      title,
      perform(go),
      other ? { label: other.label, run: perform(other.run) } : undefined,
    );
    return;
  }
  tasks(
    drawer,
    character,
    selected,
    (cart) => {
      byId("drawer").addEventListener(
        "close",
        () => (cart ? scene.goToCart() : go()),
        { once: true },
      );
      closeDialog("drawer");
    },
    title,
  );
}
function openBook(tab: number, slot?: number, returnToShop?: () => void) {
  if (character)
    profile(
      drawer,
      () => character!,
      selected,
      command,
      content.bonuses,
      tab,
      slot,
      returnToShop,
    );
}
function showProfile() {
  openBook(0);
}
function help() {
  if (document.documentElement.classList.contains("touch-game")) {
    drawer(
      "Điều khiển cảm ứng",
      "CÁCH CHƠI",
      `<section class="task-page">
    <h3>Đi lại và nhận việc</h3><p>Kéo cần bên trái hoặc chạm đất để đi. Chạm Nhiệm vụ rồi chọn Đi tới mục tiêu. Chạm mũi tên bên Truyền âm để thu gọn hoặc mở lại bảng theo dõi. Khi đã đến gần, chạm nút bên người hoặc vật để tương tác.</p>
    <h3>Chiến đấu</h3><p>Chạm mục tiêu trên bản đồ. Bên phải có đòn đánh lớn, sở trường, Né và Đỡ. Bốn ô tròn là công pháp. Bên dưới là ba bảo vật và vũ khí. Chạm ô trống để chọn chiêu. Hai bình cạnh cần di chuyển hồi máu và nội năng.</p>
    <h3>Hành trang</h3><p>Chạm chân dung để xem chỉ số, đổi trang bị hoặc cưỡi thú. Nút bốn ô ở góc trên mở túi đồ, thư viện, chợ và thiết lập. Nút bản đồ và trạm cho phép đổi vùng.</p><a class="leave-world" href="/">Về màn đầu</a></section>`,
    );
    return;
  }
  drawer(
    "Một bước đầu tiên",
    "CÁCH CHƠI",
    `<p id="board-notice" ${bulletin ? "" : "hidden"}>${esc(bulletin)}</p><div class="help-list"><p><kbd>H</kbd><span>Truyền âm, kết bạn và xem tông môn. Chọn Tham Lang Thành để đến các quầy. Khi đủ điều kiện đột phá ở Hậu kỳ, về quê gặp Tùng chân nhân.</span></p><p><kbd>C / K</kbd><span>C mở hồ sơ. K xem thư viện và thú cưỡi. N gắn trang bị, học chiêu hoặc lên thú. Dùng 1–4 cho công pháp, 5–7 cho bảo vật, 8 cho vũ khí.</span></p><p><kbd>R / V</kbd><span>R dùng Bình Tinh Huyết. V dùng Bình Tinh Lực. Mở M đến Tham Lang Thành, nhấn E ở Dược Viên lấy nguyên liệu rồi tới Đan Các luyện bình. Thành cấm PK.</span></p><p><kbd>Y</kbd><span>Ở Tham Lang Thành, đến gần chủ quầy và chọn Vào để thăm nội thất. Nhấn Y lần nữa hoặc chọn Ra phố để rời nhà.</span></p><p><kbd>Liên chiêu</kbd><span>Dùng Mưa Đá Cuội khắc ấn rồi Đồ Bến Cũ phá ấn trong 4 giây. Ai đánh trước sẽ dùng mất dấu ấn. Tìm “khắc ấn” trong đồ giám để xem các chiêu phối hợp.</span></p><p><kbd>T</kbd><span>Đi tới trạm truyền tống. Nhấn E cạnh người giữ trạm để chọn bến hoặc nhận lệnh săn, vận tiêu, cướp tiêu.</span></p><p><kbd>PvP</kbd><span>Ở năm vùng săn, bấm vào người hoặc quái để tới tầm chiêu xa nhất. Bấm lại để áp sát. Chiêu diện rộng có thể trúng cả người đi ngang. Mở M để dò đường. Đòn kết liễu đại yêu nhận trọn vật phẩm.</span></p><p><kbd>W A S D</kbd><span>Di chuyển. Có thể dùng phím mũi tên.</span></p><p><kbd>Chuột</kbd><span>Bấm vào đất để tìm đường đi.</span></p><p><kbd>E</kbd><span>Tương tác khi đứng gần người hoặc vật.</span></p><p><kbd>Z / X</kbd><span>Đánh thường / sở trường xuất thân.</span></p><p><kbd>Space / F</kbd><span>Né / đỡ bằng bàn phím. Khi gặp Nham Thử, dùng chiêu hoặc Z để đánh và X để dùng sở trường.</span></p><p><kbd>G</kbd><span>Đến Lang Đài gặp Tống An để mua y phục, thú cưỡi và hàng hóa. Quầy ở quê thu mua đặc sản. Chợ người chơi nhận ký gửi.</span></p><p><kbd>L</kbd><span>Mở bảng tin để đọc cáo thị và nhận quà sự kiện.</span></p><p><kbd>B</kbd><span>Mở túi hành trang.</span></p><p><kbd>J</kbd><span>Xem sổ tay và những điều đã quan sát.</span></p><p><kbd>M</kbd><span>Bản đồ thế giới và khu vực.</span></p><p><kbd>Q</kbd><span>Nhiệm vụ và tự đi đến mục tiêu.</span></p><p><kbd>P / C</kbd><span>Thiết lập / Hồ sơ nhân vật.</span></p><p>Chạm biểu tượng kỹ năng để tung chiêu bất cứ lúc nào khi khám phá. Người đi đường ở quê nhà không chịu sát thương.</p></div><p class="drawer-note">Trên màn hình cảm ứng, dùng cần di chuyển bên trái và nút tương tác bên phải. Hành trình được lưu sau mỗi việc đã xác nhận.</p>${character ? '<a class="leave-world" href="/">Về màn đầu</a>' : ""}`,
  );
}
byId("small-map").onclick = () => map();
byId("settings").onclick = () => settings(drawer, scene);
byId("guide").onclick = help;
byId("tasks-button").onclick = missions;
byId("library-button").onclick = () => openBook(4);
byId("profile-button").onclick = showProfile;
byId("profile-button").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    e.stopPropagation();
    showProfile();
  }
};
byId("bag-button").addEventListener("click", inventory);
byId("journal-button").addEventListener("click", journal);
byId("minimap-button").onclick = () => map(true);
byId("help-button").addEventListener("click", help);
document.addEventListener("keydown", (event) => {
  if (
    (event.target as HTMLElement).matches("input,textarea,select") ||
    event.repeat
  )
    return;
  if (!character) {
    if (event.key === "?" && !document.querySelector("dialog[open]")) help();
    return;
  }
  if (document.querySelector("dialog[open]")) return;
  const key = event.key.toLowerCase();
  if (event.altKey || event.metaKey || event.ctrlKey) return;
  if (character.encounter.state === "ACTIVE") {
    event.preventDefault();
    if (key === "j" && pending) journal();
    else combat.key(key);
    return;
  }
  if (
    [
      "e",
      "b",
      "j",
      "m",
      "?",
      "arrowup",
      "arrowdown",
      "arrowleft",
      "arrowright",
      " ",
    ].includes(key)
  )
    event.preventDefault();
  if (combat.key(key)) {
    event.preventDefault();
    return;
  }
  if (key === "y") byId("hall-door").click();
  else if (key === "t") travelPanel();
  else if (key === "h") town.open("chat");
  else if (key === "l") notices.board();
  else if (key === "g") market();
  else if (key === "q") missions();
  else if (key === "k") openBook(4);
  else if (key === "c") showProfile();
  else if (key === "n") openBook(8);
  else if (key === "p") settings(drawer, scene);
  else if (key === "e") interact();
  else if (key === "b") inventory();
  else if (key === "j") journal();
  else if (key === "m") map();
  else if (key === "?") help();
});
const stick = byId("touch-stick");
let stickPointer: number | null = null;
let stickBounds: DOMRect;
let stickFrame = 0;
function flushStick() {
  if (stickFrame) return;
  stickFrame = requestAnimationFrame(() => {
    stickFrame = 0;
    if (performance.now() - lastMove >= 42) sendMove();
    else flushStick();
  });
}
function moveStick(event: PointerEvent) {
  if (event.pointerId !== stickPointer) return;
  const rect = stickBounds;
  const radius = rect.width * 0.32;
  let x = (event.clientX - rect.left - rect.width / 2) / radius,
    y = (event.clientY - rect.top - rect.height / 2) / radius;
  if (Math.hypot(x, y) < 0.15) x = y = 0;
  const len = Math.max(1, Math.hypot(x, y));
  x /= len;
  y /= len;
  scene.setTouch(x, y);
  flushStick();
  stick.firstElementChild!.setAttribute(
    "style",
    `transform:translate(${x * radius * 0.82}px,${y * radius * 0.82}px)`,
  );
}
stick.addEventListener("pointerdown", (event) => {
  if (stickPointer !== null || scene?.locked) return;
  stickBounds = stick.getBoundingClientRect();
  stickPointer = event.pointerId;
  stick.setPointerCapture(event.pointerId);
  moveStick(event);
});
stick.addEventListener("pointermove", moveStick);
function releaseStick() {
  if (stickPointer !== null) flushStick();
  stickPointer = null;
  scene?.setTouch(0, 0);
  stick.firstElementChild!.removeAttribute("style");
}
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  stick.addEventListener(type, (event) => {
    if ((event as PointerEvent).pointerId === stickPointer) releaseStick();
  });
mountMobile(
  () => {
    releaseStick();
    scene?.stop();
  },
  lockWorld,
  (key) => combat.key(key),
);
void bootstrap();
