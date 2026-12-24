import { exec } from 'node:child_process'
import { readFile } from 'node:fs/promises'

const host = '127.0.0.1'
const defaultPort = 4173
const index = await readFile('dist/index.html')

// Only reuse a server if it serves this build, including its hashed asset names.
async function probe(port) {
  try {
    const response = await fetch(`http://${host}:${port}/`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(1500),
    })
    if (response.status !== 200 || !response.body) {
      await response.body?.cancel()
      return 'busy'
    }
    let offset = 0
    for await (const chunk of response.body) {
      if (!index.subarray(offset, offset + chunk.length).equals(chunk)) return 'busy'
      offset += chunk.length
    }
    return offset === index.length ? 'lexrill' : 'busy'
  } catch {
    // Connection errors differ across Windows versions. Vite checks the bind.
    return 'start'
  }
}

let port = defaultPort
let state = await probe(port)
// Check consecutive occupied ports so a second launch can also reuse a fallback.
while (state === 'busy' && port < defaultPort + 10) {
  port++
  state = await probe(port)
}

if (state === 'lexrill') {
  console.log('Lexrill is already running.')
} else {
  const { preview } = await import('vite')
  const server = await preview({ preview: { host, port, strictPort: false, open: false } })
  port = server.httpServer.address().port
  console.log('Keep this window open. Press Ctrl+C to stop Lexrill.')
}
const url = `http://${host}:${port}/`
console.log('Lexrill -', url)
if (port !== defaultPort) {
  console.log('Port 4173 is occupied. Progress is stored separately for each port.')
}
if (process.env.BROWSER !== 'none') {
  exec(`start "" "${url}"`, { windowsHide: true }, (error) => {
    if (error) console.error('Open this address in your browser:', url)
  })
}
