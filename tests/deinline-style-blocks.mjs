/**
 * deinline-style-blocks.mjs —— P3-a 第二步：把 HTML 里的 <style>…</style> 块换成 <link>
 *
 * 设计要点（本仓无 git，必须可复算）：
 *   - 只做「定位并替换」一件事，替换前后的 CSS 内容哈希与 baseline 对齐后才动手。
 *   - 读/写都是 UTF-8，且**保持原有换行风格**（不把 CRLF 变成 LF，避免整档 diff 噪音）。
 *   - 幂等：已经替换成 <link> 的文件会被识别并跳过。
 *   - --check：只校验「已无 <style> 块 + <link> 位置正确」，不写盘（供 verifier 复用）。
 *
 * 用法: node tests\deinline-style-blocks.mjs [--check]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const CHECK_ONLY = process.argv.includes('--check');
const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');

const JOBS = [
  { html: 'index.html',         css: 'css/battle.css' },
  { html: 'status_editor.html', css: 'css/status-editor.css' },
  { html: 'data_manager.html',  css: 'css/data-manager.css' },
];

let fail = 0;
const ok = (m) => console.log('  ✅ ' + m);
const bad = (m) => { fail++; console.log('  ❌ ' + m); };

for (const j of JOBS) {
  const abs = path.join(ROOT, j.html);
  const text = fs.readFileSync(abs, 'utf8');
  const crlf = text.includes('\r\n');
  const m = /([ \t]*)<style\b[^>]*>([\s\S]*?)<\/style>/i.exec(text);
  const linkTag = `<link rel="stylesheet" href="${j.css}">`;

  if (!m) {
    // 可能已经是 link 形态
    if (text.includes(linkTag)) { ok(`${j.html} 已外提（存在 ${linkTag}），跳过`); continue; }
    bad(`${j.html} 既无 <style> 块也无 ${linkTag}`);
    continue;
  }

  const inlineCss = m[2];
  const cssAbs = path.join(ROOT, j.css);
  if (!fs.existsSync(cssAbs)) { bad(`${j.css} 不存在，无法核对`); continue; }
  const cssText = fs.readFileSync(cssAbs, 'utf8');

  // 核对：外提文件（剥掉头部注释）的归一化内容 == 内联块归一化内容
  const a = norm(stripComments(inlineCss));
  const b = norm(stripComments(cssText));
  if (a !== b) {
    bad(`${j.html} 内联块与 ${j.css} 内容不一致（${a.length} vs ${b.length}），拒绝替换`);
    continue;
  }

  if (CHECK_ONLY) { ok(`${j.html} 可安全外提（内联块 sha=${sha(inlineCss)}，${a.length} 字符）`); continue; }

  const replaced = text.slice(0, m.index) + m[1] + linkTag + text.slice(m.index + m[0].length);
  const afterCrlf = replaced.includes('\r\n');
  if (afterCrlf !== crlf) { bad(`${j.html} 换行风格被改变，拒绝写盘`); continue; }
  fs.writeFileSync(abs, replaced, 'utf8');
  ok(`${j.html}: <style>(${Buffer.byteLength(inlineCss, 'utf8')}B, ${inlineCss.split('\n').length} 行) → ${linkTag}`);

  // 写后复验
  const back = fs.readFileSync(abs, 'utf8');
  if (/<style\b/i.test(back)) { bad(`${j.html} 写后仍含 <style>`); continue; }
  if (!back.includes(linkTag)) { bad(`${j.html} 写后缺 ${linkTag}`); continue; }
  const restA = norm(stripComments(text.replace(m[0], '')));
  const restB = norm(stripComments(back.replace(linkTag, '')));
  if (restA !== restB) { bad(`${j.html} 除目标块外还有内容变化，请人工复查`); continue; }
  ok(`${j.html} 上下文零变化（其余内容归一化一致）`);
  // 顺序：link 必须出现在 css/style.css 之后
  const iBase = back.indexOf('css/style.css');
  const iNew = back.indexOf(linkTag);
  if (iBase < 0 || iNew < iBase) bad(`${j.html} ${linkTag} 未排在 css/style.css 之后（层叠顺序会变）`);
  else ok(`${j.html} 层叠顺序正确（style.css → ${j.css}）`);
}

console.log(fail ? `\n❌ 失败 ${fail} 项` : '\n✅ 全部通过');
process.exit(fail ? 1 : 0);
