# cute-go

治愈系围棋 Web 应用（React + Vite + TypeScript + Tailwind + Less），默认 9 路，内置本地 ONNX KataGo AI、SGF 导入导出与 8 道死活小关卡。

## 功能

- 9 / 13 / 15 / 19 路棋盘（默认 9 路，贴目 7.5），本地双人与本地 AI（Easy / Medium / Hard）
- 每棋串一张脸、同色融合、牵丝、气流动、提子/禁入/劫、Pass/认输、数目结算、领土叠加、缩放
- SGF 导入 / 导出、8 道 9 路死活小关卡（顺序解锁、提示、重试）
- 本地战绩与 6 个成就、战报分享、3 步新手引导、音效 / 可选 BGM / 振动

## 命令

- `npm run dev` — 开发服务器（默认 3002）
- `npm run build` / `npm run preview`
- `npm run typecheck`
- `npm run test:core`

## 外部模型

`public/models/kata_dynamic.onnx` 与 `public/wasm/ort-wasm*.wasm` 来自 MIT 项目 cute-go（自有资源）。首次使用 AI 时在浏览器本地加载，不请求远端服务。

## 致谢

规则、AI 引擎与视觉语言继承自 [cute-go](https://github.com/mack-peng/cute-go)（MIT）。
