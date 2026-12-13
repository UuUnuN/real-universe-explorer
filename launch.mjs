import { server } from './server.mjs'
import { spawn } from 'node:child_process'
const open = () =>
  spawn(
    'powershell.exe',
    ['-NoProfile', '-Command', "Start-Process 'http://127.0.0.1:" + server.address().port + "/'"],
    { windowsHide: true },
  )
if (server.listening) open()
else server.once('listening', open)
server.on('error', async (e) => {
  if (e.code !== 'EADDRINUSE') throw e
  const url = 'http://127.0.0.1:' + (process.env.PORT || 4173)
  try {
    if ((await fetch(url + '/api/health')).ok) {
      console.log('Already running', url)
      spawn('powershell.exe', ['-NoProfile', '-Command', "Start-Process '" + url + "/'"], {
        windowsHide: true,
      })
      return
    }
  } catch {}
  console.error('Port in use. Set PORT to another port and retry.')
})
