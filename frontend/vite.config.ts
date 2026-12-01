import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { type Plugin, defineConfig } from 'vite'

/**
 * O GitHub Pages devolve o 404.html para qualquer caminho que não seja um arquivo. Sendo uma cópia
 * do index.html, o app abre em qualquer rota (ex.: F5 em /avaliaif/servidor/turmas/…) e o
 * roteador mostra a página certa.
 */
const spaFallback = (): Plugin => ({
  name: 'avaliaif-spa-404',
  apply: 'build',
  closeBundle() {
    const dist = resolve(import.meta.dirname, 'dist')
    copyFileSync(resolve(dist, 'index.html'), resolve(dist, '404.html'))
  },
})

// GitHub Pages publica o site em https://<usuário>.github.io/avaliaif/.
// VITE_BASE permite outro caminho (ex.: "/" num domínio próprio).
export default defineConfig(({ command }) => ({
  base: command === 'build' ? (process.env.VITE_BASE ?? '/avaliaif/') : '/',
  plugins: [react(), tailwindcss(), spaFallback()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  server: { port: 5173 },
}))
