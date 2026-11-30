<script>
  import {
    settings,
    presets,
    MAX_PRESETS,
    addPreset,
    removePreset,
    resetSettings
  } from '../lib/settings.svelte.js';

  let {
    activePhoto = null,
    photoCount = 0,
    guideSpec = { ratio: 16 / 9, label: '16:9' },
    onToggleCustomPos,
    onApplyPosToAll,
    onSnapPos
  } = $props();

  let trimmedText = $derived((settings.text || '').trim());
  let canSavePreset = $derived(trimmedText.length > 0 && !presets.includes(trimmedText) && presets.length < MAX_PRESETS);

  function densityLabel(v) {
    if (v <= 0.8) return 'Rapat';
    if (v >= 1.25) return 'Renggang';
    return 'Sedang';
  }
</script>

<div class="panel">
  <label for="txt">Teks watermark</label>
  <input
    id="txt"
    type="text"
    maxlength="40"
    bind:value={settings.text}
    autocapitalize="off"
    autocomplete="off"
    spellcheck="false"
  />

  <div class="presets" aria-label="Preset teks watermark">
    {#each presets as p (p)}
      <div class="preset-chip" class:on={settings.text === p}>
        <button type="button" class="preset-pick" onclick={() => (settings.text = p)} aria-pressed={settings.text === p}>
          {p}
        </button>
        <button type="button" class="preset-del" onclick={() => removePreset(p)} aria-label="Hapus preset {p}">×</button>
      </div>
    {/each}
    {#if trimmedText && !presets.includes(trimmedText)}
      <button
        type="button"
        class="preset-add"
        disabled={!canSavePreset}
        onclick={() => addPreset(trimmedText)}
      >
        {presets.length >= MAX_PRESETS ? `Maks. ${MAX_PRESETS} preset` : '+ Simpan preset'}
      </button>
    {/if}
  </div>

  <span class="lbl" id="lbl-mode">Gaya</span>
  <div class="seg" role="group" aria-labelledby="lbl-mode">
    <button type="button" class:on={settings.mode === 'single'} aria-pressed={settings.mode === 'single'} onclick={() => (settings.mode = 'single')}>Satu</button>
    <button type="button" class:on={settings.mode === 'tile'} aria-pressed={settings.mode === 'tile'} onclick={() => (settings.mode = 'tile')}>Berulang</button>
  </div>

  <span class="lbl" id="lbl-font">Font</span>
  <div class="seg" role="group" aria-labelledby="lbl-font">
    <button type="button" class:on={settings.font === 'sans'} aria-pressed={settings.font === 'sans'} onclick={() => (settings.font = 'sans')}>Sans</button>
    <button type="button" class:on={settings.font === 'display'} aria-pressed={settings.font === 'display'} onclick={() => (settings.font = 'display')}>Tebal</button>
    <button type="button" class:on={settings.font === 'mono'} aria-pressed={settings.font === 'mono'} onclick={() => (settings.font = 'mono')}>Mono</button>
    <button type="button" class:on={settings.font === 'serif'} aria-pressed={settings.font === 'serif'} onclick={() => (settings.font = 'serif')}>Serif</button>
  </div>

  <span class="lbl" id="lbl-style">Kontras teks</span>
  <div class="seg" role="group" aria-labelledby="lbl-style">
    <button type="button" class:on={settings.style === 'shadow'} aria-pressed={settings.style === 'shadow'} onclick={() => (settings.style = 'shadow')}>Bayangan</button>
    <button type="button" class:on={settings.style === 'outline'} aria-pressed={settings.style === 'outline'} onclick={() => (settings.style = 'outline')}>Garis tepi</button>
    <button type="button" class:on={settings.style === 'pill'} aria-pressed={settings.style === 'pill'} onclick={() => (settings.style = 'pill')}>Kotak</button>
  </div>

  <label for="size">Ukuran</label>
  <input id="size" type="range" min="0.015" max="0.2" step="0.001" bind:value={settings.size} />

  <label for="op">Transparansi (opasitas)</label>
  <input id="op" type="range" min="0.1" max="1" step="0.01" bind:value={settings.opacity} />

  {#if settings.mode === 'single'}
    <label for="rot">Rotasi ({settings.rot}°)</label>
    <input id="rot" type="range" min="-45" max="45" step="1" bind:value={settings.rot} />

    <span class="lbl" id="lbl-snap">Posisi cepat</span>
    <div class="snap-grid" role="group" aria-labelledby="lbl-snap">
      <button type="button" class="chip-btn" onclick={() => onSnapPos?.('tl')}>Kiri atas</button>
      <button type="button" class="chip-btn" onclick={() => onSnapPos?.('tr')}>Kanan atas</button>
      <button type="button" class="chip-btn" onclick={() => onSnapPos?.('c')}>Tengah</button>
      <button type="button" class="chip-btn" onclick={() => onSnapPos?.('bl')}>Kiri bawah</button>
      <button type="button" class="chip-btn" onclick={() => onSnapPos?.('br')}>Kanan bawah</button>
    </div>

    {#if photoCount > 1 || activePhoto?.pos}
      <label class="chk">
        <input type="checkbox" checked={!!activePhoto?.pos} onchange={(e) => onToggleCustomPos?.(e.currentTarget.checked)} />
        Atur posisi khusus hanya untuk foto ini
      </label>
      {#if activePhoto?.pos && photoCount > 1}
        <button type="button" class="link sub-btn" onclick={() => onApplyPosToAll?.()}>
          Terapkan posisi foto ini ke semua foto
        </button>
      {/if}
    {/if}
  {:else}
    <label for="tile-rot">Rotasi pola ({settings.tileRot}°)</label>
    <input id="tile-rot" type="range" min="-45" max="45" step="1" bind:value={settings.tileRot} />

    <label for="tile-density">Jarak pola ({densityLabel(settings.tileDensity)})</label>
    <input id="tile-density" type="range" min="0.6" max="1.6" step="0.05" bind:value={settings.tileDensity} />
  {/if}

  <span class="lbl" id="lbl-color">Warna</span>
  <div class="color-row">
    <div class="seg" role="group" aria-labelledby="lbl-color">
      <button type="button" class:on={settings.color === '#ffffff'} aria-pressed={settings.color === '#ffffff'} onclick={() => (settings.color = '#ffffff')}>Putih</button>
      <button type="button" class:on={settings.color === '#000000'} aria-pressed={settings.color === '#000000'} onclick={() => (settings.color = '#000000')}>Hitam</button>
      <button type="button" class:on={settings.color === '#ffd600'} aria-pressed={settings.color === '#ffd600'} onclick={() => (settings.color = '#ffd600')}>Kuning</button>
    </div>
    <label class="color-pick" title="Pilih warna kustom">
      <input type="color" bind:value={settings.color} aria-label="Pilih warna kustom" />
      <span>Lainnya</span>
    </label>
  </div>

  <label class="chk">
    <input type="checkbox" bind:checked={settings.guide} />
    Panduan crop timeline X ({guideSpec.label})
  </label>

  <button type="button" class="link" onclick={resetSettings}>Kembalikan pengaturan awal</button>
</div>
