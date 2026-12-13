export default {
  base: './',
  server: { proxy: { '/api': 'http://127.0.0.1:4173' } },
  build: { chunkSizeWarningLimit: 1100 },
}
