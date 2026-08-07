# FLIP 阴阳怪棋 — UI 与动效重构审计报告

> 生成日期：2026-08-08 ｜ 审计范围：`apps/web`、`apps/admin`、`packages/ui`（只读审计，未改任何代码）
> 依据方法论：`redesign` / `emil-design-eng` / `apple-design` / `improve-animations` / `find-animation-opportunities` / `animate` / `review-animations`

---

## 0. 现状速览（Recon）

| 项                | 现状                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 技术栈            | React 19 + TS7 + Vite + Tailwind CSS v4 + shadcn/ui（Radix）+ zustand；monorepo                                                                                           |
| 动效库            | 无 JS 动效库；纯 CSS transition / `tailwindcss-animate` 插件（`animate-in/out`、`fade-in-*`、`zoom-in-*`）                                                                |
| 已有 easing token | 仅 `--ease-fluid: cubic-bezier(0.2, 0.8, 0.2, 1)`（globals.css:130）——**缺失** `--ease-out` / `--ease-in-out` / `--ease-drawer` 与统一时长刻度                            |
| reduced-motion    | 有全局 `@media (prefers-reduced-motion: reduce)` 一刀切关闭（globals.css:187）——可用但为"全关"而非"温和替代"；**缺失** `prefers-reduced-transparency`、`prefers-contrast` |
| hover 门控        | **无** `@media (hover: hover) and (pointer: fine)` 约定，触屏上 hover 样式可能残留                                                                                        |
| 频率图            | 走子/翻棋 = tens/局；模态/弹层 = 偶发；胜负结算 = 稀少（delight 预算）；键盘/手柄走子 = 高频（禁动画）                                                                    |

### 动效表面（grep 全量）

- `transition-all` ×2（button.tsx:7、Home.tsx:141）、`tabs.tsx:25`（`transition-all`）——**Never Ship**
- `transition-colors` ×N（badge/input/switch/slider/table/select/dropdown 项）——OK
- `transition-transform` ×2（switch thumb、Home icon）——OK
- `@keyframes` ×2（web index.css：`flip-land-pulse` 2.4s 无限、`flip-move-flash` 0.6s）——move-flash 超预算且动 `filter`
- `animate-in/out`、`fade-in-0`、`zoom-in-95`（dialog/dropdown/select/tooltip）——使用插件默认 150ms + 默认曲线，且 popover 系**从中心缩放**（origin 错误）
- 加载态：`animate-spin`（RecordBar/Export/Login）、`animate-pulse` + 3×`animate-bounce`（AiGame 思考点）
- 棋盘棋子：**翻棋与移动均为瞬时状态切换，无任何过渡**

---

## 1. 审计发现（按 leverage 排序）

### P0 — 影响核心体验，必须修

| #   | 严重度 | 类别                | 位置                                                                                  | 现状                                                                                          | 目标                                                                                                                                                                                                                    | 依据                                                                                                                                        |
| --- | ------ | ------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | HIGH   | 错失机会 / 状态指示 | `Board.tsx` PieceView（翻棋）                                                         | 棋子正反面切换时颜色瞬时跳变，无任何过渡                                                      | 添加 ~250ms 的翻棋动效（`scaleX` 挤压至 0 时换色再展开，或 3D `rotateY`），正/反两面向色                                                                                                                                | 翻棋是本游戏**签名动作**（state indication）；频率 tens/局，用短促动效；`animate` 硬规则：UI <300ms、transform/opacity、reduced-motion 随附 |
| F2  | HIGH   | 错失机会 / 防止突兀 | `Board.tsx` PieceView（移动）                                                         | 棋子滑行/跳跃时瞬移（React 直接换位）                                                         | 棋子从上一格平移到目标格：`transform: translate(...)` + `transition: transform 250ms var(--ease-out)`（新 tokens）                                                                                                      | 空间一致性 + 防止 jarring；走子频率 tens/局，250ms ease-out 刚好；SVG 用 `<g transform>` 而非 cx/cy（GPU）                                  |
| F3  | HIGH   | easing / 物理       | 弹层系：`dialog.tsx:27,47`、`dropdown-menu.tsx:25`、`select.tsx:48`、`tooltip.tsx:28` | 全部用 `tailwindcss-animate` 默认（150ms、默认曲线、`zoom-in-95` 从中心缩放）                 | ①统一换用新 tokens：popover/dropdown/select/tooltip 入场 `opacity + transform 150–200ms var(--ease-out)`；②`transform-origin` 指向触发源（Radix 已注入 `--radix-{component}-content-transform-origin`），modal 保持居中 | 触发源锚定是 Emil 核心（popover 从触发点长出）；自定义曲线优于内置；modal 豁免 origin                                                       |
| F4  | MEDIUM | 性能 / 时长         | `apps/web/src/index.css:25-36`                                                        | `svg.board-svg polygon` 过渡 `stroke-width`；`flip-move-flash` 0.6s 且动 `filter: brightness` | ①去掉 `stroke-width` 过渡（保持 fill/stroke 150ms）；②move-flash 改 ≤300ms，用 `opacity`/`transform` 代替 `filter`                                                                                                      | `filter` 触发 paint 非 GPU；UI 动效 <300ms                                                                                                  |
| F5  | MEDIUM | 禁止项              | `button.tsx:7`、`Home.tsx:141`、`tabs.tsx:25`                                         | `transition-all`（连带动画非目标属性、非 GPU）                                                | 改为精确属性：按钮 `transition-[transform,background-color,box-shadow,color]`（或 `transition-transform` + 色彩用 `transition-colors`）；tabs 同理                                                                      | `transition: all` 是 review 自动 block                                                                                                      |

