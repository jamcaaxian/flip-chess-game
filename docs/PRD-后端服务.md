# PRD: FLIP 阴阳怪棋 — 后端服务

**Date:** 2026-08-07

> 依赖总纲：`docs/PRD.md`（第 5 章数据模型、第 6 章共享规范）

---

## Problem Statement

### What problem are we solving?

v0 无后端：LLM 无法接入（无代理）、在线对战依赖第三方公共 WebSocket（key 硬编码、不可控）、无数据采集。后端服务需要提供**LLM 代理、在线对战房间、数据采集与存储、管理 API**四类能力，支撑游戏端与管理后台。

### Why now?

产品确定引入 LLM 对手与数据飞轮，必须有自有后端承载 key 安全、实时同步与数据落库。

### Who is affected?

- **Primary users:** 游戏端（LLM 走子、在线对战、数据上报）
- **Secondary users:** 管理后台（配置、统计、导出）
- **部署者:** 需要配置环境变量/Secrets 完成部署

---

## Proposed Solution

### Overview

基于 **Cloudflare Workers** 的无状态边缘服务：

- **LLM 代理**：ChatCompletion 兼容，多 provider 可配置，隐藏 key，输出结构化 JSON 走子并校验
- **在线对战房间**：Durable Object 每房一实例，WebSocket 连接、状态广播、消息持久化
- **数据采集与存储**：D1 持久化对局/Move/埋点/LLM 日志，KV + Secrets 存配置与 key
- **管理 API**：供管理后台读写的接口 + 统一访问口令鉴权
- **静态托管**：同时托管游戏端与管理后台静态资源

### 端内模块结构

| 模块             | 职责                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------- |
| Worker 入口/路由 | 路径分发：`/api/llm/*`、`/api/ws`、`/api/games/*`、`/api/telemetry`、`/api/admin/*`、静态资源 |
| LLM 代理         | provider 解析、ChatCompletion 调用、JSON 走子解析与合法性校验、重试/超时/降级、日志落库       |
| 房间 DO          | 每房间一个 Durable Object：join/status/operate、WebSocket 广播、重连                          |
| 采集服务         | 对局/Move/埋点写入（幂等、批量）                                                              |
| 管理服务         | 统计聚合、明细查询、配置 CRUD、导出                                                           |
| 存储层           | D1（关系数据）、KV（配置缓存）、Secrets（API key）                                            |

### User Experience（服务侧）

#### Flow: 挑战 AI 走子请求

1. 游戏端 `POST /api/llm/move`（携带局面、难度、历史、对局 ID）
2. 代理读取 AIConfig（默认 provider）与难度提示词（含 promptVersion）
3. 调用 `POST {baseURL}/chat/completions`，要求返回结构化 JSON 走子
4. 解析并校验合法性（对总纲 6.1 规则做服务端校验）
5. 成功 → 返回 `{move}`；非法/超时/失败 → 返回降级信号；全程记录 LLMCallLog
6. 幂等键（gameId+seq）防重复计费

#### Flow: 在线对战房间

1. 玩家 `join` 房间（Durable Object 按 room 分配）
2. 满 2 人自动开始，`started=true` 广播
3. 玩家操作经 WebSocket 发送 → DO 校验、落库、广播给房间所有人
4. 断线 → 保留会话，重连后重新推送当前状态；双方都离开后清理

### Design Considerations

- **边缘一致性**：DO 是房间状态权威，前端仅渲染；D1 是最终存储
- **多 provider 热更新**：AIConfig 变更写入 D1 + 刷新 KV 缓存，代理每次读取最新
- **限流**：LLM 代理按会话/IP 限流，防滥用与成本失控
- **key 安全**：API key 仅 Secrets，配置表只存引用
- **可观测性**：启用 Workers observability，记录错误与延迟

---

## End State

本 PRD 完成后，以下为真：

- [ ] LLM 代理支持任意 ChatCompletion 兼容 provider，三难度可用
- [ ] LLM 走子结构化 JSON + 服务端合法性校验 + 降级策略生效
- [ ] 在线对战房间同步/聊天/悔棋/重连可用
- [ ] 对局/Move/埋点/LLM 日志全量落库 D1
- [ ] 管理 API 全部可用且带访问口令鉴权
- [ ] 游戏端与管理后台静态资源托管
- [ ] 所有验收标准通过

---

## Success Metrics

### Quantitative

| 指标              | 现状 | 目标    | 测量方法          |
| ----------------- | ---- | ------- | ----------------- |
| LLM 走子 P95 延迟 | N/A  | ≤ 10s   | LLMCallLog        |
| LLM 走子成功率    | N/A  | ≥ 90%   | LLMCallLog status |
| 在线对战消息延迟  | N/A  | ≤ 300ms | DO 日志           |
| 数据写入成功率    | N/A  | ≥ 99.9% | 采集 API 日志     |

### Qualitative

- 部署者 5 分钟内可完成 LLM 配置并开始对局
- 任一 provider 故障不影响其它功能（降级路径清晰）

---

## Acceptance Criteria

### Feature: LLM 代理

- [ ] 支持多 provider（baseURL/model/Secrets key 引用），可设默认
- [ ] 三难度返回不同策略提示词，promptVersion 随配置版本递增
- [ ] 响应解析为 `{from,to}` JSON，非法走法拒绝并触发降级
- [ ] 超时/重试（maxRetries）、失败降级信号返回
- [ ] 每次调用写 LLMCallLog（含 prompt/response/latency/tokens/status）
- [ ] 幂等键防重复计费

