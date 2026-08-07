/**
 * 确保后端静态托管所需的 dist/ 存在（本地开发一键启动前调用）。
 * 若不存在则创建占位 index.html，避免 wrangler dev 因缺少 assets 目录启动失败。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

if (!fs.existsSync(dist)) {
  fs.mkdirSync(dist, { recursive: true });
  console.log('[ensure:dist] 已创建 dist/');
}

const index = path.join(dist, 'index.html');
if (!fs.existsSync(index)) {
  fs.writeFileSync(
    index,
    '<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><title>FLIP</title></head>' +
      '<body style="margin:0;display:grid;place-items:center;min-height:100vh;' +
      'font-family:system-ui,sans-serif;background:#faf8f4;color:#3a2b00">' +
      '<p>本地开发模式：请访问 <a href="http://localhost:5173">http://localhost:5173</a> ' +
      '（管理后台 <a href="http://localhost:5174">http://localhost:5174</a>）</p></body></html>',
  );
  console.log('[ensure:dist] 已创建占位 dist/index.html');
}