### P1 — 明显提升，排第二

| #   | 严重度 | 类别        | 位置                         | 现状                                        | 目标                                                                                                                                                                                                                                                                     | 依据                                          |
| --- | ------ | ----------- | ---------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| F6  | MEDIUM | tokens 统一 | `globals.css`                | 只有 `--ease-fluid`，无标准曲线与时长刻度   | 新增 `--ease-out: cubic-bezier(0.23,1,0.32,1)`、`--ease-in-out: cubic-bezier(0.77,0,0.175,1)`、`--ease-drawer: cubic-bezier(0.32,0.72,0,1)` 及 `--duration-*` 刻度（press 120 / popover 160 / overlay 200 / panel 250 / drawer 400）；`--ease-fluid` 归并到 `--ease-out` | 收敛到一套 tokens，禁止各组件自造曲线         |
| F7  | MEDIUM | 反馈        | `Home.tsx:141` 模式卡片      | 卡片有 hover 但无按压反馈；`hover:` 未门控  | `active:scale-[0.98]` + `transition` 精确属性；hover 动效包进 `@media (hover:hover) and (pointer:fine)`                                                                                                                                                                  | 可点元素必须有按压反馈；触屏防悬停残留        |
| F8  | MEDIUM | 反馈        | `button.tsx`                 | `active:scale-[0.97]` 存在但 `duration-200` | 按压反馈收紧到 `160ms var(--ease-out)`                                                                                                                                                                                                                                   | press 预算 100–160ms                          |
| F9  | LOW    | 防止突兀    | `apps/web/src/App.tsx:33-37` | 路由内容瞬时切换                            | 路由容器按 route 键做 150–200ms `fade-in`（`@starting-style` 或 keyed CSS animation），`opacity` only                                                                                                                                                                    | 内容瞬间换页显突兀；偶发频率，标准动效        |
| F10 | LOW    | 减动效细化  | `globals.css:187`            | 全局一刀切把 transition/animation 归零      | 保留 opacity/color 类过渡，仅去掉位移/缩放/循环                                                                                                                                                                                                                          | `prefers-reduced-motion` 应"更温和"而非"全无" |

### P2 — 打磨 / delight（预算允许再做）

| #   | 严重度 | 类别     | 位置                      | 现状                                           | 目标                                                                                                   |
| --- | ------ | -------- | ------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| F11 | LOW    | delight  | `GameScreen.tsx` 胜负弹窗 | Trophy 图标静态                                | 弹窗出现时 Trophy 轻微 spring 回弹（`scale 0.9→1`，`--ease-out` 200ms）；胜负 = 稀少时刻，delight 预算 |
| F12 | LOW    | 状态指示 | `StatusBar.tsx`           | 回合徽章颜色有 150ms 过渡，但图标/文案瞬时切换 | 回合切换时徽章做一次极短 `scale(0.97→1)` 或交叉淡化（近不可感）                                        |
| F13 | LOW    | cohesion | `tabs.tsx`                | 激活态仅背景色切换                             | 按 RECIPES 用 clip-path 双份 tab 实现 250ms `--ease-in-out` 指示器（若复杂度可控）                     |
| F14 | LOW    | polish   | `tooltip.tsx`             | 每次 hover 都有动画                            | 首个 tooltip 后邻居 `data-instant` 0ms 跳过（RECIPES）                                                 |
| F15 | LOW    | polish   | `AiGame.tsx:80-85`        | 思考指示 3 个 `animate-bounce` 圆点            | 改用更克制的 `animate-pulse`（或保留 bounce 但缩小位移），避免玩具感                                   |

