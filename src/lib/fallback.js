const DISTRICTS = ['海曙区', '江北区', '北仑区', '镇海区', '鄞州区', '奉化区', '象山县', '宁海县', '余姚市', '慈溪市', '杭州湾新区']

const CN_NUM = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }

function parseTopN(q) {
  const m = q.match(/(?:top|前|排名前)\s*(\d{1,2})/i)
  if (m) return Number(m[1])
  const c = q.match(/前([一二两三四五六七八九十]{1,2})/)
  if (c) return CN_NUM[c[1]] || null
  if (/top\s*10|前十|前10/i.test(q)) return 10
  return null
}

/**
 * 离线兜底：把常见中文问法映射为图表规格。
 * 不追求覆盖所有表达，只保证无 Key / 断网时仍能演示核心能力。
 */
export function specFromRules(query, meta) {
  const q = String(query || '').trim()
  const has = (...kw) => kw.some((k) => q.includes(k))

  let chartType = 'bar'
  if (has('饼图', '饼状', '占比', '比例')) chartType = 'pie'
  else if (has('散点', '关系', '相关性')) chartType = 'scatter'
  else if (has('折线', '趋势')) chartType = 'line'
  else if (has('箱线', '箱型', '箱体')) chartType = 'boxplot'
  else if (has('小提琴')) chartType = 'violin'
  else if (has('地图', '地理', '分布图')) chartType = 'map'
  else if (has('横向', '条形图', '条形')) chartType = 'hbar'

  let x = '区县'
  if (has('街道')) x = '街道'
  else if (has('楼层')) x = '楼层位置'
  else if (has('户型结构', '户型')) x = '户型结构'
  else if (has('建筑类型')) x = '建筑类型'
  else if (has('装修')) x = '装修情况'
  else if (has('朝向')) x = '房屋朝向'
  else if (has('年限')) x = '房屋年限'
  else if (has('电梯')) x = '配备电梯'
  else if (has('区县', '各区', '区域')) x = '区县'

  let y = ''
  let agg = 'count'
  if (has('单价', '均价', '每平')) {
    y = '单价'
    agg = has('中位') ? 'median' : has('最高', '最大') ? 'max' : has('最低', '最小') ? 'min' : 'avg'
  } else if (has('总价', '房价', '价格')) {
    y = '总价'
    agg = has('中位') ? 'median' : has('最高', '最大') ? 'max' : has('最低', '最小') ? 'min' : has('合计', '总和') ? 'sum' : 'avg'
  } else if (has('面积')) {
    y = '建筑面积'
    agg = 'avg'
  } else if (has('数量', '多少', '套数', '几套')) {
    y = ''
    agg = 'count'
  }
  if (has('中位')) agg = 'median'

  let series = ''
  if (chartType === 'scatter') {
    x = '建筑面积'
    y = '总价'
    agg = 'avg'
    if (has('楼层')) series = '楼层位置'
    else if (has('区县', '区域')) series = '区县'
    else if (has('建筑类型')) series = '建筑类型'
    else if (has('装修')) series = '装修情况'
    else if (has('电梯')) series = '配备电梯'
  }

  const topN = parseTopN(q)
  const filters = []
  for (const d of DISTRICTS) {
    if (q.includes(d)) filters.push({ field: '区县', value: d })
  }

  return {
    chartType,
    title: q.length > 26 ? q.slice(0, 26) : q,
    x,
    y,
    agg,
    topN,
    sort: chartType === 'pie' || chartType === 'bar' || chartType === 'hbar' || topN ? 'desc' : 'none',
    series,
    filters
  }
}
