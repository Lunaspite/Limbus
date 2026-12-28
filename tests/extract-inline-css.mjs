/**
 * extract-inline-css.mjs —— P3-a 取证 + 外提工具（只新建 css 文件与基线快照，不改动既有 HTML）
 *
 * 背景：HANDOFF §2 优先级 1 要求把 HTML 里的 <style> 内联块与 style= 属性全部外提，
 *       约束是「视觉零变化」。本仓无 git，所以**改动前必须先落一份可复算的基线**。
 *
 * 本脚本做三件事：
 *   1. 逐个页面读出 <style>…</style> 块的原始内容（字节级），去公共缩进后写成 css/<page>.css（新文件）。
 *   2. 把所有内联样式证据写进 baseline/inline-styles-baseline.json：
 *      - styleBlocks[]：文件、起始行、结束行、原始字节数、内容 SHA-256、归一化 SHA-256
 *      - styleAttrs[] ：文件、行号、元素标签、属性原文
 *      - jsDynamic[]  ：JS 里 .style. / cssText / setAttribute('style') 的出现位置
 *   3. 打印「HTML 需要怎么改」的清单，但**自己不碰 HTML**（改 HTML 交给 edit 工具，避免整档重写风险）。
 *
 * 用法: node tests\extract-inline-css.mjs [--write]
 *       不带 --write 时只做演练，不落盘。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const WRITE = process.argv.includes('--write');

// 页面 → 目标 css 文件。键是相对 ROOT 的 POSIX 路径。
const TARGETS = [
  { html: 'index.html',                    css: 'css/battle.css' },
  { html: 'status_editor.html',            css: 'css/status-editor.css' },
  { html: 'data_manager.html',             css: 'css/data-manager.css' },
  { html: 'tests/preview.html',      css: 'css/preview.css',        generated: 'tests/render-preview.mjs' },
  { html: 'tests/preview-panic.html', css: 'css/preview-panic.css',  generated: 'tests/render-preview.mjs' },
  // 这两页没有 <style> 块，但有待外提的 style= 属性，纳入基线统计。
  { html: 'editor.html',        css: null },
  { html: 'skill_editor.html',  css: null },
];

const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
/** 归一化：折叠所有空白，用于「视觉等价」比对（CSS 的选择器/值语义不受行内空白影响）。 */
const norm = (s) => s.replace(/\s+/g, ' ').trim();

/** 去掉每行公共的前导空白（不改动行内内容，也不动空行的空白）。 */
function dedent(text) {
  const lines = text.split('\n');
  let min = Infinity;
  for (const ln of lines) {
    if (!ln.trim()) continue;
    const m = /^[ \t]*/.exec(ln)[0].length;
    if (m < min) min = m;
  }
  if (!isFinite(min) || min === 0) return text;
  return lines.map((ln) => (ln.trim() ? ln.slice(min) : '')).join('\n');
}

function findStyleBlocks(text) {
  const out = [];
  const re = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    const startLine = text.slice(0, m.index).split('\n').length;
    const endLine = text.slice(0, m.index + m[0].length).split('\n').length;
    out.push({ startLine, endLine, raw: m[0], content: m[1], index: m.index, length: m[0].length });
  }
  return out;
}

/** 粗略抓出 style="…" 所在的元素标签与行号。 */
function findStyleAttrs(text) {
  const out = [];
  const re = /\sstyle\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const line = text.slice(0, m.index).split('\n').length;
    // 往回找最近的 '<' 作为元素起点
    const lt = text.lastIndexOf('<', m.index);
    let tag = '?';
    if (lt >= 0) {
      const tm = /^<([a-zA-Z][a-zA-Z0-9-]*)/.exec(text.slice(lt, lt + 40));
      if (tm) tag = tm[1].toLowerCase();
    }
    // 就近取该元素的 id/class 便于定位
    const seg = lt >= 0 ? text.slice(lt, m.index + m[0].length) : '';
    const id = (/id="([^"]*)"/.exec(seg) || [])[1] || '';
    const cls = (/class="([^"]*)"/.exec(seg) || [])[1] || '';
    out.push({ line, tag, id, cls, value: m[1] });
  }
  return out;
}