### Feature: 在线对战房间

- [ ] 每房间独立 DO 实例，join 限制 2 人、满员自动开始
- [ ] 操作经 WebSocket 实时广播，状态以 DO 为准
- [ ] 断线重连恢复当前状态；聊天与悔棋命令生效
- [ ] 房间空闲清理策略生效

### Feature: 数据采集

- [ ] `POST /api/games`（对局+Move+棋盘快照）幂等可重放
- [ ] `POST /api/telemetry` 埋点批量写入
- [ ] 采集字段与总纲第 5 章一致

### Feature: 管理 API

- [ ] `/api/admin/*` 全部要求访问口令，401 处理正确
- [ ] 统计聚合、对局/日志明细、配置 CRUD、导出可用
- [ ] 导出支持流式/分片，字段与总纲一致

---

## Technical Context

### Existing Patterns

- v0 参考：`CF-DO/` 已删除（原 Durable Object 联机实验思路可借鉴，但按本 PRD 重写）
- 部署目标：Cloudflare Workers + Durable Objects + D1 + KV + Secrets + Static Assets

### Key Files

- `docs/PRD.md` — 数据模型与规范
- `docs/PRD-游戏端.md` — 调用方接口（双向标注）
- `docs/PRD-管理后台.md` — 管理 API 消费方（双向标注）

### System Dependencies

- 外部 LLM：任意 ChatCompletion 兼容端点
- Cloudflare 平台：Workers / Durable Objects / D1 / KV / Secrets / Static Assets / Observability

### Data Model

- 引用总纲第 5 章全部实体：Game / Move / PlayerRef / LLMCallLog / AIConfig / TelemetryEvent
- D1 表结构按实体映射；KV 缓存 AIConfig；Secrets 存 API key

---

## Risks & Mitigations

| 风险                       | 可能性 | 影响 | 缓解措施                                   |
| -------------------------- | ------ | ---- | ------------------------------------------ |
| LLM 输出不稳定导致走子非法 | 中     | 中   | 服务端规则校验 + 重试 + 前端安全走法降级   |
| provider key 泄露          | 低     | 高   | key 仅 Secrets、配置表只存引用、无明文回显 |
| LLM 成本失控（滥用/循环）  | 中     | 高   | 限流 + 幂等 + 单局调用上限                 |
| D1 写入瓶颈（高频对局）    | 中     | 中   | 批量写入 + 异步队列 + 聚合表               |
| DO 状态与 D1 不一致        | 低     | 中   | DO 为权威 + 定期快照落库                   |

---

## Alternatives Considered

### Alternative 1: Node.js（Hono/Fastify）自托管后端

- **Pros:** 生态成熟、部署自由
- **Cons:** 需要自管服务器/数据库、实时房间实现成本更高
- **Decision:** 拒绝——Cloudflare 平台（DO + D1 + 边缘）与在线房间/采集场景更匹配，运维成本低

### Alternative 2: 浏览器直连 LLM

- **Pros:** 无后端
- **Cons:** key 暴露、无法采集 LLM 日志、无法服务端校验
- **Decision:** 拒绝——与数据飞轮与安全目标冲突

---

## Non-Goals (v1)

- 不做中心化账号/多租户体系（单实例独立部署）
- 不做训练任务的云端执行（仅数据采集与导出）
- 不做消息队列/复杂异步流水线（D1 直接写入 + 批量即可）
- 不接 WebRTC/低延迟竞技优化（房间制 WebSocket 足够）

---

## Interface Specifications

### API

#### `POST /api/llm/move`（游戏端 → LLM 代理）

Request:

```json
{
    "gameId": "uuid",
    "seq": 12,
    "difficulty": "normal",
    "player": "black",
    "board": [[0, 0, 0, 2, 3, 4, 3], "...7x7"],
    "history": ["12000000", "..."],
    "config": { "provider": "optional", "model": "optional" }
}
```

Response:

```json
{ "move": { "from": [3, 6], "to": [3, 4] } }
```

或降级：`{ "move": null, "status": "invalid|timeout|error|fallback" }`

> 由游戏端"挑战 AI"调用；LLMCallLog 由本服务自动写入。

#### WebSocket `/api/ws?room=xxx&player=yyy`（游戏端 ↔ 房间 DO）

- 上行：`{type:'join'|'operate'|'chat'|'undo', ...}`
- 下行：`{type:'state'|'record'|'chat'|'error', ...}`（广播）

> 由游戏端"在线对战"使用；DO 为状态权威。

#### `POST /api/games`（游戏端 → 采集）

Request: `{ game: Game, moves: Move[] }`（幂等键 gameId）
Response: `{ ok: true }`

#### `POST /api/telemetry`（游戏端 → 采集）

Request: `{ events: TelemetryEvent[] }`
Response: `{ ok: true }`

#### 管理 API `/api/admin/*`（管理后台 → 管理服务）

- `GET/POST/PUT/DELETE /api/admin/ai-config`
- `GET /api/admin/stats`
- `GET /api/admin/games`、`GET /api/admin/games/:id`
- `GET /api/admin/llm-logs`、`GET /api/admin/llm-logs/:id`
- `GET /api/admin/telemetry`
- `GET /api/admin/export?type=games|llm-logs`

> 由管理后台调用；统一 Bearer 口令鉴权；定义见本 PRD，消费方见管理后台 PRD。
