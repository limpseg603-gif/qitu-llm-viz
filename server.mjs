import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { llmProxyHandler } from './llmProxy.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.join(__dirname, 'dist')
const PORT = Number(process.env.PORT || 5274)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
}

http
  .createServer((req, res) => {
    const url = req.url || '/'
    if (url.startsWith('/api/llm')) return llmProxyHandler(req, res)

    let p = decodeURIComponent(url.split('?')[0])
    if (p === '/') p = '/index.html'
    const fp = path.join(DIST, p)
    if (!fp.startsWith(DIST)) {
      res.statusCode = 403
      return res.end('Forbidden')
    }
    if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
      res.setHeader('Content-Type', MIME[path.extname(fp)] || 'application/octet-stream')
      return fs.createReadStream(fp).pipe(res)
    }
    const idx = path.join(DIST, 'index.html')
    if (fs.existsSync(idx)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      return fs.createReadStream(idx).pipe(res)
    }
    res.statusCode = 404
    res.end('Not found')
  })
  .listen(PORT, () => {
    console.log('栖图已启动: http://localhost:' + PORT)
  })
