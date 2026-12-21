import type {
  CharacterSnapshot,
  Content,
  Listing,
  OriginDefinition,
} from "../../../packages/protocol";
import type { OpenPanel } from "./panels";
import type { GameApi } from "./api";

import { ingredientIcon } from "./alchemy";
type Tab = "shop" | "market" | "sell";
export function ware(icon: number) {
  if (icon >= 400) {
    const n = icon - 400;
    return `<i class="ore-art" aria-hidden="true" style="background-position:${(n % 3) * 50}% ${Math.floor(n / 3) * 50}%"></i>`;
  }
  if (icon >= 100) return ingredientIcon(icon - 100);
  return `<i aria-hidden="true" class="ware ware${icon}"></i>`;
}
export function tradeBoard(
  open: OpenPanel,
  api: GameApi,
  content: Content,
  origin: OriginDefinition,
  hero: () => CharacterSnapshot,
  send: (action: string, id: string) => Promise<string | undefined>,
  travel: () => void,
  browse: (page: number) => void,
  toCity: () => void,
) {
  const { vendor } = content.worlds[origin.lens],
    goods = content.goods;
  const name = (item: string) =>
    item === "copper" ? "đồng" : goods[item].name;
  const balance = (item: string) =>
    item === "copper" ? hero().copper : (hero().inventory[item] ?? 0);
  const entry = (item: string, detail: string, controls: string) =>
    `<li>${ware(goods[item].icon)}<div><strong>${name(item)}</strong><small>${detail}</small></div>${controls}</li>`;
  const button = (
    action: string,
    id: string,
    title: string,
    disabled = false,
  ) =>
    `<button data-action="${action}" data-id="${id}" ${disabled ? "disabled" : ""}>${title}</button>`;
  function show(tab: Tab = "shop", message = "") {
    const s = hero(),
      post = content.regions.thamlang.posts[3];
    const city =
      s.journey.region === "thamlang" &&
      (!s.journey.room || s.journey.room === 4) &&
      Math.hypot(s.x - post.x, s.y - post.y) <= 100;
    const near =
      !s.journey.region && Math.hypot(s.x - vendor.x, s.y - vendor.y) <= 100;
    const stock = city
      ? [
          ...new Map(
            Object.values(content.worlds)
              .flatMap((w) => w.vendor.stock)
              .map((o) => [o.item + ":" + o.currency, o]),
          ).values(),
        ]
      : vendor.stock.filter((o) => o.sell !== null);
    if (tab === "shop" && s.journey.region && !city) tab = "market";
    const shop = tab === "shop";
    const tabs = [
      ["shop", city ? "Tống An" : "Thu mua"],
      ["market", "Chợ người chơi"],
      ["sell", "Ký gửi"],
    ];
    if (s.journey.region && !city) tabs.shift();
    const items = Object.keys(goods).filter((item) => balance(item) > 0);
    const options = (ids: string[], amount = false) =>
      ids
        .map(
          (id) =>
            `<option value="${id}">${name(id)}${amount ? " × " + balance(id) : ""}</option>`,
        )
        .join("");
    let body = "";
    if (shop) {
      const rows = [...new Set(stock.map((o) => o.item))].map((item) => {
        const controls = stock
          .filter((o) => o.item === item)
          .map((o) => {
            const id = o.item + ":" + o.currency;
            return `${city ? button("shopBuy", id, (o.currency === "copper" ? "Mua · " : "Đổi · ") + o.buy + " " + name(o.currency), balance(o.currency) < o.buy) : ""}${o.sell !== null ? button("shopSell", id, "Bán · " + o.sell + " " + name(o.currency), (!near && !city) || !balance(o.item)) : ""}`;
          })
          .join("");
        return entry(
          item,
          goods[item].description +
            " <span>Trong túi × " +
            balance(item) +
            "</span>",
          `<div class="deal">${controls}</div>`,
        );
      });
      body = city
        ? `<div class="lang-stalls"><button data-booth="6"><b>Y phục</b>32 bộ</button><button data-booth="9"><b>Thú cưỡi</b>Bốn phẩm</button></div><ul class="stock">${rows.join("")}</ul>`
        : `<div class="shopkeeper"><i class="vendor ${origin.lens}" aria-hidden="true"></i><div><strong>${vendor.name}</strong><p>“${vendor.greeting}”</p></div></div>
      <div class="visit"><span>Y phục, thú cưỡi và hàng hóa</span><button id="to-lang">Đến Lang Đài</button></div>
      ${near ? "" : '<div class="visit"><span>Bán đặc sản ở bờ đông.</span><button id="travel-shop">Đi tới quầy</button></div>'}
      <ul class="stock">${rows.join("")}</ul>`;
    } else if (tab === "sell") {
      body = items.length
        ? `<form id="consign"><label>Gửi một món<select name="item">${options(items, true)}</select></label><label>Muốn nhận<input name="price" type="number" min="1" max="999" required value="1"></label><label>Tiền hoặc hàng<select name="currency"></select></label><button>Đăng bán</button></form><p>Món hàng rời túi khi gửi. Có thể rút về trước khi có người mua.</p>`
        : "<p>Chưa có hàng để gửi. Tống An bán đặc sản tại Lang Đài.</p>";
      body += "<h3>Hàng của ta</h3>";
    }
    if (!shop)
      body +=
        '<ul id="offers" class="stock"><li>Đang xem sổ chợ…</li></ul><button id="reload-market">Xem lại sổ chợ</button>';
    open(
      shop ? (city ? "Lang Đài" : vendor.shop) : "Chợ Khê Thượng",
      shop
        ? city
          ? "THAM LANG THÀNH · TỐNG AN"
          : origin.location + " · Bờ đông"
        : "Giao thương giữa các lữ khách",
      `<nav class="trade-tabs">${tabs.map(([id, label]) => `<button data-tab="${id}" aria-pressed="${id === tab}">${label}</button>`).join("")}</nav>
      <div class="wallet"><span><i class="coin"></i>${balance("copper")} đồng</span><span>${ware(0)} ${balance("stone")} linh thạch</span></div>
      <div role="status" id="trade-status"></div>${body}`,
    );
    const dialog = document.querySelector<HTMLDialogElement>("#drawer")!;
    dialog.classList.add("trading");
    const status = dialog.querySelector<HTMLElement>("#trade-status")!;
    status.textContent = message;
    dialog
      .querySelectorAll<HTMLElement>("[data-tab]")
      .forEach((b) => (b.onclick = () => show(b.dataset.tab as Tab)));
    const go = dialog.querySelector<HTMLButtonElement>("#travel-shop");
    if (go) go.onclick = travel;
    dialog.querySelector("#to-lang")?.addEventListener("click", toCity);
    dialog
      .querySelectorAll<HTMLButtonElement>("[data-booth]")
      .forEach((b) => (b.onclick = () => browse(Number(b.dataset.booth))));
    async function transact(action: string, id: string) {
      if (status.dataset.pending) return;
      status.dataset.pending = "true";
      status.textContent = "Đang ghi sổ…";
      const result = await send(action, id);
      if (dialog.open && status.isConnected)
        show(
          tab,
          result ?? "Giao dịch chưa hoàn tất. Kiểm tra kết nối hoặc sổ tay.",
        );
    }
    function bind() {
      dialog
        .querySelectorAll<HTMLButtonElement>("[data-action]")
        .forEach(
          (b) =>
            (b.onclick = () => void transact(b.dataset.action!, b.dataset.id!)),
        );
    }
    bind();
    const form = dialog.querySelector<HTMLFormElement>("#consign");
    if (form) {
      const item = form.querySelector<HTMLSelectElement>("[name=item]")!;
      const currency =
        form.querySelector<HTMLSelectElement>("[name=currency]")!;
      const update = () => {
        currency.innerHTML = options([
          "copper",
          ...Object.keys(goods).filter((id) => id !== item.value),
        ]);
      };
      update();
      item.onchange = update;
      form.onsubmit = (e) => {
        e.preventDefault();
        void transact(
          "list",
          item.value +
            ":" +
            currency.value +
            ":" +
            new FormData(form).get("price"),
        );
      };
    }
    if (shop) return;
    const list = dialog.querySelector<HTMLElement>("#offers")!;
    dialog.querySelector<HTMLButtonElement>("#reload-market")!.onclick = () =>
      show(tab);
    void api
      .request<Listing[]>("/v1/market")
      .then((rows) => {
        if (!list.isConnected) return;
        const lots = rows.filter((l) => (tab === "sell" ? l.mine : !l.mine));
        if (!lots.length) {
          list.textContent =
            tab === "sell"
              ? "Chưa ký gửi món nào."
              : "Chưa có lữ khách khác rao hàng.";
          return;
        }
        list.innerHTML = lots
          .map((l) =>
            entry(
              l.item,
              "",
              button(
                l.mine ? "withdraw" : "take",
                l.id,
                l.mine ? "Rút hàng" : "Đổi hàng",
                !l.mine && balance(l.currency) < l.price,
              ),
            ),
          )
          .join("");
        list.querySelectorAll("small").forEach((n, i) => {
          const lot = lots[i];
          n.textContent =
            lot.seller +
            " · " +
            lot.price +
            " " +
            name(lot.currency) +
            (lot.mine ? "" : " · Có " + balance(lot.currency));
        });
        bind();
      })
      .catch(() => {
        list.textContent = "Chưa đọc được sổ chợ. Hãy thử lại.";
      });
  }
  return show;
}
