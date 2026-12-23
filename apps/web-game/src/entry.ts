import type {
  CharacterSnapshot,
  Content,
  OriginDefinition,
  Session,
} from "../../../packages/protocol";
import { prepareHero, prepareLook } from "./actors/paint";
import { GameApi } from "./api";
import { entries, rank } from "./collection";
import { showModel, originCloth } from "./wardrobe";

export const entryMarkup = `
<section id="welcome" class="gate-page" hidden aria-label="Trang đầu">
  <div class="game-title">
    <h1>Cửu Khê Giới</h1>
    <p>VỤ MẠCH</p>
    <div class="gate-box">
      <form id="account-form" hidden>
        <div class="gate-modes"><button type="button" id="login-mode" aria-pressed="true">Đăng nhập</button><button type="button" id="register-mode" aria-pressed="false">Đăng ký</button></div>
        <input aria-label="Tài khoản" name="username" autocapitalize="none" spellcheck="false" enterkeyhint="next" placeholder="Tài khoản" autocomplete="username" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_]{3,24}" title="3–24 chữ cái không dấu, số hoặc _">
        <input aria-label="Mật khẩu" name="password" type="password" placeholder="Mật khẩu" required minlength="8" maxlength="128" autocomplete="current-password">
        <input aria-label="Nhập lại mật khẩu" name="repeat" type="password" placeholder="Nhập lại mật khẩu" autocomplete="new-password" disabled hidden>
        <button id="account-submit" class="lacquer">Đăng nhập</button>
      </form>
      <div id="signed-in" hidden><strong></strong><button id="logout">Đăng xuất</button></div>
      <div id="auth-error" role="alert"></div>
      <button id="open-game" hidden>Chơi khách</button>
    </div>
  </div>
</section>
<section id="roster" class="gate-page" hidden aria-label="Chọn nhân vật">
  <div class="entry-copy">
    <button class="entry-back" id="roster-back">‹ Trang đầu</button>
    <h1>Chọn nhân vật</h1>
    <div id="saved-characters"></div>
    <p id="roster-status" role="status"></p>
    <button class="gate-button" id="new-character">Tạo nhân vật</button>
  </div>
</section>
<section id="character-preview" class="gate-page" hidden aria-label="Xem nhân vật">
  <figure class="mountain-model"><canvas id="full-body"></canvas></figure>
  <div class="entry-copy">
    <button class="entry-back" id="preview-back">‹ Quay lại</button>
    <p id="preview-realm"></p>
    <h1 id="preview-name"></h1>
    <p id="preview-origin"></p>
    <dl>
      <dt>Địa điểm</dt><dd id="preview-area"></dd>
      <dt>Sinh lực</dt><dd id="preview-life"></dd>
      <dt>Nội năng</dt><dd id="preview-mana"></dd>
      <dt>Y phục</dt><dd id="preview-outfit"></dd>
    </dl>
    <p id="preview-error" role="alert"></p>
    <button id="enter-button" class="gate-button">Nhập thế</button>
    <button id="resume-button" class="gate-button">Tiếp tục</button>
  </div>
</section>`;

