const $ = (id) => document.getElementById(id);
let snapshot,
  poll,
  request = 0,
  saving = false;
const time = (t) => new Date(t * 1000).toLocaleString("vi-VN");
function report(s) {
  $("status").textContent = s;
}
function signedOut() {
  clearInterval(poll);
  request++;
  snapshot = null;
  $("login").hidden = false;
  $("desk").hidden = true;
  $("confirm").close();
  for (const id of ["roster", "current", "letters", "history"])
    $(id).replaceChildren();
  $("publish").reset();
  $("launch").reset();
  $("festivals").replaceChildren();
  $("login").reset();
}
async function api(path, body) {
  const r = await fetch("/admin/" + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", "X-CK-Admin": "1" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
  });
  if (r.status === 401) {
    signedOut();
    if (body)
      throw Error(
        path === "login"
          ? "Tài khoản hoặc mật khẩu chưa đúng."
          : "Phiên quản trị đã hết hạn.",
      );
    return;
  }
  if (!r.ok)
    throw Error(
      r.status === 429
        ? "Đăng nhập sai nhiều lần. Thử lại sau một phút."
        : ((await r.json().catch(() => null))?.message ??
            "Không thể kết nối sổ quản thành."),
    );
  if (r.status !== 204) return r.json();
}
function node(tag, text, cls = "") {
  const n = document.createElement(tag);
  n.textContent = text;
  n.className = cls;
  return n;
}
function button(label, action, detail, target, text) {
  const b = node("button", label, action === "restore" ? "" : "red");
  b.onclick = () => confirmChange(label, detail, { action, target, text });
  return b;
}
function confirmChange(label, description, change) {
  if (saving || !snapshot) return;
  const revision = snapshot.adminRevision,
    dlg = $("confirm");
  $("prompt").textContent = label + "?";
  $("detail").textContent = description;
  dlg.returnValue = "cancel";
  dlg.onclose = async () => {
    if (dlg.returnValue !== "yes" || !snapshot) return;
    saving = true;
    request++;
    try {
      await api("api/update", { ...change, revision });
      if (change.action === "festival") $("launch").reset();
      if (change.action === "publish") $("publish").reset();
      report("Đã ghi vào sổ quản thành.");
    } catch (e) {
      report(e.message);
    } finally {
      saving = false;
      refresh();
    }
  };
  dlg.showModal();
}
function roster() {
  if (!snapshot) return;
  const q = $("query").value.trim().toLocaleLowerCase("vi"),
    filter = $("filter").value;
  const rows = snapshot.players.filter(
    (p) =>
      (!filter || p[filter]) &&
      [p.name, p.id, p.place, p.sect, p.origin]
        .join(" ")
        .toLocaleLowerCase("vi")
        .includes(q),
  );
  $("total").textContent = rows.length + " nhân vật";
  $("roster").replaceChildren(
    ...rows.map((p) => {
      const tr = node("tr", ""),
        name = node("td", ""),
        level = node("td", p.realm),
        place = node("td", p.place),
        act = node("td", "");
      name.title = p.id;
      name.append(
        node("b", p.name),
        node(
          "span",
          p.online ? "● Đang chơi" : "Ngoại tuyến",
          p.online ? "live" : "",
        ),
      );
      level.append(node("span", "Cấp " + p.level + " · " + p.origin));
      if (p.sect) place.append(node("span", p.sect));
      act.append(
        button(
          p.muted ? "Mở truyền âm" : "Khóa truyền âm",
          p.muted ? "restore" : "mute",
          p.name + " · " + p.place,
          p.id,
        ),
      );
      tr.append(
        name,
        level,
        place,
        node("td", p.hp + "/" + p.maxHp + " · " + p.mana + "/" + p.maxMana),
        act,
      );
      return tr;
    }),
  );
}
function log(id, rows, chat) {
  const items = rows.map((m) => {
    const line = node("div", "", "line");
    line.append(
      node("time", time(m.time)),
      node("p", chat ? m.name + " · " + m.text : m.detail),
    );
    if (chat)
      line.append(
        button(
          "Gỡ tin",
          "hide",
          m.name + " · " + m.text,
          m.requestId,
          m.sender,
        ),
      );
    return line;
  });
  $(id).replaceChildren(
    ...(items.length
      ? items
      : [
          node(
            "p",
            chat ? "Chưa có lời truyền âm." : "Chưa có thay đổi.",
            "line",
          ),
        ]),
  );
}
async function refresh() {
  if (saving || $("confirm").open) return;
  const n = ++request;
  try {
    const data = await api("api/overview");
    if (!data || n !== request) return;
    const previous = snapshot;
    snapshot = data;
    $("desk").hidden = false;
    $("login").hidden = true;
    $("online").textContent =
      data.players.filter((p) => p.online).length + " đang chơi";
    $("counts").textContent =
      data.bots +
      " cư dân hoạt động　·　" +
      data.sects +
      " tông môn　·　" +
      data.listings +
      " tin ký gửi";
    $("build").textContent = data.version;
    $("sync").textContent =
      "Cập nhật lúc " +
      new Date().toLocaleTimeString("vi-VN") +
      " · Nhịp máy chủ " +
      data.tickNumber;
    if (JSON.stringify(previous?.players) !== JSON.stringify(data.players))
      roster();
    if (!previous)
      $("gift").replaceChildren(
        ...Object.entries(data.gifts).map(([id, name]) => new Option(name, id)),
      );
    if (
      JSON.stringify(previous?.festivals) !== JSON.stringify(data.festivals)
    ) {
      const rows = data.festivals.map((f) => {
        const line = node("div", "", "line");
        line.append(
          node("time", (f.active ? "Đến " : "Đã hết hạn · ") + time(f.until)),
          node(
            "p",
            f.title +
              " · " +
              f.text +
              " · " +
              data.gifts[f.reward] +
              " × " +
              f.quantity +
              " · Đã nhận " +
              f.count,
          ),
          button(
            f.active ? "Kết thúc" : "Gỡ khỏi sổ",
            "endFestival",
            f.title,
            f.id,
          ),
        );
        return line;
      });
      $("festivals").replaceChildren(
        ...(rows.length ? rows : [node("p", "Chưa có sự kiện.")]),
      );
    }
    if (previous?.adminRevision !== data.adminRevision) {
      $("current").textContent = data.bulletin || "Chưa có cáo thị.";
      $("clear").disabled = !data.bulletin;
      log("history", data.history, false);
    }
    if (JSON.stringify(previous?.world) !== JSON.stringify(data.world))
      log("letters", data.world, true);
    if (!previous)
      poll = setInterval(() => {
        if (!document.hidden) refresh();
      }, 4000);
  } catch (e) {
    if (n === request) {
      report(e.message);
      $("login").hidden = !!snapshot;
    }
  }
}
$("login").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api("login", Object.fromEntries(new FormData(e.currentTarget)));
    $("login").reset();
    report("");
    await refresh();
  } catch (e) {
    report(e.message);
  }
};
$("logout").onclick = async () => {
  try {
    await api("api/logout", {});
    signedOut();
    report("");
  } catch (e) {
    report(e.message);
  }
};
$("query").oninput = roster;
$("filter").onchange = roster;
$("publish").onsubmit = (e) => {
  e.preventDefault();
  const text = e.currentTarget.elements.text.value.trim();
  if (text) confirmChange("Đăng cáo thị", text, { action: "publish", text });
};
$("clear").onclick = () =>
  confirmChange("Gỡ cáo thị", snapshot.bulletin, { action: "clear" });
$("reload").onclick = () => {
  report("");
  refresh();
};
const tabs = document.querySelectorAll("[data-tab]");
for (const active of tabs)
  active.onclick = () => {
    report("");
    for (const tab of tabs) {
      $(tab.dataset.tab).hidden = tab !== active;
      tab.setAttribute("aria-pressed", String(tab === active));
    }
  };
refresh();

$("launch").onsubmit = (e) => {
  e.preventDefault();
  const { title, text, target, quantity, hours } = Object.fromEntries(
    new FormData(e.currentTarget),
  );
  confirmChange(
    "Phát hành sự kiện",
    title +
      " · " +
      snapshot.gifts[target] +
      " × " +
      quantity +
      " mỗi nhân vật · " +
      hours +
      " giờ",
    {
      action: "festival",
      title,
      text,
      target,
      quantity: Number(quantity),
      hours: Number(hours),
    },
  );
};
