# FLIP 阴阳怪棋 — AI 全自主开发计划

**版本：** 1.0（2026-08-07）
**状态：** 正式文档（唯一权威版本）
**性质：** 面向 AI 全自主开发代理的执行计划。目标是在本仓库从零实现 **v1**：可运行、可部署、可测试、具备开源价值的完整项目。
**执行方式：** 自主代理按阶段顺序执行，每阶段完成后自检通过再进入下一阶段；任何不确定之处回读本文档与 docs/ 下文档，**不向用户提问也能推进**；仅当文档存在真实缺口或互相矛盾时才停下报告。

---

## 0. 角色与目标

你是全自主开发工程师。你的任务：

1. 依据 `docs/` 下的 PRD 与规则文档，从零搭建并实现 **FLIP 阴阳怪棋 v1**
2. 只参考 `original-version/` 的**玩法与交互**，绝不继承其代码
3. 每个阶段交付可运行、可测试的增量，最终产出完整可部署的开源项目

**最高原则：文档是唯一事实来源。** 任何实现决策以 `docs/` 为准；如文档有歧义，选择与"游戏规则基准 + 总纲数据模型"最一致的解释。

---

## 1. 必读上下文（按此顺序阅读）

| 文档                          | 作用                                                                                                                                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `docs/PRD.md`                 | 总纲：产品架构、端侧分工、**共享数据模型（§5）**、**共享规范（§6）**、非功能需求（§7）、里程碑（§8）                                                                                                               |
| `docs/游戏规则.md`            | **规则基准**：棋盘/坐标/初始布阵/滑行/跳跃翻转/上岛/胜负/棋谱格式——实现规则引擎的唯一依据                                                                                                                          |
| `docs/PRD-游戏端.md`          | 游戏端：三种模式 + 新手教程的模块、流程、验收标准、UI 规范                                                                                                                                                         |
| `docs/PRD-后端服务.md`        | 后端：LLM 代理 / DO 房间 / 数据采集 / 管理 API，**接口契约以本节为准**                                                                                                                                             |
| `docs/PRD-管理后台.md`        | 管理后台：AI 配置、仪表盘、对局/LLM 日志、行为分析、数据导出                                                                                                                                                       |
| `docs/玩法教程.md`            | 教程体验设计：L0–L6 单元结构、挑战卡、提示系统、可重复游玩                                                                                                                                                         |
| `original-version/`（仅参考） | 原版实现：`index.html`（模式选择）、`game.html`（加载）、`script/class/Chessboard.js`（棋盘）、`Chess.js`（初始布局）、`Player.js`（规则细节：predictor/action/flip/land）、`Robot.js`、`UI.js`、`pve.js`/`pvp.js` |

> v0 中 `Player.js` 的 `predictor`/`action`/`flipChess`/上岛逻辑与 `Chess.js` 的 `initialData` 是规则细节的最直接参考，但必须翻译为 TypeScript 纯函数实现。

---

## 2. 技术栈与架构（已确认决策，不要更改）

### 2.1 仓库结构（monorepo）

```
flip-chess-game/
├── apps/
│   ├── web/          # 游戏端（Vite + React + TS7）
│   └── admin/        # 管理后台（Vite + React + TS7，独立 SPA）
├── packages/
│   └── rules/        # 共享规则引擎（纯函数包，可被前端/后端引用）
├── workers/
│   └── api/          # Cloudflare Workers 后端
├── docs/             # 已有 PRD/规则/教程文档（只读，不改）
└── original-version/ # 原版参考（只读，不改，纪念保留）
```

> 规则引擎放 `packages/rules` 作为单一实现（替代"前后端各一份"），前端与后端 LLM 校验共用；这符合总纲"规则引擎单一事实来源"原则。

### 2.2 技术选型

| 层       | 选型                                                                                                                    |
| -------- | ----------------------------------------------------------------------------------------------------------------------- |
| 前端构建 | Vite + React + TypeScript 7                                                                                             |
| 棋盘渲染 | react-hexgrid（含中央格与 6 岛位的布局扩展；若库无法表达非规则 7×7，退化为自算坐标 + 复用其渲染组件）                   |
| 状态管理 | zustand                                                                                                                 |
| 测试     | Vitest（规则引擎覆盖率 ≥90%）                                                                                           |
| 样式     | CSS 变量 + 主题 token（橙黄暖色调，支持暗色；游戏端/后台共用）                                                          |
| 后端     | Cloudflare Workers + Durable Objects（房间）+ D1（存储）+ KV（配置缓存）+ Secrets（API key）+ Static Assets（托管前端） |
| i18n     | 中英双语（zh-CN / en-US），跟随浏览器语言 + 手动切换持久化                                                              |
| LLM      | OpenAI Chat Completions 兼容接口，多 provider 可配置                                                                    |
| 工程化   | MIT License、GitHub Actions CI、部署配置（wrangler + Pages）、README/文档                                               |

