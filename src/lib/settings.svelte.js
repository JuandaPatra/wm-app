const KEY = 'wm-settings-v2';
const PRESETS_KEY = 'wm-presets-v1';

export const MAX_PRESETS = 5;
export const DEFAULT_PRESETS = ['@username', '© @username'];

export const DEFAULTS = {
  text: '@username',
  size: 0.05, // tinggi font sebagai pecahan lebar foto
  opacity: 0.6,
  color: '#ffffff',
  font: 'sans', // 'sans' | 'display' | 'mono' | 'serif'
  style: 'shadow', // 'shadow' | 'outline' | 'pill'
  mode: 'single', // 'single' | 'tile'
  x: 0.5, // posisi tengah teks, pecahan lebar
  y: 0.82, // pecahan tinggi
  rot: 0,
  tileRot: -30,
  tileDensity: 1,
  guide: true
};

const VALID_FONTS = new Set(['sans', 'display', 'mono', 'serif']);
const VALID_STYLES = new Set(['shadow', 'outline', 'pill']);
const VALID_MODES = new Set(['single', 'tile']);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    const out = { ...DEFAULTS };
    for (const k of Object.keys(DEFAULTS)) {
      if (typeof saved[k] === typeof DEFAULTS[k]) out[k] = saved[k];
    }
    if (!VALID_FONTS.has(out.font)) out.font = DEFAULTS.font;
    if (!VALID_STYLES.has(out.style)) out.style = DEFAULTS.style;
    if (!VALID_MODES.has(out.mode)) out.mode = DEFAULTS.mode;
    if (!/^#[0-9a-f]{6}$/i.test(out.color)) out.color = DEFAULTS.color;
    out.size = clamp(out.size, 0.015, 0.2);
    out.opacity = clamp(out.opacity, 0.1, 1);
    out.x = clamp(out.x, 0, 1);
    out.y = clamp(out.y, 0, 1);
    out.rot = clamp(out.rot, -45, 45);
    out.tileRot = clamp(out.tileRot, -45, 45);
    out.tileDensity = clamp(out.tileDensity, 0.6, 1.6);
    return out;
  } catch {
    return { ...DEFAULTS };
  }
}

function loadPresets() {
  try {
    const raw = JSON.parse(localStorage.getItem(PRESETS_KEY) || 'null');
    if (Array.isArray(raw)) {
      const clean = raw
        .filter((x) => typeof x === 'string')
        .map((x) => x.trim().slice(0, 40))
        .filter(Boolean);
      return [...new Set(clean)].slice(0, MAX_PRESETS);
    }
  } catch {}
  return [...DEFAULT_PRESETS];
}

// Objek reaktif tunggal; ubah propertinya langsung (settings.size = ...).
export const settings = $state(load());
export const presets = $state(loadPresets());

// Membaca semua properti, jadi dapat dipakai di $effect untuk menyimpan otomatis.
export function persist() {
  const snapshot = JSON.stringify(settings);
  try {
    localStorage.setItem(KEY, snapshot);
  } catch {}
}

export function persistPresets() {
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
  } catch {}
}

export function addPreset(raw) {
  const val = (raw || '').trim().slice(0, 40);
  if (!val || presets.includes(val) || presets.length >= MAX_PRESETS) return false;
  presets.push(val);
  persistPresets();
  return true;
}

export function removePreset(val) {
  const idx = presets.indexOf(val);
  if (idx === -1) return false;
  presets.splice(idx, 1);
  persistPresets();
  return true;
}

export function resetSettings() {
  Object.assign(settings, DEFAULTS);
}

/** Gabungkan pengaturan global dengan posisi khusus foto (jika ada). */
export function effectiveSettings(photo, s = settings) {
  if (!photo?.pos) return s;
  return { ...s, x: photo.pos.x, y: photo.pos.y };
}
