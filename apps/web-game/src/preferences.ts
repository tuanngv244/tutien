const key = "ck.gameplay";
const defaults = {
  zoom: 100,
  muted: false,
  music: 32,
  sfx: 65,
  ambient: 36,
  tracker: true,
  shortcuts: true,
  effects: true,
  minimap: true,
};
export const preferences = { ...defaults };
try {
  const saved = JSON.parse(localStorage.getItem(key) ?? "null");
  if (saved) {
    if ([85, 100, 115, 130].includes(saved.zoom)) preferences.zoom = saved.zoom;
    for (const id of ["music", "sfx", "ambient"] as const)
      if (Number.isFinite(saved[id]))
        preferences[id] = Math.max(0, Math.min(100, saved[id]));
    for (const id of [
      "muted",
      "tracker",
      "shortcuts",
      "effects",
      "minimap",
    ] as const)
      if (typeof saved[id] === "boolean") preferences[id] = saved[id];
  }
} catch {
  /* Use defaults if storage is unavailable. */
}
const os = matchMedia("(prefers-reduced-motion: reduce)");
export const reduced = {
  get matches() {
    return os.matches || !preferences.effects;
  },
};
export function applyPreferences() {
  const root = document.documentElement;
  root.classList.toggle("hide-tracker", !preferences.tracker);
  root.classList.toggle("hide-minimap", !preferences.minimap);
  root.classList.toggle("hide-keys", !preferences.shortcuts);
  root.classList.toggle("no-effects", !preferences.effects);
  try {
    localStorage.setItem(key, JSON.stringify(preferences));
  } catch {
    /* Current session only. */
  }
}
export function resetPreferences() {
  Object.assign(preferences, defaults);
  applyPreferences();
}
