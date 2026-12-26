import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Shared state, sound and data must exist only once. Patching them into a running page would
// leave old and new copies side by side, so changes to these files reload the page instead.
const reloadSharedCode = {
  name: 'reload-shared-code',
  hotUpdate({ file }) {
    if (this.environment.name !== 'client' || !/\/src\/.*\.js$/.test(file)) return
    this.environment.hot.send({ type: 'full-reload' })
    return []
  },
}

export default defineConfig({
  plugins: [react(), reloadSharedCode],
  // Wait until a file is completely saved before serving it.
  server: { watch: { awaitWriteFinish: { stabilityThreshold: 80, pollInterval: 20 } } },
  build: { chunkSizeWarningLimit: 1500 },
})
