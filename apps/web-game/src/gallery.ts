import { quote } from "./pricing";
import { recipes, materials } from "../../../content/craft.json";
import { demonstrate, practicePanel } from "./practice";
import type {
  CharacterSnapshot,
  OriginDefinition,
  Attributes,
} from "../../../packages/protocol";
import type { OpenPanel } from "./panels";
import { showModel, originCloth } from "./wardrobe";
import { stable, portrait } from "./stable";
import { mounts } from "./actors/riding";
import {
  entries,
  catalog,
  castFacts,
  realms,
  rank as realmRank,
  icon,
  type Entry,
} from "./collection";

import { herbGallery } from "./alchemy";
const tabs = [
  "Tổng quan",
  "Cảnh giới",
  "Quan hệ",
  "Dấu chân",
  "Công pháp",
  "Cổ vật",
  "Trang phục",
  "Dược liệu",
  "Trang bị",
  "Thú cưỡi",
];
const equipment = [
  "Thuật I",
  "Thuật II",
  "Thuật III",
  "Thuật IV",
  "Bảo I",
  "Bảo II",
  "Bảo III",
  "Vũ khí",
  "Mũ",
  "Áo",
  "Cánh",
  "Y phục",
];
const grades = [
  "Phàm phẩm",
  "Linh phẩm",
  "Huyền phẩm",
  "Địa phẩm",
  "Thiên phẩm",
  "Thần phẩm",
];
const fabrics = ["Vải mộc", "Lụa thêu", "Thiên cẩm"];
const el = (id: string) => document.getElementById(id)!;
const choice = (label: string, id: string, disabled = false) =>
  `<button data-pick="${id}" ${disabled ? "disabled" : ""}>${label}</button>`;
