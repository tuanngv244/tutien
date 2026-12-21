import type { CharacterSnapshot } from "../../../packages/protocol";
import type { OpenPanel } from "./panels";
import book from "../../../content/alchemy.json";
import botany from "../../../art/generated/gallery/lotus1.png";
import mineral from "../../../art/generated/gallery/lotus2.png";
import beasts from "../../../art/generated/gallery/lotus3.png";
import water from "../../../art/generated/gallery/lotus4.png";
import "./alchemy.css";

export const { potions } = book;
const { groups, names, recipes } = book;
type Bottle = keyof typeof potions;
const sheets = [botany, mineral, beasts, water];
const numberOf = (id: string) => Number(id.slice(4));
const el = (id: string) => document.getElementById(id)!;
const label = (index: number) =>
  potions[recipes[index].product as Bottle].name +
  " · Phương " +
  (1 + Math.floor(index / 2));
const iconOf = (id: string) => (id === "blood" ? 248 : 249);
const bare = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("đ", "d")
    .trim();
export function ingredientIcon(n: number) {
  return `<i aria-hidden="true" class="ingredient" style="background-image:url('${sheets[Math.floor(n / 64)]}');background-position:${((n % 8) * 100) / 7}% ${(Math.floor((n % 64) / 8) * 100) / 7}%"></i>`;
}
function ingredients(index: number, s: CharacterSnapshot, buy = false) {
  return `<ul class="mixture">${recipes[index].ingredients
    .map((id) => {
      const n = numberOf(id),
        qty = s.inventory[id] ?? 0;
      return `<li>${ingredientIcon(n)}<span>${names[n]}</span><b class="${qty ? "" : "lacking"}">${qty}/1</b>${buy ? `<button data-alchemy="herbBuy" data-id="${id}" ${!s.copper ? "disabled" : ""}>Mua · 1 đồng</button>` : ""}</li>`;
    })
    .join("")}</ul>`;
}
export function herbGallery(s: CharacterSnapshot) {
  const grade = el("grade") as HTMLSelectElement;
  grade.setAttribute("aria-label", "Nhóm dược liệu");
  grade.innerHTML =
    '<option value="-1">Tất cả các nhóm</option>' +
    groups.map((g, i) => `<option value="${i}">${g}</option>`).join("");
  const filter = el("category") as HTMLSelectElement;
  filter.innerHTML =
    '<option value="">Cả hai bình</option><option value="blood">Tinh Huyết</option><option value="vigor">Tinh Lực</option>';
  const search = el("lookup") as HTMLInputElement,
    owned = el("owned") as HTMLInputElement;
  search.placeholder = "Tên, nhóm dược liệu…";
  let selected = -1;
  function list() {
    const rows = names
      .map((name, n) => ({ name, n }))
      .filter(({ name, n }) => {
        const group = Math.floor(n / 8);
        return (
          (Number(grade.value) === -1 || group === Number(grade.value)) &&
          (!owned.checked || s.inventory["herb" + n]) &&
          (!filter.value ||
            recipes.some(
              (r) =>
                r.product === filter.value &&
                r.ingredients.includes("herb" + n),
            )) &&
          bare(name + " " + groups[group]).includes(bare(search.value))
        );
      });
    const visible = rows;
    if (!visible.some((x) => x.n === selected)) selected = visible[0]?.n ?? -1;
    el("total").textContent = rows.length + " mục";
    el("tiles").innerHTML =
      visible
        .map(
          ({ name, n }) =>
            `<button data-herb="${n}" aria-pressed="${selected === n}">${ingredientIcon(n)}<span>${name}</span><small>${s.inventory["herb" + n] ?? ""}</small></button>`,
        )
        .join("") || "Không tìm thấy dược liệu.";
    el("tiles")
      .querySelectorAll<HTMLButtonElement>("button")
      .forEach(
        (b) =>
          (b.onclick = () => {
            selected = Number(b.dataset.herb);
            list();
          }),
      );
    const inspect = el("inspect-item");
    if (selected < 0) {
      inspect.innerHTML = "";
      return;
    }
    const id = "herb" + selected;
    inspect.innerHTML = `<div class="sample">${ingredientIcon(selected)}<div><small>${groups[Math.floor(selected / 8)]}</small><h3>${names[selected]}</h3>Trong túi × ${s.inventory[id] ?? 0}</div></div>
   ${recipes.map((r, i) => (r.ingredients.includes(id) ? `<h4>${label(i)}</h4>${ingredients(i, s)}` : "")).join("")}
   <p>Mở bản đồ (M) đến Tham Lang Thành. Hái hoặc mua tại Dược Viên, đem đủ một thang đến Đan Các.</p>`;
  }
  for (const node of [search, grade, owned, filter])
    node.oninput = () => {
      el("tiles").scrollTop = 0;
      selected = -1;
      list();
    };
  list();
}

