import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// task-tracker/index.html is its own page, built next to the portfolio. Static
// hosts serve it at /task-tracker; this makes the dev and preview servers do
// the same.
function taskTrackerPath(): Plugin {
  const rewrite = (req: { url?: string }, _res: unknown, next: () => void) => {
    const [path, query] = (req.url ?? '').split('?')
    if (path === '/task-tracker' || path === '/task-tracker/') {
      req.url = '/task-tracker/index.html' + (query ? `?${query}` : '')
    }
    next()
  }
  return {
    name: 'task-tracker-path',
    configureServer(server) {
      server.middlewares.use(rewrite)
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), taskTrackerPath()],
  build: {
    rollupOptions: {
      input: { main: 'index.html', 'task-tracker': 'task-tracker/index.html' },
    },
  },
})
