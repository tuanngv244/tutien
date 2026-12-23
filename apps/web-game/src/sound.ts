import type { Entry } from "./collection";
import type { Weapon } from "./actors/weapon";
import type { CharacterSnapshot, Field } from "../../../packages/protocol";
import { preferences } from "./preferences";

// A small, local instrument bank. Schedule notes against the audio clock, not
// frame rate or network snapshots. One mixer for the title, world and panels.
type Bus = "music" | "sfx" | "ambient";
type Cue =
  | "click"
  | "open"
  | "close"
  | "coin"
  | "paper"
  | "equip"
  | "brew"
  | "potion"
  | "heal"
  | "hurt"
  | "kill"
  | "boss"
  | "beast"
  | "defeat"
  | "quest"
  | "realm"
  | "travel"
  | "step"
  | "guard"
  | "dodge"
  | "strike"
  | "arrow"
  | "blade"
  | "staff"
  | "spell"
  | "thunder"
  | "wind"
  | "bell"
  | "relic"
  | "error"
  | "gather"
  | "fire"
  | "water";
let ctx: AudioContext | undefined,
  buses: Record<Bus, GainNode>,
  noise: AudioBuffer;
let beat = 0,
  next = 0,
  zone = "gate",
  battleUntil = 0,
  nextRemote = 0,
  nextWarning = 0,
  nextUi = 0,
  nextChime = 0,
  ducked = false,
  timer = 0;
