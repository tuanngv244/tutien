import "./mobile.css";

const el = (id: string) => document.getElementById(id)!;
const compact = new URLSearchParams(location.search).get("mobile") === "1";
const touch =
  compact ||
  navigator.maxTouchPoints > 0 ||
  matchMedia("(pointer:coarse)").matches;

// Enter fullscreen only in response to a tap. Some mobile browsers allow
// fullscreen but not orientation locking. The same game stays mounted on rotate.
async function landscape() {
  if (!document.fullscreenElement) {
    try {
      await document.documentElement.requestFullscreen?.({
        navigationUI: "hide",
      });
    } catch {
      /* rotation hint below */
    }
  }
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (value: "landscape") => Promise<void>;
  };
  try {
    await orientation?.lock?.("landscape");
  } catch {
    /* user can turn the phone */
  }
}

export function mountMobile(
  stop: () => void,
  lockWorld: () => void,
  act: (key: string) => void,
) {
  if (!touch) return;
  const root = document.documentElement;
  const hud = el("hud");
  const menu = hud.querySelector<HTMLElement>(".game-menu")!;
  menu.id = "game-menu";
  const tools = hud.querySelector<HTMLElement>(".game-tools")!;
  const utilities = [el("settings"), el("guide")];
  for (const button of utilities) {
    const label = document.createElement("span");
    label.className = "phone-only";
    label.textContent = button.getAttribute("aria-label");
    button.append(label);
  }
  menu.insertAdjacentHTML(
    "beforeend",
    '<button id="screen-mode" class="phone-only"><i>⛶</i><span>Toàn màn hình</span></button>',
  );
  hud.insertAdjacentHTML(
    "beforeend",
    `
    <button class="phone-only" id="menu-toggle" aria-expanded="false" aria-controls="game-menu" aria-label="Chức năng"><i></i><i></i><i></i><i></i></button>
    <button class="phone-only" id="mobile-map" aria-label="Bản đồ thế giới"><i class="menu-art menu3"></i></button>
    <button class="phone-only" id="mobile-tasks">Nhiệm vụ</button>
    <button class="phone-only" id="fold-quest" aria-controls="quest-panel" aria-expanded="true" aria-label="Thu gọn nhiệm vụ"></button>
    <div class="phone-only" id="maneuvers"><button id="evade-touch">Né</button><button id="block-touch">Đỡ</button></div>
  `,
  );
  el("app").insertAdjacentHTML(
    "beforeend",
    `
    <dialog id="rotate-game" aria-label="Xoay ngang điện thoại">
      <div class="phone-outline" aria-hidden="true"></div>
      <h2>Xoay ngang điện thoại</h2>
      <p>Mở khóa xoay màn hình rồi đặt máy nằm ngang để tiếp tục hành trình.</p>
      <button class="gate-button" id="rotate-now">Mở toàn màn hình</button>
      <small role="status"></small>
    </dialog>`,
  );
  const rotate = el("rotate-game") as HTMLDialogElement;
  const toggle = el("menu-toggle");
  const isPhone = () => root.classList.contains("touch-game");
  function setMenu(open: boolean) {
    toggle.setAttribute("aria-expanded", String(open));
    hud.classList.toggle("tools-open", open);
  }
  function layout() {
    const active = compact || Math.min(innerWidth, innerHeight) <= 890;
    const portrait = innerHeight > innerWidth;
    const changed =
      active !== isPhone() ||
      root.classList.contains("tall-phone") !== portrait;
    root.classList.toggle("touch-game", active);
    root.classList.toggle("tall-phone", portrait);
    if (changed) {
      if (active) el("screen-mode").before(...utilities);
      else tools.append(...utilities);
      stop();
      setMenu(false);
    }
    if (
      active &&
      portrait &&
      el("app").dataset.entry !== "welcome" &&
      el("loading").hidden
    ) {
      if (!rotate.open) rotate.showModal();
    } else if (rotate.open) rotate.close();
    lockWorld();
  }
  function mode() {
    el("screen-mode").querySelector("span")!.textContent =
      document.fullscreenElement ? "Thu nhỏ" : "Toàn màn hình";
    layout();
  }
  rotate.addEventListener("cancel", (e) => e.preventDefault());
  el("rotate-now").onclick = async () => {
    await landscape();
    layout();
    if (rotate.open)
      rotate.querySelector("small")!.textContent =
        "Hãy xoay máy bằng tay nếu màn hình chưa đổi hướng.";
  };
  el("open-game").addEventListener("click", () => {
    if (isPhone() && !compact) void landscape();
    requestAnimationFrame(layout);
  });
  if (!document.fullscreenEnabled) el("screen-mode").hidden = true;
  el("screen-mode").onclick = () => {
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => {});
    else void landscape();
  };
  toggle.onclick = () => setMenu(!hud.classList.contains("tools-open"));
  hud.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).closest(".game-menu, .game-tools"))
      setMenu(false);
  });
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (
        !(event.target as HTMLElement).closest(
          "#menu-toggle,.game-tools,.game-menu",
        )
      )
        setMenu(false);
    },
    true,
  );
  const fold = el("fold-quest");
  fold.onclick = () => {
    const folded = hud.classList.toggle("folded");
    fold.setAttribute("aria-expanded", String(!folded));
    fold.setAttribute(
      "aria-label",
      folded ? "Hiện nhiệm vụ" : "Thu gọn nhiệm vụ",
    );
  };
  el("mobile-map").onclick = () => el("small-map").click();
  el("mobile-tasks").onclick = () => el("tasks-button").click();
  el("evade-touch").onclick = () => act(" ");
  el("block-touch").onclick = () => act("f");
  let frame = 0;
  function fitScreen() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      layout();
      const view = window.visualViewport;
      const field = document.activeElement;
      const editing =
        field instanceof HTMLElement &&
        field.matches(
          "textarea,input:not([type=checkbox],[type=radio],[type=range],[type=button]),[contenteditable=true]",
        );
      const raised =
        !!view &&
        isPhone() &&
        editing &&
        view.scale <= 1.01 &&
        innerHeight - view.height > 60;
      root.classList.toggle("keyboard-open", raised);
      if (raised) {
        root.style.setProperty("--view-top", view.offsetTop + "px");
        root.style.setProperty("--view-height", view.height + "px");
        // Scroll the panel only if its field is covered. Re-centering the
        // document on every visualViewport event fights the mobile keyboard.
        const bounds = field.getBoundingClientRect();
        if (
          bounds.top < view.offsetTop ||
          bounds.bottom > view.offsetTop + view.height
        )
          field.scrollIntoView({
            block: "nearest",
            inline: "nearest",
            behavior: "instant",
          });
      } else {
        root.style.removeProperty("--view-top");
        root.style.removeProperty("--view-height");
      }
    });
  }
  window.visualViewport?.addEventListener("resize", fitScreen);
  window.visualViewport?.addEventListener("scroll", fitScreen);
  document.addEventListener("focusin", fitScreen);
  document.addEventListener("focusout", fitScreen);
  addEventListener("resize", fitScreen);
  addEventListener("blur", stop);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else fitScreen();
  });
  screen.orientation?.addEventListener?.("change", () =>
    requestAnimationFrame(layout),
  );
  document.addEventListener("fullscreenchange", mode);
  new MutationObserver(layout).observe(el("app"), {
    attributes: true,
    attributeFilter: ["data-entry"],
  });
  mode();
}