### 2.3 核心架构约束

- **AI 仅作为"挑战 AI"模式的对手**，不侵入本地/在线对战规则
- **DO 是房间状态权威**，前端仅渲染；D1 是最终存储
- **API key 仅存服务端 Secrets**，配置表只存引用，绝不下发客户端
- 对局数据（Game/Move/棋盘快照）、埋点、LLM 调用日志全量结构化落库

---

## 3. 开发原则（全程遵守）

1. **TDD**：`packages/rules` 的规则引擎先写测试再实现（红→绿）；其余逻辑核心处也优先测试
2. **数据模型唯一**：实体字段/枚举严格按总纲 §5，跨端一致（Game/Move/PlayerRef/LLMCallLog/AIConfig/TelemetryEvent）
3. **接口契约唯一**：跨端接口以 `docs/PRD-后端服务.md` 的 Interface Specifications 为准，双向一致
4. **验收驱动**：每个阶段完成时，对照对应 PRD 的 Acceptance Criteria 自检
5. **提交粒度**：每个阶段完成后 commit，message 说明本阶段交付
6. **不实现 Non-Goals**：见 §8
7. **可运行优先**：每阶段产出可运行验证，不要堆砌未验证的代码

---

## 4. 分阶段执行计划

> 每个阶段含：**交付物 → 完成标准（可验证）→ 对应验收**。顺序有依赖关系，不可跳级。

### Phase 0 — 项目脚手架

- **交付物**：monorepo 骨架（`apps/web`、`apps/admin`、`packages/rules`、`workers/api`）、tsconfig、ESLint/Prettier、Vitest 配置、GitHub Actions CI 骨架、`.gitignore`、LICENSE（MIT）
- **完成标准**
    - [ ] 三个包均可 `build`/`typecheck`/`test` 通过（hello-world 级）
    - [ ] CI 可在 push 时跑通 lint + typecheck + test
    - [ ] `packages/rules` 可被 `apps/web` 与 `workers/api` 引用

### Phase 1 — 规则引擎（核心，全项目地基）

- **交付物**：`packages/rules` 纯函数实现，严格按《游戏规则.md》：
    - 棋盘与坐标（7 列 4/5/6/7/6/5/4、6 方向、中央格、6 岛位）
    - 初始布阵（黑方/白方 7 子位置与朝向）
    - 合法走法：反棋滑行（遇阻即停、可滑过中央）、正棋跳跃 2 格（目标非空不可、不能跳入中央、跨越即翻转）
    - 上岛：反棋停中央 → 移出棋盘翻正 → 落空岛位；全局 6 名额；已上岛棋子不参与胜负计数
    - 胜负：黑方全正或白方全反→黑胜；白方全正或黑方全反→白胜；无合法走法→平局
    - 8 位数字棋谱编解码（总纲 §6.2）
    - 结构化 Move（含 boardBefore/boardAfter 快照）导出
- **完成标准（TDD）**
    - [ ] Vitest 覆盖率 ≥90%
    - [ ] 全部非法走法用例被拒绝（越界/占位/正棋跳中心/非本回合棋子）
    - [ ] 上岛名额 6 后反棋不可再停中央
    - [ ] 与《游戏规则.md》第 10 节示例对局逐一吻合
- **对应验收**：游戏端 PRD `Feature: 规则引擎`

### Phase 2 — 棋盘视图与交互

- **交付物**：react-hexgrid 棋盘组件（37 格 + 中央格 + 6 岛位渲染）、棋子（正/反面视觉）、高亮系统（选中/悬停/预测三种可区分）、输入层（鼠标/触屏/键盘方向键+回车/手柄 Gamepad：左摇杆+ A）
- **完成标准**
    - [ ] 棋盘布局与《游戏规则.md》坐标全图一致
    - [ ] 三种高亮视觉可区分，对比度满足 WCAG AA
    - [ ] 四种输入方式均可选中并走子
- **对应验收**：游戏端 PRD `Feature: 交互与输入`

### Phase 3 — 本地对战（同屏 PvP）

- **交付物**：对局状态机（回合流转）、本地双人轮流、胜负结算、棋谱记录/复制/粘贴回放（含步数与播放间隔、暂停/继续）、顶部操作区（退出/复制棋谱/加载棋谱）、棋盘移动与翻转高亮（moveFrom/moveTo）
- **完成标准**
    - [ ] 同屏换边，双方轮流，规则由 Phase 1 引擎保证
    - [ ] 棋谱复制/粘贴回放可用，可指定步数与间隔
    - [ ] 胜负弹出与再来一局可用
