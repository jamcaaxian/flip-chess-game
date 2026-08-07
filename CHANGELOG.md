# Changelog

本项目遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 语义。

## [1.0.0] - 2026-08-07

首个可部署版本（v1 基础重建）。

### 新增

- **规则引擎**（`packages/rules`）：六边形棋盘 / 坐标 / 初始布阵 / 反棋滑行 / 正棋跳跃翻转 / 上岛传送门 / 胜负判定 / 8 位棋谱编解码；纯函数、可单测（38 用例，覆盖率 ≥90%）
- **游戏端**（`apps/web`）
    - 本地对战：同屏双人、胜负结算、棋谱复制/加载/悔棋/逐步回放
    - 挑战 AI：三难度（easy/normal/hard）、LLM 走子 + 安全随机降级、思考中反馈
    - 在线对战：WebSocket 房间制（join/move/chat/undo）、断线重连
    - 新手教程：L0–L6 新手路线 + C1–C4 挑战卡（两级提示、历史最佳、进度持久化）
    - 输入：鼠标/触屏 + 键盘方向键/回车 + 手柄（左摇杆 + A）
    - i18n：中英双语，跟随浏览器语言 + 手动切换持久化
- **后端服务**（`workers/api`，Cloudflare Workers）
    - LLM 代理：多 provider（baseURL/model/Secret key 引用）、三难度提示词版本化、结构化 JSON 走子 + 服务端规则校验、重试/超时/降级、LLMCallLog 全量落库、幂等键（gameId+seq）、按 IP 限流
    - 在线对战房间：Durable Object 每房一实例、满员自动开始、走子服务端校验、聊天/悔棋、断线重连、空闲清理
    - 数据采集：`/api/games`（幂等）、`/api/telemetry`（批量）
    - 管理 API：`/api/admin/*` Bearer 口令鉴权（stats / games / llm-logs / telemetry / ai-config / export NDJSON）
    - D1 迁移 + KV 配置缓存 + Static Assets 托管（游戏端与管理后台）
- **管理后台**（`apps/admin`，独立 SPA 部署于 `/admin`）
    - 访问口令登录、AI 配置 CRUD（key 仅存引用、热更新、提示词版本化）
    - 统计仪表盘：对局/模式/胜负/LLM 成功率与延迟、埋点类型分布
    - 对局明细：分页 + 单局步进回放（含棋盘快照）
    - LLM 日志：完整 prompt/response 查看；行为埋点查询；NDJSON 数据导出
- **工程化**：monorepo（npm workspaces）、CI（typecheck + lint + test + build）、MIT、README、部署文档

### 修复

- 规则引擎：棋子按 `id + team` 定位（黑白 id 重复）；上岛步回放避免双重翻转
- 棋盘：棋子点击穿透到格子（pointer-events）
- 在线对战：直达 `#/online` 自动初始化；DO 用消息内 playerId 定位（重载/驱逐后仍可走子）
- 文档：《游戏规则.md》§10 示例步修正

### 说明

- 规则细节以 `docs/游戏规则.md` 为准；接口契约以 `docs/PRD-后端服务.md` 为准。
- LLM API key 仅存服务端 Secrets，绝不下发客户端。
