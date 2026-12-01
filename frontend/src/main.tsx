import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
import { AuthProvider } from './contexts/AuthContext.tsx'
import './index.css'

// Endereços limpos (https://…/avaliaif/servidor/…). O GitHub Pages não reescreve rotas, então o
// build publica uma cópia do index.html como 404.html: qualquer caminho carrega o app.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '')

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
