import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { codeInspectorPlugin } from 'code-inspector-plugin'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const configuredApiUrl = String(env.VITE_API_URL || 'http://localhost:3000').trim()
  const apiUrl = (/^https?:\/\//i.test(configuredApiUrl)
    ? configuredApiUrl
    : `https://${configuredApiUrl}`
  ).replace(/\/+$/, '')

  return {
    define: {
      'import.meta.env.VITE_API_URL': JSON.stringify(apiUrl),
    },
    plugins: [
      react(),
      codeInspectorPlugin({
        bundler: 'vite',
      }),
    ],
  }
})
