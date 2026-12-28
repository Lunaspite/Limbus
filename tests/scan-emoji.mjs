/**
 * scan-emoji.mjs —— 全仓 UI 文案 emoji 盘点（只读）
 *
 * 口径：把"彩色 emoji"与"功能性符号"分开统计 ——
 *   彩色 emoji  : U+1F000–U+1FAFF、U+2600–U+27BF(部分)、U+2B00–U+2BFF、带 U+FE0F 变体选择符
 *   功能符号    : ▶ ◀ ⏸ ♪ ◆ ⚔ › × ＋ 等 —— 这些是排版符号，去/留需单独裁决
 * 用法: node tests\scan-emoji.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const EXTS = ['.html', '.js', '.css'];
const SKIP = new Set(['node_modules', '.git', '.playwright-cli']);
const SKIP_FILES = [/\.bak-/, /domenv[\\/]/, /verify-/, /probe-/, /audit-/, /inventory-/, /survey-/, /dump-/, /lookup-/, /scan-/, /inspect-/, /build-/, /deinline-/, /extract-/];

/**
 * 真彩色 emoji 的判定。
 * ⚠ 不能把 0x2600–0x27BF 整段算进来 —— `★`(U+2605) `⚠`(U+26A0) `⚔`(U+2694) 都在这一带，
 *   但本仓把 `★` 当注释装饰、`⚔` 当拼点绶带符号，属于"排版符号"而非"彩色 emoji"。
 *   故这里只收**默认以彩色 emoji 呈现**的那些码位。
 */
const EMOJI_RANGES = [
  [0x1F300, 0x1F5FF],   // 杂项符号与象形文字（📂 🗘 🎵 …）
  [0x1F600, 0x1F64F],   // 表情
  [0x1F680, 0x1F6FF],   // 交通与地图
  [0x1F900, 0x1F9FF],   // 补充符号
  [0x1FA70, 0x1FAFF],
  [0x2700, 0x27BF],     // 装饰符号（✅ ❌ ✨ ❗ ✂ …）
  [0x2B00, 0x2BFF],     // ⭐ ⬛ …
  [0x1F1E6, 0x1F1FF],   // 区域指示符
];
const isEmoji = (cp) => EMOJI_RANGES.some(([a, b]) => cp >= a && cp <= b) || cp === 0xFE0F || cp === 0x200D;

const isSymbol = (cp) =>
  (cp >= 0x2190 && cp <= 0x21FF) ||   // 箭头
  (cp >= 0x25A0 && cp <= 0x25FF) ||   // 几何图形 ▶ ◀ ■ ◆
  (cp >= 0x2660 && cp <= 0x2667) ||   // 花色
  cp === 0x266A || cp === 0x266B ||   // ♪ ♫
  cp === 0x2605 || cp === 0x2606 ||   // ★ ☆（注释装饰）
  cp === 0x2694 || cp === 0x26A0 ||   // ⚔ ⚠
  cp === 0x2039 || cp === 0x203A ||   // ‹ ›
  cp === 0xFF0B || cp === 0x00D7 ||   // ＋ ×
  (cp >= 0x2460 && cp <= 0x24FF);     // ① ②

/** 剥掉源码注释与 HTML 注释 —— 用户要改的是**界面文案**，不是代码注释里的装饰 */
function stripComments(text, ext) {
  if (ext === '.html') return text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/[^\n]*/g, (m, p1) => p1 + ' '.repeat(m.length - p1.length));
}

const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (!EXTS.includes(path.extname(e.name).toLowerCase())) continue;
    if (SKIP_FILES.some((re) => re.test(p))) continue;
    files.push(p);
  }
})(ROOT);

const emojiHits = [], symbolHits = [];
for (const f of files) {
  const rel = path.relative(ROOT, f);
  const ext = path.extname(f).toLowerCase();
  const raw = fs.readFileSync(f, 'utf8');
  const stripped = stripComments(raw, ext);
  const lines = stripped.split(/\r?\n/);
  const rawLines = raw.split(/\r?\n/);
  lines.forEach((ln, i) => {
    const em = [], sy = [];
    for (const ch of ln) {
      const cp = ch.codePointAt(0);
      if (isEmoji(cp)) em.push(ch);
      else if (isSymbol(cp)) sy.push(ch);
    }
    if (em.length) emojiHits.push({ rel, line: i + 1, chars: [...new Set(em)].join(''), text: (rawLines[i] || '').trim().slice(0, 110) });
    if (sy.length) symbolHits.push({ rel, line: i + 1, chars: [...new Set(sy)].join(''), text: (rawLines[i] || '').trim().slice(0, 110) });
  });
}

const byFile = (arr) => {
  const m = new Map();
  for (const h of arr) m.set(h.rel, (m.get(h.rel) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};

console.log(`=== 彩色 emoji：${emojiHits.length} 行，分布于 ${byFile(emojiHits).length} 个文件 ===`);
for (const [f, n] of byFile(emojiHits)) console.log(`   ${String(n).padStart(3)}  ${f}`);
console.log('\n明细：');
emojiHits.forEach((h) => console.log(`   ${h.rel}:${h.line}  [${h.chars}]  ${h.text}`));

console.log(`\n\n=== 功能性符号：${symbolHits.length} 行，分布于 ${byFile(symbolHits).length} 个文件 ===`);
for (const [f, n] of byFile(symbolHits)) console.log(`   ${String(n).padStart(3)}  ${f}`);
const chars = new Map();
for (const h of symbolHits) for (const c of h.chars) chars.set(c, (chars.get(c) || 0) + 1);
console.log('\n用到的符号：' + [...chars.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c}(${n})`).join(' '));
