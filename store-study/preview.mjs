// Local review only. Serve this study, its screenshots and the existing catalog assets.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const files = /^\/(?:index\.html|turf\.webp|fonts\/ibm-plex-mono-(?:cyrillic|latin|latin-ext)-400-normal\.woff2|references\.html|compare\/[a-z\d-]+\.jpg|public\/(?:favicon\.png|wordmark\.svg|fonts\/unbounded\/(?:cyrillic|latin)\.woff2|images\/[a-z-]+\/[1-8](?:-small)?\.webp))$/
const types = {'.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.woff2':'font/woff2'}
const port = Number(process.env.PORT ?? 4272)
createServer(async (req,res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname.replace(/^\/$/, '/index.html')
    if (!files.test(path) || !['HEAD','GET'].includes(req.method)) return res.writeHead(404).end()
    const base = path.startsWith('/public/') ? '..' : '.'
    const bytes = await readFile(new URL(base + path, import.meta.url))
    res.writeHead(200, {'Content-Type':types[extname(path)], 'Cache-Control':'no-store'})
    res.end(bytes)
  } catch { res.writeHead(404).end() }
}).listen(port,'127.0.0.1',() => console.log('http://127.0.0.1:' + port + '/'))
