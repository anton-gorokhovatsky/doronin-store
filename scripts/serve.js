import './build.js'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { homePath } from '../src/scripts/model.js'

const root = resolve('dist')
const port = Number(process.env.PORT ?? 4183)
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
}
createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end()
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (!path.startsWith(homePath)) return res.writeHead(404).end()
    const file = resolve(root, path.slice(homePath.length), extname(path) ? '' : 'index.html')
    const type = types[extname(file)]
    if (!type || !file.startsWith(root + sep)) return res.writeHead(404).end()
    const content = await readFile(file)
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(content)
  } catch {
    if(process.env.SITE_BASE_PATH!==undefined){
      const errorPage=await readFile(resolve(root,'404.html')).catch(()=>null)
      if(errorPage)return res.writeHead(404,{'Content-Type':types['.html']}).end(errorPage)
    }
    res.writeHead(404).end()
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + homePath))
