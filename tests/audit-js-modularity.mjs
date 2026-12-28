/**
 * audit-js-modularity.mjs —— P3-d 前置度量（只读）
 *
 * 为「JS 模块化/组件化评估」取客观数据，不靠印象：
 *   - 体量：字节 / 行数 / 函数个数
 *   - 导出面：顶层 function 声明、顶层 let/const、window.X = 赋值
 *   - 耦合：每个文件里出现的「其他文件的导出名」次数 → 依赖矩阵
 *   - 危险面：直接改全局状态的写法、隐式全局、加载顺序依赖
 *
 * 用法: node tests\audit-js-modularity.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const FILES = ['js/constants.js', 'js/core_logic.js', 'js/battle_system.js', 'js/editor_system.js',
               'js/skill-blocks.js', 'js/coin-bar.js', 'js/music_player.js', 'js/icons.js',
               'js/units_honglu.js', 'js/units_yukari.js', 'js/main.js'];

const src = new Map();
for (const f of FILES) src.set(f, fs.readFileSync(path.join(ROOT, f), 'utf8'));

const bytes = (s) => Buffer.byteLength(s, 'utf8');
const lines = (s) => s.split(/\r?\n/).length;

/** 该文件对外暴露的顶层名字。 */
function exportsOf(f) {
  const t = src.get(f);
  const set = new Set();
  // function foo(...)  (顶层：行首无缩进)
  for (const m of t.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm)) set.add(m[1]);
  // window.foo = ...
  for (const m of t.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=/g)) set.add(m[1]);
  // 顶层 let/const NAME =
  for (const m of t.matchAll(/^(?:let|const|var)\s+([A-Za-z_$][\w$]*)/gm)) set.add(m[1]);
  // const { a, b } = ... 顶层解构
  for (const m of t.matchAll(/^(?:let|const|var)\s*\{([^}]*)\}\s*=/gm)) {
    for (const part of m[1].split(',')) {
      const n = part.split(':').pop().trim().split('=')[0].trim();
      if (/^[A-Za-z_$][\w$]*$/.test(n)) set.add(n);
    }
  }
  return set;
}

const EXPORTS = new Map(FILES.map((f) => [f, exportsOf(f)]));

console.log('文件'.padEnd(26) + '字节'.padStart(9) + '行数'.padStart(8) + '函数'.padStart(7) + 'window.赋值'.padStart(12) + '顶层声明'.padStart(10));
console.log('-'.repeat(74));
for (const f of FILES) {
  const t = src.get(f);
  const fns = (t.match(/^(?:async\s+)?function\s/gm) || []).length + (t.match(/=>\s*\{/g) || []).length;
  const win = (t.match(/window\.[A-Za-z_$][\w$]*\s*=/g) || []).length;
  const top = (t.match(/^(?:let|const|var)\s/gm) || []).length;
  console.log(f.padEnd(26) + String(bytes(t)).padStart(9) + String(lines(t)).padStart(8) + String(fns).padStart(7) + String(win).padStart(12) + String(top).padStart(10));
}
const totalB = [...src.values()].reduce((s, t) => s + bytes(t), 0);
const totalL = [...src.values()].reduce((s, t) => s + lines(t), 0);
console.log('-'.repeat(74));
console.log(`合计 ${(totalB / 1024).toFixed(0)} KB / ${totalL} 行 / ${FILES.length} 个文件`);

console.log('\n=== 文件间耦合（行=使用方，列=被使用的导出名个数）===');
const hdr = ['使用方\\提供方', ...FILES.map((f) => f.replace('js/', '').replace('.js', ''))];
console.log(hdr.map((h, i) => (i === 0 ? h.padEnd(20) : h.slice(0, 8).padStart(9))).join(''));
const edges = [];
for (const consumer of FILES) {
  const t = src.get(consumer);
  const row = [consumer.replace('js/', '').padEnd(20)];
  for (const provider of FILES) {
    if (provider === consumer) { row.push('-'.padStart(9)); continue; }
    let n = 0;
    for (const name of EXPORTS.get(provider)) {
      if (name.length < 3) continue;
      const re = new RegExp('(?<![\\w$.])' + name.replace(/\$/g, '\\$') + '(?![\\w$])', 'g');
      if (re.test(t)) n++;
    }
    if (n) edges.push([consumer, provider, n]);
    row.push(String(n).padStart(9));
  }
  console.log(row.join(''));
}

console.log('\n=== 最重的耦合边（Top 12）===');
edges.sort((a, b) => b[2] - a[2]).slice(0, 12)
  .forEach(([c, p, n]) => console.log(`  ${c.padEnd(24)} → ${p.padEnd(24)} ${n} 个符号`));

console.log('\n=== 危险面统计 ===');
for (const f of FILES) {
  const t = src.get(f);
  const implicit = (t.match(/^\s*[A-Za-z_$][\w$]*\s*=\s*[^=]/gm) || []).length;   // 疑似隐式全局（粗算，含对象属性）
  const deep = (t.match(/window\.[A-Za-z_$][\w$]*\s*=/g) || []).length;
  const evalUse = (t.match(/\beval\s*\(|new Function\s*\(/g) || []).length;
  const timers = (t.match(/setTimeout\s*\(|setInterval\s*\(/g) || []).length;
  const storage = (t.match(/localStorage\./g) || []).length;
  if (deep || evalUse || storage > 3 || timers > 3) {
    console.log(`  ${f.padEnd(24)} window.赋值 ${String(deep).padStart(3)}  localStorage ${String(storage).padStart(3)}  timer ${String(timers).padStart(3)}  eval/new Function ${evalUse}`);
  }
}