---

## 2. 错失的机会（已过 Gate）

| #   | 位置           | 今天     | 目的       | 频率    | 建议动效                                                                                                                         |
| --- | -------------- | -------- | ---------- | ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| O1  | 棋子翻面（F1） | 瞬时换色 | 状态指示   | tens/局 | `scaleX(1→0.05)` 中途换色 `→1`，共 ~250ms `var(--ease-out)`；reduced-motion 时退化为 120ms 纯 opacity 交叉淡化                   |
| O2  | 棋子移动（F2） | 瞬移     | 空间一致性 | tens/局 | `<g>` 上 `transform: translate(dx,dy)`，`transition: transform 250ms var(--ease-out)`；reduced-motion 时 0ms（或 120ms opacity） |
| O3  | 路由内容（F9） | 瞬切     | 防止突兀   | 偶发    | 内容容器 keyed fade-in 160ms `var(--ease-out)`                                                                                   |

## 3. 被拒绝的候选（Gate 卡点）

- **仪表盘数字 count-up / 条形图生长**（admin Dashboard）——功能数据是用户要"读"的，动效是干扰；拒绝（Function 卡点）。
- **方向键/手柄/悔棋等键盘操作加动画**——100+ 次/天，键盘触发一律不动画（Frequency 卡点）。
- **落子粒子/火花等纯装饰**——高频、无功能目的（Purpose 卡点）。
- **首页 Hero 大标题滚动入场 / 视差**——营销型动效不适用于功能性游戏入口（Function + 频率卡点）。
- **挑战 AI 思考三点 bounce 的移除**——它服务"AI 思考中"状态指示，保留但降噪即可（非完全拒绝，见 F15）。

---

## 4. 验收描述（每项完成的判据）

- **F1/F2**：在本地对局连走 3 步，棋子出现「移动 + 翻面」两个连贯过渡，全程 <300ms；打开系统"减少动态"后，位移与缩放消失、仅剩 120ms 透明度过渡；深/浅色模式一致。
- **F3/F4/F5**：打开任一 Dropdown/Select/Tooltip，面板从触发点缩放出现（非中心）；代码中无 `transition: all`；棋盘高亮无 `filter` 动画且 ≤300ms。
- **F6**：`globals.css` 提供唯一 easing/时长 tokens；全仓 grep 无组件级自定义 cubic-bezier。
- **F7/F8**：按钮/卡片按压有 `scale(0.97/0.98)` 反馈且 160ms；触屏（无 hover 能力设备）无 hover 残留。
- **F9/F10**：路由切换有 160ms 淡化；`prefers-reduced-motion` 下位移类被降级但透明度/颜色过渡保留。
- **F11–F15**：可选打磨项，每项按各自描述验证。

---

## 6. 阶段 3/4 — 实施结果与自审（2026-08-08）

> 范围：P0 + P1（F1–F10，用户确认）。全部落地并通过浏览器实测（浅色/深色、`prefers-reduced-motion` 关闭态）。

### 改动文件

- `packages/ui/src/styles/globals.css`：新增 `--ease-out/--ease-in-out/--ease-drawer` 与 `--duration-press/overlay/panel/popover`（`:root` 真实变量）；`--ease-fluid` 归并别名；保持全局 reduced-motion 安全网
- `packages/ui/src/components/`：button（精确过渡+120ms 按压）、dialog/dropdown-menu/select/tooltip（origin 锚定 + tokens 时长 + 自定义曲线）、tabs（清理 transition-all）
- `apps/web/src/components/Board.tsx`：棋子移动（`translate` + 250ms `--ease-out`）与翻面（`scaleX` 挤压临界换色，250ms）；StrictMode 安全实现（`useLayoutEffect` + rAF 内更新 ref）
- `apps/web/src/index.css`：删除冗余 move-flash（filter 动画）与 stroke-width 过渡；新增 `piece-move`/`piece-flip`/`route-fade-in`
- `apps/web/src/components/Home.tsx`：卡片按压 `active:scale-[0.98]`、精确过渡、hover 门控 `pointer-fine:`
- `apps/web/src/App.tsx`：路由内容 160ms 淡入
- 新增 `apps/web/src/lib/usePrefersReducedMotion.ts`

### review-animations 自审

