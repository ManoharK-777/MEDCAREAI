import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: {
        name: 'MediCare App',
        short_name: 'MediCare',
        description: 'Smart Medicine Reminder System',
        theme_color: '#ffffff',
        icons: [
          {
            src: 'vite.svg', // Placeholder
            sizes: '192x192',
            type: 'image/svg+xml'
          },
          {
            src: 'vite.svg',
            sizes: '512x512',
            type: 'image/svg+xml'
          }
        ]
      }
    })
  ],
  server: {
    host: true, // Listen on all network interfaces
    allowedHosts: true, // Allow tunnel URLs
    cors: true // Prevent CORS issues from tunnels
  }
})
