import { bindPicker, picker, illustrate } from "./reactions";
import { originFace } from "./wardrobe";
import type {
  CharacterSnapshot,
  Content,
  OriginId,
} from "../../../packages/protocol";
import type { GameApi } from "./api";
import type { OpenPanel } from "./panels";
import { materials, recipes } from "../../../content/craft.json";
import { requestId } from "./api";
import { entries, catalog, realms, icon } from "./collection";
import { ware } from "./market";
import "./society.css";
import { cityTiles } from "./frontier";

type Board = {
  now: number;
  day: number;
  own: {
    sectId: string;
    friends: string[];
    requests: string[];
    merit: number;
    duties: Record<string, number>;
    bounty: string;
    bountyWon: boolean;
    lastBounty: number;
    forged: number;
  };
  people: {
    id: string;
    name: string;
    originId: OriginId;
    body: "male" | "female";
    online: boolean;
  }[];
  letters: {
    requestId: string;
    unread: boolean;
    sender: string;
    channel: string;
    target: string;
    text: string;
    time: number;
  }[];
  sects: {
    id: string;
    name: string;
    leader: string;
    rank: number;
    count: number;
    applied: boolean;
  }[];
  treasury: number | null;
  applicants: string[];
  roster: { id: string; merit: number }[];
  bosses: {
    key: string;
    name: string;
    boss: string;
    ore: string;
    slayer: string | null;
  }[];
  lots: {
    id: string;
    seller: string;
    item: string;
    want: string;
    price: number;
    end: number;
    buyer: string;
  }[];
};
const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (action: string, label: string, target = "", disabled = false) =>
  `<button type="button" data-do="${action}" data-id="${esc(target)}" ${disabled ? "disabled" : ""}>${label}</button>`;
const jump = (i: number, label: string) =>
  btn("travel", label, "thamlang:" + i);
const material = (id: string) => materials.find((m) => m.id === id)!;
const item = (id: string) => entries.get(id)!;
const options = (ids: string[]) =>
  ids.map((id) => `<option value="${id}">${item(id).name}</option>`).join("");
const channels = {
  world: "Thế giới",
  sect: "Tông môn",
  friend: "Bạn bè",
  stranger: "Người lạ",
};
const tabs = {
  chat: "Truyền âm",
  sect: "Tông môn",
  city: "Tham Lang Thành",
  forge: "Khí phổ",
};
const intro = [
  "Luyện bình",
  "Hái dược",
  "Mua dược",
  "Tống An · Y phục, thú cưỡi",
  "Đấu cổ bảo",
  "Tin tức",
  "Săn đại yêu",
  "Đổi bảo vật",
  "Nhập môn",
  "Luyện khí",
  "Mua vật liệu",
];
const row = (title: string, desc: string, actions = "", art = "") =>
  `<article>${art}<div><h3>${title}</h3><p>${desc}</p></div>${actions}</article>`;
const nav = (map: Record<string, string>, current: string, name: string) =>
  `<nav>${Object.entries(map)
    .map(
      ([k, label]) =>
        `<button data-do="${name}" data-id="${k}" aria-pressed="${k === current}">${label}</button>`,
    )
    .join("")}</nav>`;
const err = (e: unknown) =>
  e instanceof Error ? e.message : "Không thể kết nối.";

