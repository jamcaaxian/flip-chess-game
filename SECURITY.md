# 安全策略（Security Policy）

## 报告漏洞

如果你发现安全漏洞，**请不要**在公开 issue 中披露。请通过以下任一方式私下报告：

- 在本仓库创建私有 issue（如果可用）
- 通过 GitHub 的 [Security Advisories](https://github.com/jamcaaxian/flip-chess-game/security/advisories/new)（推荐）

请在报告中说明：

- 漏洞类型与影响
- 复现步骤（或 PoC）
- 受影响的版本与配置
- 建议的缓解措施（如有）

我们会在确认后尽快响应，并在修复后发布安全公告（若涉及）。

## 安全相关约定

本项目本身不保存任何用户敏感数据，但仍请注意：

- **管理后台口令**：`ADMIN_TOKEN` 为部署 Secret，**绝不**使用仓库中的占位值 `change-me-admin-token` 部署到生产环境。
- **LLM API Key**：只存于 Cloudflare Workers Secrets（`wrangler secret put`），绝不写入代码、客户端或前端。
- **输入校验**：所有用户输入（房间号、昵称、聊天、LLM 返回）均经服务端校验与转义。

## 支持版本

| 版本           | 支持状态          |
| -------------- | ----------------- |
| main（开发中） | ✅ 持续支持       |
| 1.x            | ✅ 安全修复       |
| 更早版本       | ❌ 不提供安全支持 |
