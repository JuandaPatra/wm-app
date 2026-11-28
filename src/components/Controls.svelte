<script>
  import { settings, resetSettings } from '../lib/settings.svelte.js';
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

  <span class="lbl" id="lbl-mode">Gaya</span>
  <div class="seg" role="group" aria-labelledby="lbl-mode">
    <button class:on={settings.mode === 'single'} aria-pressed={settings.mode === 'single'} onclick={() => (settings.mode = 'single')}>Satu</button>
    <button class:on={settings.mode === 'tile'} aria-pressed={settings.mode === 'tile'} onclick={() => (settings.mode = 'tile')}>Berulang</button>
  </div>

  <label for="size">Ukuran</label>
  <input id="size" type="range" min="0.015" max="0.2" step="0.001" bind:value={settings.size} />

  <label for="op">Transparansi (opasitas)</label>
  <input id="op" type="range" min="0.1" max="1" step="0.01" bind:value={settings.opacity} />

  {#if settings.mode === 'single'}
    <label for="rot">Rotasi</label>
    <input id="rot" type="range" min="-45" max="45" step="1" bind:value={settings.rot} />
  {/if}

  <span class="lbl" id="lbl-color">Warna</span>
  <div class="seg" role="group" aria-labelledby="lbl-color">
    <button class:on={settings.color === '#ffffff'} aria-pressed={settings.color === '#ffffff'} onclick={() => (settings.color = '#ffffff')}>Putih</button>
    <button class:on={settings.color === '#000000'} aria-pressed={settings.color === '#000000'} onclick={() => (settings.color = '#000000')}>Hitam</button>
  </div>

  <label class="chk">
    <input type="checkbox" bind:checked={settings.guide} />
    Tampilkan panduan crop timeline X (16:9)
  </label>

  <button class="link" onclick={resetSettings}>Kembalikan pengaturan awal</button>
</div>
