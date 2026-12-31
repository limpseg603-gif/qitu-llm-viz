import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const envPath = path.join(__dirname, '..', '.env')
const env = {}
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf-8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim()
  }
}
const key = env.DEEPSEEK_API_KEY
if (!key) {
  console.error('未找到 DEEPSEEK_API_KEY，请检查 .env')
  process.exit(1)
}
const base = (env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, '')
const model = env.DEEPSEEK_MODEL || 'deepseek-chat'

const t0 = Date.now()
const r = await fetch(base + '/chat/completions', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
  body: JSON.stringify({
    model,
    messages: [{ role: 'user', content: '只回复两个字：可用' }],
    max_tokens: 16,
    temperature: 0,
    stream: false
  })
})
const ms = Date.now() - t0
const text = await r.text()
console.log('HTTP', r.status, '| 延迟', ms + 'ms', '| 模型', model)
console.log('响应片段:', text.slice(0, 300))
