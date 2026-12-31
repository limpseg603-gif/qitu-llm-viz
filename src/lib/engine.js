import { PALETTE, SERIES_COLORS, FONT, baseTextStyle, unitOf } from './theme.js'

const num = (v) => typeof v === 'number' && Number.isFinite(v)

function applyFilters(rows, filters) {
  if (!filters || !filters.length) return rows
  return rows.filter((r) => filters.every((f) => String(r[f.field]) === String(f.value)))
}

function aggValues(vals, agg) {
  const nums = vals.filter(num)
  switch (agg) {
    case 'count':
      return vals.length
    case 'sum':
      return nums.length ? nums.reduce((a, b) => a + b, 0) : null
    case 'avg':
      return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null
    case 'median': {
      if (!nums.length) return null
      const s = [...nums].sort((a, b) => a - b)
      const m = Math.floor(s.length / 2)
      return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
    }
    case 'min':
      return nums.length ? Math.min(...nums) : null
    case 'max':
      return nums.length ? Math.max(...nums) : null
    default:
      return vals.length
  }
}

function groupValues(rows, dim, metric) {
  const map = new Map()
  for (const r of rows) {
    const k = r[dim]
    if (k === '' || k == null) continue
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(metric ? r[metric] : r)
  }
  return map
}

function quantile(sorted, q) {
  if (!sorted.length) return 0
  const pos = (sorted.length - 1) * q
  const base = Math.floor(pos)
  const rest = pos - base
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base])
  }
  return sorted[base]
}

function fmt(v) {
  if (v == null || Number.isNaN(v)) return '—'
  const a = Math.abs(v)
  if (a >= 10000) return v.toLocaleString('zh-CN', { maximumFractionDigits: 0 })
  if (a >= 100) return v.toFixed(0)
  if (a >= 10) return v.toFixed(1).replace(/\.0$/, '')
  return v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

function metricLabel(spec) {
  if (!spec.y) return '房源数量（套）'
  const u = unitOf(spec.y)
  const aggMap = { sum: '合计', avg: '平均', median: '中位数', min: '最小', max: '最大', count: '数量' }
  return `${aggMap[spec.agg] || ''}${spec.y}${u ? '（' + u + '）' : ''}`
}

function baseOption() {
  return {
    backgroundColor: 'transparent',
    textStyle: baseTextStyle(),
    color: SERIES_COLORS,
    animationDuration: 520,
    animationEasing: 'cubicOut',
    tooltip: {
      trigger: 'item',
      backgroundColor: '#FFFFFF',
      borderColor: PALETTE.line,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: PALETTE.ink, fontFamily: FONT, fontSize: 12 },
      extraCssText: 'box-shadow:0 10px 30px rgba(27,19,60,.12);border-radius:4px;'
    },
    grid: { left: 58, right: 26, top: 48, bottom: 56, containLabel: true }
  }
}

function sortData(data, sort) {
  const arr = [...data]
  if (sort === 'desc') arr.sort((a, b) => b.value - a.value)
  else if (sort === 'asc') arr.sort((a, b) => a.value - b.value)
  return arr
}

function toSeries(spec, rows) {
  let data = []
  for (const [k, arr] of groupValues(rows, spec.x, spec.y)) {
    const value = spec.y ? aggValues(arr, spec.agg) : arr.length
    data.push({ name: String(k), value: value == null ? 0 : value })
  }
  data = sortData(data, spec.sort)

  if (spec.topN) {
    if (spec.chartType === 'pie' && data.length > spec.topN) {
      const head = data.slice(0, spec.topN)
      const rest = data.slice(spec.topN).reduce((a, b) => a + b.value, 0)
      if (rest > 0) head.push({ name: '其他', value: rest })
      return head
    }
    data = data.slice(0, spec.topN)
  }
  if (spec.chartType === 'pie' && data.length > 12) {
    const head = data.slice(0, 10)
    const rest = data.slice(10).reduce((a, b) => a + b.value, 0)
    if (rest > 0) head.push({ name: '其他', value: rest })
    data = head
  }
  if ((spec.chartType === 'bar' || spec.chartType === 'hbar') && !spec.topN && data.length > 20) {
    data = data.slice(0, 20)
  }
  return data
}

function cartesianAxes(spec, names, label, horizontal) {
  const cat = {
    type: 'category',
    data: names,
    axisLine: { lineStyle: { color: PALETTE.line } },
    axisTick: { show: false },
    axisLabel: {
      color: PALETTE.inkSoft,
      fontSize: 11,
      ...(horizontal ? {} : { interval: 0, rotate: names.length > 7 ? 32 : 0 })
    }
  }
  const val = {
    type: 'value',
    name: label,
    nameTextStyle: { color: PALETTE.inkSoft, fontSize: 11, padding: [0, 0, 6, 0] },
    splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } },
    axisLabel: { color: PALETTE.inkSoft, fontSize: 11 },
    axisLine: { show: false },
    axisTick: { show: false }
  }
  return horizontal ? { xAxis: val, yAxis: cat } : { xAxis: cat, yAxis: val }
}

