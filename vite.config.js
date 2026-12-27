import { defineConfig } from 'vite'

export default defineConfig({
  base: './', // GitHub Pages serves it from /momo-rave/
  build: { target: 'es2022', assetsInlineLimit: 0, sourcemap: false },
  server: { host: true },
})
