const FONT = '-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';

/** Gambar watermark ke ctx berukuran W×H. Semua ukuran relatif terhadap lebar W. */
export function drawWatermark(ctx, W, H, s) {
  if (!s.text || !s.text.trim()) return; // teks kosong: tidak ada yang digambar (juga mencegah loop tile tak berujung)
  const fs = s.size * W;
  ctx.save();
  ctx.globalAlpha = s.opacity;
  ctx.font = `700 ${fs}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = s.color;
  ctx.shadowColor = s.color === '#000000' ? 'rgba(255,255,255,.45)' : 'rgba(0,0,0,.45)';
  ctx.shadowBlur = fs * 0.15;
  ctx.shadowOffsetY = fs * 0.04;

  if (s.mode === 'single') {
    ctx.translate(s.x * W, s.y * H);
    ctx.rotate((s.rot * Math.PI) / 180);
    ctx.fillText(s.text, 0, 0);
  } else {
    const tw = ctx.measureText(s.text).width;
    const gx = tw * 1.7;
    const gy = fs * 3.4;
    const R = Math.hypot(W, H) / 2;
    ctx.translate(W / 2, H / 2);
    ctx.rotate((-30 * Math.PI) / 180);
    let row = 0;
    for (let y = -R; y <= R; y += gy, row++) {
      for (let x = -R - (row % 2 ? gx / 2 : 0); x <= R; x += gx) ctx.fillText(s.text, x, y);
    }
  }
  ctx.restore();
}

/** Panduan area 16:9 yang kira-kira terlihat di timeline X. Hanya untuk preview. */
export function drawGuide(ctx, W, H) {
  const gh = Math.min(H, (W * 9) / 16);
  const gy = (H - gh) / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.fillRect(0, 0, W, gy);
  ctx.fillRect(0, gy + gh, W, H - gy - gh);
  ctx.strokeStyle = 'rgba(29,155,240,.9)';
  ctx.lineWidth = Math.max(2, W / 400);
  ctx.setLineDash([W / 60, W / 90]);
  ctx.strokeRect(0, gy, W, gh);
  ctx.restore();
}
