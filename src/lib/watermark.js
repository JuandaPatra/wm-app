const FONTS = {
  sans: '-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif',
  display: '"Archivo Black",-apple-system,"Segoe UI",Roboto,sans-serif',
  mono: '"SFMono-Regular",Consolas,"Liberation Mono",Menlo,monospace',
  serif: 'Georgia,"Times New Roman",Times,serif'
};

function isDarkColor(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
  if (!m) return false;
  const r = parseInt(m[1], 16);
  const g = parseInt(m[2], 16);
  const b = parseInt(m[3], 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 135;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTextToken(ctx, text, x, y, fs, tw, s, dark) {
  if (s.style === 'pill') {
    const padX = fs * 0.45;
    const padY = fs * 0.24;
    const bw = tw + padX * 2;
    const bh = fs * 1.15 + padY * 2;
    const r = Math.min(bh / 2, fs * 0.3);
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.88)' : 'rgba(0,0,0,0.78)';
    roundRectPath(ctx, x - bw / 2, y - bh / 2, bw, bh, r);
    ctx.fill();
    ctx.fillStyle = s.color;
    ctx.fillText(text, x, y);
    return;
  }
  if (s.style === 'outline') {
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = Math.max(2, fs * 0.16);
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.88)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = s.color;
    ctx.fillText(text, x, y);
    return;
  }
  ctx.fillStyle = s.color;
  ctx.fillText(text, x, y);
}

/** Gambar watermark ke ctx berukuran W×H. Semua ukuran relatif terhadap lebar W. */
export function drawWatermark(ctx, W, H, s) {
  if (!s.text || !s.text.trim()) return; // teks kosong: tidak ada yang digambar (juga mencegah loop tile tak berujung)
  const fs = s.size * W;
  const family = FONTS[s.font] || FONTS.sans;
  const weight = s.font === 'display' ? 400 : 700;
  const dark = isDarkColor(s.color);

  ctx.save();
  ctx.globalAlpha = s.opacity;
  ctx.font = `${weight} ${fs}px ${family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (s.style === 'shadow' || !s.style) {
    ctx.shadowColor = dark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = fs * 0.15;
    ctx.shadowOffsetY = fs * 0.04;
  }

  const tw = ctx.measureText(s.text).width;

  if (s.mode === 'single') {
    ctx.translate(s.x * W, s.y * H);
    ctx.rotate((s.rot * Math.PI) / 180);
    drawTextToken(ctx, s.text, 0, 0, fs, tw, s, dark);
  } else {
    const density = Math.min(1.6, Math.max(0.6, s.tileDensity ?? 1));
    const minGx = s.style === 'pill' ? tw + fs * 1.5 : Math.max(tw * 1.7, fs * 2.2);
    const gx = Math.max(minGx * density, W * 0.045);
    const gy = Math.max(fs * 3.4 * density, H * 0.045);
    const rot = s.tileRot ?? -30;
    const R = Math.hypot(W, H) / 2 + Math.max(tw, fs * 2);
    ctx.translate(W / 2, H / 2);
    ctx.rotate((rot * Math.PI) / 180);
    let row = 0;
    for (let y = -R; y <= R; y += gy, row++) {
      for (let x = -R - (row % 2 ? gx / 2 : 0); x <= R; x += gx) {
        drawTextToken(ctx, s.text, x, y, fs, tw, s, dark);
      }
    }
  }
  ctx.restore();
}

/** Spesifikasi rasio crop timeline X otomatis untuk 1-4 foto. */
export function getXGuideSpec(index, total) {
  if (total === 2) return { ratio: 7 / 8, label: '7:8 (2 foto)' };
  if (total === 3) {
    return index === 0
      ? { ratio: 7 / 8, label: '7:8 (foto 1 dari 3)' }
      : { ratio: 16 / 9, label: `16:9 (foto ${index + 1} dari 3)` };
  }
  if (total >= 4) return { ratio: 16 / 9, label: `16:9 (${total} foto)` };
  return { ratio: 16 / 9, label: '16:9 (1 foto)' };
}

export function getGuideRect(W, H, ratio = 16 / 9) {
  if (W / H > ratio) {
    const gh = H;
    const gw = Math.min(W, H * ratio);
    return { x: (W - gw) / 2, y: 0, w: gw, h: gh };
  }
  const gw = W;
  const gh = Math.min(H, W / ratio);
  return { x: 0, y: (H - gh) / 2, w: gw, h: gh };
}

/** Koordinat snap (0..1) di sudut/tengah dengan menghormati area panduan crop jika aktif. */
export function getSnapCoords(posKey, W, H, guideRatio = 16 / 9, guideEnabled = false) {
  const box = guideEnabled && W && H ? getGuideRect(W, H, guideRatio) : { x: 0, y: 0, w: W || 1, h: H || 1 };
  const map = {
    tl: [0.14, 0.14],
    tr: [0.86, 0.14],
    c: [0.5, 0.5],
    bl: [0.14, 0.86],
    br: [0.86, 0.86]
  };
  const [rx, ry] = map[posKey] || map.c;
  return {
    x: (box.x + box.w * rx) / (W || 1),
    y: (box.y + box.h * ry) / (H || 1)
  };
}

/** Panduan area crop yang kira-kira terlihat di timeline X. Hanya untuk preview. */
export function drawGuide(ctx, W, H, ratio = 16 / 9, label = '16:9') {
  const { x, y, w, h } = getGuideRect(W, H, ratio);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  if (y > 0) {
    ctx.fillRect(0, 0, W, y);
    ctx.fillRect(0, y + h, W, H - y - h);
  }
  if (x > 0) {
    ctx.fillRect(0, y, x, h);
    ctx.fillRect(x + w, y, W - x - w, h);
  }
  ctx.strokeStyle = '#ffd600';
  const lw = Math.max(2, W / 400);
  ctx.lineWidth = lw;
  ctx.setLineDash([W / 60, W / 90]);
  ctx.strokeRect(x + lw / 2, y + lw / 2, Math.max(0, w - lw), Math.max(0, h - lw));

  const tagFont = Math.max(14, Math.round(W * 0.022));
  ctx.setLineDash([]);
  ctx.font = `700 ${tagFont}px ${FONTS.sans}`;
  const tw = ctx.measureText(label).width;
  const px = tagFont * 0.55;
  const py = tagFont * 0.35;
  const tx = x + lw * 2;
  const ty = y + lw * 2;
  ctx.fillStyle = '#ffd600';
  ctx.fillRect(tx, ty, tw + px * 2, tagFont + py * 2);
  ctx.fillStyle = '#111111';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(label, tx + px, ty + py);
  ctx.restore();
}
