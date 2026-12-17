# cute-go

React 19 + Vite + TypeScript + TailwindCSS 3 + Less 4 围棋应用（默认 9 路）。

## 约定

- `src/core` 纯规则/计分/SGF/成就；`src/ai` ONNX 引擎、Worker 与 hook；`src/data/tsumego.ts` 内置 8 道死活题。
- 样式：Tailwind 布局 + Less（`src/styles/variables.less`、`app.less`）视觉类与动效。
- 本地存储键：`cute-go:settings`、`cute-go:profile`、`cute-go:onboarded`。
- AI 资源走 `import.meta.env.BASE_URL` 相对路径；不跨源隔离也可运行（自动降级单线程 WASM）。
- 验证：`npm run typecheck`、`npm run build`、`npm run test:core`。
- Commit message 英文 `<type>(<scope>): <desc>`。
