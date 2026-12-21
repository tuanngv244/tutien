import type { CharacterSnapshot } from "../../../packages/protocol";

const number = new Intl.NumberFormat("vi-VN");
type Offer = { price?: number | null; currency?: string };
export function quote(s: CharacterSnapshot, item: Offer) {
  const stone = item.currency === "stone";
  const balance = stone ? (s.inventory.stone ?? 0) : s.copper;
  const price = item.price ?? 0;
  const format = (amount: number) =>
    number.format(amount) + (stone ? " linh thạch" : " đồng");
  const missing = Math.max(0, price - balance);
  const unit = stone ? "stone" : "copper";
  const label = format(price);
  return {
    label,
    unit,
    missing,
    markup: `<div class="price-slip" data-currency="${unit}"><strong><i class="${stone ? "ware ware0" : "coin"}" aria-hidden="true"></i>${label}</strong><span>Đang có ${number.format(balance)}${missing ? ` · <b>Thiếu ${number.format(missing)}</b>` : ""}</span></div>`,
  };
}