function barOption(spec, data, label) {
  const horizontal = spec.chartType === 'hbar'
  const names = data.map((d) => d.name)
  const values = data.map((d) => Number(d.value.toFixed(2)))
  const opt = {
    ...baseOption(),
    grid: { ...baseOption().grid, left: horizontal ? 96 : 58, bottom: horizontal ? 28 : 70 },
    ...cartesianAxes(spec, names, label, horizontal),
    series: [
      {
        type: 'bar',
        data: values,
        barMaxWidth: horizontal ? 18 : 30,
        itemStyle: {
          color: PALETTE.gold,
          borderRadius: horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0]
        },
        emphasis: { itemStyle: { color: PALETTE.goldDeep } },
        label: {
          show: data.length <= 14,
          position: horizontal ? 'right' : 'top',
          color: PALETTE.inkSoft,
          fontSize: 10,
          formatter: (p) => fmt(p.value)
        }
      }
    ]
  }
  opt.tooltip = { ...opt.tooltip, formatter: (p) => `${p.name}<br/>${label}：${fmt(p.value)}` }
  return opt
}

function lineOption(spec, data, label) {
  const names = data.map((d) => d.name)
  const values = data.map((d) => Number(d.value.toFixed(2)))
  const opt = {
    ...baseOption(),
    grid: { ...baseOption().grid, bottom: 70 },
    ...cartesianAxes(spec, names, label, false),
    series: [
      {
        type: 'line',
        data: values,
        smooth: false,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { color: PALETTE.gold, width: 2 },
        itemStyle: { color: PALETTE.gold },
        areaStyle: { color: 'rgba(184,101,26,0.10)' }
      }
    ]
  }
  opt.tooltip = { ...opt.tooltip, trigger: 'axis', formatter: (ps) => `${ps[0].name}<br/>${label}：${fmt(ps[0].value)}` }
  return opt
}

function pieOption(spec, data, label) {
  return {
    ...baseOption(),
    grid: undefined,
    tooltip: { ...baseOption().tooltip, trigger: 'item', formatter: '{b}<br/>{c}（{d}%）' },
    legend: {
      type: 'scroll',
      bottom: 4,
      textStyle: { color: PALETTE.inkSoft, fontSize: 11 },
      itemWidth: 10,
      itemHeight: 10
    },
    series: [
      {
        type: 'pie',
        radius: ['36%', '66%'],
        center: ['50%', '44%'],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: '#FFFFFF', borderWidth: 2 },
        label: { color: PALETTE.ink, fontSize: 11, formatter: '{b}\n{d}%' },
        labelLine: { lineStyle: { color: PALETTE.line } },
        data: data.map((d) => ({ name: d.name, value: Number(d.value.toFixed(2)) }))
      }
    ]
  }
}

function scatterOption(spec, rows) {
  const groups = new Map()
  for (const r of rows) {
    if (!num(r[spec.x]) || !num(r[spec.y])) continue
    const key = spec.series ? String(r[spec.series]) : '全部'
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push([r[spec.x], r[spec.y], r['区县'] || ''])
  }
  const series = [...groups.entries()].slice(0, 10).map(([name, pts], i) => ({
    type: 'scatter',
    name,
    data: pts,
    symbolSize: 7,
    itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length], opacity: 0.62 },
    emphasis: { itemStyle: { opacity: 1 } }
  }))
  return {
    ...baseOption(),
    grid: { ...baseOption().grid, top: spec.series ? 56 : 46, right: 30, bottom: 60 },
    legend: spec.series
      ? { top: 8, textStyle: { color: PALETTE.inkSoft, fontSize: 11 }, itemWidth: 10, itemHeight: 10 }
      : undefined,
    xAxis: {
      type: 'value',
      name: spec.x + (unitOf(spec.x) ? '（' + unitOf(spec.x) + '）' : ''),
      nameLocation: 'middle',
      nameGap: 30,
      nameTextStyle: { color: PALETTE.inkSoft, fontSize: 11 },
      splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } },
      axisLabel: { color: PALETTE.inkSoft, fontSize: 11 },
      scale: true
    },
    yAxis: {
      type: 'value',
      name: spec.y + (unitOf(spec.y) ? '（' + unitOf(spec.y) + '）' : ''),
      nameLocation: 'middle',
      nameGap: 46,
      nameTextStyle: { color: PALETTE.inkSoft, fontSize: 11 },
      splitLine: { lineStyle: { color: PALETTE.line, type: 'dashed' } },
      axisLabel: { color: PALETTE.inkSoft, fontSize: 11 },
      scale: true
    },
    series
  }
}

