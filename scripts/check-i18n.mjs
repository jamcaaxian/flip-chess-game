/* 校验游戏端 i18n：t('key') 使用与 messages 定义双向一致 */
import fs from 'node:fs';
import path from 'node:path';

const dir = 'apps/web/src';
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(f)) files.push(p);
  }
})(dir);

const used = new Set();
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/t\('([^']+)'\)/g)) used.add(m[1]);
}

const msgs = fs.readFileSync('apps/web/src/i18n/messages.ts', 'utf8');
const zhStart = msgs.indexOf("'zh-CN': {");
const enStart = msgs.indexOf("'en-US': {");
const zhBlock = msgs.slice(zhStart, enStart);
const enBlock = msgs.slice(enStart);
const keyIn = (block, k) => new RegExp('^\\s*' + k + ':', 'm').test(block);

const missingZh = [...used].filter((k) => !keyIn(zhBlock, k));
const missingEn = [...used].filter((k) => !keyIn(enBlock, k));
console.log('used keys:', used.size);
console.log('MISSING zh:', missingZh.length ? missingZh : 'none');
console.log('MISSING en:', missingEn.length ? missingEn : 'none');

// 管理后台 i18n 校验
const adminDir = 'apps/admin/src';
const adminFiles = [];
(function walkAdmin(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) walkAdmin(p);
    else if (/\.(ts|tsx)$/.test(f)) adminFiles.push(p);
  }
})(adminDir);
const usedAdmin = new Set();
for (const f of adminFiles) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/t\('([^']+)'\)/g)) usedAdmin.add(m[1]);
}
const amsgs = fs.readFileSync('apps/admin/src/i18n.tsx', 'utf8');
const azhStart = amsgs.indexOf("'zh-CN': {");
const aenStart = amsgs.indexOf("'en-US': {");
const azh = amsgs.slice(azhStart, aenStart);
const aen = amsgs.slice(aenStart);
const aMissingZh = [...usedAdmin].filter((k) => !keyIn(azh, k));
const aMissingEn = [...usedAdmin].filter((k) => !keyIn(aen, k));
console.log('admin used keys:', usedAdmin.size);
console.log('ADMIN MISSING zh:', aMissingZh.length ? aMissingZh : 'none');
console.log('ADMIN MISSING en:', aMissingEn.length ? aMissingEn : 'none');

process.exit(0);