const last = new Map<Cue, number>();
const score = [0, 2, 4, 7, 9, 12, 14, 16, 19];
const phrases = [
  [0, -1, 2, 4, 3, -1, 2, -1, 1, 2, 0, -1, 1, -1, -1, -1],
  [2, 3, 4, -1, 6, -1, 5, 3, 2, -1, 1, 2, 0, -1, -1, -1],
  [4, -1, 5, 7, 6, 4, -1, 3, 1, 3, 2, -1, 0, -1, 1, -1],
  [2, 4, 5, 7, 6, -1, 4, -1, 3, 2, 1, 3, 2, -1, -1, -1],
];
const tunings: Record<string, number> = {
  gate: 196,
  herbs: 220,
  logistics: 174.61,
  courtyard: 246.94,
  tracks: 164.81,
  thamlang: 233.08,
  outskirts: 207.65,
  grotto: 146.83,
  cascade: 261.63,
  dunes: 185,
  seal: 138.59,
};
export function mixSound() {
  if (!ctx) return;
  for (const id of ["music", "sfx", "ambient"] as const)
    buses[id].gain.setTargetAtTime(
      preferences.muted
        ? 0
        : (preferences[id] / 100) * (id === "sfx" ? 0.8 : ducked ? 0.4 : 0.88),
      ctx.currentTime,
      0.025,
    );
}
function tone(
  bus: Bus,
  time: number,
  hz: number,
  end: number,
  length: number,
  volume: number,
  type: OscillatorType | "noise" = "sine",
  attack = 0.008,
) {
  const a = ctx!;
  if (!preferences[bus] || preferences.muted) return;
  const gain = a.createGain();
  const at = Math.max(time, a.currentTime);
  gain.gain.setValueAtTime(0.00001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.00001, at + length);
  gain.connect(buses[bus]);
  let source: AudioScheduledSourceNode;
  if (type === "noise") {
    const n = a.createBufferSource(),
      filter = a.createBiquadFilter();
    n.buffer = noise;
    n.loop = true;
    filter.type = "bandpass";
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(hz, at);
    filter.frequency.exponentialRampToValueAtTime(end, at + length);
    n.connect(filter);
    filter.connect(gain);
    source = n;
  } else {
    const osc = a.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(end, at + length);
    osc.connect(gain);
    source = osc;
  }
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
  };
  source.start(at);
  source.stop(at + length + 0.03);
}
function pluck(bus: Bus, time: number, f: number, amp: number) {
  tone(bus, time, f * 1.008, f, 1.7, amp);
  tone(bus, time, f * 2.003, f * 2, 0.68, amp * 0.38, "triangle");
  tone(bus, time, f * 3.01, f * 3, 0.29, amp * 0.16);
  tone(bus, time + 0.21, f, f, 0.84, amp * 0.14);
}
function sequence() {
  if (!ctx || ctx.state !== "running" || document.hidden) return;
  if (ducked && ctx.currentTime >= battleUntil) {
    ducked = false;
    mixSound();
  }
  if (next < ctx.currentTime) next = ctx.currentTime + 0.02;
  while (next < ctx.currentTime + 0.3) {
    const fighting = next < battleUntil,
      root = tunings[zone] ?? 196;
    const phrase =
      phrases[(Math.floor(beat / 16) + Math.floor(root)) % phrases.length];
    const note = phrase[beat % 16];
    if (note >= 0 && !fighting) {
      const pitch = root * 2 ** (score[note] / 12);
      pluck("music", next, pitch, 0.13);
      if (beat % 32 >= 16 && beat % 4 === 0) {
        tone("music", next, pitch * 2, pitch * 1.997, 1.2, 0.04, "sine", 0.12);
        tone("music", next, 2300, 750, 0.6, 0.022, "noise", 0.11);
      }
    }
    if (beat % 4 === 0 && !fighting) {
      pluck("music", next, root * (beat % 16 === 8 ? 0.75 : 0.5), 0.12);
      const river = ["herbs", "cascade", "outskirts", "courtyard"].includes(
        zone,
      );
      tone(
        "ambient",
        next,
        river ? 1800 : 310,
        river ? 1050 : 650,
        4,
        river ? 0.046 : 0.065,
        "noise",
        0.8,
      );
      if (zone === "grotto" || zone === "cascade")
        tone("ambient", next + 0.41, 570, 1190, 0.25, 0.06);
      if (zone === "thamlang" && beat % 16 === 0)
        pluck("ambient", next, 988, 0.075);
      if (river && beat % 32 === 8)
        for (let j = 0; j < 3; j++)
          tone("ambient", next + j * 0.2, 1600 + j * 210, 3100, 0.14, 0.034);
    }
    if (fighting && beat % 4 === 0)
      tone("music", next, root * 0.5, root * 0.5, 1.8, 0.11, "sine", 0.12);
    beat++;
    next += 0.44;
  }
}
async function unlock() {
  if (document.hidden) return;
  try {
    if (!ctx) {
      const a = new AudioContext();
      ctx = a;
      const limiter = a.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.connect(a.destination);
      buses = {
        music: a.createGain(),
        sfx: a.createGain(),
        ambient: a.createGain(),
      };
      for (const bus of Object.values(buses)) bus.connect(limiter);
      noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      mixSound();
      timer = window.setInterval(sequence, 115);
    }
    if (ctx.state !== "running") await ctx.resume();
    sequence();
  } catch {
    /* A browser may require a second explicit gesture. */
  }
}
export function initSound() {
  for (const event of ["pointerdown", "keydown"])
    document.addEventListener(
      event,
      () => {
        if (ctx?.state !== "running") void unlock();
      },
      { capture: true, passive: true },
    );
  document.addEventListener(
    "click",
    (e) => {
      const b =
        e.target instanceof Element
          ? e.target.closest("button,[role=button],label,select")
          : null;
      // Opening a panel and casting already have their own sounds.
      if (!b || b.matches(":disabled") || b.closest(".skills,#maneuvers"))
        return;
      if (b.matches("[data-close]")) cue("close");
      else if (b.matches("[data-tab],[data-entry],[data-region]")) cue("paper");
      else if (b.matches("#menu-toggle,#fold-quest,.gate-modes button"))
        cue("click");
    },
    true,
  );
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend().catch(() => {});
    else void unlock();
  });
  window.addEventListener("pagehide", () => {
    if (ctx) void ctx.suspend().catch(() => {});
  });
  window.addEventListener("pageshow", () => {
    if (timer) void unlock();
  });
}
export function cue(id: Cue, pitch = 1, volume = 1) {
  if (
    !ctx ||
    ctx.state !== "running" ||
    document.hidden ||
    preferences.muted ||
    !preferences.sfx
  )
    return;
  const t = ctx.currentTime;
  if (id === "click" || id === "open" || id === "close" || id === "paper") {
    if (t < nextUi) return;
    nextUi = t + 0.14;
  }
  if (id === "beast" || id === "boss") {
    if (t < nextWarning) return;
    nextWarning = t + 0.75;
  }
  if (
    id === "step" &&
    (t < battleUntil || document.querySelector("dialog[open]"))
  )
    return;
  const spacing =
    id === "step"
      ? 0.22
      : id === "hurt"
        ? 0.32
        : id === "kill" || id === "error"
          ? 0.55
          : 0.14;
  if (t - (last.get(id) ?? -10) < spacing) return;
  last.set(id, t);
  const n = (
    f: number,
    to: number,
    d: number,
    v: number,
    type: OscillatorType | "noise" = "sine",
    delay = 0,
  ) => tone("sfx", t + delay, f * pitch, to * pitch, d, v * volume, type);
  const rustle = (f: number, to: number, d: number, v: number) =>
    n(f, to, d, v, "noise");
  const chime = (base: number, intervals: number[]) => {
    if (t < nextChime && id !== "defeat" && id !== "realm") return;
    nextChime = t + 0.48;
    intervals.forEach((i, k) => {
      const hz = base * pitch * 2 ** (i / 12);
      tone("sfx", t + k * 0.115, hz * 1.003, hz, 0.72, 0.1 * volume);
    });
  };
  switch (id) {
    case "click":
      n(570, 340, 0.085, 0.07, "triangle");
      break;
    case "paper":
    case "close":
      rustle(1700, 530, 0.19, 0.09);
      break;
    case "open":
      rustle(470, 1550, 0.21, 0.09);
      break;
    case "coin":
      chime(1174, [0, 7]);
      break;
    case "step":
      rustle(zone === "dunes" ? 1700 : 890, 230, 0.14, 0.066);
      n(136, 78, 0.1, 0.036);
      break;
    case "gather":
      rustle(940, 2900, 0.36, 0.14);
      n(680, 920, 0.16, 0.06);
      break;
    case "equip":
    case "guard":
      n(830, 796, 0.4, 0.17, "triangle");
      n(1681, 1655, 0.65, 0.081);
      rustle(3000, 240, 0.16, 0.4);
      break;
    case "arrow":
      n(507, 137, 0.13, 0.2, "triangle", 0.18);
      n(3200, 850, 0.31, 0.28, "noise", 0.19);
      break;
    case "blade":
      rustle(500, 3800, 0.32, 0.44);
      n(1660, 1230, 0.57, 0.13, "triangle", 0.18);
      break;
    case "staff":
    case "strike":
      rustle(2200, 128, 0.24, 0.49);
      n(183, 46, 0.29, 0.34, "triangle", 0.1);
      break;
    case "dodge":
      rustle(290, 3100, 0.42, 0.32);
      break;
    case "fire":
      rustle(1150, 98, 0.78, 0.62);
      n(104, 38, 0.56, 0.22);
      break;
    case "water":
      rustle(300, 3200, 0.7, 0.4);
      chime(494, [0, 7, 9]);
      break;
    case "relic":
      chime(330, [0, 7, 14]);
      n(1340, 670, 0.55, 0.098, "triangle");
      break;
    case "thunder":
      n(206, 44, 0.47, 0.29, "triangle", 0.06);
      rustle(4300, 310, 0.45, 0.55);
      n(1900, 240, 0.21, 0.28, "noise", 0.17);
      break;
    case "wind":
      rustle(520, 2800, 0.35, 0.28);
      n(2800, 340, 0.45, 0.24, "noise", 0.22);
      n(721, 1132, 0.38, 0.048);
      break;
    case "bell":
      chime(392, [0, 7, 14]);
      n(1169, 1152, 1.38, 0.12, "triangle");
      break;
    case "spell":
      n(223, 1270, 0.54, 0.13);
      rustle(500, 3000, 0.4, 0.23);
      break;
    case "beast":
    case "boss":
      n(id === "boss" ? 103 : 162, 61, 0.48, 0.145, "triangle");
      rustle(530, 150, 0.48, 0.23);
      break;
    case "hurt":
      rustle(630, 137, 0.29, 0.42);
      n(115, 41, 0.34, 0.3, "triangle");
      break;
    case "kill":
      n(210, 44, 0.53, 0.22, "triangle");
      rustle(1500, 120, 0.38, 0.45);
      break;
    case "defeat":
      chime(262, [7, 3, 0, -5]);
      break;
    case "potion":
    case "brew":
    case "heal":
      n(390, 1120, 0.22, 0.095);
      chime(659, id === "brew" ? [0, 2, 7, 12] : [0, 5]);
      break;
    case "quest":
      chime(392, [0, 4, 7, 12]);
      break;
    case "realm":
      chime(262, [0, 7, 12, 16, 19, 24]);
      n(90, 260, 1.7, 0.17);
      break;
    case "travel":
      rustle(220, 2900, 0.92, 0.32);
      chime(293, [0, 7, 14]);
      break;
    case "error":
      n(262, 125, 0.22, 0.16, "triangle");
      break;
  }
}
export function commandSound(action: string) {
  const kinds: Record<string, Cue> = {
    travel: "travel",
    promote: "realm",
    claim: "quest",
    story: "quest",
    decipher: "paper",
    deliver: "quest",
    learn: "equip",
    equip: "equip",
    remove: "equip",
    shopBuy: "coin",
    shopSell: "coin",
    apothecary: "coin",
    herbBuy: "coin",
    take: "coin",
    list: "coin",
    drink: "potion",
    brew: "brew",
    forage: "gather",
    inspect: "paper",
    gather: "gather",
    accept: "paper",
    contract: "paper",
  };
  if (kinds[action]) cue(kinds[action]);
}
export function castCue(
  item: Entry | undefined,
  weapon: Weapon | undefined,
  move: "" | "strike" | "dodge" | "guard" | "talent",
): Cue {
  if (weapon) return weapon === "hammer" ? "staff" : weapon;
  if (!item) return move === "talent" ? "spell" : move || "strike";
  if (item.heal) return "heal";
  if (item.ward) return "guard";
  switch (item.motion) {
    case "wick":
    case "meteor":
    case "dragon":
      return "fire";
    case "tide":
    case "rain":
    case "droplet":
      return "water";
    case "bolt":
    case "fork":
    case "crack":
      return "thunder";
    case "wind":
    case "gale":
    case "flock":
    case "bird":
    case "feather":
    case "swarm":
      return "wind";
    case "bell":
    case "strings":
    case "mirror":
      return "bell";
    case "punch":
    case "palm":
    case "stones":
      return "strike";
    default:
      return item.slot === "art" ? "spell" : "relic";
  }
}
export function combatSound(id: Cue, local: boolean, variant = 0) {
  if (!ctx || document.hidden || preferences.muted || !preferences.sfx) return;
  const t = ctx.currentTime;
  if (!local) {
    if (
      t < nextRemote ||
      t < battleUntil ||
      document.querySelector("dialog[open]")
    )
      return;
    nextRemote = t + 0.65;
    // A distant strike should never mask the player's own attack.
    tone("sfx", t, 620, 180, 0.23, 0.065, "noise");
    return;
  }
  battleUntil = t + 1.65;
  if (!ducked) {
    ducked = true;
    mixSound();
  }
  cue(id, 1 + (variant % 5) * 0.017, 0.86);
}
export function ambience(s: CharacterSnapshot, lens: string) {
  const key = s.journey.region || lens;
  if (zone !== key) {
    zone = key;
    beat = 0;
    beasts.clear();
  }
}
const beasts = new Map<string, number>();
export function wildlife(f: Field, s: CharacterSnapshot) {
  let nearest = Infinity,
    warning: Field["mobs"][number] | undefined;
  const live = new Set<string>();
  for (const b of f.mobs) {
    const d = Math.hypot(s.x - b.x, s.y - b.y);
    if (d > 310) continue;
    live.add(b.id);
    if (b.windup > 0 && !beasts.get(b.id) && d < nearest) {
      nearest = d;
      warning = b;
    }
    beasts.set(b.id, b.windup);
  }
  if (warning)
    cue(
      warning.id === "boss" ? "boss" : "beast",
      1 + warning.kind * 0.045,
      1 - nearest / 400,
    );
  for (const key of beasts.keys()) {
    if (live.has(key)) continue;
    if (!f.mobs.some((m) => m.id === key)) cue("kill", 1, 0.45);
    beasts.delete(key);
  }
}