/** JS 动态样式清单。 */
function findJsDynamic(file) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const lines = text.split(/\r?\n/);
  const out = [];
  lines.forEach((ln, i) => {
    if (/\.style\.[a-zA-Z]|\.style\s*=|cssText|setAttribute\(\s*['"]style['"]/.test(ln)) {
      out.push({ line: i + 1, text: ln.trim().slice(0, 160) });
    }
  });
  return out;
}

const baseline = { generatedAt: new Date().toISOString(), note: 'P3 样式外提前的取证快照（视觉零变化的比对基线）', styleBlocks: [], styleAttrs: [], jsDynamic: [] };
let cssWritten = 0;

for (const t of TARGETS) {
  const abs = path.join(ROOT, t.html);
  if (!fs.existsSync(abs)) { console.log('skip (missing): ' + t.html); continue; }
  const text = fs.readFileSync(abs, 'utf8');
  const blocks = findStyleBlocks(text);

  for (const b of blocks) {
    baseline.styleBlocks.push({
      html: t.html,
      css: t.css,
      startLine: b.startLine,
      endLine: b.endLine,
      bytes: Buffer.byteLength(b.content, 'utf8'),
      shaRaw: sha(b.content),
      shaNorm: sha(norm(b.content)),
      generatedBy: t.generated || null,
    });
  }

  if (t.generated) {
    console.log(`[generated] ${t.html}  <- 由 ${t.generated} 生成（应改生成器，不直接改产物）`);
  }

  if (blocks.length && t.css) {
    const content = blocks.map((b) => dedent(b.content).replace(/^\n/, '').replace(/\s+$/, '\n')).join('');
    const header = `/* ${t.css} —— 由 ${t.html} 的 <style> 块外提（P3 样式外提，语义等值搬运）\n` +
                   `   来源页面: ${t.html}${t.generated ? '（生成器: ' + t.generated + '）' : ''}\n` +
                   `   归一化内容哈希: ${sha(norm(blocks.map((b) => b.content).join('')))}\n` +
                   `   ⚠ 搬迁不改写声明；如需改动请同时更新 tests/baseline/inline-styles-baseline.json 的口径说明 */\n`;
    const full = header + content;
    if (WRITE) {
      fs.mkdirSync(path.dirname(path.join(ROOT, t.css)), { recursive: true });
      fs.writeFileSync(path.join(ROOT, t.css), full, 'utf8');
      cssWritten++;
      console.log(`wrote ${t.css}  (${Buffer.byteLength(full, 'utf8')} bytes, 源块 ${blocks.length} 个)`);
    } else {
      console.log(`[dry-run] would write ${t.css}  (${Buffer.byteLength(full, 'utf8')} bytes)`);
    }
  }

  const attrs = findStyleAttrs(text);
  for (const a of attrs) baseline.styleAttrs.push({ html: t.html, ...a });

  console.log(`  ${t.html}: total=${text.length}  styleBlocks=${blocks.length}` +
    blocks.map((b) => ` (L${b.startLine}-${b.endLine}, ${Buffer.byteLength(b.content, 'utf8')}B)`).join('') +
    `  styleAttr=${attrs.length}`);
}

for (const f of ['js/battle_system.js', 'js/editor_system.js', 'js/skill-blocks.js', 'js/music_player.js', 'js/main.js', 'js/icons.js', 'js/coin-bar.js']) {
  const d = findJsDynamic(f);
  if (d.length) baseline.jsDynamic.push({ file: f, hits: d });
}

console.log('\n--- 汇总 ---');
console.log('style 块   : ' + baseline.styleBlocks.length + ' 个，共 ' +
  baseline.styleBlocks.reduce((s, b) => s + b.bytes, 0) + ' 字节');
console.log('style= 属性: ' + baseline.styleAttrs.length + ' 处');
console.log('JS 动态样式: ' + baseline.jsDynamic.reduce((s, j) => s + j.hits.length, 0) + ' 处，分布在 ' +
  baseline.jsDynamic.map((j) => j.file + '(' + j.hits.length + ')').join(', '));

if (WRITE) {
  const dir = path.join(ROOT, 'tests', 'baseline');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'inline-styles-baseline.json'), JSON.stringify(baseline, null, 2), 'utf8');
  console.log('wrote tests/baseline/inline-styles-baseline.json');
} else {
  console.log('(演练模式：未落盘。加 --write 生效)');
}
