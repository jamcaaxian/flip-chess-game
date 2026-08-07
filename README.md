# FLIP 阴阳怪棋

一个由 **LLM 驱动对手**、可自部署自训练的开源六边形翻转棋平台。

- 三种对战模式：**本地对战 / 在线对战 / 挑战 AI**
- 挑战 AI 由任意 **ChatCompletion 兼容 LLM** 驱动（多 provider 可配置）
- 全量结构化数据落库（对局 / 每步棋盘快照 / LLM 调用日志 / 行为埋点）
- 自带**管理后台**：AI 配置、统计仪表盘、对局回放、数据导出（训练数据集）
- 中英双语、键盘/手柄支持、规则引擎可单测

技术栈：React 19 + TypeScript 7 + Vite（游戏端 / 管理后台）、Tailwind CSS v4 + shadcn/ui（设计系统，支持深色/浅色/系统模式）、zustand、Cloudflare Workers + Durable Objects + D1 + KV + Static Assets（后端）、Vitest（测试）。

---

## 目录

1. [快速开始](#快速开始)
2. [本地开发](#本地开发)
3. [部署到 Cloudflare](#部署到-cloudflare)
4. [配置 LLM 对手](#配置-llm-对手)
5. [数据导出（训练数据集）](#数据导出训练数据集)
6. [项目结构](#项目结构)
7. [常见问题（FAQ）](#常见问题faq)

---

## 快速开始

### 环境要求

- Node.js ≥ 22（开发使用 24）
- npm ≥ 10
- 一个 Cloudflare 账户（部署后端时需要）

### 安装

```bash
npm install
```

### 本地运行（无需 Cloudflare）

一键启动全部（后端 + 游戏端 + 管理后台，自动构建规则包、迁移本地 D1）：

```bash
npm run dev
```

启动后：

- 游戏端：`http://localhost:5173`（`/api` 已代理到 8787）
- 管理后台：`http://localhost:5174/admin`
- 后端 API：`http://localhost:8787`

也可以分开单独启动：

```bash
npm run dev:api    # 仅本地后端（wrangler dev，含本地 D1/KV/DO，端口 8787）
npm run dev:web    # 仅游戏端（Vite，端口 5173）
npm run dev:admin  # 仅管理后台（Vite，端口 5174）
```

> `npm run dev` 会自动完成：构建 `packages/rules` → 确保 `dist/` 静态目录存在 → 应用本地 D1 迁移（`workers/api/migrations/0001_init.sql`，幂等无交互）。

浏览器打开 `http://localhost:5173` 即可游戏；管理后台在 `http://localhost:5174/admin`（默认口令见下文）。

### 测试 / 构建

```bash
npm run typecheck   # 全仓类型检查
npm run test        # 规则引擎单测（38 用例）+ 后端集成测试
npm run build       # 规则包 + 游戏端 + 管理后台（输出到根 dist/）
```

---

## 本地开发

### 棋盘与规则

- 规则引擎为纯函数包 `packages/rules`（唯一规则事实来源），游戏端与后端共用。
- 规则细节见 `docs/游戏规则.md`；教程设计见 `docs/玩法教程.md`。

### 在线对战开发

- 客户端连接 `ws://<host>/api/ws?room=..&player=..`（Vite 已配置 `/api` WS 代理）。
- 房间协议与数据模型见 `docs/PRD-后端服务.md` 与 `docs/PRD.md` §5。

---

## 部署到 Cloudflare

### 1. 创建资源

```bash
# 在 workers/api 目录
npx wrangler d1 create flip          # 记下 database_id
npx wrangler kv namespace create FLIP_KV   # 记下 id
```

把得到的 ID 填入 `workers/api/wrangler.jsonc`：

```jsonc
"d1_databases": [{ "binding": "FLIP_DB", "database_name": "flip", "database_id": "<D1_ID>", "migrations_dir": "migrations" }],
"kv_namespaces": [{ "binding": "FLIP_KV", "id": "<KV_ID>" }]
```

### 2. 配置 Secret 与变量

```bash
# 管理后台访问口令（必改！）
npx wrangler secret put ADMIN_TOKEN

# 每个 LLM provider 的 API key（名称与后台配置的 apiKeyRef 对应，如 OPENAI_API_KEY / DEEPSEEK_API_KEY …）
npx wrangler secret put <PROVIDER_KEY_NAME>
```

`wrangler.jsonc` 的 `vars` 中 `ADMIN_TOKEN` 仅为本地默认占位，**部署时必须用 secret 覆盖**。

### 3. 构建并部署

```bash
npm run build        # 产出根 dist/（游戏端 + 管理后台静态资源）
npm run db:migrate:remote   # 应用远程 D1 迁移
npm run deploy:api   # 部署 Worker（含静态托管）
```

部署完成后：

- 游戏端：`https://<your-worker>.workers.dev/`
- 管理后台：`https://<your-worker>.workers.dev/admin/`

### 4. 配置 LLM 对手

在管理后台 → **AI 配置** 新增 provider：

| 字段         | 说明                                                      |
| ------------ | --------------------------------------------------------- |
| ID           | provider 标识（如 `openai` / `deepseek`）                 |
| Base URL     | ChatCompletion 兼容端点（如 `https://api.openai.com/v1`） |
| 模型         | 模型名（如 `gpt-4o-mini` / `deepseek-chat`）              |
| API Key 引用 | Secret 名称（仅存引用，绝不回显明文）                     |
| 难度提示词   | easy / normal / hard 三档策略提示词（版本化）             |
| 默认         | 设为挑战 AI 的默认 provider                               |

保存即**热更新**生效（无需重启）；LLM 走子请求 `POST /api/llm/move` 会自动完成合法性校验与降级。

---

## 数据导出（训练数据集）

管理后台 → **数据导出**：

- **对局集**：每行 NDJSON = `{game, moves[]}`，Move 含 `boardBefore/boardAfter` 7×7 棋盘快照（AI 训练核心数据）。
- **LLM 调用集**：每行一个完整调用（prompt / response / latency / tokens / status）。

字段与总纲 `docs/PRD.md` §5 完全一致，可直接被主流训练脚本消费。

---

## 项目结构

```
apps/
  web/          # 游戏端（Vite + React + TS7 + Tailwind/shadcn）
  admin/        # 管理后台（独立 SPA，/admin）
packages/
  rules/        # 共享规则引擎（纯函数，可单测）
  ui/           # 设计系统：shadcn/ui 组件 + 主题令牌 + ThemeProvider（明暗/系统）
workers/
  api/          # Cloudflare Workers 后端（LLM 代理 / DO 房间 / 采集 / 管理 API / 静态托管）
docs/           # PRD、游戏规则、玩法教程、开发计划（只读）
v0/             # 原版参考（只读）
```

### 后端接口一览

| 接口                  | 说明                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------- |
| `POST /api/llm/move`  | 挑战 AI 走子（结构化 JSON + 服务端校验 + 幂等）                                        |
| `WS /api/ws?room=..`  | 在线对战房间（Durable Object）                                                         |
| `POST /api/games`     | 对局上报（幂等键 gameId）                                                              |
| `POST /api/telemetry` | 埋点批量上报                                                                           |
| `/api/admin/*`        | 管理 API（Bearer 口令鉴权）：ai-config / stats / games / llm-logs / telemetry / export |

---

## 常见问题（FAQ）

**Q：挑战 AI 一直不走 / 走法很弱？**
A：确认已在管理后台配置了默认 provider 且 Secret 名称与 `apiKeyRef` 一致。LLM 走子失败会自动降级为安全随机走法（对局不会中断），可在 **LLM 日志** 查看每次调用的完整 prompt/response 与状态。

**Q：管理后台提示 401？**
A：访问口令来自部署 Secret `ADMIN_TOKEN`；本地开发默认是 `wrangler.jsonc` 的 `vars.ADMIN_TOKEN`（`change-me-admin-token`，务必在生产改为 secret）。

**Q：在线对局偶尔断线？**
A：客户端会自动重连并恢复房间状态；房间在双方离线 15 分钟后自动清理。

**Q：如何把数据用于自训 AI？**
A：管理后台 → 数据导出 → 下载 NDJSON 对局集，直接喂给训练脚本；LLM 调用集可复现对手策略。

---

## License

[MIT](LICENSE)
