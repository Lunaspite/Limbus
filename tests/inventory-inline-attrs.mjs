/**
 * inventory-inline-attrs.mjs —— P3-b 工作面精确圈定（只读）
 *
 * 把「内联 style= 属性」按来源分成三类，避免把生成物（preview*.html）当成手写源去改：
 *   A. 手写 HTML 的静态属性   —— 直接改成语义化 class
 *   B. JS 模板串里拼出的属性 —— 要改 JS 源码（这些才是真正会在运行时出现的）
 *   C. 生成物（tests/preview*.html）—— 由 A/B 派生，改生成器即可，不直接改
 *
 * 用法: node tests\inventory-inline-attrs.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const HAND_HTML = ['index.html', 'editor.html', 'status_editor.html', 'skill_editor.html', 'data_manager.html'];
const GEN_HTML = ['tests/preview.html', 'tests/preview-panic.html'];
const JS_FILES = ['js/editor_system.js', 'js/battle_system.js', 'js/skill-blocks.js', 'js/core_logic.js',
                  'js/coin-bar.js', 'js/music_player.js', 'js/icons.js', 'js/main.js', 'js/constants.js'];

const valCount = (s) => (s.match(/\sstyle\s*=\s*"/g) || []).length;

console.log('=== A. 手写 HTML 静态 style= 属性 ===');
let totalA = 0;
for (const f of HAND_HTML) {
  const t = read(f);
  const n = valCount(t);
  totalA += n;
  if (!n) { console.log(`  ${f.padEnd(22)} 0`); continue; }
  console.log(`  ${f.padEnd(22)} ${n}`);
  const re = /\sstyle\s*=\s*"([^"]*)"/g; let m;
  while ((m = re.exec(t)) !== null) {
    const line = t.slice(0, m.index).split('\n').length;
    const lt = t.lastIndexOf('<', m.index);
    const seg = lt >= 0 ? t.slice(lt, m.index + m[0].length) : '';
    const id = (/id="([^"]*)"/.exec(seg) || [])[1] || '';
    const tm = lt >= 0 ? /^<([a-zA-Z][a-zA-Z0-9-]*)/.exec(t.slice(lt, lt + 40)) : null;
    console.log(`      L${String(line).padStart(4)}  <${(tm ? tm[1] : '?')}${id ? ' #' + id : ''}>  ${m[1].slice(0, 90)}`);
  }
}
console.log(`  小计 A = ${totalA}`);

console.log('\n=== B. JS 模板串里拼出的 style= 属性（运行时会真实出现）===');
let totalB = 0;
for (const f of JS_FILES) {
  const t = read(f);
  const n = valCount(t);
  totalB += n;
  if (!n) continue;
  console.log(`  ${f.padEnd(22)} ${n}`);
}
console.log(`  小计 B = ${totalB}`);

console.log('\n=== C. 生成物（派生自 A/B，改生成器即可）===');
let totalC = 0;
for (const f of GEN_HTML) {
  let n = 0;
  try { n = valCount(read(f)); } catch { continue; }
  totalC += n;
  console.log(`  ${f.padEnd(34)} ${n}`);
}
console.log(`  小计 C = ${totalC}`);
console.log(`\n合计 = ${totalA + totalB + totalC}`);
