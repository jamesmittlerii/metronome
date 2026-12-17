import { defineConfig } from 'vite'

// Relative base so the build works on GitHub Pages project sites
// (username.github.io/repo-name/) without hard-coding the repo name.
export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 3847,
  },
  preview: {
    host: '127.0.0.1',
    port: 3847,
  },
})
