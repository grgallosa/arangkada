import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

// Lightweight diagnostics for a static host: log global failures to the
// console (no remote reporting endpoint) without masking them.
window.addEventListener('error', (event) => {
  console.error('[Arangkada] window error', event.message || event.error || '');
});
window.addEventListener('unhandledrejection', (event) => {
  console.error('[Arangkada] unhandled rejection', event.reason || '');
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);

// Offline support: the service worker is only registered in production builds.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* app still works online */ });
  });
}
