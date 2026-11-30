<script>
  import { onMount } from 'svelte';
  import Preview from './components/Preview.svelte';
  import Controls from './components/Controls.svelte';
  import { settings, persist } from './lib/settings.svelte.js';
  import { loadPhoto, exportPhoto, exportPhotoPngBlob } from './lib/image.js';
  import { getXGuideSpec, getSnapCoords } from './lib/watermark.js';

  const MAX_PHOTOS = 4; // batas X per postingan

  let photos = $state.raw([]);
  let activeId = $state(null);
  let activeIndex = $derived.by(() => {
    const idx = photos.findIndex((p) => p.id === activeId);
    return idx >= 0 ? idx : 0;
  });
  let active = $derived(photos[activeIndex] ?? photos[0]);
  let guideSpec = $derived(getXGuideSpec(activeIndex, photos.length));
  let busy = $state(false);
  let toastMsg = $state('');
  let results = $state.raw([]); // [{name, url, w, h, size}]
  let fileInput = $state();
  let toastTimer;
  let prepared = null; // cache hasil ekspor: {key, files}

  // Simpan pengaturan otomatis setiap ada perubahan.
  $effect(() => {
    persist();
  });

  function toast(msg) {
    toastMsg = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toastMsg = ''), 5000);
  }

  function formatBytes(bytes) {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  // ---------- Foto ----------
  async function addFiles(list) {
    const files = [...list].filter((f) => !f.type || f.type.startsWith('image/'));
    if (!files.length) return;
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) return toast(`Maksimal ${MAX_PHOTOS} foto per postingan di X.`);
    busy = true;
    try {
      const loaded = [];
      for (const f of files.slice(0, room)) {
        try {
          loaded.push(await loadPhoto(f));
        } catch {
          toast('Ada foto yang tidak bisa dibuka (coba JPG atau PNG).');
        }
      }
      if (files.length > room) toast(`Hanya ${MAX_PHOTOS} foto yang dipakai (batas X).`);
      if (loaded.length) {
        photos = [...photos, ...loaded];
        activeId = loaded[0].id;
        clearResults();
      }
    } finally {
      busy = false;
    }
  }

  function removePhoto(id) {
    photos = photos.filter((p) => p.id !== id);
    if (activeId === id) activeId = photos[0]?.id ?? null;
    clearResults();
  }

  function movePhoto(id, delta) {
    const idx = photos.findIndex((p) => p.id === id);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= photos.length) return;
    const next = [...photos];
    [next[idx], next[target]] = [next[target], next[idx]];
    photos = next;
    clearResults();
  }

  function updateActivePos(x, y) {
    if (!active) return;
    photos = photos.map((p) => (p.id === active.id ? { ...p, pos: { x, y } } : p));
    clearResults();
  }

  function toggleCustomPos(enabled) {
    if (!active) return;
    const nextPos = enabled ? { x: settings.x, y: settings.y } : null;
    photos = photos.map((p) => (p.id === active.id ? { ...p, pos: nextPos } : p));
    clearResults();
  }

  function applyPosToAll() {
    if (!active?.pos) return;
    settings.x = active.pos.x;
    settings.y = active.pos.y;
    photos = photos.map((p) => ({ ...p, pos: null }));
    clearResults();
    toast('Posisi diterapkan ke semua foto.');
  }

  function snapPos(posKey) {
    if (!active) return;
    const { x, y } = getSnapCoords(posKey, active.fullW, active.fullH, guideSpec.ratio, settings.guide);
    if (active.pos) {
      updateActivePos(x, y);
    } else {
      settings.x = x;
      settings.y = y;
      clearResults();
    }
  }

  function onPick(e) {
    addFiles(e.currentTarget.files);
    e.currentTarget.value = '';
  }

  function onDrop(e) {
    e.preventDefault();
    if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
  }

  function onPaste(e) {
    const items = [...(e.clipboardData?.items || [])];
    const files = items
      .filter((it) => it.kind === 'file' && it.type.startsWith('image/'))
      .map((it) => it.getAsFile())
      .filter(Boolean);
    if (!files.length && e.clipboardData?.files?.length) {
      files.push(...[...e.clipboardData.files].filter((f) => f.type.startsWith('image/')));
    }
    if (!files.length) return;
    e.preventDefault();
    addFiles(files);
  }

  async function pasteFromClipboard() {
    if (busy) return;
    if (!navigator.clipboard?.read) {
      return toast('Tempel tombol tidak didukung browser ini. Gunakan Ctrl+V.');
    }
    try {
      const items = await navigator.clipboard.read();
      const files = [];
      let n = 1;
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const ext = imgType.split('/')[1]?.replace(/[^\w]/g, '') || 'png';
          files.push(new File([blob], `clipboard-${n++}.${ext}`, { type: imgType }));
        }
      }
      if (!files.length) return toast('Tidak ada gambar di clipboard.');
      await addFiles(files);
    } catch (e) {
      if (e?.name === 'NotAllowedError') {
        toast('Izin clipboard ditolak. Gunakan Ctrl+V untuk menempel.');
      } else {
        toast('Gagal membaca clipboard. Gunakan Ctrl+V.');
      }
    }
  }

  // ---------- Ekspor ----------
  function clearResults() {
    for (const r of results) URL.revokeObjectURL(r.url);
    results = [];
    prepared = null;
  }

  function showResults(files) {
    for (const r of results) URL.revokeObjectURL(r.url);
    // files berurutan sama dengan photos (lihat exportAll)
    results = files.map((f, i) => ({
      name: f.name,
      url: URL.createObjectURL(f),
      w: photos[i]?.fullW,
      h: photos[i]?.fullH,
      size: f.size
    }));
  }

  async function exportAll() {
    const s = $state.snapshot(settings);
    const key =
      JSON.stringify({ ...s, guide: 0 }) +
      '|' +
      photos.map((p) => `${p.id}:${p.pos?.x ?? ''},${p.pos?.y ?? ''}`).join('|');
    if (prepared && prepared.key === key) return prepared.files;
    const files = [];
    for (const p of photos) files.push(await exportPhoto(p, s)); // satu per satu: hemat memori
    prepared = { key, files };
    return files;
  }

  async function share() {
    if (busy || !photos.length) return;
    busy = true;
    let files;
    try {
      files = await exportAll();
    } catch {
      toast('Gagal membuat gambar. Coba lagi.');
      return;
    } finally {
      busy = false;
    }
    if (navigator.canShare && navigator.canShare({ files })) {
      try {
        await navigator.share({ files });
        return;
      } catch (e) {
        if (e?.name === 'AbortError') return;
        if (e?.name === 'NotAllowedError') {
          // Browser menganggap izin tap sudah kedaluwarsa karena proses lama. Hasil sudah di-cache.
          return toast('Foto sudah siap. Tap Bagikan sekali lagi.');
        }
      }
    }
    showResults(files);
    toast('Menu bagikan tidak tersedia. Unduh atau tekan lama hasil di bawah.');
  }

  async function copyActive() {
    if (busy || !active) return;
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
      return toast('Salin gambar tidak didukung browser ini. Gunakan Simpan.');
    }
    busy = true;
    try {
      const s = $state.snapshot(settings);
      const blob = await exportPhotoPngBlob(active, s);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast('Foto aktif disalin ke clipboard (siap Ctrl+V ke X).');
    } catch (e) {
      if (e?.name === 'NotAllowedError') {
        toast('Izin clipboard ditolak atau kedaluwarsa. Coba klik Salin sekali lagi.');
      } else {
        toast('Gagal menyalin ke clipboard. Gunakan Simpan.');
      }
    } finally {
      busy = false;
    }
  }

  async function save() {
    if (busy || !photos.length) return;
    busy = true;
    try {
      const files = await exportAll();
      showResults(files);
      for (const f of files) {
        const url = URL.createObjectURL(f);
        const a = document.createElement('a');
        a.href = url;
        a.download = f.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 15000);
        await new Promise((r) => setTimeout(r, 300));
      }
      toast('Diunduh. Jika ada yang terblokir browser, unduh satu per satu di bawah.');
    } catch {
      toast('Gagal membuat gambar. Coba lagi.');
    } finally {
      busy = false;
    }
  }

  // ---------- Share Target (Android, PWA terpasang): foto dari galeri -> "Bagikan" -> app ini ----------
  onMount(async () => {
    const params = new URLSearchParams(location.search);
    if (!params.has('shared') || !('caches' in window)) return;
    try {
      const cache = await caches.open('shared-files');
      const reqs = (await cache.keys()).sort((a, b) => a.url.localeCompare(b.url));
      const files = [];
      for (const r of reqs) {
        const res = await cache.match(r);
        const blob = await res.blob();
        const name = new URL(r.url).searchParams.get('n') || 'foto.jpg';
        files.push(new File([blob], name, { type: blob.type }));
        await cache.delete(r);
      }
      history.replaceState(null, '', location.pathname);
      if (files.length) await addFiles(files);
    } catch {}
  });
