import type { StoryStep, Content } from "../../../packages/protocol";
import type { OpenPanel } from "./panels";
import type { CreekScene } from "./world";
import { cityTiles, terrain } from "./frontier";
import "./field-book.css";

const el = (id: string) => document.getElementById(id)!;

// Paint only the illustration. Speech, clues and choices remain selectable HTML.
export function illustrate(
  step: StoryStep,
  content: Content,
  scene?: CreekScene,
) {
  const paper = el("drawer").querySelector<HTMLElement>(".field-art")!;
  const area = content.regions[step.region];
  const city = step.region === "thamlang";
  const at = step.clue?.point ?? step.target;
  const x = at.x / area.width,
    y = at.y / area.height;
  const image = city
    ? cityTiles[Number(x >= 0.5) + 2 * Number(y >= 0.5)]
    : terrain[step.region];
  const position = (n: number) =>
    Math.max(
      0,
      Math.min(100, (((city ? (n * 2) % 1 : n) * 1.65 - 0.5) * 100) / 0.65),
    );
  paper.style.backgroundImage = 'url("' + image + '")';
  paper.style.backgroundPosition = position(x) + "% " + position(y) + "%";
  if (scene && step.clue && scene.textures.exists("wild-props")) {
    // Reuse the processed atlas so the matte and crop match the world sprite.
    const canvas = paper.querySelector("canvas")!;
    const tile = scene.textures.getFrame("wild-props", step.clue.frame);
    const atlas = scene.textures
      .get("wild-props")
      .getSourceImage() as HTMLCanvasElement;
    canvas
      .getContext("2d")!
      .drawImage(
        atlas,
        tile.cutX,
        tile.cutY,
        tile.cutWidth,
        tile.cutHeight,
        0,
        0,
        canvas.width,
        canvas.height,
      );
  }
}

export function fieldTasks(
  open: OpenPanel,
  step: StoryStep,
  content: Content,
  title: string,
  go: () => void,
  other?: { label: string; run: () => void },
) {
  const clue = step.clue;
  const level = step.index + 1;
  const areaWarning = content.regions[step.region].peaceful
    ? ""
    : " · Vùng có PvP";
  open(
    step.title,
    "CẤP " + level + " / 60 · " + step.reward + " đồng" + areaWarning,
    `<article class="field-page field-mission">
      <div class="field-art story-ink"><span>${step.area} · ${step.station}</span></div>
      <section>
        <h3>${step.finding ? "Dấu vừa tìm thấy" : "Lời nhắn từ " + step.station}</h3>
        <p>${step.finding || step.lead}</p>
        <div class="field-objective">${clue ? "Điều tra " + clue.name + " <em>hoặc</em> " : ""}${clue ? step.action.charAt(0).toLocaleLowerCase("vi") + step.action.slice(1) : step.action}</div>
        <div class="field-actions"><button class="primary-button" id="travel-goal">${title}</button>${other ? '<button id="other-goal">' + other.label + "</button>" : ""}</div>
      </section>
    </article>`,
  );
  illustrate(step, content);
  el("travel-goal").onclick = go;
  if (other) el("other-goal").onclick = other.run;
}

export function investigation(
  open: OpenPanel,
  step: StoryStep,
  content: Content,
  scene: CreekScene,
  send: (answer: string) => Promise<{ finding?: string; error?: string }>,
  back: () => void,
) {
  const clue = step.clue!;
  const rule = clue.ordered
    ? "Chạm theo thứ tự"
    : clue.take === 1
      ? "Chọn một dấu"
      : "Chọn một cặp";
  open(
    clue.name,
    "ĐIỀU TRA · " + step.station,
    `
    <article class="field-page investigation">
      <div class="field-art story-ink"><canvas width="380" height="380" aria-hidden="true"></canvas><span>${step.title}</span></div>
      <section>
        <h3>${rule}</h3>
        <p>${clue.prompt}</p>
        <div class="clue-pieces">${clue.pieces.map((name, i) => `<button data-piece="${i}" aria-pressed="false"><b></b>${name}</button>`).join("")}</div>
        <div class="field-actions"><button class="primary-button" id="clue-check" disabled>Đối chiếu</button><button id="clue-clear">Chọn lại</button>
          <small id="clue-feedback" role="status"></small>
        </div>
      </section>
    </article>`,
  );
  illustrate(step, content, scene);
  const check = el("clue-check") as HTMLButtonElement,
    clear = el("clue-clear") as HTMLButtonElement;
  const buttons = Array.from(
    el("drawer").querySelectorAll<HTMLButtonElement>("[data-piece]"),
  );
  const feedback = el("clue-feedback");
  let picks: number[] = [];
  function render() {
    for (const [i, b] of buttons.entries()) {
      const rank = picks.indexOf(i);
      b.setAttribute("aria-pressed", String(rank >= 0));
      b.querySelector("b")!.textContent =
        rank < 0 ? "" : clue.ordered ? String(rank + 1) : "✓";
    }
    check.disabled = picks.length !== clue.take;
    clear.disabled = !picks.length;
    feedback.textContent = "Đã chọn " + picks.length + " / " + clue.take;
  }
  for (const [i, b] of buttons.entries())
    b.onclick = () => {
      if (picks.includes(i)) picks = picks.filter((n) => n !== i);
      else if (clue.take === 1) picks = [i];
      else if (picks.length < clue.take) picks.push(i);
      else {
        feedback.textContent = "Chạm lại dấu đã chọn để gỡ.";
        return;
      }
      render();
    };
  clear.onclick = () => {
    picks = [];
    render();
  };
  check.onclick = async () => {
    for (const b of [...buttons, check, clear]) b.disabled = true;
    const result = await send(picks.join(""));
    if (!check.isConnected || !el("drawer").hasAttribute("open")) return;
    if (result.finding) {
      const section = check.closest("section")!;
      section.innerHTML =
        '<h3>Đã tìm ra dấu vết</h3><p></p><button class="primary-button" id="clue-return">Về ' +
        step.station +
        "</button>";
      section.querySelector("p")!.textContent = result.finding;
      el("clue-return").onclick = back;
    } else {
      for (const b of buttons) b.disabled = false;
      render();
      feedback.textContent = result.error || "Chưa thể đối chiếu. Hãy thử lại.";
    }
  };
  render();
}
