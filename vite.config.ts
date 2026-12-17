import { defineConfig } from 'vite'
import { cpSync, copyFileSync, rmSync, mkdirSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

// Copy the Vite build to the repo root so GitHub Pages (branch → /) can
// serve it. The live site settings use the repository root, not /docs.
function syncPagesRoot() {
  return {
    name: 'sync-pages-root',
    closeBundle() {
      const dist = resolve('dist')
      const assets = resolve('assets')
      if (!existsSync(dist)) return

      rmSync(assets, { recursive: true, force: true })
      mkdirSync(assets, { recursive: true })
      cpSync(resolve(dist, 'assets'), assets, { recursive: true })
      copyFileSync(resolve(dist, 'index.html'), resolve('index.html'))
      const favicon = resolve(dist, 'favicon.svg')
      if (existsSync(favicon)) {
        copyFileSync(favicon, resolve('favicon.svg'))
      }
      // Stop Jekyll from ignoring files on GitHub Pages
      copyFileSync(resolve('public/.nojekyll'), resolve('.nojekyll'))
    },
  }
}

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  plugins: [syncPagesRoot()],
  server: {
    host: '127.0.0.1',
    port: 3847,
  },
  preview: {
    host: '127.0.0.1',
    port: 3847,
  },
})
