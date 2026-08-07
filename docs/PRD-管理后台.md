# PRD: FLIP 阴阳怪棋 — 管理后台

**Date:** 2026-08-07

> 依赖总纲：`docs/PRD.md`（第 5 章数据模型、第 6 章共享规范）

---

## Problem Statement

### What problem are we solving?

v0 没有任何运维/数据能力：AI 配置不可调、对局数据不落库、LLM 调用不可见、无训练数据出口。部署者需要一个入口来**配置 LLM 对手、观察对局与调用数据、并导出数据用于自训 AI**。

### Why now?

后端将引入 LLM 代理与数据采集，若没有管理后台，配置只能靠改代码/环境变量，数据无法消费，数据飞轮无法运转。

### Who is affected?

- **Primary users:** 自部署站点站长/维护者
- **Secondary users:** 想用对局数据训练自研 AI 的开发者

---

## Proposed Solution

### Overview

一个与游戏端共享前端技术栈（**Vite + React + TS7**）的独立 SPA，作为静态资源部署在后端（Cloudflare Workers assets）的 `/admin` 路径。功能：**AI 配置管理、对局统计仪表盘、对局明细与 LLM 日志查看、用户行为分析、训练数据导出**。全部数据经后端管理 API 读写。

### 端内模块结构

| 模块       | 职责                                            | 依赖          |
| ---------- | ----------------------------------------------- | ------------- |
| 登录/口令  | 访问口令校验                                    | 后端管理 API  |
| AI 配置    | 多 provider CRUD、默认 provider、难度提示词编辑 | 后端 AIConfig |
| 统计仪表盘 | 对局数/模式分布/胜负分布/LLM 成功率趋势图表     | 后端统计 API  |
| 对局明细   | 对局列表 + 单局详情（含每步棋盘快照回放）       | 后端对局 API  |
| LLM 日志   | 调用日志列表 + 详情（prompt/response/latency）  | 后端日志 API  |
| 行为分析   | 埋点事件查询/聚合                               | 后端埋点 API  |
| 数据导出   | 对局/LLM 日志导出为训练数据集（JSON/NDJSON）    | 后端导出 API  |

### User Experience

#### User Flow: 配置 LLM 对手

1. 部署者进入 `/admin`，输入访问口令
2. 进入 AI 配置页，新增/编辑 provider（baseURL、model、API key 引用、是否默认）
3. 编辑三难度策略提示词（easy/normal/hard），保存即热更新生效（带版本号）
4. 页面显示"已生效 provider"状态，供校验

#### User Flow: 观察数据与导出

1. 仪表盘查看对局总量、模式分布、胜负分布、LLM 成功率与延迟趋势
2. 进入对局明细，点击某局 → 查看每步棋盘快照与走子（可回放）
3. 进入 LLM 日志，查看某次调用的完整 prompt/response 与耗时
4. 进入数据导出，选择时间范围与类型（对局/LLM 日志）→ 生成并下载 NDJSON 训练数据集

### Design Considerations

- **技术栈**：与游戏端同仓库（monorepo 或独立包）共享组件/主题 token；中英双语
- **鉴权**：v1 采用部署者自设**访问口令**（环境变量配置），管理 API 校验
- **只读为主**：除 AI 配置与口令外，数据默认只读，不提供手工篡改
- **图表**：轻量图表库（与游戏端无关，如 Chart.js/ECharts 二选一）
- **多语言**：复用总纲 6.5 i18n 规范

---

## End State

本 PRD 完成后，以下为真：

- [ ] 访问口令保护的管理后台可用
- [ ] AI 多 provider 配置 CRUD 与热更新生效
- [ ] 三难度提示词可视化编辑（版本化）
- [ ] 统计仪表盘展示对局/模式/胜负/LLM 指标
- [ ] 对局明细支持单局步进回放（含棋盘快照）
- [ ] LLM 日志可查看完整 prompt/response
- [ ] 行为埋点可查询
- [ ] 对局与 LLM 日志可导出为训练数据集
- [ ] 所有验收标准通过

---

## Success Metrics

### Quantitative

| 指标                | 现状 | 目标     | 测量方法      |
| ------------------- | ---- | -------- | ------------- |
| 配置 LLM 到可玩耗时 | N/A  | ≤ 5 分钟 | 内部验收      |
| 数据导出成功率      | 0%   | 100%     | 导出 API 测试 |
| 仪表盘查询响应      | N/A  | ≤ 2s     | 后端日志      |

