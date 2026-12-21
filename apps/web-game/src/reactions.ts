// Unicode keeps drafts, saved letters and plain-text clients readable.
const stamps = [
  ["😄", "Sảng khoái"],
  ["😭", "Rơi lệ"],
  ["😡", "Phẫn nộ"],
  ["😮", "Kinh ngạc"],
  ["😳", "Thẹn thùng"],
  ["😉", "Nháy mắt"],
  ["😍", "Mến mộ"],
  ["🤔", "Nghi vấn"],
  ["😴", "Ngủ ngon"],
  ["🦊", "Hồ ly vui vẻ"],
  ["😿", "Hồ ly tủi thân"],
  ["😏", "Đắc ý"],
  ["🪷", "Liên hoa"],
  ["💰", "Kim nguyên bảo"],
  ["⚔️", "Luận kiếm"],
  ["🧧", "Lì xì"],
];
const stamp = (i: number) => {
  const [glyph, title] = stamps[i];
  return `<i class="chat-stamp" role="img" title="${title}" aria-label="${title}" style="background-position:${((i % 4) * 100) / 3}% ${(Math.floor(i / 4) * 100) / 3}%">${glyph}</i>`;
};
const pattern = new RegExp(stamps.map(([glyph]) => glyph).join("|"), "gu");
export function illustrate(escaped: string) {
  return escaped.replace(pattern, (glyph) =>
    stamp(stamps.findIndex(([key]) => key === glyph)),
  );
}
export function picker(locked: boolean) {
  return `<button id="smiles" type="button" aria-expanded="false" aria-controls="stamps" aria-label="Biểu cảm" title="Biểu cảm" ${locked ? "disabled" : ""}>${stamp(0)}</button>
  <div id="stamps" role="group" aria-label="Chọn biểu cảm" hidden>${stamps.map(([, title], i) => `<button type="button" aria-label="${title}" data-stamp="${i}">${stamp(i)}</button>`).join("")}</div>`;
}
export function bindPicker(root: HTMLElement, box: HTMLInputElement) {
  const toggle = root.querySelector<HTMLButtonElement>("#smiles")!;
  const choices = root.querySelector<HTMLElement>("#stamps")!;
  const reveal = (show: boolean) => {
    toggle.setAttribute("aria-expanded", String(show));
    choices.hidden = !show;
  };
  toggle.onclick = () => reveal(choices.hidden);
  // Preserve selection and the soft keyboard until the button's click is handled.
  root.querySelector<HTMLElement>(".composer")!.onmousedown = (event) => {
    if (
      document.activeElement === box &&
      (event.target as HTMLElement).closest("button")
    )
      event.preventDefault();
  };
  root.onpointerdown = (e) => {
    if (!(e.target as HTMLElement).closest("#smiles,#stamps")) reveal(false);
  };
  root.onkeydown = (e) => {
    if (e.key === "Escape" && !choices.hidden) {
      e.preventDefault();
      e.stopPropagation();
      reveal(false);
      toggle.focus();
    }
  };
  choices.onclick = (event) => {
    const option = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-stamp]",
    );
    if (!option || box.disabled || box.readOnly) return;
    const glyph = stamps[Number(option.dataset.stamp)][0];
    const start = box.selectionStart ?? box.value.length,
      end = box.selectionEnd ?? start;
    if (box.value.length + glyph.length - (end - start) > box.maxLength) {
      root.querySelector('[role="status"]')!.textContent =
        "Tin nhắn quá dài để thêm biểu cảm.";
      return;
    }
    box.setRangeText(glyph, start, end, "end");
    box.dispatchEvent(new Event("input"));
    reveal(false);
    box.focus({ preventScroll: true });
  };
}
