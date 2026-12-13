import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
export default defineConfig({
  main: { plugins: [externalizeDepsPlugin({exclude:['yauzl','yazl']})], build: { outDir: resolve(__dirname, 'out-trace/main'), rollupOptions: { input: { index: resolve(__dirname, 'src/trace/main.ts'), 'file-worker': resolve(__dirname, 'src/trace/file-worker.ts'), 'media-runner': resolve(__dirname, 'src/trace/media-runner.ts'), 'report-worker': resolve(__dirname,'src/trace/report-worker.ts') } } } },
  preload: { plugins: [externalizeDepsPlugin()], build: { outDir: resolve(__dirname, 'out-trace/preload'), rollupOptions: { input: { index: resolve(__dirname, 'src/trace/preload.ts') } } } },
  renderer: { root: 'src/trace/renderer', plugins: [react()], build: { assetsInlineLimit: 0, outDir: resolve(__dirname, 'out-trace/renderer'), rollupOptions: { input: resolve(__dirname, 'src/trace/renderer/index.html') } } },
})