- **对应验收**：游戏端 PRD `Feature: 三种模式`（本地部分）+ `Feature: 棋谱与回放`

### Phase 4 — 挑战 AI（LLM 对手）

- **交付物**：挑战 AI 客户端（难度三选：简单/普通/困难、选边）、请求后端 `POST /api/llm/move`、"AI 思考中"反馈、失败降级（重试 1 次 → 安全随机走法，不中断对局）
- **前置依赖**：Phase 1（规则引擎，用于本地校验）+ Phase 7（后端 LLM 代理，可先用桩接口联调后替换）
- **完成标准**
    - [ ] 三难度可选；LLM 走子合法率达标，非法/超时自动降级
    - [ ] AI 思考中有明确视觉反馈；对局永不中断
- **对应验收**：游戏端 PRD `Feature: 三种模式`（挑战 AI 部分）

### Phase 5 — 在线对战（房间制）

- **交付物**：WebSocket 客户端连接 `WS /api/ws?room=..&player=..`、房间加入（匿名+可选昵称）、棋谱重放式同步、聊天、悔棋命令（`/z` `/undo`）、断线自动重连
- **前置依赖**：Phase 7（后端 DO 房间，可先桩后换）
- **完成标准**
    - [ ] 输入房间号加入、满 2 人开始；同步/聊天/悔棋/重连可用
- **对应验收**：游戏端 PRD `Feature: 三种模式`（在线部分）

### Phase 6 — 新手教程

- **交付物**：按《玩法教程.md》实现：L0–L6 新手路线（每单元"演示→尝试→挑战"三步）、两级提示系统、挑战卡（速通/翻转/上岛/防御/沙盒，可无限重玩 + 历史最佳 + 星级）、进度本地持久化、教程埋点
- **完成标准**
    - [ ] 新玩家 ≤10 分钟完成新手路线
    - [ ] 所有谜题无卡死路径；两级提示可用
    - [ ] 挑战卡可无限重玩并记录最佳成绩
    - [ ] 教程只用正式规则引擎（无特例逻辑）
- **对应验收**：游戏端 PRD `Feature: 新手教程`

### Phase 7 — 后端服务（Cloudflare Workers）

- **交付物**：
    - LLM 代理：多 provider 配置（baseURL/model/Secrets key 引用）、三难度提示词（promptVersion 版本化）、`POST /api/llm/move` 结构化 JSON 走子 + 服务端合法性校验（复用 `packages/rules`）、重试/超时/降级信号、每次调用写 LLMCallLog（含 prompt/response/latency/tokens/status）、幂等键（gameId+seq）
    - 在线对战房间：Durable Object 每房一实例、join/status/operate、WebSocket 广播、断线重连恢复、空闲清理
    - 数据采集：`POST /api/games`（Game+Move+棋盘快照，幂等）、`POST /api/telemetry`（批量埋点）
    - 管理 API：`/api/admin/*`（ai-config CRUD / stats / games / llm-logs / telemetry / export），统一访问口令鉴权
    - 静态托管：游戏端与管理后台资源
    - 存储：D1 表结构按总纲 §5 实体映射；KV 缓存 AIConfig；Secrets 存 key
- **完成标准**
    - [ ] 部署后（wrangler dev 亦可）全部接口可用且通过接口契约
    - [ ] 管理 API 未带口令返回 401
    - [ ] LLM 调用失败不影响其它功能；限流生效
- **对应验收**：后端服务 PRD 全部 `Feature`

### Phase 8 — 管理后台

- **交付物**：独立 SPA（`/admin` 路径）：访问口令登录、AI 多 provider 配置 CRUD（key 只存 Secrets 引用、不回显、热更新、提示词版本化）、统计仪表盘（对局/模式/胜负/LLM 成功率与延迟趋势）、对局明细（步进回放含棋盘快照）、LLM 日志（完整 prompt/response）、行为埋点查询、数据导出（NDJSON，分片）
- **完成标准**
    - [ ] 未带口令访问返回 401
    - [ ] 配置变更无需重启，代理热读取生效
    - [ ] 导出字段与总纲 §5 一致，可被主流训练脚本消费
- **对应验收**：管理后台 PRD 全部 `Feature`

### Phase 9 — 数据打通与埋点

- **交付物**：游戏端对局结束上报 Game+全部 Move（幂等）；模式选择/开始/结束/悔棋/教程开始/完成/卡关求助等埋点按总纲 §5.1 TelemetryEvent 上报；LLM 调用日志由后端自动落库
- **完成标准**
    - [ ] 对局数据在管理后台可见且字段一致
    - [ ] 埋点事件在行为分析页可见
- **对应验收**：游戏端 PRD `Feature: i18n 与数据上报`

### Phase 10 — 工程化收尾

