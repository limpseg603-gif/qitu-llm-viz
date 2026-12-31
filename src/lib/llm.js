import { normalizeSpec } from './spec.js'

export function buildSystemPrompt(meta) {
  const cat = Object.entries(meta.categorical || {})
    .map(([k, v]) => `${k}：${v.slice(0, 24).join('、')}${v.length > 24 ? '…' : ''}`)
    .join('\n')

  return `你是「栖图」二手房数据可视化助手。把用户的中文问题翻译成一个严格的 JSON 图表规格，不要输出任何解释或 markdown。

数据集：宁波市二手房，共 ${meta.count} 条记录。
维度字段（可分组或筛选）：${meta.dimensions.join('、')}
度量字段（数值）：${meta.metrics.join('、')}
单位：总价=万元，单价=元/㎡，建筑面积/套内面积=㎡，总楼层=层。

维度常见取值：
${cat}

输出 JSON 结构（键名必须严格一致）：
{
  "chartType": "bar|hbar|pie|line|scatter|boxplot|map|violin",
  "title": "简短中文标题",
  "x": "维度字段名；散点图时为数值字段",
  "y": "度量字段名；表示数量时留空字符串",
  "agg": "count|sum|avg|median|min|max",
  "topN": 数字或 null,
  "sort": "asc|desc|none",
  "series": "可选的着色维度，没有则空字符串",
  "filters": [{"field": "维度字段名", "value": "取值"}]
}

规则：
1. 问“数量/多少/套数/几套”时 y 留空、agg=count；问“均价/平均”用 avg；问“最高/最低”用 max/min；问“中位”用 median；问“合计/总和”用 sum。
2. 问“排名/TopN/前 N/最多”时设置 topN 与 sort=desc。
3. “各区县”x=区县；“街道”x=街道；“楼层”x=楼层位置；“户型”x=户型结构；“面积与价格的关系/散点”→ chartType=scatter，x=建筑面积，y=总价。
4. 用户提到具体区县（如“鄞州区”）时加入 filters。
5. 用户说“按 X 着色/区分”时，把 X 填入 series（散点图尤其常见）。
6. “地图/分布”若强调地理，chartType=map，x=区县。
7. 只输出 JSON 对象本身，不要代码块围栏，不要多余文字。`
}

async function callLLM(cfg, messages) {
  const res = await fetch('/api/llm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      baseUrl: cfg.baseUrl,
      apiKey: cfg.apiKey,
      model: cfg.model,
      messages,
      temperature: 0.1,
      response_format: { type: 'json_object' }
    })
  })
  const text = await res.text()
  let payload = null
  try {
    payload = JSON.parse(text)
  } catch {
    throw new Error('接口返回非 JSON：' + text.slice(0, 100))
  }
  if (!res.ok) {
    const msg = (payload && payload.error && payload.error.message) || 'HTTP ' + res.status
    throw new Error(msg)
  }
  const content = payload && payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content
  if (!content) throw new Error('模型没有返回内容')
  return content
}

function extractJSON(content) {
  let s = String(content).trim()
  s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  const a = s.indexOf('{')
  const b = s.lastIndexOf('}')
  if (a >= 0 && b > a) s = s.slice(a, b + 1)
  return JSON.parse(s)
}

export async function specFromLLM(query, meta, cfg) {
  const messages = [
    { role: 'system', content: buildSystemPrompt(meta) },
    { role: 'user', content: query }
  ]
  const first = await callLLM(cfg, messages)
  try {
    return { spec: normalizeSpec(extractJSON(first), meta), raw: first, attempts: 1 }
  } catch {
    const retry = await callLLM(cfg, [
      ...messages,
      { role: 'assistant', content: String(first).slice(0, 300) },
      { role: 'user', content: '上面的输出不是合法 JSON。请只输出一个合法 JSON 对象，不要解释、不要代码块围栏。' }
    ])
    return { spec: normalizeSpec(extractJSON(retry), meta), raw: retry, attempts: 2 }
  }
}
