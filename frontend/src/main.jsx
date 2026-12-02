import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { registerServiceWorker } from './pwaRegister'

// Register PWA service worker for 0% internet offline capability
registerServiceWorker()

// Auto-recover once from stale lazy chunk hashes across production deployments
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    try {
      const now = Date.now();
      const lastReload = Number(sessionStorage.getItem('gt_chunk_reload_ts') || '0');
      if (now - lastReload < 15000) return;
      sessionStorage.setItem('gt_chunk_reload_ts', String(now));
    } catch {
      return;
    }
    window.location.reload();
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
