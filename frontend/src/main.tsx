import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
import { AuthProvider } from './contexts/AuthContext.tsx'
import { basename, restoreRouteFromQuery } from './routing.ts'
import './index.css'

// Endereços limpos (https://…/avaliaif/servidor/…). O GitHub Pages não reescreve rotas: veja
// `spaFallback` em vite.config.ts e `src/routing.ts`.
restoreRouteFromQuery()

// Links antigos com "#/" (inclusive QR Codes já impressos) viram o endereço equivalente sem "#".
if (window.location.hash.startsWith('#/')) {
  window.history.replaceState(null, '', `${basename}${window.location.hash.slice(1)}`)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={basename || '/'}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
