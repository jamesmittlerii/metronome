import { defineConfig } from 'vite'

// Relative base so the build works on GitHub Pages project sites
// (username.github.io/repo-name/) without hard-coding the repo name.
export default defineConfig({
  base: './',
  // Build into docs/ so GitHub Pages "Deploy from branch → /docs" works
  // without needing the Actions build_type setting.
  build: {
    outDir: 'docs',
    emptyOutDir: true,
  },
  server: {
    host: '127.0.0.1',
    port: 3847,
  },
  preview: {
    host: '127.0.0.1',
    port: 3847,
  },
})