### Qualitative

- 部署者不看代码即可完成 LLM 配置与数据导出
- 训练数据可直接被主流训练脚本消费（字段文档化）

---

## Acceptance Criteria

### Feature: 访问控制

- [ ] 未带口令访问 `/admin` 与所有管理 API 均返回 401
- [ ] 口令来自部署环境变量，可独立于游戏功能配置

### Feature: AI 配置

- [ ] provider 增删改查；支持设置默认 provider
- [ ] API key 只写 Secrets 引用，列表不回显明文
- [ ] 修改配置后无需重启，LLM 代理热读取生效
- [ ] 提示词保存生成新版本号（promptVersion），历史版本可查

### Feature: 统计仪表盘

- [ ] 对局总数、模式分布、胜负分布、平均步数展示
- [ ] LLM 成功率/平均延迟/P95 延迟趋势图
- [ ] 支持时间范围筛选

### Feature: 对局与日志明细

- [ ] 对局列表分页，可按模式/结果/时间筛选
- [ ] 单局详情展示全部 Move 与棋盘快照，支持步进回放
- [ ] LLM 日志列表可按 provider/状态/时间筛选，详情含完整 prompt/response

### Feature: 数据导出

- [ ] 支持导出对局集（Game+Move，含棋盘快照）与 LLM 调用集
- [ ] 导出格式 NDJSON，字段与总纲第 5 章一致
- [ ] 大结果集分片导出，单文件 ≤ 50MB 或流式下载

---

## Technical Context

### Existing Patterns

- 无既有后台（v0 无此端）；前端规范与游戏端对齐

### Key Files

- `docs/PRD.md` — 数据模型（Game/Move/LLMCallLog/AIConfig/TelemetryEvent）
- `docs/PRD-后端服务.md` — 管理 API 定义（双向标注）

### System Dependencies

- 后端管理 API：`/api/admin/*`（定义见后端服务 PRD）
- 后端统计聚合能力（D1 查询）

### Data Model

- 引用总纲第 5 章全部实体；本端无新增持久化实体（导出为派生数据）

---

## Risks & Mitigations

| 风险                         | 可能性 | 影响 | 缓解措施                               |
| ---------------------------- | ------ | ---- | -------------------------------------- |
| 管理 API 未鉴权导致数据泄露  | 低     | 高   | 访问口令 + Workers 侧统一鉴权中间件    |
| D1 大表统计查询慢            | 中     | 中   | 聚合表/预计算摘要 + 分页与时间范围限制 |
| 导出数据与训练脚本格式不兼容 | 中     | 中   | 导出格式文档化 + 提供 schema 示例文件  |

---

## Alternatives Considered

### Alternative 1: 管理后台与游戏端合并为一个 SPA

- **Pros:** 构建简单
- **Cons:** 权限边界模糊、首包变大
- **Decision:** 拒绝——独立路由与构建，安全与体积更可控

### Alternative 2: 引入重型 BI/后台框架

- **Pros:** 功能多
- **Cons:** 与 Workers 静态托管/轻量架构不匹配
- **Decision:** 拒绝——自研轻量页面足够

---

## Non-Goals (v1)

- 不做多租户账号/角色权限体系（单口令即可）
- 不做对局数据的人工编辑/删除 UI（仅查看与导出）
- 不做实时告警（LLM 失败率高时仅展示统计）
- 不做训练任务的云端执行（仅导出数据，训练由部署者自行进行）

---

## Interface Specifications

### API（调用后端，定义见后端服务 PRD）

- `GET/POST/PUT/DELETE /api/admin/ai-config` — AI 配置 CRUD
- `GET /api/admin/stats` — 统计聚合
- `GET /api/admin/games` / `GET /api/admin/games/:id` — 对局明细
- `GET /api/admin/llm-logs` / `GET /api/admin/llm-logs/:id` — LLM 日志
- `GET /api/admin/telemetry` — 埋点查询
- `GET /api/admin/export?type=games|llm-logs&range=...` — 数据导出

> 以上接口由管理后台调用，定义见后端服务 PRD。

### UI（页面）

- 登录页（口令输入）→ 主布局（侧边导航）
- 页面：AI 配置 / 仪表盘 / 对局明细 / LLM 日志 / 行为分析 / 数据导出