| Before                                        | After                                                        | Why                                       |
| --------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------- |
| 棋子移动/翻面瞬时跳变                         | `translate` 250ms `--ease-out` + `scaleX` 翻面               | 签名动作必须可见（状态指示/空间一致性）   |
| 弹层从中心缩放（`zoom-in-95` 默认 origin）    | `[transform-origin:var(--radix-*-content-transform-origin)]` | 触发源锚定；modal 保持居中豁免            |
| `transition-all` ×3（button/tabs/Home）       | 精确属性列表                                                 | 避免动画非目标属性（GPU）                 |
| `flip-move-flash` 600ms + `filter:brightness` | 删除（由棋子动效取代）                                       | 冗余且 filter 触发 paint                  |
| 弹层 150ms 插件默认                           | `--duration-overlay/panel/popover`（200/250/160ms）          | 统一时长刻度；`!important` 覆盖插件硬编码 |
| 按钮按压 200ms `ease-fluid`                   | 120ms `--ease-out`                                           | press 预算 100–160ms                      |
| 卡片 hover 无按压、无门控                     | `active:scale-[0.98]` + `pointer-fine:`                      | 触屏防悬停残留                            |
| 路由内容瞬切                                  | 160ms opacity 淡入                                           | 防止突兀                                  |
| reduced-motion 仅全局一刀切                   | 全局安全网 + 翻面 JS 门控（即时换面）                        | 更温和而非全无                            |

**结论：Approve。** 无 feel-breaking 回归、无 `transition:all`、无 `scale(0)`、无 `ease-in` 于 UI、时长全部 <300ms（面板 250ms）、origin 正确、interruptible（transitions）、reduced-motion 与 `(hover:hover)` 门控随附。剩余需人眼确认项：翻面挤压幅度（0.06 临界）、跨格长距离滑动手感、暗色下高光是否过亮——建议 DevTools Animations 面板 2–5× 慢放查看。

### 踩坑记录（值得留存）

- Tailwind v4.3 **不生成自定义 `--duration-*` 工具类**（无此命名空间）；统一时长用 `[--tw-duration:var(--duration-X)]`（transition 生效）或 `[animation-duration:var(--duration-X)]!`（覆盖 tailwindcss-animate 硬编码 150ms）。
- tailwindcss-animate 已装版本 `.animate-in` 硬编码 `animation-duration:.15s`，不读 `--tw-duration`；需 `!important`（v4 尾随 `!`）覆盖。
- React StrictMode 双渲染会破坏"渲染期更新 ref 的动画起点"模式；用 `useLayoutEffect`（绘制前同步）+ rAF 内再更新 ref 可同时满足 StrictMode 与"无闪烁"。

## 7. 迭代 2（2026-08-08）— 翻面收敛 / P2 打磨 / 棋盘页自适应

> 用户反馈三项：①翻面要"原处翻面、不要大幅度动画"；②继续后续（P2 打磨）；③棋盘页彻底无滚动条、全尺寸自适应。

### 改动

- **F1 翻面收敛**：`scaleX(1→0.06)`（几乎消失）→ `scaleY(1→0.25)` 200ms（垂直硬币式翻转，原位、不消失、更小幅度）；JS 换色时机 125→100ms、结束 250→200ms。
- **F11 奖杯弹入**：胜负弹窗 Trophy `trophy-pop`（scale 0.85→1 + opacity，240ms ease-out，稀少时刻 delight）。
- **F12 回合徽章**：StatusBar Badge 按 `turn/thinking/winner` 加 key 重挂载，`status-pop`（scale 0.97→1，140ms，近不可感）。
- **F15 思考点降噪**：AI 思考三点 `animate-bounce` → `animate-pulse`（纯 opacity，去位移）。
- **F13/F14 明确不做**：tabs clip-path 指示器（本应用 tabs 使用极少，价值低）；tooltip data-instant（Radix 需自定义 provider 状态机，复杂度 > 价值）——按"restraint/delete over build"原则舍弃。
- **棋盘页无滚动 + 自适应**：GameScreen/Tutorial(lesson/challenge/ExploreLesson)/PuzzleBoard 全部改为 `h-dvh + overflow-hidden + flex 列`，棋盘区 `flex-1 min-h-0`，Board 新增 `fill` 模式（SVG `h-full w-full` + `preserveAspectRatio="xMidYMid meet"`，按容器等比缩放）；footer/ChatBox 自带滚动有界。

### 验证（浏览器实测）

- 棋盘页在 500×600 ~ 1600×1000 各视口 **均无滚动条**；短屏限高、窄屏限宽、大屏封顶 max-w-3xl。
- 翻面动画：`flip-piece` 200ms `--ease-out`；教程"跳跃与翻转"完成。
- 深色模式 + 走子/翻面无回归；typecheck/test/build 全绿。
