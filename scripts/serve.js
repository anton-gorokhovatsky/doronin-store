import './build.js'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'

const root = resolve('dist')
const port = Number(process.env.PORT ?? 4183)
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2',
}
createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end()
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const file = resolve(root, '.' + path, extname(path) ? '' : 'index.html')
    const type = types[extname(file)]
    if (!type || !file.startsWith(root + sep)) return res.writeHead(404).end()
    const content = await readFile(file)
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(content)
  } catch {
    res.writeHead(404).end()
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
