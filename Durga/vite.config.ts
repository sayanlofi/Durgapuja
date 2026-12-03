import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => {
  const plugins = [react(), tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',          // auto-installs SW, auto-updates app
      includeAssets: ['favicon.svg'],
      manifest: {
        id: '/',
        name: 'DURGA BARI | দুর্গা বাড়ি',
        short_name: 'Durga Bari',
        description: 'Ekta Poribar, Chaar-ti Utsob — Durga Puja, Dol, Kali Puja & Group Tours.',
        theme_color: '#B8252A',
        background_color: '#FBF3E4',
        display: 'standalone',
        orientation: 'portrait',
        lang: 'bn',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'Durga/public/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'Durga/public/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,ico,woff2}'],
        navigateFallback: '/offline.html',
        navigateFallbackDenylist: [/^\/api/],   // keep chat/admin APIs live, never cached
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024, // your three.js bundle is big
      },
    }),
  ];
  try {
    // @ts-ignore
    const m = await import('./.vite-source-tags.js');
    plugins.push(m.sourceTags());
  } catch {}

  const env = loadEnv(mode, process.cwd(), ['VITE_', 'NEXT_PUBLIC_']);
  const processEnvDefines: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    processEnvDefines[`process.env.${key}`] = JSON.stringify(value);
  }

  return {
    plugins,
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: processEnvDefines,
  };
})
