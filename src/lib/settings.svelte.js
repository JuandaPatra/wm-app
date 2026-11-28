const KEY = 'wm-settings-v2';

export const DEFAULTS = {
  text: '@username',
  size: 0.05, // tinggi font sebagai pecahan lebar foto
  opacity: 0.6,
  color: '#ffffff',
  mode: 'single', // 'single' | 'tile'
  x: 0.5, // posisi tengah teks, pecahan lebar
  y: 0.82, // pecahan tinggi
  rot: 0,
  guide: true
};

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    const out = { ...DEFAULTS };
    for (const k of Object.keys(DEFAULTS)) if (typeof saved[k] === typeof DEFAULTS[k]) out[k] = saved[k];
    return out;
  } catch {
    return { ...DEFAULTS };
  }
}

// Objek reaktif tunggal; ubah propertinya langsung (settings.size = ...).
export const settings = $state(load());

// Membaca semua properti, jadi dapat dipakai di $effect untuk menyimpan otomatis.
export function persist() {
  const snapshot = JSON.stringify(settings);
  try {
    localStorage.setItem(KEY, snapshot);
  } catch {}
}

export function resetSettings() {
  Object.assign(settings, DEFAULTS);
}
