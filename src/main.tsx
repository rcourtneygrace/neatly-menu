import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/figtree';
import '@fontsource-variable/figtree/wght-italic.css';
import './styles/tokens.css';
import './styles/type.css';
import './styles/base.css';
import App from './App';
import { db } from './data/db';
import { ensureSeeded } from './data/seed';

async function start() {
  // Ask the browser to keep our data even when storage runs low.
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* not supported; data is still saved */
  }
  await ensureSeeded();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

start().catch((err) => {
  console.error(err);
  db.close();
  document.getElementById('root')!.textContent = 'Neatly Menu could not open its storage. Please reload the app.';
});
