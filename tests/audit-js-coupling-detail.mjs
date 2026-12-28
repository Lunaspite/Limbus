/** audit-js-coupling-detail.mjs —— 列出具体被跨文件引用的符号名，并核对 eval/new Function 用法。只读。 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const FILES = ['js/constants.js', 'js/core_logic.js', 'js/battle_system.js', 'js/editor_system.js',
               'js/skill-blocks.js', 'js/coin-bar.js', 'js/music_player.js', 'js/icons.js',
               'js/units_honglu.js', 'js/units_yukari.js', 'js/main.js'];
const src = new Map(FILES.map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]));

function exportsOf(t) {
  const set = new Set();
  for (const m of t.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm)) set.add(m[1]);
  for (const m of t.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=/g)) set.add(m[1]);
  for (const m of t.matchAll(/^(?:let|const|var)\s+([A-Za-z_$][\w$]*)/gm)) set.add(m[1]);
  return set;
}
/** 该名字是否只出现在注释/字符串里（粗筛，用于降低误报）。 */
function realUse(t, name) {
  const stripped = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
                    .replace(/'(?:[^'\\]|\\.)*'/g, "''").replace(/"(?:[^"\\]|\\.)*"/g, '""')
                    .replace(/`(?:[^`\\]|\\.)*`/g, '``');
  const re = new RegExp('(?<![\\w$.])' + name.replace(/\$/g, '\\$') + '(?![\\w$])', 'g');
  return (stripped.match(re) || []).length;
}

const PAIRS = [
  ['js/core_logic.js', 'js/battle_system.js'],
  ['js/battle_system.js', 'js/core_logic.js'],
  ['js/editor_system.js', 'js/constants.js'],
  ['js/editor_system.js', 'js/core_logic.js'],
  ['js/skill-blocks.js', 'js/constants.js'],
  ['js/skill-blocks.js', 'js/editor_system.js'],
  ['js/core_logic.js', 'js/constants.js'],
  ['js/constants.js', 'js/core_logic.js'],
];
for (const [consumer, provider] of PAIRS) {
  const names = [...exportsOf(src.get(provider))]
    .map((n) => [n, realUse(src.get(consumer), n)])
    .filter(([n, c]) => c > 0 && n.length >= 3);
  console.log(`\n${consumer}  使用 ${provider} 的：`);
  console.log('   ' + names.map(([n, c]) => `${n}(${c})`).join(', '));
}

console.log('\n=== eval / new Function 用法 ===');
for (const f of FILES) {
  const t = src.get(f);
  for (const m of t.matchAll(/.{0,70}(?:\beval\s*\(|new Function\s*\().{0,70}/g)) {
    const line = t.slice(0, m.index).split('\n').length;
    console.log(`  ${f}:${line}  …${m[0].replace(/\s+/g, ' ').trim()}…`);
  }
}

console.log('\n=== 加载顺序（index.html / editor.html 的 <script> 顺序）===');
for (const page of ['index.html', 'editor.html']) {
  const t = fs.readFileSync(path.join(ROOT, page), 'utf8');
  const list = [...t.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1].split('?')[0]);
  console.log(`  ${page}: ` + list.join(' → '));
}
