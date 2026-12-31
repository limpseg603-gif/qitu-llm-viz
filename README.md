# 栖图 · 二手房智绘

自然语言驱动的宁波二手房数据可视化 Web 应用。输入一句中文，系统调用 DeepSeek 把意图翻译成结构化图表规格（ChartSpec），再基于 3000 条清洗后的真实房源数据计算并用 ECharts 渲染。无 Key 或断网时自动降级为本地规则解析，保证离线可演示。

## 功能

- 8 种图型：柱状、条形、饼图、折线、散点、箱线、小提琴、地图
- 自然语言 → ChartSpec → ECharts，规格可查看/复制，保证可解释
- LLM：OpenAI 兼容接口（默认 DeepSeek），Key 存本地或 `.env`
- 离线兜底：无 Key 时用关键词规则解析常见问法
- 零 CDN：ECharts / GSAP 全部打包，地图 GeoJSON 本地
- LumiClay 视觉：白底 / 墨色 `#1B133C` / 暖金 `#B8651A`，零 emoji
- 响应式、键盘可达、尊重 `prefers-reduced-motion`

## 快速开始

```bash
cd qitu-llm-viz
npm install
cp .env.example .env      # 填入 DEEPSEEK_API_KEY（或启动后在“设置”里填）
npm run dev               # http://localhost:5273
```

生产模式：

```bash
npm run build
npm run serve             # http://localhost:5274
```

## 配置

`.env`（已被 `.gitignore` 排除，不进入版本库）：

```
DEEPSEEK_API_KEY=sk-...
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
DEEPSEEK_MODEL=deepseek-chat
```

也可在界面右上角“设置”中填写，Key 只保存在本机 `localStorage`。

## 目录

```
llm-viz/
  src/
    App.jsx                 主界面与问答流程
    components/EChart.jsx   ECharts 封装
    lib/
      data.js               数据与底图加载
      spec.js               ChartSpec 协议与归一化
      engine.js             过滤 / 聚合 / ECharts option 生成
      llm.js                Prompt 构造、DeepSeek 调用、JSON 校验重试
      fallback.js           离线规则解析
      theme.js              LumiClay 配色与字体
    styles.css
  scripts/
    build-data.mjs          CSV → data.json（字段派生）
    test-llm.mjs            Key 连通性测试
    test-pipeline.mjs       6 条问法的端到端冒烟测试
  data-source/lianjia_clean.csv
  public/data.json, ningbo.json
  llmProxy.mjs              /api/llm 代理（规避 CORS，读取 .env）
  server.mjs                生产静态服务 + 代理
  vite.config.js
```

## 数据与字段

源：`data-source/lianjia_clean.csv`（3000 行 × 24 列，宁波链家清洗后）。

`build-data.mjs` 派生字段：

- 所在区域 → 区县 / 街道
- 所在楼层 → 楼层位置（高/中/低）/ 总楼层
- 房屋户型 → 室 / 厅 / 厨 / 卫
- 梯户比例 → 梯 / 户（中文数字解析，如“二十梯两户”→20/2）
- 总价（万元）、单价（元/㎡）、建筑面积/套内面积（㎡）数值化

## 测试

```bash
node scripts/test-llm.mjs        # Key 连通性
node scripts/test-pipeline.mjs   # 需先 npm run dev；覆盖 6 类问法
```

`test-pipeline` 实测 6/6 通过。

## 注意

- `.env` 含密钥，已在 `.gitignore`，请勿提交。
- 浏览器直连第三方 API 可能受 CORS 限制，因此统一走本地 `/api/llm` 代理。
- 地图中“杭州湾新区”为功能区、非标准行政区，制图时并入慈溪市。
- 支持 `?q=你的问题` 直接打开并生成（便于分享与自动化验证）。
```

## License

[MIT](LICENSE) © 2026 沈屹涵
