import { mount } from 'svelte';
import '@fontsource/archivo-black/latin-400.css';
import './app.css';
import App from './App.svelte';

mount(App, { target: document.getElementById('app') });

// Service worker hanya di build produksi (offline + Share Target Android).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