function boxOption(spec, rows, label) {
  const groups = groupValues(rows, spec.x, spec.y)
  const names = [...groups.keys()]
  const data = names.map((n) => {
    const v = groups.get(n).filter(num).sort((a, b) => a - b)
    if (!v.length) return [0, 0, 0, 0, 0]
    return [v[0], quantile(v, 0.25), quantile(v, 0.5), quantile(v, 0.75), v[v.length - 1]]
  })
  return {
    ...baseOption(),
    grid: { ...baseOption().grid, bottom: 74 },
    ...cartesianAxes(spec, names, label, false),
    series: [
      {
        type: 'boxplot',
        data,
        itemStyle: { color: '#FFFFFF', borderColor: PALETTE.gold, borderWidth: 1.5 },
        emphasis: { itemStyle: { borderColor: PALETTE.goldDeep, borderWidth: 2.2 } }
      }
    ]
  }
}

function kde(samples, gridN = 44) {
  const v = samples.filter(num)
  if (v.length < 3) return null
  const sv = [...v].sort((a, b) => a - b)
  const min = quantile(sv, 0.01)
  const max = quantile(sv, 0.99)
  if (max <= min) return null
  const n = v.length
  const mean = v.reduce((a, b) => a + b, 0) / n
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / n) || (max - min) / 4
  const bw = 1.06 * sd * Math.pow(n, -0.2) || (max - min) / 10
  const pts = []
  let dmax = 0
  for (let i = 0; i < gridN; i++) {
    const y = min + ((max - min) * i) / (gridN - 1)
    let d = 0
    for (const s of v) d += Math.exp(-0.5 * ((y - s) / bw) ** 2)
    d /= n * bw * Math.sqrt(2 * Math.PI)
    if (d > dmax) dmax = d
    pts.push({ y, d })
  }
  if (dmax <= 0) return null
  return pts.map((p) => ({ y: p.y, d: p.d / dmax }))
}

function violinOption(spec, rows, label) {
  const groups = groupValues(rows, spec.x, spec.y)
  const names = [...groups.keys()]
  const seriesData = names.map((n) => ({ name: n, density: kde(groups.get(n)) }))
  const valid = seriesData.filter((g) => g.density)
  if (!valid.length) return null
  const yMin = Math.min(...valid.map((g) => g.density[0].y))
  const yMax = Math.max(...valid.map((g) => g.density[g.density.length - 1].y))

  return {
    ...baseOption(),
    grid: { ...baseOption().grid, bottom: 74 },
    ...cartesianAxes(spec, names, label, false),
    yAxis: {
      ...cartesianAxes(spec, names, label, false).yAxis,
      min: yMin,
      max: yMax
    },
    series: [
      {
        type: 'custom',
        renderItem: (params, api) => {
          const g = seriesData[params.dataIndex]
          if (!g || !g.density) return
          const center = api.coord([params.dataIndex, 0])[0]
          const maxW = 28
          const right = []
          const left = []
          for (const p of g.density) {
            const yp = api.coord([params.dataIndex, p.y])[1]
            right.push([center + p.d * maxW, yp])
            left.push([center - p.d * maxW, yp])
          }
          const points = right.concat(left.reverse())
          return {
            type: 'polygon',
            shape: { points },
            style: { fill: 'rgba(184,101,26,0.16)', stroke: PALETTE.gold, lineWidth: 1.2 },
            emphasis: { style: { fill: 'rgba(184,101,26,0.28)' } }
          }
        },
        data: seriesData.map((g, i) => [i, g.density ? g.density[0].y : 0, g.density ? g.density[g.density.length - 1].y : 0])
      }
    ]
  }
}

const MAP_MERGE = { 杭州湾新区: '慈溪市' }

function mapOption(spec, rows, label) {
  const map = new Map()
  for (const r of rows) {
    const d = MAP_MERGE[r['区县']] || r['区县']
    if (!d) continue
    if (!map.has(d)) map.set(d, [])
    map.get(d).push(spec.y ? r[spec.y] : r)
  }
  const data = [...map.entries()].map(([name, arr]) => ({
    name,
    value: spec.y ? aggValues(arr, spec.agg) : arr.length
  }))
  const vals = data.map((d) => d.value).filter((v) => v != null)
  const lo = vals.length ? Math.min(...vals) : 0
  const hi = vals.length ? Math.max(...vals) : 1

  return {
    ...baseOption(),
    grid: undefined,
    tooltip: {
      ...baseOption().tooltip,
      trigger: 'item',
      formatter: (p) => `${p.name}<br/>${label}：${fmt(p.value)}`
    },
    visualMap: {
      min: lo,
      max: hi === lo ? lo + 1 : hi,
      left: 16,
      bottom: 16,
      calculable: true,
      text: ['高', '低'],
      textStyle: { color: PALETTE.inkSoft, fontSize: 11 },
      inRange: { color: ['#F6EBDF', '#E8C9A0', '#D29A5A', PALETTE.gold] }
    },
    series: [
      {
        type: 'map',
        map: 'ningbo',
        roam: true,
        zoom: 1.12,
        label: { show: true, color: PALETTE.ink, fontSize: 10 },
        itemStyle: { areaColor: '#FAF7F2', borderColor: '#D9D3E2', borderWidth: 0.7 },
        emphasis: { label: { color: '#FFFFFF' }, itemStyle: { areaColor: PALETTE.gold } },
        select: { disabled: true },
        data
      }
    ]
  }
}

