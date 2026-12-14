import { createServer } from 'vite'

// Keep browser tests isolated even when a developer has a deployment URL in .env.
export function testServer() {
  return createServer({
    root: new URL('.', import.meta.url).pathname,
    envDir: false,
    define: {
      'import.meta.env.VITE_API_URL': JSON.stringify(
        'http://127.0.0.1:5000/api',
      ),
    },
    server: { port: 5173, strictPort: true },
  })
}
