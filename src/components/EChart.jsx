import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'

export default function EChart({ option }) {
  const el = useRef(null)
  const inst = useRef(null)

  useEffect(() => {
    if (!el.current) return
    inst.current = echarts.init(el.current, null, { renderer: 'canvas' })
    const ro = new ResizeObserver(() => {
      if (inst.current) inst.current.resize()
    })
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      if (inst.current) {
        inst.current.dispose()
        inst.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (inst.current && option) inst.current.setOption(option, true)
  }, [option])

  return <div ref={el} className="chart" role="img" aria-label="数据可视化图表" />
}
