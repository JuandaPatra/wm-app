import { drawWatermark } from './watermark.js';
import { effectiveSettings } from './settings.svelte.js';

export const MAX_EDGE = 4096; // batas resolusi X; juga aman untuk memori canvas HP
export const PREVIEW_EDGE = 1280;
export const THUMB_EDGE = 160;
export const MAX_BYTES = 4.9 * 1024 * 1024; // X membatasi ~5 MB per gambar

let nextId = 1;

/** Decode file gambar dengan koreksi orientasi EXIF. Mengembalikan ImageBitmap atau <img>. */
async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {}
  try {
    return await createImageBitmap(file);
  } catch {}
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const size = (o) => [o.naturalWidth || o.width, o.naturalHeight || o.height];
const release = (o) => o && typeof o.close === 'function' && o.close();

function scaledCanvas(img, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  return c;
}

/**
 * Buat objek foto ringan: simpan File asli + preview kecil.
 * Foto resolusi penuh baru di-decode lagi saat ekspor, supaya memori HP aman.
 */
export async function loadPhoto(file) {
  const img = await decode(file);
  try {
    const [w, h] = size(img);
    const k = Math.min(1, MAX_EDGE / Math.max(w, h));
    const fullW = Math.round(w * k);
    const fullH = Math.round(h * k);
    const p = Math.min(1, PREVIEW_EDGE / Math.max(fullW, fullH));
    const base = scaledCanvas(img, Math.round(fullW * p), Math.round(fullH * p));
    const t = THUMB_EDGE / Math.max(base.width, base.height);
    const thumb = scaledCanvas(img, Math.round(base.width * t), Math.round(base.height * t)).toDataURL('image/jpeg', 0.7);
    const name = (file.name || 'foto').replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '_').slice(0, 40) || 'foto';
    return { id: nextId++, file, name, fullW, fullH, base, thumb, downscaled: k < 1, pos: null };
  } finally {
    release(img);
  }
}

async function renderExportCanvas(photo, settings) {
  const img = await decode(photo.file);
  const c = document.createElement('canvas');
  c.width = photo.fullW;
  c.height = photo.fullH;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, c.width, c.height);
  release(img);
  drawWatermark(ctx, c.width, c.height, effectiveSettings(photo, settings));
  return c;
}

/** Render resolusi penuh + watermark, encode JPEG (otomatis membuang EXIF/GPS). */
export async function exportPhoto(photo, settings) {
  const c = await renderExportCanvas(photo, settings);
  let blob = null;
  try {
    for (const q of [0.92, 0.86, 0.8, 0.72, 0.65]) {
      blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
      if (blob && blob.size <= MAX_BYTES) break;
    }
  } finally {
    c.width = c.height = 0; // bebaskan memori
  }
  if (!blob) throw new Error('encode gagal');
  return new File([blob], `${photo.name}-wm.jpg`, { type: 'image/jpeg' });
}

/** Render resolusi penuh + watermark sebagai PNG Blob untuk disalin ke clipboard. */
export async function exportPhotoPngBlob(photo, settings) {
  const c = await renderExportCanvas(photo, settings);
  let blob = null;
  try {
    blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  } finally {
    c.width = c.height = 0;
  }
  if (!blob) throw new Error('encode png gagal');
  return blob;
}
