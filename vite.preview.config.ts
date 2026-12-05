// Builds the whole application as ONE self-contained HTML file for previews:
// demo data, in-memory routing, Uzbek interface by default. Not used for deployment.
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { 'import.meta.env.VITE_PREVIEW': JSON.stringify('1') },
  envPrefix: 'DINUPHARM_PREVIEW_ONLY_',
  build: {
    outDir: 'dist-preview',
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 100_000,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