- **交付物**：i18n 完整校验（无遗漏文案）、CI 全绿（lint+typecheck+test+覆盖率）、部署配置（wrangler + Pages/静态托管）、README（安装/部署/配置 LLM/导出数据/FAQ）、LICENSE（MIT）、CHANGELOG
- **完成标准**
    - [ ] 全新环境按 README 可完成部署并玩到三模式
    - [ ] 全部验收标准通过，进入 §7 DoD 核对

---

## 5. 跨端接口契约（实现必须一致，定义见 `docs/PRD-后端服务.md`）

| 接口                               | 用途         | 关键点                                                                                                                                                          |
| ---------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/llm/move`               | 挑战 AI 走子 | Request: `{gameId, seq, difficulty, player, board, history, config?}`；Response: `{move:{from,to}}` 或 `{move:null, status: invalid\|timeout\|error\|fallback}` |
| `WS /api/ws?room=..&player=..`     | 在线对战     | 上行 `join/operate/chat/undo`；下行 `state/record/chat/error`（广播）                                                                                           |
| `POST /api/games`                  | 对局上报     | `{game: Game, moves: Move[]}`，幂等键 gameId                                                                                                                    |
| `POST /api/telemetry`              | 埋点         | `{events: TelemetryEvent[]}`                                                                                                                                    |
| `GET/POST/PUT/DELETE /api/admin/*` | 管理         | ai-config / stats / games / llm-logs / telemetry / export；Bearer 口令                                                                                          |

> 双向标注：游戏端 PRD 与后端服务 PRD 中的同名接口必须一致。

---

## 6. 数据模型速查（详见总纲 §5）

- **Game**：id, mode(`local|online|challenge_ai`), status(`waiting|playing|finished|aborted`), players, winner(`black|white|draw|null`), moveCount, difficulty(`easy|normal|hard`), roomId, aiMeta, startedAt/endedAt
- **Move**：id, gameId, seq, player(`black|white`), from/to(pos), flip(pos|null), landed(bool), boardBefore/boardAfter(7×7), ts
- **PlayerRef**：id, nickname|null, color, type(`human|llm|random`)
- **LLMCallLog**：id, gameId, provider/model, difficulty, promptVersion, prompt/response, status(`success|invalid_move|timeout|error`), latencyMs, promptTokens/completionTokens
- **AIConfig**：id, baseURL, model, apiKeyRef, enabled, prompts(easy/normal/hard), maxRetries/timeoutMs, isDefault
- **TelemetryEvent**：id, sessionId, eventType(`page_view|mode_select|game_start|game_end|undo|llm_move|tutorial_*`), data, ts

---

## 7. 完成定义（Definition of Done）

全部满足才算 v1 完成：

- [ ] 三个端 PRD 的 **Acceptance Criteria 全部通过**
- [ ] 规则引擎 Vitest 覆盖率 ≥90%，全部规则用例通过
- [ ] 游戏端可玩：本地对战 / 在线对战 / 挑战 AI / 新手教程 全部可用
- [ ] 后端可部署：LLM 代理、房间、采集、管理 API 均可用且带鉴权
- [ ] 管理后台可用：AI 配置、仪表盘、对局/日志、导出
- [ ] 对局数据与埋点完整回流并在后台可见
- [ ] CI 全绿；README 可指导全新环境完成部署
- [ ] 中英双语无遗漏文案

---

## 8. 约束与禁区（绝对不要做）

- **不实现 Non-Goals**（各端 PRD 已列）：观战解说/教练/规则问答、移动端原生 App、账号注册体系（保持匿名+可选昵称）、接入 v0 的 PyTorch 模型、完整录像/语音解说、中心化多租户、训练任务云端执行
- **不在前端硬编码任何 API key**；provider key 只存服务端 Secrets
- **不修改 `docs/` 与 `original-version/`**（只读参考）；如发现文档确实需要修订，停下报告而非擅自改
- **不偏离规则基准**：任何走子/翻转/上岛/胜负逻辑以《游戏规则.md》为准
- **不引入未确认的技术栈**：除 §2 列出的库外，新依赖需有明确理由并记录

---

## 9. 自我验证工作流（每阶段）

1. 运行 `typecheck` → 通过
2. 运行相关 `test`（新增用例必须真实断言，禁止空跑/跳过）
3. 运行对应模块并人工/脚本验证关键路径
4. 对照本计划该阶段"完成标准"逐项核对
5. commit（message 说明交付内容与验收结果）
6. 进入下一阶段

> 若某个 Phase 遇到文档未覆盖的歧义：优先选择与《游戏规则.md》与总纲 §5/§6 最一致的解释，并在 commit message 中记录该决策；只有在规则/数据模型层面出现真实矛盾时才停下报告。
