export const CHART_TYPES = ['bar', 'hbar', 'pie', 'line', 'scatter', 'boxplot', 'map', 'violin']
export const AGGS = ['count', 'sum', 'avg', 'median', 'min', 'max']

export const CHART_LABELS = {
  bar: '柱状图',
  hbar: '条形图',
  pie: '饼图',
  line: '折线图',
  scatter: '散点图',
  boxplot: '箱线图',
  map: '地图',
  violin: '小提琴图'
}

export const AGG_LABELS = {
  count: '数量',
  sum: '合计',
  avg: '平均',
  median: '中位数',
  min: '最小',
  max: '最大'
}

/**
 * 把 LLM / 规则引擎产出的“半可信”规格收敛成可执行规格。
 * 任何非法字段都会被替换为安全默认值，避免前端崩溃。
 */
export function normalizeSpec(raw, meta) {
  const dims = new Set((meta && meta.dimensions) || [])
  const mets = new Set((meta && meta.metrics) || [])
  const s = raw && typeof raw === 'object' ? raw : {}

  const chartType = CHART_TYPES.includes(s.chartType) ? s.chartType : 'bar'
  let x = typeof s.x === 'string' ? s.x : ''
  let y = typeof s.y === 'string' ? s.y : ''

  if (chartType === 'scatter') {
    if (!mets.has(x)) x = '建筑面积'
    if (!mets.has(y)) y = '总价'
  } else if (chartType === 'map') {
    x = '区县'
    if (y && !mets.has(y)) y = ''
  } else {
    if (!dims.has(x)) x = '区县'
    if (y && !mets.has(y)) y = ''
    if ((chartType === 'boxplot' || chartType === 'violin') && !y) y = '单价'
  }

  let agg = AGGS.includes(s.agg) ? s.agg : y ? 'avg' : 'count'
  if (!y) agg = 'count'
  if (chartType === 'boxplot' || chartType === 'violin') agg = 'median'

  const topN = Number.isFinite(s.topN) && s.topN > 0 ? Math.min(Math.floor(s.topN), 50) : null
  let sort = ['asc', 'desc', 'none'].includes(s.sort) ? s.sort : 'none'
  if (sort === 'none' && ['bar', 'hbar', 'pie'].includes(chartType)) sort = 'desc'

  const series = typeof s.series === 'string' && dims.has(s.series) ? s.series : ''

  const filters = Array.isArray(s.filters)
    ? s.filters
        .filter((f) => f && dims.has(f.field) && f.value != null && String(f.value).trim() !== '')
        .slice(0, 4)
        .map((f) => ({ field: f.field, value: String(f.value).trim() }))
    : []

  const title =
    typeof s.title === 'string' && s.title.trim() ? s.title.trim().slice(0, 48) : ''

  return { chartType, title, x, y, agg, topN, sort, series, filters }
}

export function describeSpec(spec) {
  const parts = []
  parts.push(CHART_LABELS[spec.chartType] || spec.chartType)
  if (spec.chartType === 'scatter') {
    parts.push(`${spec.x} × ${spec.y}`)
  } else if (spec.chartType === 'map') {
    parts.push(`按区县 · ${spec.y ? AGG_LABELS[spec.agg] + spec.y : '房源数量'}`)
  } else {
    parts.push(`按${spec.x} · ${spec.y ? AGG_LABELS[spec.agg] + spec.y : '房源数量'}`)
  }
  if (spec.topN) parts.push(`Top${spec.topN}`)
  if (spec.filters.length) parts.push(spec.filters.map((f) => `${f.field}=${f.value}`).join(' '))
  return parts.join(' · ')
}
