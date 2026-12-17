import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/eczar/500.css';
import '@fontsource/eczar/700.css';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/500.css';
import '@fontsource/mukta/600.css';
import './styles/theme.css';
import './styles/app.css';
import './styles/phone.css';
import './install';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline use, in the built app only: the dev server's files change under it.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch((error: unknown) => console.warn('Offline use unavailable:', error));
  });
}
