# 贡献指南（Contributing）

首先感谢你对 **FLIP 阴阳怪棋** 的关注！无论是提 issue、改文档、修 bug、加特性，还是分享想法，都欢迎。

## 如何贡献

### 1. 提问 / 报告问题（Issues）

在 [Issues](https://github.com/jamcaaxian/flip-chess-game/issues) 中：

- **Bug 报告**：请使用 Bug 模板，尽量包含复现步骤、期望行为、实际行为、环境（浏览器 / Node 版本）、截图。
- **特性请求**：请使用 Feature 模板，说明背景、目标与验收标准。
- 提问前先搜索是否已有相同 issue。

### 2. 修改代码（Pull Requests）

推荐流程：

1. Fork 本仓库并克隆到本地。
2. 创建特性分支：`git checkout -b feat/xxx` 或 `fix/xxx`。
3. 按下方规范实现，补齐/更新测试与文档。
4. 本地全量验证（见「验证」）。
5. 提交并推送，创建 PR，描述改动动机与验证结果。

### 3. 文档 / 教程

`docs/` 下的 PRD 与规则文档是**唯一事实来源**。修改文档前请先阅读对应文档，保持结构一致；若改动涉及规则，务必同时更新代码、测试、教程与《游戏规则.md》。

## 本地开发

```bash
npm install
npm run dev        # 一键启动：后端(8787) + 游戏端(5173) + 管理后台(5174)
```

常用命令：

```bash
npm run typecheck   # 全仓类型检查
npm run test        # 规则引擎单测 + 后端集成测试
npm run build       # 规则包 + 游戏端 + 管理后台
```

> 后端集成测试在无后端运行时自动跳过；本地可用 `npm run dev:api` 启动后跑 `npm run test -w @flip/api`。

## 代码规范

- **TypeScript strict**：所有 workspace 开启 `strict`、`noUncheckedIndexedAccess`、`noUnusedLocals`、`noUnusedParameters`。
- **规则引擎是纯函数**：`packages/rules` 是前后端共用的唯一规则实现，任何走子/翻转/上岛/胜负逻辑只允许改这里。
- **格式化**：使用 Prettier（仓库已配置）；提交前请格式化改动文件。
- **样式**：Tailwind CSS v4 类名优先使用官方简写（如 `data-disabled:` 而非 `data-[disabled]:`）；主题变量来自 `packages/ui/src/styles/globals.css`。

## 规则改动的特殊流程

规则是本项目的心脏，任何规则语义变化都会影响：规则引擎、单测、教程谜题、LLM 提示词、文档。**请一次性同步修改**：

1. `packages/rules/src/`（实现）
2. `packages/rules/test/`（单测，保证新增用例覆盖改动）
3. `apps/web/src/components/tutorial/puzzles.ts`（如教程受影响）
4. `workers/api/src/llm.ts`（LLM 提示词中的规则描述）
5. `docs/游戏规则.md` / `docs/玩法教程.md`（规则文档）

## 提交信息

建议使用语义化提交（可选前缀）：`feat:` / `fix:` / `docs:` / `style:` / `refactor:` / `test:` / `chore:` / `ci:`，例如：

```
feat(web): 新增观战模式
fix(rules): 修正上岛名额用尽后的滑行语义
```

## 验证清单（提交前）

- [ ] `npm run typecheck` 全绿
- [ ] `npm run test` 全绿（规则改动必须新增/更新用例）
- [ ] `npm run build` 成功
- [ ] 涉及 UI 的改动在浏览器实测（浅色/深色）
- [ ] 涉及规则的改动同步更新了文档与教程

## 行为准则

请阅读 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。我们期望一个友好、互相尊重的社区。
