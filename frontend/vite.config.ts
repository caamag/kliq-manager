import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// PWA já configurado: manifest + service worker gerados no build.
// Em dev fica desligado para não cachear nada durante o desenvolvimento.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logos/*.svg', 'icons/*.png'],
      manifest: {
        name: 'kliq manager',
        short_name: 'kliq manager',
        description: 'Agendamentos online para o seu estabelecimento.',
        lang: 'pt-BR',
        theme_color: '#031C04',
        background_color: '#F6F8F4',
        display: 'standalone',
        start_url: '/admin',
        icons: [
          { src: '/icons/kliq-icone-app-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/kliq-icone-app-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/kliq-icone-app-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api/],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