</script>

<svelte:window ondragover={(e) => e.preventDefault()} ondrop={onDrop} onpaste={onPaste} />

<header>
  <h1>Watermark Foto</h1>
</header>

<main>
  <input bind:this={fileInput} id="file" type="file" accept="image/*" multiple hidden onchange={onPick} />

  {#if !photos.length}
    <button type="button" id="drop" onclick={() => fileInput.click()} disabled={busy}>
      <b>{busy ? 'Memproses...' : 'Pilih foto'}</b>
      dari galeri, kamera, drag & drop, atau Ctrl+V (maksimal {MAX_PHOTOS})
    </button>
    <button type="button" class="btn sec paste-btn" onclick={pasteFromClipboard} disabled={busy}>
      Tempel gambar dari clipboard
    </button>
    <p class="note">Foto diproses di perangkat Anda dan tidak pernah diunggah ke server.</p>
  {:else}
    <Preview photo={active} {guideSpec} onUpdatePos={updateActivePos} />
    <p class="hint">Geser watermark dengan satu jari, cubit dua jari untuk ukuran. Tekan Ctrl+V kapan saja untuk menambah foto.</p>

    <div class="thumbs">
      {#each photos as p, idx (p.id)}
        <div class="thumb" class:on={p.id === active?.id}>
          <button
            type="button"
            class="pick"
            onclick={() => (activeId = p.id)}
            aria-label="Pilih foto {idx + 1}: {p.name}"
            aria-pressed={p.id === active?.id}
          >
            <img src={p.thumb} alt="" width="64" height="64" />
          </button>
          <button type="button" class="x" onclick={() => removePhoto(p.id)} aria-label="Hapus foto {p.name}">×</button>
        </div>
      {/each}
      {#if photos.length < MAX_PHOTOS}
        <button type="button" class="thumb add" onclick={() => fileInput.click()} disabled={busy} aria-label="Tambah foto">+</button>
      {/if}
    </div>

    {#if photos.length > 1 && active}
      <div class="reorder-bar">
        <span>Urutan di X: foto {activeIndex + 1} dari {photos.length}</span>
        <div class="reorder-btns">
          <button
            type="button"
            class="chip-btn"
            onclick={() => movePhoto(active.id, -1)}
            disabled={activeIndex === 0}
            aria-label="Geser foto ke kiri"
          >
            Geser kiri
          </button>
          <button
            type="button"
            class="chip-btn"
            onclick={() => movePhoto(active.id, 1)}
            disabled={activeIndex === photos.length - 1}
            aria-label="Geser foto ke kanan"
          >
            Geser kanan
          </button>
        </div>
      </div>
    {/if}

    <Controls
      activePhoto={active}
      photoCount={photos.length}
      {guideSpec}
      onToggleCustomPos={toggleCustomPos}
      onApplyPosToAll={applyPosToAll}
      onSnapPos={snapPos}
    />

    <div class="row action-row">
      <button type="button" class="btn" onclick={share} disabled={busy}>{busy ? 'Memproses...' : 'Bagikan'}</button>
      <button type="button" class="btn sec" onclick={copyActive} disabled={busy}>Salin</button>
      <button type="button" class="btn sec" onclick={save} disabled={busy}>Simpan</button>
    </div>
    {#if active}
      <p class="meta">
        Keluaran: {active.fullW} × {active.fullH} px, JPEG{results[activeIndex]
          ? ` (${formatBytes(results[activeIndex].size)})`
          : ' (maks. 5 MB)'}{active.downscaled
          ? ', diperkecil agar sesuai batas X'
          : ''}. Data lokasi (EXIF) dibuang.
      </p>
    {/if}

    {#if results.length}
      <section class="results" aria-label="Hasil ekspor">
        <p class="hint">Hasil akhir. Tekan lama gambar untuk simpan ke Galeri atau pakai tombol unduh per foto:</p>
        {#each results as r (r.url)}
          <div class="result-card">
            <img src={r.url} alt="Hasil {r.name}" width={r.w} height={r.h} />
            <div class="result-foot">
              <span class="result-meta">{r.name} ({formatBytes(r.size)})</span>
              <a class="btn sec dl-link" href={r.url} download={r.name}>Unduh</a>
            </div>
          </div>
        {/each}
      </section>
    {/if}
  {/if}
</main>

{#if toastMsg}
  <div class="toast" role="status">{toastMsg}</div>
{/if}