function pearson(pairs) {
  const n = pairs.length
  if (n < 3) return null
  const xs = pairs.map((p) => p[0])
  const ys = pairs.map((p) => p[1])
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let sxy = 0
  let sxx = 0
  let syy = 0
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx
    const dy = ys[i] - my
    sxy += dx * dy
    sxx += dx * dx
    syy += dy * dy
  }
  if (!sxx || !syy) return null
  return sxy / Math.sqrt(sxx * syy)
}

export function buildChart(spec, allRows, meta) {
  const rows = applyFilters(allRows, spec.filters)
  if (!rows.length) return { option: null, insight: '当前筛选条件下没有匹配的数据。', label: metricLabel(spec), groups: 0 }

  const label = metricLabel(spec)

  if (spec.chartType === 'scatter') {
    const pts = rows.filter((r) => num(r[spec.x]) && num(r[spec.y])).map((r) => [r[spec.x], r[spec.y]])
    if (!pts.length) return { option: null, insight: '所选字段没有足够的数值数据绘制散点图。', label, groups: 0 }
    const r = pearson(pts)
    let strength = ''
    if (r != null) {
      const a = Math.abs(r)
      strength = a >= 0.7 ? '强' : a >= 0.4 ? '中等' : '弱'
      strength += r >= 0 ? '正相关' : '负相关'
    }
    const insight =
      `共 ${pts.length} 个样本。` +
      (r != null
        ? `${spec.x}与${spec.y}的相关系数 r = ${r.toFixed(2)}，呈${strength}。`
        : '样本不足以计算相关系数。')
    return { option: scatterOption(spec, rows), insight, label, groups: pts.length }
  }

  const groups = groupValues(rows, spec.x, spec.y)
  if (!groups.size) return { option: null, insight: '所选维度没有可用取值。', label, groups: 0 }

  if (spec.chartType === 'boxplot' || spec.chartType === 'violin') {
    const medians = [...groups.entries()]
      .map(([k, arr]) => {
        const v = arr.filter(num).sort((a, b) => a - b)
        return { name: k, median: v.length ? quantile(v, 0.5) : null, n: v.length }
      })
      .filter((d) => d.median != null)
      .sort((a, b) => b.median - a.median)
    const opt = spec.chartType === 'boxplot' ? boxOption(spec, rows, label) : violinOption(spec, rows, label)
    if (!opt) return { option: null, insight: '样本量过少，无法估计分布。', label, groups: groups.size }
    const insight = medians.length
      ? `共 ${groups.size} 组。${medians[0].name} 的${spec.y}中位数最高（${fmt(medians[0].median)}），${medians[medians.length - 1].name} 最低（${fmt(medians[medians.length - 1].median)}）。`
      : '样本量过少，无法比较中位数。'
    return { option: opt, insight, label, groups: groups.size }
  }

  const data = toSeries(spec, rows)
  if (!data.length) return { option: null, insight: '没有可绘制的分组。', label, groups: 0 }

  let option
  if (spec.chartType === 'pie') option = pieOption(spec, data, label)
  else if (spec.chartType === 'line') option = lineOption(spec, data, label)
  else if (spec.chartType === 'map') option = mapOption(spec, rows, label)
  else if (spec.chartType === 'hbar') option = barOption(spec, data, label)
  else option = barOption(spec, data, label)

  const named = data.filter((d) => d.name !== '其他')
  const pool = named.length ? named : data
  const sorted = [...pool].sort((a, b) => b.value - a.value)
  const top = sorted[0]
  const bottom = sorted[sorted.length - 1]
  const unit = spec.y ? unitOf(spec.y) : '套'
  const insight =
    `共 ${data.length} 组，${spec.filters.length ? '已按' + spec.filters.map((f) => f.field + '=' + f.value).join('、') + '筛选，' : ''}` +
    `${top.name}最高（${fmt(top.value)}${unit ? ' ' + unit : ''}）` +
    (data.length > 1 ? `，${bottom.name}最低（${fmt(bottom.value)}${unit ? ' ' + unit : ''}）。` : '。')

  return { option, insight, label, groups: data.length }
}
