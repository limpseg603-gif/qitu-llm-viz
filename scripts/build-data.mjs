import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SRC = path.join(ROOT, 'data-source', 'lianjia_clean.csv')
const OUT = path.join(ROOT, 'public', 'data.json')

/** 支持引号、逗号与换行的 CSV 解析 */
function parseCSV(text) {
  const rows = []
  let row = []
  let field = ''
  let inQ = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++ } else { inQ = false }
      } else field += c
      continue
    }
    if (c === '"') { inQ = true; continue }
    if (c === ',') { row.push(field); field = ''; continue }
    if (c === '\r') continue
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; continue }
    field += c
  }
  if (field.length || row.length) { row.push(field); rows.push(row) }
  return rows
}

const CN = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
function cn2int(s) {
  s = String(s || '').trim()
  if (!s) return null
  if (/^\d+$/.test(s)) return Number(s)
  if (s === '十') return 10
  if (s.includes('十')) {
    const [l, r] = s.split('十')
    const tens = l ? (CN[l] ?? 1) * 10 : 10
    const ones = r ? (CN[r] ?? 0) : 0
    return tens + ones
  }
  return CN[s] ?? null
}

function toNum(v) {
  if (v == null) return null
  const m = String(v).replace(/,/g, '').match(/-?\d+(\.\d+)?/)
  return m ? Number(m[0]) : null
}

const raw = fs.readFileSync(SRC, 'utf-8').replace(/^\uFEFF/, '')
const table = parseCSV(raw)
const header = table[0]
const idx = Object.fromEntries(header.map((h, i) => [h.trim(), i]))

const records = []
for (let r = 1; r < table.length; r++) {
  const row = table[r]
  if (!row || row.length < 5) continue
  const get = (k) => String(row[idx[k]] ?? '').trim()
  const region = get('所在区域')
  if (!region) continue

  const parts = region.split(/[\s\u00a0]+/).filter(Boolean)
  const 区县 = parts[0] || ''
  const 街道 = parts.slice(1).join(' ') || ''

  const fm = get('所在楼层').match(/(高|中|低)楼层\s*[（(]\s*共\s*(\d+)\s*层\s*[)）]/)
  const hm = get('房屋户型').match(/(\d+)\s*室\s*(\d+)\s*厅\s*(\d+)\s*厨\s*(\d+)\s*卫/)
  const tm = get('梯户比例').match(/(.+?)梯(.+?)户/)

  records.push({
    id: records.length + 1,
    小区名称: get('小区名称'),
    区县,
    街道,
    楼层位置: fm ? fm[1] : '',
    总楼层: fm ? Number(fm[2]) : null,
    室: hm ? Number(hm[1]) : null,
    厅: hm ? Number(hm[2]) : null,
    厨: hm ? Number(hm[3]) : null,
    卫: hm ? Number(hm[4]) : null,
    梯: tm ? cn2int(tm[1]) : null,
    户: tm ? cn2int(tm[2]) : null,
    总价: toNum(get('总价')),
    单价: toNum(get('单价')),
    建筑面积: toNum(get('建筑面积')),
    套内面积: toNum(get('套内面积')),
    户型结构: get('户型结构'),
    建筑类型: get('建筑类型'),
    房屋朝向: get('房屋朝向'),
    建筑结构: get('建筑结构'),
    装修情况: get('装修情况'),
    配备电梯: get('配备电梯'),
    交易权属: get('交易权属'),
    房屋用途: get('房屋用途'),
    房屋年限: get('房屋年限'),
    产权所属: get('产权所属'),
    抵押信息: get('抵押信息'),
    挂牌时间: get('挂牌时间'),
    上次交易: get('上次交易')
  })
}

const uniq = (arr) => [...new Set(arr.filter((v) => v !== '' && v != null))]
const catFields = ['区县', '街道', '楼层位置', '户型结构', '建筑类型', '房屋朝向', '建筑结构', '装修情况', '配备电梯', '交易权属', '房屋用途', '房屋年限', '产权所属', '抵押信息']
const metricFields = ['总价', '单价', '建筑面积', '套内面积', '总楼层', '室', '厅', '厨', '卫', '梯', '户']
const dimFields = [...catFields, '室', '厅', '厨', '卫', '梯', '户']

const categorical = {}
for (const f of catFields) categorical[f] = uniq(records.map((x) => x[f]))

const ranges = {}
for (const f of metricFields) {
  const nums = records.map((x) => x[f]).filter((v) => typeof v === 'number' && Number.isFinite(v))
  if (nums.length) ranges[f] = { min: Math.min(...nums), max: Math.max(...nums) }
}

const meta = {
  count: records.length,
  generatedAt: new Date().toISOString(),
  dimensions: dimFields,
  metrics: metricFields,
  categorical,
  ranges
}

fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify({ meta, rows: records }))

const miss = (f) => records.filter((x) => x[f] == null || x[f] === '').length
console.log('写出', OUT)
console.log('记录数', records.length, '| 体积', (fs.statSync(OUT).size / 1024 / 1024).toFixed(2) + 'MB')
console.log('区县分布', Object.fromEntries(uniq(records.map((x) => x.区县)).map((d) => [d, records.filter((x) => x.区县 === d).length])))
console.log('缺失检查 总价/单价/面积/楼层位置/梯户', miss('总价'), miss('单价'), miss('建筑面积'), miss('楼层位置'), miss('梯'))
console.log('数值范围', ranges)
