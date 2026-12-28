/**
 * audit-panic-wiki-coverage.mjs —— 引擎恐慌类型 ↔ Wiki Data:PanicInfo.json 原文核对（只读）
 *
 * 铁律：期望值只能来自 Wiki 原文。本脚本把两边的「类型名 → 效果文字」摆在一起比，
 * 不猜、不改，只报告差异，供人工裁决。
 *
 * 数据源：wiki-cache/Data-PanicInfo.json（pageid 59245，
 *         curl -A "<Chrome UA>" "…/api.php?action=query&prop=revisions&rvprop=content&pageids=59245&format=json"）
 *
 * 用法: node tests\audit-panic-wiki-coverage.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'wiki-cache', 'Data-PanicInfo.json'), 'utf8'));
const page = raw.query.pages[Object.keys(raw.query.pages)[0]];
const wiki = JSON.parse(page.revisions[0]['*']).dataList;

// 标签语法 [[X]] / [[X|Y]] → Y 或 X；统一标点与空白
const clean = (s) => String(s || '')
  .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
  .replace(/\[\[([^\]]+)\]\]/g, '$1')
  .replace(/[\s，。、；：,.]+/g, '')
  .replace(/[“”"「」]/g, '');

// 载入引擎侧
globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, body: {}, head: {} };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
vm.runInThisContext(['js/constants.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n'));
const PANIC_TYPES = vm.runInThisContext('PANIC_TYPES');
const PANIC_FX = vm.runInThisContext('PANIC_FX');

const byName = new Map();
for (const [k, v] of Object.entries(PANIC_TYPES)) byName.set(v.name, { key: k, ...v });

// ★ Wiki 表里同一个 panicName 会出现多行（不同身份/异想体各自的变体），
//   而引擎 PANIC_TYPES 是按【名字】做键的 —— 只能表达一个变体。
//   直接逐行比对会把同名变体全部拿来和同一条引擎记录比，产生大量假差异。
//   故先按名字分组：唯一名才做文字比对；多行名单独列为「结构缺口」。
const groups = new Map();
for (const w of wiki) {
  if (!groups.has(w.panicName)) groups.set(w.panicName, []);
  groups.get(w.panicName).push(w);
}
const dupNames = [...groups.entries()].filter(([, v]) => v.length > 1);

console.log(`Wiki Data:PanicInfo.json 共 ${wiki.length} 行 / ${groups.size} 个不同名字；引擎 PANIC_TYPES 共 ${Object.keys(PANIC_TYPES).length} 条`);
console.log(`⚠ 其中 ${dupNames.length} 个名字有多行变体（Wiki 按身份区分，引擎按名字建模 → 只能收 1 个）\n`);

let exact = 0, mismatch = [], missing = [], noWiki = [];
for (const [name, rows] of groups) {
  if (rows.length > 1) continue;                        // 同名变体交给下面的结构性报告
  const w = rows[0];
  const e = byName.get(name);
  if (!e) { missing.push(name); continue; }
  for (const [wk, ek, level] of [['lowMoraleDescription', 'low', 'low'], ['panicDescription', 'panic', 'panic']]) {
    const wv = clean(w[wk]), ev = clean(e[ek]);
    if (!wv) continue;                                  // Wiki 该档位为空 → 不比对
    if (!ev) { mismatch.push([name, level, '引擎为空', wv.slice(0, 44)]); continue; }
    if (wv === ev) exact++;
    else mismatch.push([name, level, ev.slice(0, 44), wv.slice(0, 44)]);
  }
}
for (const [k, v] of Object.entries(PANIC_TYPES)) {
  if (k === 'none' || k === 'fixed') continue;
  if (!groups.has(v.name)) noWiki.push(`${k}(${v.name})`);
}

console.log(`✅ 逐字一致: ${exact} 处`);
console.log(`\n⚠ 文字不一致 ${mismatch.length} 处（引擎措辞 vs Wiki 原文）:`);
mismatch.forEach(([n, lv, e, w]) => console.log(`   [${n} · ${lv}]\n      引擎: ${e}\n      Wiki: ${w}`));
console.log(`\n📋 Wiki 有、引擎未收录（名字唯一且未匹配）${missing.length} 个: ${missing.join('、') || '（无）'}`);
console.log(`\n📋 引擎有、Wiki 数据表无 ${noWiki.length} 个: ${noWiki.join('、') || '（无）'}`);

console.log(`\n=== 结构缺口：Wiki 同名多变体（引擎按名字建模 → 表达不出）===`);
dupNames.sort((a, b) => b[1].length - a[1].length);
for (const [name, rows] of dupNames) {
  const eng = byName.get(name);
  console.log(`   ${name}  ×${rows.length}${eng ? '  (引擎已收 1 个: ' + eng.key + ')' : '  ⚠ 引擎未收录'}`);
  for (const r of rows.slice(0, 3)) console.log(`      id=${r.id}  low: ${clean(r.lowMoraleDescription).slice(0, 40) || '—'}`);
}

console.log('\n=== 机械效果接线情况 (PANIC_FX) ===');
const fxKeys = new Set(Object.keys(PANIC_FX));
for (const [k, v] of Object.entries(PANIC_TYPES)) {
  if (k === 'none') continue;
  const has = fxKeys.has(k);
  const fx = PANIC_FX[k];
  const detail = fx ? `low:${Object.keys(fx.low || {}).length}项 panic:${Object.keys(fx.panic || {}).length}项` : '—';
  console.log(`   ${has ? '✅' : '⬜'} ${k.padEnd(12)} ${String(v.name).padEnd(14)} ${detail}`);
}

// ---- 可选: 产出可归档的差异登记表 ----------------------------------------
if (process.argv.includes('--md')) {
  const md = [];
  md.push('# 恐慌类型：Wiki 原文 ↔ 引擎 差异登记表');
  md.push('');
  md.push('> **本文件由脚本生成，请勿手工编辑。**重新生成：');
  md.push('> ```bash');
  md.push('> node tests\\audit-panic-wiki-coverage.mjs --md');
  md.push('> ```');
  md.push('> 数据源：`wiki-cache/Data-PanicInfo.json`（pageid 59245）。');
  md.push('> 铁律：**无原文者登记不猜** —— 本表只登记差异，未列出的即已逐字一致或引擎未收录。');
  md.push('');
  md.push('## 概览');
  md.push('');
  md.push(`- Wiki 行数 **${wiki.length}** / 不同名字 **${groups.size}**；引擎 \`PANIC_TYPES\` **${Object.keys(PANIC_TYPES).length}** 条`);
  md.push(`- 逐字一致 **${exact}** 处 · 措辞/内容不一致 **${mismatch.length}** 处 · Wiki 有引擎无 **${missing.length}** 个 · 引擎有 Wiki 无 **${noWiki.length}** 个`);
  md.push(`- Wiki 同名多行（按身份区分，引擎按名字建模只能收 1 个）**${dupNames.length}** 个`);
  md.push('');
  md.push('## 一、结构性缺口：Wiki 同名多变体');
  md.push('');
  md.push('引擎 `PANIC_TYPES` 以**名字**为键，而 Wiki 同一名字下有多行（不同身份/异想体各自的变体）。');
  md.push('要在引擎里完整表达，需要把恐慌类型改成「按 id 建模」并让单位引用 id —— 属架构改动，**未实施**。');
  md.push('');
  md.push('| 名字 | 变体数 | 引擎现状 |');
  md.push('|---|---:|---|');
  for (const [name, rows] of dupNames.sort((a, b) => b[1].length - a[1].length)) {
    const eng = byName.get(name);
    md.push(`| ${name} | ${rows.length} | ${eng ? '已收 1 个：`' + eng.key + '`' : '⚠ 未收录'} |`);
  }
  md.push('');
  md.push('## 二、文字/内容不一致（需人工逐条裁决）');
  md.push('');
  md.push('| 类型 | 档位 | 引擎 | Wiki 原文 |');
  md.push('|---|---|---|---|');
  for (const [n, lv, e, w] of mismatch) md.push(`| ${n} | ${lv} | ${e} | ${w} |`);
  md.push('');
  md.push('## 三、Wiki 有、引擎未收录');
  md.push('');
  md.push(missing.length ? missing.map((x) => `- ${x}`).join('\n') : '（无）');
  md.push('');
  md.push('## 四、引擎有、Wiki 数据表无');
  md.push('');
  md.push(noWiki.length ? noWiki.map((x) => `- ${x}`).join('\n') : '（无）');
  md.push('');
  fs.writeFileSync(path.join(ROOT, 'PANIC_WIKI_DIFF.md'), md.join('\n') + '\n', 'utf8');
  console.log('\nwrote PANIC_WIKI_DIFF.md');
}
