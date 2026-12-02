import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import './index.css';
import { registerServiceWorker } from './registerServiceWorker.ts';

const PublicSignaturePage = lazy(() =>
  import('./components/tools/PublicSignaturePage').then((m) => ({ default: m.PublicSignaturePage })),
);

function getPublicSignToken(): string | null {
  if (typeof window === 'undefined') return null;
  const pathMatch = window.location.pathname.match(/^\/sign\/([^/?#]+)\/?$/);
  if (pathMatch && pathMatch[1]) {
    return decodeURIComponent(pathMatch[1]);
  }
  const params = new URLSearchParams(window.location.search);
  const queryToken = params.get('sign');
  return queryToken ? queryToken.trim() : null;
}

const publicSignToken = getPublicSignToken();

if (!publicSignToken) {
  registerServiceWorker();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {publicSignToken ? (
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-xs font-bold text-slate-500">
              Memuat dokumen tanda tangan...
            </div>
          }
        >
          <PublicSignaturePage token={publicSignToken} />
        </Suspense>
      ) : (
        <App />
      )}
    </ErrorBoundary>
  </StrictMode>,
);

(window as any).__liva_app_mounted = true;
