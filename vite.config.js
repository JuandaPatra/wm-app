import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// base './' membuat hasil build memakai path relatif,
// jadi bisa di-deploy ke https://USER.github.io/NAMA-REPO/ tanpa konfigurasi tambahan.
export default defineConfig({
  base: './',
  plugins: [svelte()],
  build: { target: 'es2020' }
});
