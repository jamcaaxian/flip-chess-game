# FLIP 阴阳怪棋 · Hexagonal Flip Chess

> 一个由 **LLM 驱动 AI 对手**、可自部署、可自训的开源六边形翻转棋平台。

![License](https://img.shields.io/github/license/jamcaaxian/flip-chess-game)
![CI](https://img.shields.io/github/actions/workflow/status/jamcaaxian/flip-chess-game/ci.yml?branch=main&label=CI)
![Release](https://img.shields.io/github/v/release/jamcaaxian/flip-chess-game)
![Stars](https://img.shields.io/github/stars/jamcaaxian/flip-chess-game)
![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)
![Node](https://img.shields.io/badge/Node-%3E%3D22-339933)
![TypeScript](https://img.shields.io/badge/TypeScript-7-blue)

FLIP 阴阳怪棋是一款**六边形翻转棋**网页游戏：黑方先行，棋子分正反两面，反棋沿直线**滑到尽头**、正棋跳跃**翻转**途经棋子，把棋子送到中央传送门即可**上岛**，谁先全正或全反谁获胜。

本项目的独特之处在于：

- 🎮 **三种对战模式**：本地对战（同屏双人）/ 在线对战（房间制）/ 挑战 AI
- 🤖 **真正的 AI 对手**：挑战 AI 由任意 **ChatCompletion 兼容 LLM** 驱动，难度可配置（easy / normal / hard）
- 📊 **数据驱动**：全量结构化数据落库（对局 / 每步棋盘快照 / LLM 调用日志 / 行为埋点），管理后台可导出 **NDJSON 训练数据集**——你可以用真实对局自训 AI
- 🏗 **可自部署**：前端 + 后端全部开源，一键部署到 Cloudflare（Workers + D1 + KV + Durable Objects + Static Assets）
- 🧩 **工程化**：monorepo、纯函数规则引擎（38+ 单测）、类型安全（TypeScript 7 strict）、CI 全绿

---

## 目录

- [特性](#特性)
- [截图](#截图)
- [架构](#架构)
- [技术栈](#技术栈)
- [快速开始](#快速开始)
- [本地开发](#本地开发)
- [部署到 Cloudflare](#部署到-cloudflare)
- [配置 LLM 对手](#配置-llm-对手)
- [数据导出（训练数据集）](#数据导出训练数据集)
- [项目结构](#项目结构)
- [Roadmap](#roadmap)
- [贡献](#贡献)
- [License](#license)
- [致谢](#致谢)

---

## 特性

| 端          | 能力                                                                                                                                                            |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🎮 游戏端   | 本地对战 / 挑战 AI / 在线对战三种模式；新手教程（L0–L6 + 挑战卡 C1–C4）；棋谱复制/加载/悔棋/逐步回放；中英双语；键盘 / 手柄 / 触屏输入                          |
| 🤖 后端     | LLM 代理（多 provider、难度提示词版本化、结构化走子 + 服务端校验、超时重试与安全降级）；在线对战房间（Durable Object、断线重连、聊天/悔棋）；数据采集与全量落库 |
| 📈 管理后台 | AI 配置热更新；统计仪表盘；对局明细与步进回放；LLM 调用日志；行为埋点；**NDJSON 数据导出（训练数据集）**                                                        |
| 🎨 设计系统 | Tailwind CSS v4 + shadcn/ui；浅色 / 深色 / 跟随系统三主题；Cloudflare 橙品牌色；毛玻璃与微动效（尊重 `prefers-reduced-motion`）                                 |

## 截图

> 欢迎贡献截图 / GIF 演示（放在 `docs/screenshots/` 并在下方引用）。

```
游戏首页 / 对局棋盘 / 管理后台仪表盘 / 教程
```

## 架构

```mermaid
flowchart LR
    subgraph Client
        W[游戏端 apps/web<br/>Vite + React 19]
        A[管理后台 apps/admin<br/>Vite + React 19]
    end
    subgraph Shared
        R[规则引擎 packages/rules<br/>纯函数 · 唯一事实来源]
        UI[设计系统 packages/ui<br/>Tailwind v4 + shadcn/ui]
    end
    subgraph Server["Cloudflare Workers workers/api"]
        LLM[LLM 代理<br/>POST /api/llm/move]
        DO[在线房间 Durable Object<br/>WS /api/ws]
        DATA[采集与存储<br/>D1 + KV]
        ADMIN[管理 API<br/>/api/admin/*]
    end
    LLM3[任意 ChatCompletion<br/>兼容 LLM]
    W --> R
    W --> UI
    A --> UI
    A --> ADMIN
    W --> LLM
    W --> DO
    W --> DATA
    A --> DATA
    LLM --> LLM3
```

**设计要点**：

- **规则引擎单一事实来源**：`packages/rules` 为纯函数包，游戏端与后端（LLM 走子服务端校验、DO 房间走子校验）共用同一份实现。
- **AI Native**：LLM 以结构化 JSON 走子，服务端用规则引擎校验并降级，对局永不被 AI 故障中断。
- **数据即资产**：每步落库棋盘快照（7×7 矩阵），导出即训练集。

## 技术栈

| 层   | 技术                                                                                  |
| ---- | ------------------------------------------------------------------------------------- |
| 前端 | React 19 · TypeScript 7 · Vite · zustand · Tailwind CSS v4 · shadcn/ui · lucide-react |
| 后端 | Cloudflare Workers · Durable Objects · D1 · KV · Static Assets · WebSocket            |
| 测试 | Vitest（规则引擎单测 + 后端集成测试）                                                 |
| 工程 | npm workspaces（monorepo）· GitHub Actions CI · Prettier                              |

## 快速开始

### 环境要求

- Node.js ≥ 22（开发使用 24）
- npm ≥ 10
- 一个 Cloudflare 账户（部署后端时需要；本地开发不需要）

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

> `npm run dev` 会自动完成：构建 `packages/rules` → 确保 `dist/` 静态目录存在 → 应用本地 D1 迁移（幂等无交互）。

### 测试 / 构建 / 检查

```bash
npm run typecheck   # 全仓类型检查（strict + noUnusedLocals/Parameters）
npm run test        # 规则引擎单测（39 用例）+ 后端集成测试
npm run build       # 规则包 + 游戏端 + 管理后台（输出到根 dist/）
```

## 本地开发

- **棋盘与规则**：规则引擎为纯函数包 `packages/rules`（唯一规则事实来源），规则细节见 [`docs/游戏规则.md`](docs/游戏规则.md)，教程设计见 [`docs/玩法教程.md`](docs/玩法教程.md)。
- **在线对战**：客户端连接 `ws://<host>/api/ws?room=..&player=..`（Vite 已配置 `/api` WS 代理），房间协议见 [`docs/PRD-后端服务.md`](docs/PRD-后端服务.md)。
- **产品与数据模型**：总纲见 [`docs/PRD.md`](docs/PRD.md)。
- 新手指引见 [CONTRIBUTING.md](CONTRIBUTING.md)。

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

## 配置 LLM 对手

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

## 数据导出（训练数据集）

管理后台 → **数据导出**：

- **对局集**：每行 NDJSON = `{game, moves[]}`，Move 含 `boardBefore/boardAfter` 7×7 棋盘快照（AI 训练核心数据）。
- **LLM 调用集**：每行一个完整调用（prompt / response / latency / tokens / status）。

字段与总纲 [`docs/PRD.md`](docs/PRD.md) §5 完全一致，可直接被主流训练脚本消费。

## 项目结构

```
apps/
  web/                # 游戏端（Vite + React 19 + TS7 + Tailwind/shadcn）
  admin/              # 管理后台（独立 SPA，/admin）
packages/
  rules/              # 共享规则引擎（纯函数，唯一规则事实来源，可单测）
  ui/                 # 设计系统：shadcn/ui 组件 + 主题令牌 + ThemeProvider（明暗/系统）
workers/
  api/                # Cloudflare Workers 后端（LLM 代理 / DO 房间 / 采集 / 管理 API / 静态托管）
docs/                 # PRD、游戏规则、玩法教程、开发计划
original-version/     # 原版参考（只读，纪念保留——本项目的前身 v0）
.github/
  skills/             # 项目内 AI 代理技能库（可选，供 AI 编码助手使用）
  workflows/ci.yml    # GitHub Actions CI
```

### 后端接口一览

| 接口                  | 说明                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------- |
| `POST /api/llm/move`  | 挑战 AI 走子（结构化 JSON + 服务端校验 + 幂等）                                        |
| `WS /api/ws?room=..`  | 在线对战房间（Durable Object）                                                         |
| `POST /api/games`     | 对局上报（幂等键 gameId）                                                              |
| `POST /api/telemetry` | 埋点批量上报                                                                           |
| `/api/admin/*`        | 管理 API（Bearer 口令鉴权）：ai-config / stats / games / llm-logs / telemetry / export |

## Roadmap

- [ ] 更好的 AI 对手：接入强开箱即用模型 + 更细的难度策略
- [ ] 移动端适配打磨（触屏 / 响应式布局）
- [ ] 观战 / 录像回放 / 分享链接
- [ ] 更多棋盘尺寸与变体规则
- [ ] 对局数据公开数据集与基准（leaderboard）
- [ ] 用导出的训练集训练专用小模型并内置为"离线 AI"

> 欢迎在 [Issues](https://github.com/jamcaaxian/flip-chess-game/issues) 提出新想法或直接发起 PR。

## 贡献

欢迎任何形式的贡献：提 issue、改文档、修 bug、加特性。请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

- 开发规范：monorepo 各 workspace 内 TypeScript strict；规则改动必须配套单测；提交前跑 `npm run typecheck && npm run test && npm run build`。
- 规则是**唯一事实来源**：任何规则相关改动都要同步更新 `packages/rules`、测试、教程与 `docs/游戏规则.md`。

## License

[MIT](LICENSE) © FLIP 阴阳怪棋 contributors

## 致谢

- **原版 v0**（现保留于 [`original-version/`](original-version/)）：本项目的前身，原生 JS + Canvas 实现——感谢它定义了玩法与交互。
- [Cloudflare](https://cloudflare.com)：后端运行平台与视觉风格参考。
- [shadcn/ui](https://ui.shadcn.com/) 与 [Tailwind CSS](https://tailwindcss.com/)：UI 基础。