let chosen = 0;
export function nextWorkshop(s: CharacterSnapshot) {
  const ready = (i: number) =>
    recipes[i].ingredients.every((id) => s.inventory[id]);
  return ready(chosen) || recipes.some((_, i) => ready(i)) ? 0 : 1;
}
export function alchemyShop(
  open: OpenPanel,
  hero: () => CharacterSnapshot,
  send: (action: string, id: string) => Promise<string | undefined>,
  district: number,
  jump: (n: number) => void,
) {
  if (district === 0 && hero().story?.task === "brew") {
    const bag = hero().inventory;
    const ready = (i: number) => recipes[i].ingredients.every((id) => bag[id]);
    const found = recipes.findIndex((_, i) => ready(i));
    if (!ready(chosen) && found >= 0) chosen = found;
  }
  const garden = district === 1,
    shop = district === 2;
  const places = ["Đan Các", "Dược Viên", "Dược Phường"];
  const people = ["Đan sư Lục Yên", "Dược sư Mộc Tâm", "Chủ quầy A Nhu"];
  function display(message = "") {
    const s = hero(),
      recipe = recipes[chosen],
      product = recipe.product as Bottle;
    const ready = recipe.ingredients.every((id) => s.inventory[id]);
    const choices = recipes
      .map((r, i) =>
        r.product === product
          ? `<option value="${i}" ${chosen === i ? "selected" : ""}>Phương ${Math.floor(i / 2) + 1} · ${names[numberOf(r.ingredients[0])]}${r.ingredients.every((id) => s.inventory[id]) ? " ✓" : ""}</option>`
          : "",
      )
      .join("");
    const flasks = (["blood", "vigor"] as const)
      .map((id, i) => {
        const p = potions[id];
        return `<button class="bottle" ${shop ? `data-alchemy="apothecary" data-id="${id}" ${s.copper < p.price ? "disabled" : ""}` : `data-flask="${i}" aria-pressed="${id === product}"`}>${ingredientIcon(iconOf(id))}<span>${p.name}<small>+${p.amount} ${i ? "nội năng" : "sinh lực"} · Có ${s.inventory[id] ?? 0}</small>${shop ? `Mua · ${p.price} đồng` : ""}</span></button>`;
      })
      .join("");
    open(
      places[district],
      "THAM LANG THÀNH · " + people[district],
      `<section class="laboratory">
   <nav>${places.map((name, i) => `<button data-district="${i}" ${district === i ? "disabled" : ""}>${name} ${i === district ? "" : "→"}</button>`).join("")}<b>${s.copper} đồng</b></nav>
   <div class="vessels">${flasks}</div>
   <p id="trade-status" role="status"></p>
   ${
     shop
       ? "<p>Nhấn R để uống Tinh Huyết, V để uống Tinh Lực. Muốn đổi với lữ khách khác, ghé Lang Đài hoặc nhấn G.</p>"
       : `<div class="formula"><div class="furnace">${ingredientIcon(garden ? 254 : 252)}<h3>${garden ? "Thang thuốc" : "Lò kết đan"}</h3><p>${garden ? "Mỗi ba phút hái miễn phí một thang, hoặc mua lẻ từng vị." : "Mỗi vị dùng một phần. Luyện thành một bình. Thiếu vị nào, ghé Dược Viên lấy thêm."}</p></div>
   <div><select aria-label="Đan phương" id="formula">${choices}</select>${ingredients(chosen, s, garden)}
   <button class="primary-button" data-alchemy="${garden ? "forage" : "brew"}" data-id="${chosen}" ${!garden && !ready ? "disabled" : ""}>${garden ? "Hái một thang" : ready ? "Luyện " + potions[product].name : "Chưa đủ dược liệu"}</button></div></div>`
   }
   </section>`,
    );
    const status = el("trade-status");
    status.textContent = message;
    if (!shop) {
      const select = el("formula") as HTMLSelectElement;
      select.onchange = () => {
        chosen = Number(select.value);
        display();
      };
    }
    const root = el("drawer-content");
    root
      .querySelectorAll<HTMLButtonElement>("[data-district]")
      .forEach((b) => (b.onclick = () => jump(Number(b.dataset.district))));
    root.querySelectorAll<HTMLButtonElement>("[data-flask]").forEach(
      (b) =>
        (b.onclick = () => {
          chosen = chosen - (chosen % 2) + Number(b.dataset.flask);
          display();
        }),
    );
    root.querySelectorAll<HTMLButtonElement>("[data-alchemy]").forEach(
      (b) =>
        (b.onclick = async () => {
          root
            .querySelectorAll<HTMLButtonElement>("button,select")
            .forEach((node) => (node.disabled = true));
          const result = await send(b.dataset.alchemy!, b.dataset.id!);
          if (status.isConnected && el("drawer").hasAttribute("open"))
            display(result ?? "Chưa nhận được phản hồi.");
        }),
    );
  }
  display();
}
