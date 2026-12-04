import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/eczar/500.css';
import '@fontsource/eczar/700.css';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/500.css';
import '@fontsource/mukta/600.css';
import './styles/theme.css';
import './styles/app.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