type Page = "welcome" | "roster" | "creator" | "character-preview";
type Save = Session & { name: string };
const el = (id: string) => document.getElementById(id)!;
export type Account = { name: string | null; characters: Save[] };
export function mountEntry(
  api: GameApi,
  initial: Account,
  content: Content,
  origin: () => OriginDefinition,
  read: <T>(key: string) => T | null,
  choose: (s: Session) => void,
  busy: () => boolean,
) {
  const recent = initial.name ? null : read<Session>("ck.session");
  let saves = initial.name
    ? initial.characters
    : (read<Save[]>("ck.characters") ?? []);
  if (recent && !saves.some((s) => s.characterId === recent.characterId))
    saves.unshift({ ...recent, name: "Hành trình đã lưu" });
  const form = el("create-form") as HTMLFormElement;
  const backTarget = () => (saves.length ? "roster" : "welcome");
  let attempt = 0;
  function show(page: Page) {
    ++attempt;
    for (const key of ["welcome", "roster", "creator", "character-preview"]) {
      el(key).hidden = key !== page;
    }
    el("app").dataset.entry = page;
    el(page).scrollTop = 0;
    if (page === "creator") el("app").dataset.lens = origin().lens;
    el("roster-status").textContent = "";
    el("preview-error").textContent = "";
  }
  function preview(
    name: string,
    body: CharacterSnapshot["body"],
    o: OriginDefinition,
    s?: CharacterSnapshot,
  ) {
    const robe = entries.get(s?.practice.gear[11] ?? "");
    el("preview-back").textContent = s ? "‹ Chọn nhân vật" : "‹ Chỉnh sửa";
    el("preview-back").onclick = () => {
      if (!busy()) show(s ? "roster" : "creator");
    };
    el("preview-name").textContent = name;
    el("preview-realm").textContent =
      "Cấp " +
      (s?.level ?? 1) +
      " · " +
      rank(s?.practice ?? { realm: 0, layer: 0 });
    el("preview-origin").textContent =
      o.title + " · " + (body === "male" ? "Nam" : "Nữ");
    el("preview-area").textContent =
      content.regions[s?.journey.region ?? ""]?.name ?? o.location;
    el("preview-life").textContent = (s?.hp ?? 200) + " / " + (s?.maxHp ?? 200);
    el("preview-mana").textContent =
      (s?.mana ?? 200) + " / " + (s?.maxMana ?? 200);
    el("preview-outfit").textContent = robe?.name ?? originCloth(o.id);
    el("enter-button").hidden = !!s;
    el("resume-button").hidden = !s;
    show("character-preview");
    el("app").dataset.lens = o.lens;
    void prepareHero(o.id, body);
    void prepareLook(body, robe?.id);
    showModel(el("full-body") as HTMLCanvasElement, body, robe, o.id);
  }
  el("open-game").onclick = () => show(saves.length ? "roster" : "creator");
  el("new-character").onclick = () => show("creator");
  el("roster-back").onclick = () => show("welcome");
  el("create-back").onclick = () => show(backTarget());
  const list = el("saved-characters");
  const account = el("account-form") as HTMLFormElement;
  const err = el("auth-error");
  const submit = el("account-submit") as HTMLButtonElement;
  const password = account.elements.namedItem("password") as HTMLInputElement;
  const repeat = account.elements.namedItem("repeat") as HTMLInputElement;
  const mode = (register: boolean) => {
    err.textContent = "";
    el("login-mode").setAttribute("aria-pressed", String(!register));
    el("register-mode").setAttribute("aria-pressed", String(register));
    repeat.disabled = repeat.hidden = !register;
    repeat.required = register;
    password.autocomplete = register ? "new-password" : "current-password";
    password.placeholder = register ? "Mật khẩu (từ 8 ký tự)" : "Mật khẩu";
    submit.textContent = register ? "Tạo tài khoản" : "Đăng nhập";
  };
  el("login-mode").onclick = () => mode(false);
  el("register-mode").onclick = () => mode(true);
  el("logout").onclick = async () => {
    try {
      await api.request("/v1/account/logout", {});
      location.reload();
    } catch {
      err.textContent = "Chưa đăng xuất được.";
    }
  };
  account.onsubmit = async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    const register = !repeat.disabled;
    if (register && repeat.value !== password.value) {
      err.textContent = "Mật khẩu nhập lại chưa khớp.";
      return;
    }
    err.textContent = "";
    submit.disabled = true;
    el("open-game").hidden = true;
    try {
      const result = await api.request<Account>(
        "/v1/account/" + (register ? "register" : "login"),
        {
          name: new FormData(account).get("username"),
          password: password.value,
        },
      );
      account.reset();
      saves = result.characters;
      refresh(result);
      el("open-game").click();
    } catch (error) {
      err.textContent =
        error instanceof Error ? error.message : "Chưa đăng nhập được.";
    } finally {
      submit.disabled = false;
      el("open-game").hidden = false;
    }
  };
  function refresh(data: Account) {
    api.account = data.name;
    account.hidden = !!data.name;
    el("signed-in").hidden = !data.name;
    el("signed-in").querySelector("strong")!.textContent = data.name;
    el("open-game").hidden = false;
    el("open-game").textContent = data.name
      ? "Vào game"
      : saves.length
        ? "Chơi khách · " + saves.length + " nhân vật"
        : "Chơi khách";
    list.replaceChildren();
    for (const save of saves) {
      const b = document.createElement("button");
      const active = save.characterId === recent?.characterId;
      b.textContent = save.name;
      const hint = document.createElement("small");
      hint.textContent = active ? "Gần đây　›" : "Xem　›";
      b.append(hint);
      if (active) list.prepend(b);
      else list.append(b);
      b.onclick = async () => {
        const request = ++attempt;
        const reader = new GameApi();
        reader.session = { characterId: save.characterId, token: save.token };
        el("roster-status").textContent = "Đang xem hồ sơ…";
        try {
          const s = await reader.snapshot();
          if (request !== attempt) return;
          choose(reader.session);
          preview(
            s.name,
            s.body,
            content.origins.find((o) => o.id === s.originId)!,
            s,
          );
        } catch {
          if (request === attempt)
            el("roster-status").textContent =
              "Chưa mở được nhân vật. Thử lại hoặc chọn người khác.";
        }
      };
    }
  }
  refresh(initial);
  form.onsubmit = (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name")).trim().normalize("NFC");
    if (!/^[\p{L}\p{M}\p{N} '_-]{2,14}$/u.test(name) || !/\p{L}/u.test(name)) {
      el("create-error").textContent =
        "Tên cần 2–14 ký tự và có ít nhất một chữ cái.";
      return;
    }
    el("create-error").textContent = "";
    preview(name, data.get("body") === "female" ? "female" : "male", origin());
  };
  document.addEventListener("keydown", (event) => {
    if (
      event.key !== "Escape" ||
      busy() ||
      document.querySelector("dialog[open]")
    )
      return;
    const page = el("app").dataset.entry;
    if (page === "character-preview") el("preview-back").click();
    else if (page === "roster") show("welcome");
    else if (page === "creator") show(backTarget());
  });
  show("welcome");
}