function bonusLine(b?: Attributes) {
  if (!b) return "";
  const parts = [
    b.attack && "Công kích +" + b.attack,
    b.defense && "Phòng thủ +" + b.defense,
    b.skill && "Uy lực chiêu +" + b.skill,
    b.recovery && "Giảm hồi sở trường và né " + b.recovery + "%",
  ].filter(Boolean);
  return parts.length
    ? '<p class="bonus-line">' + parts.join(" · ") + "</p>"
    : "";
}
export function profile(
  open: OpenPanel,
  read: () => CharacterSnapshot,
  o: OriginDefinition,
  send: (act: string, id: string) => Promise<string | undefined>,
  bonuses: Record<string, Attributes>,
  tab = 0,
  requestedSlot?: number,
  returnToShop?: () => void,
) {
  const shop = !!returnToShop;
  const library =
    !shop && tab >= 4 && tab <= 9 && tab !== 8 && requestedSlot === undefined;
  let fromGear = requestedSlot !== undefined;
  let mountIndex = Math.max(
    0,
    mounts.findIndex((m) => m.id === read().practice.ride),
  );
  let selected = "",
    tier = -1,
    search = "",
    owned = false,
    filter =
      requestedSlot === 7
        ? "weapon"
        : requestedSlot !== undefined && requestedSlot >= 4
          ? "relic"
          : "";
  const button = (key: string, title: string, active: boolean) =>
    `<button data-tab="${key}" aria-pressed="${active}">${title}</button>`;
  function paint() {
    const s = read(),
      p = s.practice;
    const emptySlot = [
      "art0",
      "art1",
      "art2",
      "art3",
      "relic0",
      "relic1",
      "relic2",
      "relic10",
      "relic8",
      "relic9",
      "relic14",
      s.body === "male" ? "robe0" : "robe1",
    ];
    const strip = p.gear
      .map((id, i) => {
        const item = entries.get(id);
        return `<button data-slot="${i}" title="${item?.name ?? equipment[i]}">${item ? icon(item) : `<span class="vacant">${icon(entries.get(emptySlot[i])!)}</span>`}<small>${equipment[i]}</small>${item ? `<b>${item.name}</b>` : ""}</button>`;
      })
      .join("");
    const a = s.stats;
    const power =
      s.maxHp / 2 +
      a.attack * 3 +
      a.defense * 4 +
      a.skill * 3 +
      a.recovery +
      p.gear.reduce((n, k) => n + Math.floor((p.mastery[k] ?? 0) / 10), 0);
    const left = `<aside class="identity"><div class="profile-scene"><canvas id="portrait"></canvas><button id="show-rider">Xem người</button></div><h3>${s.name}</h3><div>Cấp ${s.level} · ${realmRank(p)}</div><strong>Chiến lực　${power}</strong><div class="saddle-choice"><select aria-label="Thú đã có" id="owned-mount"></select><button id="saddle" class="primary-button"></button></div><small class="ride-note"></small></aside>`;
    let body = "";
    if (tab === 8) body = `<div class="outfit">${strip}</div>`;
    if (tab === 0)
      body = `<div class="bio-heading"><h3>${o.shortTitle}</h3><span>${o.location}</span></div>
<div class="life-lines">${[
        ["Sinh lực", s.hp, s.maxHp],
        ["Nội năng", s.mana, s.maxMana],
      ]
        .map(
          ([label, v, max]) =>
            `<div><span style="width:${(100 * Number(v)) / Number(max)}%"></span><b>${label}　${v} / ${max}</b></div>`,
        )
        .join("")}</div>
<dl class="merits">${[
        ["Công kích", a.attack],
        ["Phòng thủ", a.defense],
        ["Uy lực chiêu", "+" + a.skill],
        ["Giảm hồi", a.recovery + "%"],
        ["Đồng", s.copper],
        ["Linh thạch", s.inventory.stone ?? 0],
      ]
        .map(([label, v]) => `<div><dt>${label}</dt><dd>${v}</dd></div>`)
        .join("")}</dl>
<form id="inscribe"><label>Danh xưng<input id="rename" required maxlength="28"></label><label>Tâm nguyện<input id="bio" maxlength="96"></label><button>Lưu</button></form>`;
    if (tab === 1) {
      const trial = s.trial;
      body = `<h3>${realmRank(p)}</h3><ol class="levels">${realms.map((r, i) => `<li class="${i < p.realm ? "passed" : i === p.realm ? "here" : ""}">${r}</li>`).join("")}</ol>
      <p>${["Chưa tụ khí, còn phải dựa vào thân thủ.", "Đưa khí theo nhịp thở, giữ sức trên đường dài.", "Gân cốt đã vững, khí theo từng thế đánh.", "Kim đan kết tụ, từng chiêu thêm nội lực.", "Nguyên Anh hộ mệnh, linh lực thấm vào từng đường kinh mạch.", "Thần thức hợp nhất, ý đến đâu khí theo đến đó."][p.realm]} Sinh lực ${s.maxHp} · Công ${a.attack} · Thủ ${a.defense} · Chiêu +${a.skill}</p>
      <p>Nội năng tối đa ${s.maxMana} · Đã học ${p.owned.filter((id) => id.startsWith("art")).length}/96 công pháp</p>
      ${
        trial
          ? `<div class="trial-panel"><small>THỬ LUYỆN ${p.layer + 1}/3 · TIẾN TỚI ${realms[p.realm + 1].toUpperCase()}</small>
      <h3>${trial.name}</h3><p>${trial.text}</p>
      ${trial.goals.map((g) => `<label class="${g.have >= g.need ? "met" : ""}">${g.label} · ${g.have}/${g.need}<progress value="${g.have}" max="${g.need}"></progress></label>`).join("")}
      ${choice(p.layer === 2 ? "Đột phá" : "Thông tầng", "promote", !trial.ready)}</div>`
          : "<p>Đã đạt Hóa Thần.</p>"
      }`;
    }
    if (tab === 2)
      body =
        (s.sectName ? "<h3>Đồng môn · " + s.sectName + "</h3>" : "") +
        "<h3>Bằng hữu</h3><div class='equip'><button data-town='chat'>Truyền âm</button><button data-town='sect'>Tông môn</button></div><h3>Đạo lữ</h3><p>Chưa mở lập ước.</p>";
    if (tab === 3)
      body = `<h3>${s.sectName || o.affiliation}</h3><dl class="merits">${[
        ["Nhiệm vụ", p.jobs],
        ["Đại yêu", p.bosses],
        ["Yêu thú", p.hunts],
        ["Tinh anh", p.elites],
        ["Cổ vật", p.owned.filter((k) => k.startsWith("relic")).length],
        ["Y phục", p.owned.filter((k) => k.startsWith("robe")).length],
      ]
        .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
        .join("")}</dl>`;
    const family = ["art", "relic", "robe"][tab - 4];
    const ranks =
      tab === 4 ? [...realms, "Thất truyền"] : tab === 5 ? grades : fabrics;
    const book = tab >= 4 && tab <= 7;
    const pages = shop
      ? [6, 9]
      : library
        ? [4, 5, 6, 7, 9]
        : book
          ? [4, 5, 6]
          : [0, 8, 1, 2, 3];
    const header = `<nav class="folio-tabs">${shop ? '<button id="back-market">‹ Lang Đài</button>' : book && fromGear ? button("8", "‹ Trang bị", false) : ""}${pages.map((i) => button(String(i), tabs[i], i === tab)).join("")}</nav>`;
    open(
      shop
        ? "Quầy Tống An"
        : library
          ? "Thư viện"
          : book
            ? "Chọn trang bị"
            : "Hồ sơ nhân vật",
      shop ? "THAM LANG THÀNH · LANG ĐÀI" : library ? "VẠN TƯỢNG ĐỒ GIÁM" : "",
      header +
        (tab === 9
          ? '<div id="stable"></div>'
          : !book
            ? `<div class="dossier">${left}<section>${body}</section></div>`
            : `
    <div class="find-items"><input id="lookup" aria-label="Tìm trong đồ giám" placeholder="Tên hoặc hiệu ứng…">
    <select aria-label="Chọn cấp" id="grade"><option value="-1">Tất cả các cấp</option>${ranks.map((r, i) => `<option value="${i}">${r}</option>`).join("")}</select>
    ${`<select id="category" aria-label="Phân loại"><option value="">Tất cả</option>${Object.entries(
      tab === 4
        ? Object.fromEntries(
            catalog
              .filter((i) => i.slot === "art")
              .map((i) => [i.pattern, i.style]),
          )
        : tab === 6
          ? { male: "Nam", female: "Nữ" }
          : {
              relic: "Ô bảo vật",
              weapon: "Vũ khí",
              head: "Mũ",
              armor: "Áo",
              wings: "Cánh",
            },
    )
      .map(([key, label]) => `<option value="${key}">${label}</option>`)
      .join("")}</select>`}
    <label><input id="owned" type="checkbox"> Đã có</label><span id="total"></span></div>
    <div class="exhibit"><div><div id="tiles" tabindex="0" aria-label="Danh sách vật phẩm"></div></div><section id="inspect-item"></section></div>`),
    );
    el("drawer").classList.add("gallery");
    if (returnToShop) el("back-market").onclick = returnToShop;
    el("drawer")
      .querySelectorAll<HTMLElement>("[data-tab]")
      .forEach(
        (b) =>
          (b.onclick = () => {
            tab = Number(b.dataset.tab);
            tier = -1;
            requestedSlot = undefined;
            search = filter = selected = "";
            owned = false;
            paint();
          }),
      );
    if (tab === 7) {
      herbGallery(s);
      return;
    }
    const act = async (action: string, id: string) => {
      const message = await send(action, id);
      if (
        el("drawer").classList.contains("gallery") &&
        el("drawer").hasAttribute("open")
      ) {
        el("toast").hidden = true;
        paint();
        if (message) el("drawer-kicker").textContent = message;
      }
    };
    if (tab === 9) {
      stable(el("stable"), s, act, mountIndex, (i) => (mountIndex = i), shop);
      return;
    }
    if (!book) {
      portrait(s, act);
      if (tab === 0) {
        const a = el("rename") as HTMLInputElement,
          b = el("bio") as HTMLInputElement;
        a.value = s.name;
        b.value = p.bio;
        el("inscribe").onsubmit = (e) => {
          e.preventDefault();
          if (!a.value.includes("|"))
            void act("profile", a.value + "|" + b.value);
          else el("drawer-kicker").textContent = "Tên chứa ký tự không hợp lệ.";
        };
      }
      if (tab === 8) {
        el("drawer")
          .querySelectorAll<HTMLElement>("[data-slot]")
          .forEach(
            (b) =>
              (b.onclick = () => {
                const n = Number(b.dataset.slot);
                tab = n < 4 ? 4 : n === 11 ? 6 : 5;
                selected = p.gear[n];
                fromGear = true;
                requestedSlot = n;
                filter =
                  n < 4
                    ? ""
                    : n < 7
                      ? "relic"
                      : ["weapon", "head", "armor", "wings", s.body][n - 7];
                paint();
              }),
          );
      }
      el("drawer")
        .querySelector<HTMLElement>('[data-pick="promote"]')
        ?.addEventListener("click", () =>
          s.practice.layer === 2
            ? document.getElementById("trial-alert")!.click()
            : void act("promote", s.trial!.key),
        );
      return;
    }
    const input = el("lookup") as HTMLInputElement,
      grade = el("grade") as HTMLSelectElement,
      category = el("category") as HTMLSelectElement | null,
      check = el("owned") as HTMLInputElement;
    input.value = search;
    grade.value = String(tier);
    check.checked = owned;
    if (category) category.value = filter;
    const rank = (i: Entry) => (i.seal ? ranks.length - 1 : i.tier);
    function list(reset = false) {
      const items = catalog.filter(
        (i) =>
          i.id.startsWith(family) &&
          (tier < 0 || rank(i) === tier) &&
          (!owned || p.owned.includes(i.id)) &&
          (!filter ||
            filter === i.slot ||
            filter === i.body ||
            filter === i.pattern) &&
          [i.name, i.summary, i.condition, i.style]
            .join(" ")
            .toLocaleLowerCase("vi")
            .includes(search.toLocaleLowerCase("vi").trim()),
      );
      const grid = el("tiles");
      const top = reset ? 0 : grid.scrollTop;
      const rows = items;
      const item = rows.find((i) => i.id === selected) ?? rows[0];
      selected = item?.id ?? "";
      el("total").textContent = items.length + " mục";
      grid.innerHTML = rows
        .map(
          (i) =>
            `<button data-entry="${i.id}" aria-pressed="${i === item}" class="grade${rank(i)}" title="${i.name}">${icon(i)}<span>${i.name}</span><small>${i.seal ? "Ấn" : p.gear.includes(i.id) ? "Đeo" : p.owned.includes(i.id) ? "✓" : ""}</small></button>`,
        )
        .join("");
      grid.scrollTop = top;
      if (!item) {
        el("inspect-item").innerHTML = "<p>Không có mục phù hợp.</p>";
        return;
      }
      el("tiles")
        .querySelectorAll<HTMLElement>("button")
        .forEach(
          (b) =>
            (b.onclick = () => {
              selected = b.dataset.entry!;
              list();
            }),
        );
      const i = item,
        have = p.owned.includes(i.id),
        equipped = p.gear.indexOf(i.id);
      const gift = i.id === "robe24" || i.id === "robe25";
      const grant = gift && p.jobs >= 12;
      const cost = quote(s, i);
      const paid = !!i.price && !grant;
      const can =
        (!paid || !cost.missing) &&
        (tab === 6
          ? i.body === s.body
          : p.jobs >= i.requirement &&
            p.realm >= i.tier &&
            p.bosses >= i.bosses);
      const slots =
        i.slot === "art"
          ? [0, 1, 2, 3]
          : i.slot === "relic"
            ? [4, 5, 6]
            : [
                ["weapon", "head", "armor", "wings", "robe"].indexOf(i.slot) +
                  7,
              ];
      if (requestedSlot !== undefined && slots.includes(requestedSlot))
        slots.sort(
          (a, b) => Number(b === requestedSlot) - Number(a === requestedSlot),
        );
      const facts = i.damage ? castFacts(i, s) : [];
      const details =
        tab === 6
          ? i.summary + (gift ? " · Tặng khi đủ 12 nhiệm vụ" : "")
          : i.damage
            ? `<b>${facts[0]}</b><br>${facts[1]}<br>${facts[2]}<br><em>${facts[3]}</em>`
            : `<b>Hiệu ứng khi trang bị</b> · ${i.summary}${i.slot === "armor" && p.gear[11] ? "<br>Đã ẩn y phục ngoài khi thử áo giáp." : ""}`;
      const recipe = recipes.find((r) => r.id === i.id);
      const traded = !recipe && s.claimed?.includes(i.id);
      const condition = i.seal
        ? "Chỉ trưng bày · Chưa thể nhận"
        : have
          ? tab === 4
            ? "Thuần thục " + (p.mastery[i.id] ?? 0) + " / 50"
            : "Đã sở hữu"
          : traded
            ? "Đã nhận một lần · Xem giao dịch ở Tham Lang Thành"
            : recipe
              ? realms[i.tier] +
                " · " +
                Object.entries(recipe.cost)
                  .map(
                    ([id, n]) =>
                      materials.find((m) => m.id === id)?.name + " × " + n,
                  )
                  .join(" · ")
              : tab === 6
                ? i.body !== s.body
                  ? "Khác kiểu trang phục"
                  : grant
                    ? "Đủ điều kiện nhận y phục"
                    : "Tống An · Lang Đài"
                : `${realms[i.tier]}${i.requirement ? " · Nhiệm vụ " + p.jobs + "/" + i.requirement : paid ? "" : " · Có thể nhận ngay"}${i.bosses ? " · Đại yêu " + p.bosses + "/" + i.bosses : ""}`;
      const stage =
        tab === 6
          ? `<div class="stage fitting"><canvas class="robe-fit"></canvas><button type="button" id="compare-robe" aria-pressed="false">Xem bộ đang mặc</button><span>${ranks[rank(i)]}</span></div>
        <h3>${i.name}</h3><p>${i.lore}</p>`
          : practicePanel(i, ranks[rank(i)]);
      let actions = "";
      if (!library && !i.seal) {
        if (shop) {
          if (!have)
            actions = choice(
              grant ? "Nhận y phục" : "Mua y phục",
              "learn",
              !can,
            );
        } else if (equipped >= 0)
          actions = choice("Tháo · " + equipment[equipped], "remove");
        else if (have)
          actions = slots
            .map((n) => choice("Gắn " + equipment[n], String(n)))
            .join("");
        else if (traded)
          actions = '<button data-town="city">Tìm bảo vật trong thành</button>';
        else if (recipe)
          actions = '<button data-town="forge">Xem khí phổ</button>';
        else if (tab !== 6)
          actions = choice(
            tab === 4
              ? "Học công pháp"
              : paid
                ? i.slot === "weapon"
                  ? "Mua vũ khí"
                  : i.slot === "relic"
                    ? "Mua bảo vật"
                    : "Mua trang bị"
                : "Nhận cổ vật",
            "learn",
            !can,
          );
      }
      const bonus = bonusLine(bonuses[i.id]);
      const hint =
        tab === 6 && !shop && !have
          ? "Tống An · Lang Đài, Tham Lang Thành"
          : condition;
      const controls = `${paid && !have && !traded && !recipe && !i.seal ? cost.markup : ""}<small>${hint}</small>${actions ? `<div class="equip">${actions}</div>` : ""}`;
      const description = `<p class="move-desc">${details}</p>`;
      el("inspect-item").innerHTML =
        tab === 6
          ? stage + bonus + description + controls
          : `${stage}${description}<div class="practice-actions">${controls}</div>
             ${bonus}<p class="practice-lore">${i.lore}</p>`;
      if (tab === 6) {
        const canvas = el("inspect-item").querySelector("canvas")!;
        const compare = el("compare-robe");
        const caption = el("inspect-item").querySelector(".fitting > span")!;
        const gradeLabel = caption.textContent;
        compare.hidden = i.id === p.gear[11] || i.body !== s.body;
        const fit = () =>
          void showModel(canvas, i.body as "male" | "female", i);
        fit();
        compare.onclick = () => {
          const current = compare.getAttribute("aria-pressed") !== "true";
          compare.setAttribute("aria-pressed", String(current));
          compare.textContent = current ? "Thử lại" : "Xem bộ đang mặc";
          caption.textContent = current
            ? (entries.get(p.gear[11])?.name ?? originCloth(s.originId))
            : gradeLabel;
          if (current)
            void showModel(canvas, s.body, entries.get(p.gear[11]), s.originId);
          else fit();
        };
      }
      const detail = el("inspect-item");
      detail.scrollTop = 0;
      if (paid && !have && !recipe && !traded && !i.seal && tab === 5) {
        const jump = document.createElement("button");
        jump.className = "price-jump";
        jump.textContent = cost.label + " ↓";
        jump.onclick = () => {
          const price = detail.querySelector<HTMLElement>(".price-slip")!;
          detail.scrollTop +=
            price.getBoundingClientRect().top -
            detail.getBoundingClientRect().top -
            6;
        };
        detail.querySelector(".practice-view")?.append(jump);
      }
      if (tab !== 6)
        demonstrate(
          el("inspect-item").querySelector<HTMLElement>(".rehearsal")!,
          i,
          s,
        );
      el("inspect-item")
        .querySelectorAll<HTMLElement>("[data-pick]")
        .forEach(
          (b) =>
            (b.onclick = () => {
              const k = b.dataset.pick!;
              void (k === "learn"
                ? act(k, i.id)
                : k === "remove"
                  ? act(k, String(equipped))
                  : act("equip", i.id + ":" + k));
            }),
        );
    }
    input.oninput =
      grade.onchange =
      check.onchange =
        () => {
          search = input.value;
          tier = Number(grade.value);
          owned = check.checked;
          filter = category?.value ?? "";
          selected = "";
          list(true);
        };
    if (category) category.onchange = grade.onchange;
    list(true);
    el("tiles")
      .querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }
  paint();
}
