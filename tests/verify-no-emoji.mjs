/**
 * verify-no-emoji.mjs — UI 文案「去 emoji」回归门禁
 *
 * 口径（用户裁决前的保守默认，已记入 HANDOFF）：
 *   ✂ 去掉 **彩色 emoji**（📂 🗘 🎵 💥 …，即默认以彩色字形呈现的码位）
 *   ✅ 保留 **功能性排版符号**（› → × ◆ ＋ ▾ ♪ ⚔ ▶ ◈ ★ ▸ ▪ ✕ ✦ ①②③）
 *      —— 这些是本作 UI 的视觉语言（金色 ◆ 项目符号、› 导航箭头、⚔ 拼点绶带），
 *         去掉会改变设计，不属于「去 emoji」范畴。
 *
 * 扫描范围：应用源码（5 个页面 + js/*.js + css/*.css）。
 * 排除：`tests/`（测试脚本与生成物）、`assets/ui-prototype.html`（原型稿）、
 *       `limbussim/`（外链子站）、`js/*.bak-*`（历史备份）。
 *
 * 用法: node tests\verify-no-emoji.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');

/** 真彩色 emoji 的码位区间。⚠ 不能简单用 0x2600–0x27BF —— `★ ⚠ ⚔` 都在那一带，
 *  但本仓把它们当排版符号用，不属于彩色 emoji。 */
const EMOJI_RANGES = [
  [0x1F300, 0x1F5FF], [0x1F600, 0x1F64F], [0x1F680, 0x1F6FF],
  [0x1F900, 0x1F9FF], [0x1FA70, 0x1FAFF],
  [0x2700, 0x27BF],            // ✂ ✅ ❌ ✨ ❗ ✕ ✦ …
  [0x2B00, 0x2BFF], [0x1F1E6, 0x1F1FF],
];
// 明确允许的"落在 emoji 区间但属排版符号"的白名单
const ALLOW = new Set([0x2715, 0x2726]);   // ✕ (关闭/删除)  ✦ (不灭硬币标记)

const isEmoji = (cp) => !ALLOW.has(cp) && (
  EMOJI_RANGES.some(([a, b]) => cp >= a && cp <= b) || cp === 0xFE0F || cp === 0x200D);

const targets = [];
for (const f of fs.readdirSync(ROOT)) {
  if (/\.(html)$/i.test(f) && !f.startsWith('.')) targets.push(f);
}
for (const f of fs.readdirSync(path.join(ROOT, 'js'))) {
  if (f.endsWith('.js') && !/\.bak-/.test(f)) targets.push('js/' + f);
}
for (const f of fs.readdirSync(path.join(ROOT, 'css'))) {
  if (f.endsWith('.css')) targets.push('css/' + f);
}

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };

const hits = [];
for (const rel of targets) {
  const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  text.split(/\r?\n/).forEach((ln, i) => {
    const found = [...ln].filter((ch) => isEmoji(ch.codePointAt(0)));
    if (found.length) hits.push({ rel, line: i + 1, chars: [...new Set(found)].join(''), text: ln.trim().slice(0, 100) });
  });
}

console.log(`扫描 ${targets.length} 个应用源文件（页面 + js + css）`);
check('应用源码中无彩色 emoji', hits.length === 0,
  hits.length ? hits.map((h) => `${h.rel}:${h.line}[${h.chars}]`).slice(0, 8).join(' , ') : '0 处');
for (const h of hits) console.log(`   ❌ ${h.rel}:${h.line}  [${h.chars}]  ${h.text}`);

// 功能性符号清单（信息性，不判失败）—— 供随时确认"哪些是有意保留的"
const SYMBOL = /[›→×◆＋▾♪⚔▶◈★▸▪✕✦①②③④⑤]/g;
const sym = new Map();
for (const rel of targets) {
  for (const m of fs.readFileSync(path.join(ROOT, rel), 'utf8').matchAll(SYMBOL)) {
    sym.set(m[0], (sym.get(m[0]) || 0) + 1);
  }
}
console.log('\n有意保留的功能性排版符号统计（信息性，不判失败）：');
console.log('   ' + [...sym.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c}(${n})`).join('  '));

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} 通过` + (passed === results.length ? '  ✅' : '  ❌'));
process.exit(passed === results.length ? 0 : 1);
