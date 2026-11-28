<script>
  import { onMount } from 'svelte';
  import Preview from './components/Preview.svelte';
  import Controls from './components/Controls.svelte';
  import { settings, persist } from './lib/settings.svelte.js';
  import { loadPhoto, exportPhoto } from './lib/image.js';

  const MAX_PHOTOS = 4; // batas X per postingan

  let photos = $state.raw([]);
  let activeId = $state(null);
  let active = $derived(photos.find((p) => p.id === activeId) ?? photos[0]);
  let busy = $state(false);
  let toastMsg = $state('');
  let results = $state.raw([]); // [{name, url}]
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

  function onPick(e) {
    addFiles(e.currentTarget.files);
    e.currentTarget.value = '';
  }

  function onDrop(e) {
    e.preventDefault();
    if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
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
    results = files.map((f, i) => ({ name: f.name, url: URL.createObjectURL(f), w: photos[i]?.fullW, h: photos[i]?.fullH }));
  }

  async function exportAll() {
    const s = $state.snapshot(settings);
    const key = JSON.stringify({ ...s, guide: 0 }) + photos.map((p) => p.id).join();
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
    toast('Menu bagikan tidak tersedia. Tekan lama gambar hasil untuk menyimpan.');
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
      toast('Diunduh. Di iPhone, agar masuk Galeri: pakai Bagikan lalu Simpan Gambar.');
    } catch {
      toast('Gagal membuat gambar. Coba lagi.');
    } finally {
      busy = false;
    }
  }

  // ---------- Share Target (Android, PWA terpasang): foto dari galeri → "Bagikan" → app ini ----------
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

<svelte:window ondragover={(e) => e.preventDefault()} ondrop={onDrop} />

<header>
  <h1>Watermark Foto</h1>
</header>

<main>
  <input bind:this={fileInput} id="file" type="file" accept="image/*" multiple hidden onchange={onPick} />

  {#if !photos.length}
    <button id="drop" onclick={() => fileInput.click()} disabled={busy}>
      <b>{busy ? 'Memproses…' : 'Pilih foto'}</b>
      dari galeri atau kamera (maksimal {MAX_PHOTOS})
    </button>
    <p class="note">Foto diproses di perangkat Anda dan tidak pernah diunggah ke server.</p>
  {:else}
    <Preview photo={active} />
    <p class="hint">Geser watermark dengan satu jari, cubit dengan dua jari untuk mengubah ukuran.</p>

    <div class="thumbs">
      {#each photos as p (p.id)}
        <div class="thumb" class:on={p.id === active?.id}>
          <button class="pick" onclick={() => (activeId = p.id)} aria-label="Pilih foto {p.name}" aria-pressed={p.id === active?.id}>
            <img src={p.thumb} alt="" width="64" height="64" />
          </button>
          <button class="x" onclick={() => removePhoto(p.id)} aria-label="Hapus foto {p.name}">×</button>
        </div>
      {/each}
      {#if photos.length < MAX_PHOTOS}
        <button class="thumb add" onclick={() => fileInput.click()} disabled={busy} aria-label="Tambah foto">+</button>
      {/if}
    </div>

    <Controls />

    <div class="row">
      <button class="btn" onclick={share} disabled={busy}>{busy ? 'Memproses…' : 'Bagikan'}</button>
      <button class="btn sec" onclick={save} disabled={busy}>Simpan</button>
    </div>
    {#if active}
      <p class="meta">
        Keluaran: {active.fullW} × {active.fullH} px, JPEG (di bawah 5 MB){active.downscaled
          ? ', diperkecil agar sesuai batas X'
          : ''}. Data lokasi (EXIF) dibuang.
      </p>
    {/if}

    {#if results.length}
      <section class="results">
        <p class="hint">Hasil akhir. Tekan lama gambar untuk menyimpan ke Galeri atau membagikan.</p>
        {#each results as r (r.url)}
          <img src={r.url} alt="Hasil {r.name}" width={r.w} height={r.h} />
        {/each}
      </section>
    {/if}
  {/if}
</main>

{#if toastMsg}
  <div class="toast" role="status">{toastMsg}</div>
{/if}
