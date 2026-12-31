import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildSystemPrompt } from '../src/lib/llm.js'
import { normalizeSpec } from '../src/lib/spec.js'
import { buildChart } from '../src/lib/engine.js'

const data = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../public/data.json', import.meta.url)), 'utf-8'))
const { meta, rows } = data

const queries = [
  '各区县二手房房源数量，用横向柱状图',
  '各区域二手房平均单价，用柱状图',
  '房源数量最多的前10个街道，用饼图',
  '建筑面积与总价的关系，用散点图，按楼层位置着色',
  '各区域单价的分布，用小提琴图',
  '用地图展示各区县房源数量'
]

let pass = 0
for (const q of queries) {
  const messages = [
    { role: 'system', content: buildSystemPrompt(meta) },
    { role: 'user', content: q }
  ]
  try {
    const res = await fetch('http://localhost:5273/api/llm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, temperature: 0.1, response_format: { type: 'json_object' } })
    })
    const text = await res.text()
    const payload = JSON.parse(text)
    if (!res.ok) throw new Error((payload.error && payload.error.message) || 'HTTP ' + res.status)
    let content = payload.choices[0].message.content
    content = String(content).replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
    const a = content.indexOf('{')
    const b = content.lastIndexOf('}')
    if (a >= 0 && b > a) content = content.slice(a, b + 1)
    const spec = normalizeSpec(JSON.parse(content), meta)
    const out = buildChart(spec, rows, meta)
    if (!out.option) throw new Error('无 option：' + out.insight)
    const stype = out.option.series && out.option.series[0] && out.option.series[0].type
    pass++
    console.log('PASS |', q)
    console.log('     ->', JSON.stringify(spec))
    console.log('     -> series.type =', stype, '| 分组', out.groups, '|', out.insight)
  } catch (e) {
    console.log('FAIL |', q, '|', e.message)
  }
}
console.log(`\n结果：${pass}/${queries.length} 通过`)
