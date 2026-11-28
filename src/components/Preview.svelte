<script>
  import { settings } from '../lib/settings.svelte.js';
  import { drawWatermark, drawGuide } from '../lib/watermark.js';

  let { photo } = $props();
  let cv = $state();

  // Gambar ulang setiap kali foto atau pengaturan berubah.
  $effect(() => {
    if (!cv || !photo) return;
    const { base } = photo;
    if (cv.width !== base.width || cv.height !== base.height) {
      cv.width = base.width;
      cv.height = base.height;
    }
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(base, 0, 0);
    drawWatermark(ctx, cv.width, cv.height, settings);
    if (settings.guide) drawGuide(ctx, cv.width, cv.height);
  });

  // ---- Geser (1 jari) dan cubit (2 jari) ----
  const pointers = new Map();
  let startDist = 1;
  let startSize = 0.05;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const dist = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  };

  function down(e) {
    cv.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      startDist = dist();
      startSize = settings.size;
    }
  }

  function move(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const r = cv.getBoundingClientRect();
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size === 1 && settings.mode === 'single') {
      settings.x = clamp(settings.x + dx / r.width, 0, 1);
      settings.y = clamp(settings.y + dy / r.height, 0, 1);
    } else if (pointers.size === 2) {
      settings.size = clamp((startSize * dist()) / startDist, 0.015, 0.2);
    }
  }

  function up(e) {
    pointers.delete(e.pointerId);
  }

  // Alternatif keyboard untuk geser: tombol panah (Shift = langkah besar).
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function key(e) {
    const d = ARROWS[e.key];
    if (!d || settings.mode !== 'single') return;
    e.preventDefault();
    const step = e.shiftKey ? 0.05 : 0.01;
    settings.x = clamp(settings.x + d[0] * step, 0, 1);
    settings.y = clamp(settings.y + d[1] * step, 0, 1);
  }
</script>

<div class="canvas-wrap">
  <canvas
    bind:this={cv}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
    onkeydown={key}
    tabindex={settings.mode === 'single' ? 0 : -1}
    role={settings.mode === 'single' ? 'application' : 'img'}
    aria-label={settings.mode === 'single'
      ? 'Pratinjau foto dengan watermark. Tombol panah menggeser watermark.'
      : 'Pratinjau foto dengan watermark'}
  ></canvas>
</div>
