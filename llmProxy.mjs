import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function loadEnv() {
  const p = path.join(__dirname, '.env')
  const out = {}
  if (!fs.existsSync(p)) return out
  for (const line of fs.readFileSync(p, 'utf-8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '').trim()
  }
  return out
}

const ENV = loadEnv()

function json(res, code, obj) {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(obj))
}

export async function llmProxyHandler(req, res) {
  // 供前端查询“服务端是否已配置 Key”（不回显 Key 本身）
  if (req.method === 'GET') {
    return json(res, 200, {
      configured: Boolean(ENV.DEEPSEEK_API_KEY),
      model: ENV.DEEPSEEK_MODEL || 'deepseek-chat',
      baseUrl: ENV.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1'
    })
  }
  if (req.method !== 'POST') return json(res, 405, { error: { message: 'Method Not Allowed' } })

  let body = ''
  req.on('data', (c) => {
    body += c
    if (body.length > 2e6) req.destroy()
  })
  req.on('end', async () => {
    try {
      const payload = JSON.parse(body || '{}')
      const baseUrl = String(payload.baseUrl || ENV.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, '')
      const apiKey = String(payload.apiKey || ENV.DEEPSEEK_API_KEY || '')
      const model = String(payload.model || ENV.DEEPSEEK_MODEL || 'deepseek-chat')
      if (!apiKey) {
        return json(res, 400, { error: { message: '缺少 API Key：请在设置面板填写，或在项目 .env 中配置 DEEPSEEK_API_KEY' } })
      }
      const upstream = await fetch(baseUrl + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + apiKey
        },
        body: JSON.stringify({
          model,
          messages: payload.messages,
          temperature: payload.temperature ?? 0.1,
          ...(payload.response_format ? { response_format: payload.response_format } : {})
        })
      })
      const text = await upstream.text()
      res.statusCode = upstream.status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(text)
    } catch (e) {
      json(res, 502, { error: { message: String((e && e.message) || e) } })
    }
  })
}
