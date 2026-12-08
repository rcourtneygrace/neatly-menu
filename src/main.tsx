import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/figtree';
import '@fontsource-variable/figtree/wght-italic.css';
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource-variable/fraunces/opsz-italic.css';
import './styles/tokens.css';
import './styles/type.css';
import './styles/base.css';
import { registerSW } from 'virtual:pwa-register';
import { setRegistration } from './appUpdate';
import App from './App';
import { db } from './data/db';
import { ensureSeeded } from './data/seed';
import { startSyncLoop } from './data/sync';

// Offline copy + updates. A Home Screen app may stay open for days, so look for a new version
// whenever it comes back to the screen (and hourly); a new version reloads the app by itself.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    setRegistration(registration);
    const check = () => {
      if (navigator.onLine) registration.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
    setInterval(check, 60 * 60 * 1000);
  },
});

async function start() {
  // Ask the browser to keep our data even when storage runs low.
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* not supported; data is still saved */
  }
  await ensureSeeded();
  startSyncLoop();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

start().catch((err) => {
  console.error(err);
  db.close();
  document.getElementById('root')!.textContent = 'Menu by Tidy Folk could not open its storage. Please reload the app.';
});
