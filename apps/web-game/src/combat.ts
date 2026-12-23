import type { CharacterSnapshot, Encounter } from "../../../packages/protocol";
import "./combat.css";
import { ingredientIcon, potions } from "./alchemy";
import { castFacts, entries, icon } from "./collection";

export const talents = {
  herbs: [
    "Lướt lá",
    "Gỡ chậm, tăng tốc 3 giây",
    "Mượn sức gió qua tán lá để thoát thân.",
    0,
  ],
  logistics: [
    "Rung chuông",
    "Hoãn cú vồ 1,4 giây",
    "Tiếng chuông xe khiến Nham Thử chùn bước.",
    1,
  ],
  courtyard: [
    "Trúc ảnh",
    "Hóa giải một đòn",
    "Khép quạt giữ thế trong 1,8 giây, tránh toàn bộ sát thương của cú vồ.",
    2,
  ],
  tracks: [
    "Đọc dấu",
    "Đòn kế tiếp thêm 20 sát thương",
    "Nhìn dấu chân để đoán hướng lao tới. Đánh trong vòng 3 giây.",
    3,
  ],
} as const;
const moves = [
  ["art-slot1", "Thuật I", "1"],
  ["art-slot2", "Thuật II", "2"],
  ["art-slot3", "Thuật III", "3"],
  ["art-slot4", "Thuật IV", "4"],
  ["charm1", "Bảo I", "5"],
  ["charm2", "Bảo II", "6"],
  ["charm3", "Bảo III", "7"],
  ["armed", "Vũ khí", "8"],
  ["strike", "Đánh", "Z"],
  ["talent", "Sở trường", "X"],
] as const;
function resource(id: string, label: string) {
  return `<div id="${id}-orb" class="resource" role="meter" aria-label="${label}" aria-valuemin="0"><span>${label}</span><strong></strong></div>`;
}
function updatePool(id: string, value: number, maximum: number) {
  const node = document.getElementById(id + "-orb")!;
  node.style.setProperty("--level", (100 * value) / maximum + "%");
  node.setAttribute("aria-valuenow", String(value));
  node.setAttribute("aria-valuemax", String(maximum));
  node.querySelector("strong")!.textContent = value + "/" + maximum;
}
export function mountCombat(
  hud: HTMLElement,
  send: (action: string, index: number) => void,
) {
  hud.insertAdjacentHTML(
    "beforeend",
    `
    <section id="duel" hidden aria-label="Trận chiến bên cầu">
      <div class="enemy-status"><strong>Nham Thử</strong>
        <div class="health-track"><i id="enemy-life"></i></div>
        <span id="rat-cue" role="status"></span>
      </div>
    </section>
      <nav class="skills" aria-label="Thanh kỹ năng">

        ${moves
          .map(
            (
              [id, label, key],
              i,
            ) => `<button id="${id}" aria-keyshortcuts="${key}" data-kind="${i < 4 ? "art" : i < 7 ? "relic" : i === 7 ? "weapon" : "basic"}">
          <span class="skill-art"><i class="painted icon6"></i><b></b></span>
          <span><em>${label}</em> <kbd>${key}</kbd></span></button>`,
          )
          .join("")}
        ${resource("health", "Máu")}${resource("mana", "Nội năng")}
        <div class="flasks">${(["blood", "vigor"] as const).map((id, i) => `<button id="${id}" title="${potions[id].name} · +${potions[id].amount} ${i ? "nội năng" : "sinh lực"}" aria-label="${potions[id].name}" aria-keyshortcuts="${i ? "V" : "R"}">${ingredientIcon(248 + i)}<kbd>${i ? "V" : "R"}</kbd><strong></strong></button>`).join("")}</div>
        <span id="skill-tip"></span>
      </nav>`,
  );
  const bottles = ["blood", "vigor"].map((id, i) => {
    const b = document.getElementById(id) as HTMLButtonElement;
    b.onclick = () => send("drink", i);
    return b;
  });
  const container = document.getElementById("duel")!;
  const cue = document.getElementById("rat-cue")!;
  const tracks = [
    [
      document.getElementById("player-life")!,
      document.getElementById("hp-amount")!,
      "sinh lực",
    ],
    [
      document.getElementById("player-mana")!,
      document.getElementById("mp-amount")!,
      "nội năng",
    ],
  ] as const;
  const enemy = document.getElementById("enemy-life")!;
  let rendered = "";
  let currentLens: keyof typeof talents = "herbs";
  const talent = document.getElementById("talent")!;
  const tip = document.getElementById("skill-tip")!;
  const buttons = moves.map(([id], index) => {
    const button = document.getElementById(id) as HTMLButtonElement;

    button.onclick = () =>
      send(index >= 8 ? id : button.dataset.entry ? "cast" : "browse", index);
    return button;
  });
  return {
    setOrigin(lens: keyof typeof talents) {
      currentLens = lens;
      const [title, summary, detail, id] = talents[lens];
      talent.querySelector("em")!.textContent = title;
      talent.querySelector("i")!.className = "painted talent-art talent" + id;
      talent.title = summary + ". " + detail;
    },
    key(key: string) {
      if (key === "r" || key === "v") {
        bottles[key === "r" ? 0 : 1].click();
        return true;
      }
      if (key === " " || key === "f") {
        send(key === " " ? "dodge" : "guard", -1);
        return true;
      }
      const index = moves.findIndex((m) => m[2].toLowerCase() === key);
      if (index < 0) return false;
      if (!buttons[index].hidden) buttons[index].click();
      return true;
    },
    render(s: CharacterSnapshot) {
      const e = s.encounter,
        active = e.state === "ACTIVE";
      // Compact movement snapshots normally leave all combat UI unchanged.
      const key = [
        s.id,
        s.version,
        currentLens,
        s.hp,
        s.mana,
        s.maxHp,
        s.maxMana,
        s.inventory.blood,
        s.inventory.vigor,
        JSON.stringify(e),
      ].join("|");
      if (key === rendered) return;
      rendered = key;
      document.getElementById("app")!.classList.toggle("in-duel", active);
      container.hidden = !active;
      buttons[8].title = "Đánh thường · " + s.stats.attack + " sát thương";
      tracks.forEach(([fill, text, label], i) => {
        const value = i ? s.mana : s.hp,
          max = i ? s.maxMana : s.maxHp;
        const line = value + " / " + max;
        if (text.textContent === line) return;
        fill.style.width = (100 * value) / max + "%";
        text.textContent = line;
        fill.parentElement!.setAttribute("aria-label", line + " " + label);
      });
      updatePool("health", s.hp, s.maxHp);
      updatePool("mana", s.mana, s.maxMana);
      bottles.forEach((b, i) => {
        const count = s.inventory[b.id] ?? 0;
        b.querySelector("strong")!.textContent = String(count);
        b.disabled = !count || (i ? s.mana === s.maxMana : s.hp === s.maxHp);
        b.classList.toggle("empty", !count);
      });
      enemy.style.width = e.enemyHp + "%";
      const dodge = document.querySelector<HTMLButtonElement>("#evade-touch"),
        guard = document.querySelector<HTMLButtonElement>("#block-touch");
      if (dodge && guard) {
        const wait = Math.max(e.dodgeCooldown, e.form ? 0 : e.recovery);
        dodge.disabled = wait > 0;
        dodge.textContent = wait ? (wait / 20).toFixed(1) : "Né";
        guard.disabled = !e.form && e.recovery > 0;
      }
      const warning = e.nextHit <= 18;
      const signals: Record<Encounter["impact"], string> = {
        "": "Giữ xe lương",
        hit: "Trúng đòn  −" + Math.max(1, 21 - s.stats.defense),
        missed: "Đã né",
        blocked: "Đã đỡ  −" + Math.max(1, 4 - s.stats.defense),
        deflected: "Trúc ảnh · Hóa giải",
      };
      const text = warning
        ? "Sắp vồ · né hoặc đỡ"
        : e.nextHit >= 33
          ? signals[e.impact]
          : "Nham Thử đang lấy sức";
      if (cue.textContent !== text) cue.textContent = text;
      cue.classList.toggle("danger", active && warning);
      const talentInfo = talents[currentLens];
      const status = [
        e.formCooldown > 0 && "Phong ấn",
        e.bind > 0 && "Trói",
        e.mark > 0 && "Khắc ấn",
        e.weak > 0 && "Suy yếu",
        e.slow > 0 && "Chậm",
        e.haste > 0 && "Tăng tốc",
        e.barrier > 0 && "Giáp " + e.barrier,
        e.deflect > 0 && "Chặn đòn",
        e.readTracks > 0 && "Đòn kế +20",
      ]
        .filter(Boolean)
        .join(" · ");
      tip.classList.toggle("has-effects", !active && !!status);
      tip.textContent =
        !active && status
          ? status
          : e.readTracks > 0
            ? "Đọc dấu · Đánh ngay +20"
            : e.deflect > 0
              ? "Trúc ảnh · Đang giữ thế"
              : e.response === "talent"
                ? talentInfo[1]
                : talentInfo[0] +
                  " · " +
                  talentInfo[1] +
                  " · Hồi " +
                  (
                    Math.round((120 * (100 - s.stats.recovery)) / 100) / 20
                  ).toLocaleString("vi") +
                  " giây";

      buttons.forEach((button, i) => {
        const [id, label] = moves[i];
        const item = i < 8 ? entries.get(s.practice.gear[i]) : undefined;
        const key = item?.id ?? "";
        if (i < 8 && button.dataset.entry !== key) {
          button.dataset.entry = key;
          button.querySelector("em")!.textContent = item?.name ?? label;
          if (!item) button.title = "Thư viện · Gắn " + label;
          button.querySelector(".skill-art i")!.outerHTML = item
            ? icon(item)
            : '<i class="empty-gem">＋</i>';
        }
        if (item) {
          const title = [
            label + " · " + item.name + " · " + item.style,
            ...castFacts(item, s),
          ].join("\n");
          if (button.title !== title) button.title = title;
        }
        button.classList.toggle(
          "used",
          e.form ? key === e.form : id === e.response,
        );
        button.hidden = active && i < 8 && !item;
        const basicRecovery = e.form ? 0 : e.recovery;
        const left = item
          ? e.formCooldown
          : i < 8
            ? 0
            : i === 9
              ? Math.max(e.talentCooldown, basicRecovery)
              : basicRecovery;
        const low = !!item && item.mana > s.mana;
        button.disabled = left > 0 || low;
        button.setAttribute(
          "aria-label",
          item?.name ?? (i === 9 ? talentInfo[0] : label),
        );
        button.classList.toggle("depleted", low);
        button.style.setProperty(
          "--wait",
          Math.min(
            100,
            (100 * left) /
              (item?.cooldown ??
                (i === 9
                  ? Math.round((120 * (100 - s.stats.recovery)) / 100)
                  : 15)),
          ) + "%",
        );
        button.querySelector("b")!.textContent = left
          ? (left / 20).toFixed(1)
          : low
            ? "−" + (item!.mana - s.mana)
            : "";
      });
    },
  };
}