export class Society {
  private channel = "world";
  private recipient = "";
  private timer = 0;
  private pending = false;
  private acknowledging = new Set<string>();
  signal(invitations: number, unread: number) {
    const button = document.getElementById("community-button")!;
    const count = invitations + unread;
    if (
      button.dataset.waiting === String(count) ||
      (!count && !button.hasAttribute("data-waiting"))
    )
      return;
    if (count) button.dataset.waiting = String(count);
    else delete button.dataset.waiting;
    button.title = [
      "Truyền âm (H)",
      unread && unread + " thư chưa đọc",
      invitations && invitations + " thiệp đang chờ",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  private draftKey(sectId: string) {
    return this.recipient
      ? "direct:" + this.recipient
      : this.channel === "sect"
        ? "sect:" + sectId
        : this.channel;
  }
  private draft = new Map<string, string>();
  constructor(
    private api: GameApi,
    private panel: OpenPanel,
    private hero: () => CharacterSnapshot,
    private send: (act: string, id?: string) => Promise<string | undefined>,
    private close: () => void,
    private content: () => Content,
  ) {}
  open(place: string, notice = "", scroll = 0) {
    clearTimeout(this.timer);
    const [area, index] = place.split(":"),
      site = this.content().regions[area]?.posts[+index];
    const title =
      site?.name ??
      (place === "warden"
        ? "Tùng chân nhân"
        : place === "guide"
          ? "Đột phá cảnh giới"
          : "Đạo hữu");
    this.panel(
      title,
      site
        ? this.content().regions[area].name
        : place === "guide" || place === "warden"
          ? "BẾ QUAN · ĐỘNG PHỦ"
          : "CỬU KHÊ GIỚI",
      `<section id="town"><div role="status">Đang nhận tin…</div><div class="ledger"></div></section>`,
    );
    const root = document.querySelector<HTMLElement>("#town")!,
      dialog = root.closest("dialog")!,
      ledger = root.querySelector<HTMLElement>(".ledger")!,
      status = root.querySelector<HTMLElement>("[role=status]")!;
    dialog.classList.add("society");
    const current = () => root.isConnected && dialog.open;
    let data: Board,
      loaded = 0;
    let generation = 0;
    const read = async () => {
      const request = ++generation;
      const d = await this.api.request<Board>("/v1/community");
      if (!current() || request !== generation) return;
      data = d;
      loaded = Date.now();
      return true;
    };
    const syncRecipient = () => {
      if (!this.recipient) return false;
      const channel = data.own.friends.includes(this.recipient)
        ? "friend"
        : "stranger";
      if (
        this.channel === channel &&
        data.people.some((p) => p.id === this.recipient)
      )
        return false;
      if (!data.people.some((p) => p.id === this.recipient))
        this.recipient = "";
      else this.channel = channel;
      return true;
    };
    const render = () => {
      const composing =
        document.activeElement === root.querySelector("#letter");
      if (place === "chat") syncRecipient();
      ledger.innerHTML =
        (!site && place in tabs ? nav(tabs, place, "open") : "") +
        this.body(place, data);
      if (place === "chat") {
        this.messages(root, data);
        const box = root.querySelector<HTMLInputElement>("#letter")!;
        const key = this.draftKey(data.own.sectId);
        box.value = this.draft.get(key) ?? "";
        box.oninput = () => this.draft.set(key, box.value);
        bindPicker(root, box);
        if (composing && !box.disabled) box.focus({ preventScroll: true });
      }
    };
    const poll = async () => {
      if (!current()) return;
      try {
        if (place === "chat" && !this.pending && (await read())) {
          if (
            syncRecipient() ||
            (this.channel === "sect" &&
              root.querySelector<HTMLInputElement>("#letter")?.disabled ===
                !!data.own.sectId)
          )
            render();
          this.messages(root, data);
          const select = root.querySelector<HTMLSelectElement>("#recipient");
          if (select && document.activeElement !== select) {
            const html = this.contacts(data);
            if (select.innerHTML !== html) select.innerHTML = html;
          }
          const requests = root.querySelector<HTMLElement>(".invitations")!;
          const html = this.invites(data);
          if (html !== requests.innerHTML) requests.innerHTML = html;
        } else if (place === "thamlang:4") {
          root
            .querySelectorAll<HTMLElement>("[data-end]")
            .forEach(
              (el) =>
                (el.textContent =
                  Math.max(
                    0,
                    +el.dataset.end! -
                      data.now -
                      Math.floor((Date.now() - loaded) / 1000),
                  ) + " giây"),
            );
          if (!this.pending && Date.now() - loaded > 3900 && (await read())) {
            const balance = root.querySelector<HTMLElement>(".balance")!;
            balance.textContent =
              this.hero().copper +
              " đồng　·　" +
              (this.hero().inventory.stone ?? 0) +
              " linh thạch";
            const lots = root.querySelector<HTMLElement>(".lots")!;
            lots.innerHTML = this.lots(data, true);
          }
        }
      } catch (e) {
        status.textContent = err(e);
      }
      if (current())
        this.timer = window.setTimeout(poll, place === "chat" ? 1800 : 1000);
    };
    const start = async () => {
      try {
        if (!(await read())) return;
        status.textContent = notice;
        render();
        ledger.scrollTop = scroll;
        if (place === "chat" || place === "thamlang:4")
          this.timer = window.setTimeout(poll, 1200);
      } catch (e) {
        status.textContent = err(e);
        ledger.innerHTML = btn("open", "Nhận lại tin", place);
      }
    };
    void start();
    root.onchange = (e) => {
      const el = e.target as HTMLSelectElement;
      if (el.id === "recipient") {
        this.recipient = el.value;
        render();
      }
    };
    root.onsubmit = async (e) => {
      e.preventDefault();
      if (this.pending) return;
      const input = root.querySelector<HTMLInputElement>("#letter")!;
      if (!input.value.trim()) return;
      const key = this.draftKey(data.own.sectId);
      this.pending = true;
      input.readOnly = true;
      try {
        await this.api.request("/v1/chat", {
          channel: this.channel,
          target: this.recipient,
          text: input.value,
          requestId: requestId(),
        });
        this.draft.delete(key);
        input.value = "";
        status.textContent = "";
        if (await read()) this.messages(root, data, true);
      } catch (e) {
        status.textContent = err(e);
      } finally {
        this.pending = false;
        input.readOnly = false;
        if (
          current() &&
          !document.documentElement.classList.contains("touch-game")
        )
          input.focus({ preventScroll: true });
      }
    };
    root.onclick = async (e) => {
      const button = (e.target as HTMLElement).closest<HTMLButtonElement>(
        "button[data-do]",
      );
      if (!button || this.pending) return;
      const action = button.dataset.do!;
      let id = button.dataset.id!;
      if (action === "open") {
        this.open(id);
        return;
      }
      if (action === "channel") {
        this.channel = id;
        this.recipient = "";
        render();
        return;
      }
      if (action === "travel") {
        this.close();
        await this.send("travel", id);
        return;
      }
      const value = (key: string) =>
        root.querySelector<HTMLInputElement | HTMLSelectElement>("#" + key)!
          .value;
      if (action === "auction" || action === "offer")
        id = value("give") + ":" + value("ask");
      if (action === "found") id = value("guild-name");
      if (action === "study" || action === "train") id = value("form-id");
      if (action === "leave" && !button.dataset.sure) {
        button.dataset.sure = "1";
        button.textContent = "Xác nhận rời môn";
        return;
      }
      if (["promote", "return", "retreat", "enter"].includes(action)) {
        this.close();
        await this.send(action === "promote" ? action : "town." + action, id);
        return;
      }
      const pos = ledger.scrollTop;
      this.pending = true;
      button.disabled = true;
      const message = await this.send("town." + action, id);
      this.pending = false;
      if (!current()) return;
      this.open(place, message, pos);
    };
  }
  private name(d: Board, id: string) {
    return esc(d.people.find((p) => p.id === id)?.name ?? "Đạo hữu");
  }
  private contacts(d: Board) {
    const me = this.hero().id;
    const ids = d.letters
      .filter((l) => l.unread)
      .map((l) => l.sender)
      .reverse();
    const people = d.people
      .filter(
        (p) =>
          p.id !== me &&
          d.own.friends.includes(p.id) === (this.channel === "friend"),
      )
      .sort((a, b) => Number(b.online) - Number(a.online));
    const choices = [...new Set([...ids, ...people.map((p) => p.id)])].filter(
      (id) => people.some((p) => p.id === id),
    );
    return (
      '<option value="">Chọn đạo hữu…</option>' +
      choices
        .map(
          (id) =>
            `<option value="${id}" ${this.recipient === id ? "selected" : ""}>${d.people.find((p) => p.id === id)?.online ? "● " : ""}${this.name(d, id)}${ids.includes(id) ? " · Có thư" : ""}</option>`,
        )
        .join("")
    );
  }
  private invites(d: Board) {
    return d.own.requests
      .map((id) =>
        row(
          this.name(d, id),
          "Gửi thiệp kết giao",
          btn("accept", "Nhận", id) + btn("decline", "Từ chối", id),
        ),
      )
      .join("");
  }
  private logs = new WeakMap<HTMLElement, string>();
  private messages(root: HTMLElement, d: Board, force = false) {
    const log = root.querySelector<HTMLElement>(".letters")!,
      me = this.hero().id;
    const rows = d.letters.filter((l) =>
      ["friend", "stranger"].includes(this.channel)
        ? ["friend", "stranger"].includes(l.channel) &&
          (l.sender === me ? l.target : l.sender) === this.recipient
        : l.channel === this.channel,
    );
    for (const channel of ["friend", "stranger"] as const) {
      const count = d.letters.filter(
        (l) =>
          l.unread &&
          d.own.friends.includes(l.sender) === (channel === "friend"),
      ).length;
      const tab = root.querySelector<HTMLElement>(
        '[data-do="channel"][data-id="' + channel + '"]',
      )!;
      const label = channels[channel] + (count ? " (" + count + ")" : "");
      if (tab.textContent !== label) tab.textContent = label;
    }
    const html =
      rows
        .map(
          (l) =>
            `<div class="letter-row ${me === l.sender ? "mine" : ""}"><canvas width="88" height="88" aria-hidden="true"></canvas><span><time>${new Date(l.time * 1000).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</time><b>${this.name(d, l.sender)}</b><span class="letter-body">${illustrate(esc(l.text))}</span></span></div>`,
        )
        .join("") || "<div class='silent'>Chưa có lời truyền âm.</div>";
    const atBottom = () =>
      log.scrollHeight - log.scrollTop - log.clientHeight < 32;
    if (this.logs.get(log) !== html) {
      const follow = atBottom() || !log.childElementCount;
      this.logs.set(log, html);
      log.innerHTML = html;
      const people = new Map(d.people.map((person) => [person.id, person]));
      log.querySelectorAll("canvas").forEach((canvas, i) => {
        const person = people.get(rows[i].sender);
        if (person) originFace(canvas, person.body, person.originId);
        else canvas.hidden = true;
      });
      if (follow || force) log.scrollTop = log.scrollHeight;
    }
    const incoming = [...rows].reverse().find((l) => l.unread);
    if (
      !incoming ||
      document.hidden ||
      !atBottom() ||
      this.acknowledging.has(incoming.requestId)
    )
      return;
    const last = log.lastElementChild!.getBoundingClientRect();
    const panel = root.getBoundingClientRect();
    if (last.bottom <= panel.top || last.top >= panel.bottom) return;
    this.acknowledging.add(incoming.requestId);
    void this.api
      .request("/v1/chat/read", {
        sender: incoming.sender,
        through: incoming.requestId,
      })
      .catch(() => {
        /* The next visible poll retries the same acknowledgement. */
      })
      .finally(() => this.acknowledging.delete(incoming.requestId));
  }
  private body(place: string, d: Board) {
    const s = this.hero(),
      p = s.practice,
      own = d.own,
      inv = (id: string) => s.inventory[id] ?? 0;
    const g = d.sects.find((g) => g.id === own.sectId),
      leader = g?.leader === s.id;
    const reserved = (id: string) =>
      d.lots.some(
        (l) => l.item === id && (l.buyer === s.id || l.seller === s.id),
      );
    const money = `<div class="balance">${s.copper} đồng　·　${inv("stone")} linh thạch</div>`;
    const stops = this.content().regions.thamlang.posts;
    if (place === "chat") {
      const direct = ["friend", "stranger"].includes(this.channel),
        id = this.recipient;
      const locked = direct ? !id : this.channel === "sect" && !g;
      return `<section class="correspondence">${nav(channels, this.channel, "channel")}<div class="invitations">${this.invites(d)}</div>
     ${direct ? `<div class="line"><select id="recipient" aria-label="Người nhận">${this.contacts(d)}</select>${id ? (this.channel === "friend" ? btn("unfriend", "Thôi kết giao", id) : btn("friend", "Kết bạn", id)) : ""}</div>` : this.channel === "sect" ? (g ? `<h3>${esc(g.name)}</h3>` : "<p>Nhập tông môn để truyền âm cho đồng môn.</p>") : ""}
     <div class="letters" role="log"></div>
     <div class="composer">${picker(locked)}<form class="line"><input aria-label="Tin nhắn" id="letter" enterkeyhint="send" maxlength="240" autocomplete="off" placeholder="${locked ? "Chưa chọn nơi nhận" : "Viết lời truyền âm…"}" ${locked ? "disabled" : ""}><button ${locked ? "disabled" : ""}>Gửi</button></form></div></section>`;
    }
    if (place === "city")
      return (
        (own.bounty
          ? row(
              own.bountyWon ? "Đã hoàn thành lệnh trừ yêu" : "Lệnh trừ yêu",
              this.content().regions[own.bounty].boss,
              jump(6, "Trấn Yêu Ty"),
            )
          : "") +
        `<div class="stops">${stops.map((post, i) => `<button data-do="travel" data-id="thamlang:${i}" style="--district:url('${cityTiles[Number(post.x >= 2304) + 2 * Number(post.y >= 1536)]}');--site:${(post.x % 2304) / 23.04}% ${(post.y % 1536) / 15.36}%"><b>${post.name}</b><span>${intro[i]} →</span></button>`).join("")}</div><p>Đến cửa tiệm, nhấn E để gặp chủ quầy hoặc Y để vào nhà.</p>`
      );
    if (place === "warden" || place === "guide" || place === "dongphu:0") {
      const ready = s.trial?.ready && p.layer === 2,
        inCave = s.journey.region === "dongphu";
      const cushion = this.content().regions.dongphu.posts[0],
        near = Math.hypot(s.x - cushion.x, s.y - cushion.y) <= 100;
      return `<div class="cave-banner"></div>${row(s.trial?.name ?? "Đã tới Hóa Thần", s.trial?.text ?? "Đã viên mãn.")}<p>${!ready ? "Khi tu tới Hậu kỳ và đủ điều kiện đột phá, ta sẽ mở cửa động cho ngươi." : s.journey.job ? "Hoàn thành hoặc bỏ việc ở trạm trước khi bế quan." : inCave ? "Tĩnh tọa tại bồ đoàn. Khi phá cảnh thành công ngươi sẽ trở về bên Tùng chân nhân." : place === "warden" ? "Ta sẽ giữ cửa đến khi ngươi xuất quan. Hãy tới bồ đoàn để vận khí." : "Về nơi khởi hành và nhấn E gặp Tùng chân nhân để vào động phủ."}</p>${ready && !s.journey.job ? (inCave ? btn("promote", near ? "Vận khí đột phá" : "Hãy đến gần bồ đoàn", s.trial!.key, !near) : place === "warden" ? btn("retreat", "Vào động phủ") : btn("return", "Về gặp người giữ động")) : ""}`;
    }
    if (place === "sect" || place === "thamlang:8" || place === "sanmon:0") {
      const gate = place === "thamlang:8",
        hall = place === "sanmon:0";
      return (
        `<div class="mountain-banner">${g ? esc(g.name) : "Dựng bia khai phái"}</div>${money}` +
        (g
          ? row(
              "Tông môn bậc " + g.rank,
              `Chưởng môn ${this.name(d, g.leader)} · Quỹ ${d.treasury} linh thạch · Cống hiến ${own.merit}`,
              gate
                ? btn("enter", "Vào sơn môn")
                : hall
                  ? btn("donate", "Góp 1 linh thạch", "", !inv("stone")) +
                    (leader && g.rank < 5
                      ? btn(
                          "upgrade",
                          "Nâng bậc · " + 10 * g.rank,
                          "",
                          d.treasury! < 10 * g.rank,
                        )
                      : "")
                  : s.journey.region === "sanmon"
                    ? btn("travel", "Tới Đại điện", "sanmon:0")
                    : jump(8, "Tới cổng tông môn"),
              ware(406),
            ) +
            (leader ? btn("open", "Cập nhật bái thiếp", place) : "") +
            d.applicants
              .map((id) =>
                row(
                  this.name(d, id),
                  "Xin nhập môn",
                  btn("admit", "Nhận", id) + btn("reject", "Từ chối", id),
                ),
              )
              .join("") +
            d.roster
              .map((m) =>
                row(
                  this.name(d, m.id),
                  m.merit + " cống hiến",
                  m.id === s.id && !leader && s.journey.region !== "sanmon"
                    ? btn("leave", "Rời môn")
                    : "",
                ),
              )
              .join("")
          : `<p>Tu tới Nguyên Anh, mang 50 linh thạch tới Sơn Môn Đài để lập tông. Mọi cảnh giới đều có thể xin nhập môn.</p>${gate ? `<div class="line"><input id="guild-name" placeholder="Tên tông môn" aria-label="Tên tông môn" maxlength="24">${btn("found", "Lập tông · 50 linh thạch", "", p.realm < 4 || inv("stone") < 50)}</div>` : jump(8, "Tới Sơn Môn Đài")}${d.sects.map((a) => row(esc(a.name), `Bậc ${a.rank} · ${a.count} thành viên · ${this.name(d, a.leader)}`, gate ? btn("apply", a.applied ? "Đã gửi" : "Xin nhập môn", a.id, a.applied) : "", ware(406))).join("") || "<p>Chưa có tông môn dựng bia.</p>"}`)
      );
    }
    if (place === "sanmon:5")
      return (
        this.content()
          .regions.sanmon.posts.slice(0, 5)
          .map((a, i) =>
            row(
              a.name,
              [
                "Đóng góp và nâng bậc",
                "Tu học công pháp",
                "Luyện bảo và vũ khí",
                "Tích lũy cống hiến",
                "Thu hoạch chu sa",
              ][i],
              btn("travel", "Tới đây", "sanmon:" + i),
            ),
          )
          .join("") + jump(8, "Về Tham Lang Thành")
      );
    if (["sanmon:1", "sanmon:3", "sanmon:4"].includes(place)) {
      const study = place === "sanmon:1",
        farm = place === "sanmon:4",
        act = study ? "study" : farm ? "farm" : "train",
        done = own.duties[act] === d.day;
      const arts = study
        ? p.owned.filter(
            (id) => item(id)?.slot === "art" && (p.mastery[id] ?? 0) < 50,
          )
        : p.gear.slice(0, 4).filter(Boolean);
      const rank = g!.rank;
      return (
        row(
          study ? "Tụng kinh" : farm ? "Thu hoạch" : "Luận võ",
          study
            ? `Tăng ${rank + 1} thuần thục, tối đa 50.`
            : farm
              ? `Nhận ${rank} Chu sa và 1 cống hiến.`
              : `Nhận ${2 * rank} đồng và 2 cống hiến.`,
          "",
          ware(farm ? 402 : 406),
        ) +
        `<div class="line">${farm ? "" : `<select id="form-id" aria-label="Công pháp">${options(arts)}</select>`}${btn(act, done ? "Đã hoàn tất hôm nay" : "Thực hiện", "", done || (!farm && !arts.length))}</div><p>Mỗi ngày một lần. Phần thưởng tăng theo bậc tông môn.</p>`
      );
    }
    if (place === "thamlang:10")
      return (
        money +
        materials
          .map((m) =>
            row(
              m.name + " × " + inv(m.id),
              m.description,
              m.price
                ? btn(
                    "ore",
                    "Mua · " + m.price + " đồng",
                    m.id,
                    s.copper < m.price,
                  )
                : btn("open", "Xem nguồn", "thamlang:5"),
              ware(m.icon),
            ),
          )
          .join("") +
        jump(9, "Tới Lò Vụ Hỏa")
      );
    if (["forge", "thamlang:9", "sanmon:2"].includes(place)) {
      return (
        row(
          "Di cảo người giữ lò",
          "Khi Vụ Mạch vỡ, người thợ cuối cùng giấu mười khí phổ trong tro. Thiết thường giữ hình, vảy giao giữ linh. Chỉ tủy lôi còn dẫn được dòng khí đứt dưới núi. Khai lò để tìm ba trang di cảo trong Sổ tay.",
          jump(10, "Kho Khoáng"),
          ware(407),
        ) +
        (place === "forge" ? jump(9, "Tới Lò Vụ Hỏa") : "") +
        recipes
          .map((r) => {
            const a = item(r.id),
              have = p.owned.includes(r.id),
              cost = Object.entries(r.cost);
            const can =
              !have &&
              !reserved(a.id) &&
              p.realm >= a.tier &&
              cost.every(([id, n]) => inv(id) >= n);
            return row(
              a.name + " · " + realms[a.tier],
              r.story +
                " " +
                a.summary +
                `<span class="cost">${cost.map(([id, n]) => `<span class="${inv(id) < n ? "short" : ""}">${ware(material(id).icon)}${material(id).name} ${inv(id)}/${n}</span>`).join("")}</span>`,
              place === "forge"
                ? ""
                : btn(
                    "forge",
                    have
                      ? "Đã có"
                      : reserved(a.id)
                        ? "Đang giao dịch"
                        : p.realm < a.tier
                          ? "Chưa đủ cảnh giới"
                          : "Khai lò",
                    a.id,
                    !can,
                  ),
              icon(a),
            );
          })
          .join("")
      );
    }
    if (place === "thamlang:5" || place === "thamlang:6") {
      const news = place === "thamlang:5";
      return (
        (news
          ? row(
              "Tin từ Lang Đài",
              `Có ${d.lots.filter((l) => !l.want).length} phiên đấu giá và ${d.lots.filter((l) => l.want).length} thiệp đổi bảo. Lò Vụ Hỏa đã tìm lại mười khí phổ.`,
              jump(4, "Đấu giá") + jump(9, "Luyện khí"),
            )
          : row(
              "Lệnh trừ yêu",
              "Kết liễu đại yêu đã chọn, trở về nhận 3 linh thạch và 1 Nghịch lân. Mỗi ngày nhận thưởng một lần.",
              own.bountyWon
                ? btn("reward", "Nhận thưởng")
                : own.bounty
                  ? btn("cancelBounty", "Trả lệnh")
                  : own.lastBounty === d.day
                    ? "Đã nhận thưởng"
                    : "",
            )) +
        d.bosses
          .map((b) =>
            row(
              b.boss + " · " + b.name,
              (b.slayer ? "Đã bị " + esc(b.slayer) + " hạ" : "Đang xuất hiện") +
                " · " +
                material(b.ore).name,
              news
                ? jump(6, "Trấn Yêu Ty")
                : own.bounty === b.key
                  ? own.bountyWon
                    ? "Đã hạ"
                    : btn("travel", "Tới vùng săn", b.key + ":0", !!b.slayer)
                  : !own.bounty
                    ? btn(
                        "bounty",
                        "Nhận lệnh",
                        b.key,
                        !!b.slayer || own.lastBounty === d.day,
                      )
                    : "",
              ware(material(b.ore).icon),
            ),
          )
          .join("")
      );
    }
    const auction = place === "thamlang:4";
    const valid = catalog.filter(
      (a) => !a.seal && ["relic", "weapon"].includes(a.slot),
    );
    const give = valid
      .filter((a) => p.owned.includes(a.id) && !p.gear.includes(a.id))
      .map((a) => a.id);
    const want = valid
      .filter(
        (a) => a.tier <= p.realm && !p.owned.includes(a.id) && !reserved(a.id),
      )
      .map((a) => a.id);
    return (
      money +
      `<p>${auction ? "Mỗi phiên kéo dài 3 phút. Linh thạch được giữ đến khi có người vượt giá hoặc hết phiên." : "Gửi một món để đổi lấy bảo vật đã chọn. Trước khi trao đổi, hãy tháo món đang gắn."} Món đã chuyển nhượng không thể nhận lại miễn phí.</p>` +
      (give.length && (auction || want.length)
        ? `<div class="line"><select aria-label="Món gửi" id="give">${options(give)}</select>${auction ? '<input aria-label="Giá mở phiên" id="ask" type="number" value="1" min="1" max="99999">' : `<select aria-label="Muốn nhận" id="ask">${options(want)}</select>`}${btn(auction ? "auction" : "offer", auction ? "Mở phiên" : "Gửi thiệp")}</div>`
        : "<p>Chưa có cổ bảo hoặc vũ khí đã tháo để ký gửi.</p>") +
      btn("open", "Cập nhật", place) +
      `<div class="lots">${this.lots(d, auction)}</div>`
    );
  }
  private lots(d: Board, auction: boolean) {
    const s = this.hero(),
      p = s.practice;
    return (
      d.lots
        .filter((l) => (l.want === "") === auction)
        .map((l) => {
          const mine = l.seller === s.id,
            price = l.price + (l.buyer ? 1 : 0),
            a = item(l.item);
          const blocked =
            p.realm < a.tier ||
            p.owned.includes(l.item) ||
            d.lots.some(
              (other) =>
                other.item === l.item &&
                (other.seller === s.id || other.buyer === s.id),
            );
          return row(
            a.name + " · " + realms[a.tier],
            this.name(d, l.seller) +
              " · " +
              (auction
                ? `${l.price} linh thạch · <span data-end="${l.end}">${Math.max(0, l.end - d.now)} giây</span>${l.buyer ? " · Dẫn giá " + this.name(d, l.buyer) : ""}`
                : "Muốn nhận " + item(l.want).name),
            mine
              ? btn("withdraw", "Rút", l.id, !!l.buyer)
              : auction
                ? btn(
                    "bid",
                    l.buyer === s.id ? "Đang dẫn" : "Ra giá · " + price,
                    l.id + ":" + price,
                    blocked ||
                      l.buyer === s.id ||
                      price > 99999 ||
                      price > (s.inventory.stone ?? 0),
                  )
                : btn(
                    "swap",
                    "Đổi ngay",
                    l.id,
                    blocked ||
                      !p.owned.includes(l.want) ||
                      p.gear.includes(l.want),
                  ),
            icon(a),
          );
        })
        .join("") || "<p>Chưa có ai ký gửi.</p>"
    );
  }
}
