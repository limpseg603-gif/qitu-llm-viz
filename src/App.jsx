import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import * as echarts from 'echarts'
import { loadData, loadGeo } from './lib/data.js'
import { normalizeSpec, describeSpec, CHART_LABELS } from './lib/spec.js'
import { buildChart } from './lib/engine.js'
import { specFromLLM } from './lib/llm.js'
import { specFromRules } from './lib/fallback.js'
import EChart from './components/EChart.jsx'

const EXAMPLES = [
  { k: '各区县房源数量', q: '各区县二手房房源数量，用横向柱状图' },
  { k: '各区域均价', q: '各区域二手房平均单价，用柱状图' },
  { k: 'Top10 街道', q: '房源数量最多的前10个街道，用饼图' },
  { k: '面积与总价', q: '建筑面积与总价的关系，用散点图，按楼层位置着色' },
  { k: '单价分布', q: '各区域单价的分布，用小提琴图' },
  { k: '各区县地图', q: '用地图展示各区县房源数量' }
]

const DEFAULT_CFG = { baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', apiKey: '' }

export default function App() {
  const [meta, setMeta] = useState(null)
  const [rows, setRows] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [showSpec, setShowSpec] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [cfg, setCfg] = useState(DEFAULT_CFG)
  const [serverConfigured, setServerConfigured] = useState(false)

  const rootRef = useRef(null)
  const geoReady = useRef(false)
  const autoRan = useRef(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const d = await loadData()
        if (!alive) return
        setMeta(d.meta)
        setRows(d.rows)
        try {
          const geo = await loadGeo()
          if (alive && geo) {
            echarts.registerMap('ningbo', geo)
            geoReady.current = true
          }
        } catch {
          /* 底图加载失败不阻塞其它图表 */
        }
      } catch (e) {
        setError(e.message)
      }
    })()
    fetch('/api/llm')
      .then((r) => r.json())
      .then((j) => alive && setServerConfigured(Boolean(j.configured)))
      .catch(() => {})
    try {
      const saved = JSON.parse(localStorage.getItem('qitu.cfg') || 'null')
      if (saved) setCfg((c) => ({ ...c, ...saved }))
    } catch {
      /* ignore */
    }
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!meta || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap.from('.topbar', { y: -14, opacity: 0, duration: 0.5, ease: 'power2.out' })
      gsap.from('.ask', { y: 18, opacity: 0, duration: 0.6, delay: 0.06, ease: 'power2.out' })
      gsap.from('.stage', { y: 18, opacity: 0, duration: 0.6, delay: 0.14, ease: 'power2.out' })
    }, rootRef)
    return () => ctx.revert()
  }, [meta])

  useEffect(() => {
    if (!result || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.fromTo('.chart-card', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'power2.out' })
  }, [result])

  const run = async (rawQ) => {
    const text = String(rawQ ?? query).trim()
    if (!text || loading || !meta) return
    setLoading(true)
    setError('')
    const started = performance.now()
    let spec
    let source = 'rules'
    try {
      if (cfg.apiKey || serverConfigured) {
        const r = await specFromLLM(text, meta, cfg)
        spec = r.spec
        source = 'llm'
      } else {
        spec = normalizeSpec(specFromRules(text, meta), meta)
      }
    } catch (e) {
      spec = normalizeSpec(specFromRules(text, meta), meta)
      source = 'rules'
      setError('LLM 调用未成功，已自动改用本地规则解析：' + e.message)
    }

    if (spec.chartType === 'map' && !geoReady.current) {
      try {
        const geo = await loadGeo()
        echarts.registerMap('ningbo', geo)
        geoReady.current = true
      } catch {
        /* ignore */
      }
    }

    const out = buildChart(spec, rows, meta)
    const ms = Math.round(performance.now() - started)
    if (!out.option) {
      setError(out.insight || '没有可绘制的数据')
      setLoading(false)
      return
    }
    const item = {
      id: Date.now(),
      query: text,
      spec,
      source,
      insight: out.insight,
      option: out.option,
      label: out.label,
      ms
    }
    setResult(item)
    setHistory((h) => [item, ...h].slice(0, 12))
    setQuery('')
    setShowSpec(false)
    setLoading(false)
  }

  // 支持 ?q=问题 直接打开并生成（便于分享与自动化验证）
  useEffect(() => {
    if (!meta || autoRan.current) return
    const q = new URLSearchParams(window.location.search).get('q')
    if (!q) return
    autoRan.current = true
    run(q)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta])

  const engineOn = Boolean(cfg.apiKey) || serverConfigured

  return (
    <div className="app" ref={rootRef}>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="22" height="22">
              <path d="M4 14 L16 5 L28 14" fill="none" stroke="#B8651A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="8" y="17" width="3.4" height="9" fill="#1B133C" />
              <rect x="14.3" y="14" width="3.4" height="12" fill="#B8651A" />
              <rect x="20.6" y="19" width="3.4" height="7" fill="#1B133C" />
            </svg>
          </span>
          <div className="brand-text">
            <h1>栖图 · 二手房智绘</h1>
            <p>用一句中文，生成宁波二手房数据图表</p>
          </div>
        </div>
        <div className="topbar-actions">
          <span className={'engine ' + (engineOn ? 'on' : 'off')}>
            <i className="dot" aria-hidden="true" />
            {engineOn ? 'DeepSeek 已接入' : '本地规则模式'}
          </span>
          <button className="ghost" onClick={() => setShowSettings(true)}>设置</button>
        </div>
      </header>

      <main className="layout">
        <aside className="ask">
          <div className="ask-head">
            <h2>提问</h2>
            <span className="count">{meta ? meta.count + ' 条房源' : '加载中'}</span>
          </div>

          <label className="sr-only" htmlFor="q">输入你的问题</label>
          <textarea
            id="q"
            className="ask-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                run()
              }
            }}
            placeholder="例如：各区县二手房平均单价，用柱状图"
            rows={3}
          />
          <div className="ask-actions">
            <button className="primary" onClick={() => run()} disabled={loading || !meta}>
              {loading ? '生成中…' : '生成图表'}
            </button>
            <span className="hint">Ctrl / ⌘ + Enter</span>
          </div>

          <div className="examples">
            <p className="section-label">试试这些</p>
            <div className="chips">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.k}
                  className="chip"
                  onClick={() => {
                    setQuery(ex.q)
                    run(ex.q)
                  }}
                >
                  {ex.k}
                </button>
              ))}
            </div>
          </div>

          {history.length > 0 && (
            <div className="history">
              <p className="section-label">最近</p>
              <ul>
                {history.map((h) => (
                  <li key={h.id}>
                    <button
                      className="history-item"
                      onClick={() => {
                        setResult(h)
                        setShowSpec(false)
                      }}
                    >
                      <span className="history-q">{h.query}</span>
                      <span className="history-meta">
                        {CHART_LABELS[h.spec.chartType]} · {h.source === 'llm' ? 'DeepSeek' : '本地'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="provenance">数据：宁波链家 3000 条（清洗后）· 单价 3,368–124,158 元/㎡</p>
        </aside>

        <section className="stage" aria-live="polite">
          {error && (
            <div className="notice" role="status">
              {error}
            </div>
          )}

          {loading && (
            <div className="loading">
              <span className="spinner" aria-hidden="true" />
              正在理解你的问题…
            </div>
          )}

          {!result && !loading && <EmptyState onPick={(q) => { setQuery(q); run(q) }} />}

          {result && !loading && (
            <article className="chart-card">
              <header className="chart-head">
                <div className="chart-head-main">
                  <h2 className="chart-title">{result.spec.title || result.query}</h2>
                  <p className="chart-desc">{describeSpec(result.spec)}</p>
                </div>
                <div className="chart-badges">
                  <span className="badge">{CHART_LABELS[result.spec.chartType]}</span>
                  <span className={'badge ' + (result.source === 'llm' ? 'badge-llm' : 'badge-rules')}>
                    {result.source === 'llm' ? 'DeepSeek' : '本地规则'}
                  </span>
                  <span className="badge badge-muted">{result.ms} ms</span>
                </div>
              </header>

              <EChart option={result.option} />

              <footer className="chart-foot">
                <p className="insight">{result.insight}</p>
                <div className="foot-actions">
                  <button className="ghost" onClick={() => setShowSpec((s) => !s)}>
                    {showSpec ? '收起规格' : '查看规格'}
                  </button>
                  <button
                    className="ghost"
                    onClick={() => {
                      if (navigator.clipboard) navigator.clipboard.writeText(JSON.stringify(result.spec, null, 2))
                    }}
                  >
                    复制 JSON
                  </button>
                </div>
              </footer>

              {showSpec && (
                <div className="spec">
                  <pre>{JSON.stringify(result.spec, null, 2)}</pre>
                  <div className="spec-map">
                    <span>图表 {CHART_LABELS[result.spec.chartType]}</span>
                    <span>维度 {result.spec.x}</span>
                    <span>度量 {result.spec.y || '数量'}</span>
                    <span>聚合 {result.spec.agg}</span>
                    {result.spec.topN && <span>TopN {result.spec.topN}</span>}
                    {result.spec.filters.length > 0 && (
                      <span>筛选 {result.spec.filters.map((f) => f.field + '=' + f.value).join('、')}</span>
                    )}
                  </div>
                </div>
              )}
            </article>
          )}
        </section>
      </main>

      {showSettings && (
        <Settings
          cfg={cfg}
          setCfg={setCfg}
          onClose={() => setShowSettings(false)}
          serverConfigured={serverConfigured}
        />
      )}
    </div>
  )
}

function EmptyState({ onPick }) {
  return (
    <div className="empty">
      <div className="empty-mark" aria-hidden="true">
        <svg viewBox="0 0 128 96" width="128" height="96">
          <rect x="8" y="54" width="15" height="34" fill="#E8C9A0" />
          <rect x="29" y="38" width="15" height="50" fill="#D29A5A" />
          <rect x="50" y="18" width="15" height="70" fill="#B8651A" />
          <rect x="71" y="44" width="15" height="44" fill="#E8C9A0" />
          <rect x="92" y="60" width="15" height="28" fill="#D29A5A" />
          <line x1="4" y1="88" x2="124" y2="88" stroke="#1B133C" strokeOpacity="0.18" />
        </svg>
      </div>
      <h2>说一句话，图表就出来了</h2>
      <p>
        比如“各区县二手房均价柱状图”“房源最多的前 10 个街道饼图”。系统先把你的话翻译成结构化图表规格，再基于 3000
        条真实房源计算并绘制。
      </p>
      <div className="chips">
        {EXAMPLES.slice(0, 3).map((ex) => (
          <button key={ex.k} className="chip" onClick={() => onPick(ex.q)}>
            {ex.k}
          </button>
        ))}
      </div>
    </div>
  )
}

function Settings({ cfg, setCfg, onClose, serverConfigured }) {
  const [draft, setDraft] = useState(cfg)

  const save = () => {
    setCfg(draft)
    localStorage.setItem('qitu.cfg', JSON.stringify(draft))
    onClose()
  }

  return (
    <div className="modal-mask" role="dialog" aria-modal="true" aria-label="LLM 设置" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h2>LLM 设置</h2>
          <button className="ghost" onClick={onClose} aria-label="关闭">
            关闭
          </button>
        </header>
        <p className="modal-note">
          使用 OpenAI 兼容接口。Key 仅保存在本机浏览器，不写入代码；服务端 .env 是否已配置：
          <strong>{serverConfigured ? '是' : '否'}</strong>。
        </p>
        <label className="field">
          <span>Base URL</span>
          <input
            value={draft.baseUrl}
            onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
            placeholder="https://api.deepseek.com/v1"
          />
        </label>
        <label className="field">
          <span>模型</span>
          <input
            value={draft.model}
            onChange={(e) => setDraft({ ...draft, model: e.target.value })}
            placeholder="deepseek-chat"
          />
        </label>
        <label className="field">
          <span>API Key</span>
          <input
            type="password"
            autoComplete="off"
            value={draft.apiKey}
            onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
            placeholder="留空则使用 .env 中的 Key"
          />
        </label>
        <footer className="modal-foot">
          <button className="ghost" onClick={() => setDraft(DEFAULT_CFG)}>
            重置
          </button>
          <button className="primary" onClick={save}>
            保存
          </button>
        </footer>
      </div>
    </div>
  )
}
