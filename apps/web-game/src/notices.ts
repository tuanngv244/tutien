import type {
  Festival,
  Content,
  WorldSnapshot,
} from "../../../packages/protocol";
import { ware } from "./market";
import type { OpenPanel } from "./panels";

const date = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
export function noticeBoard(
  open: OpenPanel,
  content: () => Content,
  send: (action: string, id: string) => Promise<string | undefined>,
) {
  const ticker = document.querySelector<HTMLButtonElement>("#imperial-post")!;
  let message = "",
    offers: Festival[] = [];
  const bosses = () => Object.values(content().regions).filter((r) => r.boss);
  function board() {
    open(
      "Bảng tin",
      "CÁO THỊ · CỬU KHÊ GIỚI",
      '<section id="announcements"><div class="decree"><h3>Tin hệ thống</h3><p></p></div><h3>Hội đang mở</h3><div id="fairs"></div><small role="status"></small><h3>Đại yêu ngoại vực</h3><div class="hunt-hours"><strong>00:00</strong> Mỗi ngày · Giờ Việt Nam</div><p>Đòn kết liễu nhận 1 Yêu đan, 2 linh thạch và vật liệu hiếm của vùng. Mỗi người trợ chiến nhận 1 đồng.</p><ul id="hunt-calendar"></ul></section>',
    );
    render();
  }
  function render() {
    const host = document.querySelector("#drawer[open] #announcements");
    if (!host) return;
    host.querySelector(".decree p")!.textContent =
      message || "Chưa có cáo thị mới.";
    const calendar = host.querySelector("#hunt-calendar")!;
    if (!calendar.childElementCount)
      for (const region of bosses()) {
        const item = content().goods[region.bossOre];
        const row = document.createElement("li");
        row.innerHTML =
          '<i aria-hidden="true"></i><span><b></b><br><em></em></span><strong></strong>';
        row.querySelector("i")!.style.backgroundPosition =
          region.art * 25 + "% 100%";
        row.querySelector("b")!.textContent = region.boss;
        row.querySelector("em")!.textContent = region.name;
        row.querySelector("strong")!.textContent = item.name;
        calendar.append(row);
      }
    const list = host.querySelector("#fairs")!;
    list.replaceChildren();
    if (!offers.length)
      list.textContent =
        "Hiện chưa có sự kiện. Khi mở hội, lời mời sẽ hiện ở đầu màn hình.";
    for (const f of offers) {
      const row = document.createElement("article");
      const item = content().goods[f.reward];
      row.innerHTML =
        '<div class="gift">' +
        (item ? ware(item.icon) : '<i class="coin"></i>') +
        '<strong></strong></div><div><h4></h4><p></p><time></time></div><button class="primary-button"></button>';
      row.querySelector("strong")!.textContent =
        (item?.name ?? "Đồng") + " × " + f.quantity;
      row.querySelector("h4")!.textContent = f.title;
      row.querySelector("p")!.textContent = f.text;
      row.querySelector("time")!.textContent =
        "Đến " +
        date.format(f.until * 1000) +
        " (giờ Việt Nam) · Một lần mỗi nhân vật";
      const button = row.querySelector("button")!;
      button.dataset.join = f.id;
      button.textContent = f.claimed ? "Đã nhận" : "Tham gia nhận quà";
      button.disabled = f.claimed;
      button.onclick = async () => {
        button.disabled = true;
        const result = await send("joinFestival", f.id);
        host.querySelector("small")!.textContent =
          result ?? "Kiểm tra lại kết nối rồi mở sổ tay.";
        if (button.isConnected) button.disabled = false;
      };
      list.append(row);
    }
  }
  ticker.onclick = board;
  function sync(s: WorldSnapshot) {
    const before = message;
    if (s.bulletin != null) message = s.bulletin;
    const changed =
      s.festivals != null &&
      JSON.stringify(offers) !== JSON.stringify(s.festivals);
    if (changed) offers = s.festivals!;
    if (!changed && before === message && ticker.querySelector("span")) return;
    const active = offers.filter((f) => !f.claimed);
    const lines = [
      message,
      ...active.map((f) => "Mở hội · " + f.title + " — " + f.text),
      "00:00 mỗi ngày (giờ Việt Nam) · Đại yêu xuất hiện ở 5 ngoại vực · Kết liễu nhận Yêu đan, 2 linh thạch và vật liệu hiếm",
      ...bosses().map(
        (r) =>
          r.name + " · " + r.boss + " — " + content().goods[r.bossOre].name,
      ),
    ].filter(Boolean);
    ticker.hidden = false;
    ticker.querySelector("b")!.textContent = active.length
      ? "Hội · " + active.length
      : message
        ? "Cáo thị"
        : "Đại yêu";
    const track = document.createElement("span");
    track.textContent = lines.join("　　 ◆　　 ");
    track.style.animationDuration =
      Math.max(13, track.textContent.length * 0.17) + "s";
    const loop = track.cloneNode(true) as HTMLElement;
    loop.setAttribute("aria-hidden", "true");
    ticker.querySelector("div")!.replaceChildren(track, loop);
    render();
  }
  return { board, sync };
}
