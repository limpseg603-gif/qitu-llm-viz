export const PALETTE = {
  ink: '#1B133C',
  inkSoft: '#6B6580',
  gold: '#B8651A',
  goldDeep: '#9E5416',
  line: '#E7E3EC',
  paper: '#FFFFFF',
  cream: '#FAF7F2'
}

export const SERIES_COLORS = [
  '#B8651A',
  '#1B133C',
  '#8C7A5E',
  '#C99A5B',
  '#5D5670',
  '#D9B27C',
  '#3E3752',
  '#A8732F',
  '#7C7566',
  '#E0C39A'
]

export const FONT = '"PingFang SC","Microsoft YaHei","Source Han Sans SC",system-ui,sans-serif'

export function baseTextStyle() {
  return { color: PALETTE.ink, fontFamily: FONT, fontSize: 12 }
}

export function unitOf(field) {
  if (field === '总价') return '万元'
  if (field === '单价') return '元/㎡'
  if (field === '建筑面积' || field === '套内面积') return '㎡'
  if (field === '总楼层') return '层'
  return ''
}
