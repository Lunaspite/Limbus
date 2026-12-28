/**
 * survey-js-style-attrs.mjs —— P3-c 可行性定量（只读）
 *
 * 把 JS 模板串里的 style= 属性分成：
 *   S 静态：整条声明串是字面量            → 可以安全外提为 class
 *   D 动态：串里含 ${...} 插值            → 「必要的动态样式」，保留（或仅外提其中的静态部分）
 * 并统计不同声明串的重复度，判断外提收益。
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const FILES = ['js/editor_system.js', 'js/battle_system.js', 'js/skill-blocks.js', 'js/core_logic.js',
               'js/coin-bar.js', 'js/music_player.js', 'js/icons.js', 'js/main.js', 'js/constants.js'];

const norm = (s) => s.trim().replace(/\s+/g, ' ').replace(/;$/, '');
/**
 * 判定一条 style="…" 的值是否**真的是静态字面量**。
 * ⚠ 关键坑：正则 `style="([^"]*)"` 会把**字符串拼接**的写法误判成静态，例如
 *     '<select … style="width:' + (w || 96) + 'px">'
 *   匹配到的"值"是 `width:' + (w || 96) + 'px` —— 含引号与加号，其实完全动态。
 *   故必须排除 ' " + ` $ 这些字符。
 */
const isStatic = (v) => !/['"`+$]/.test(v) && !/\\/.test(v);

let stat = 0, dyn = 0, concat = 0;
const groups = new Map();
const dynSamples = [];
const concatSamples = [];

for (const f of FILES) {
  const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const re = /\sstyle\s*=\s*"([^"]*)"/g;
  let m, s = 0, d = 0, c = 0;
  while ((m = re.exec(t)) !== null) {
    const v = m[1];
    if (!isStatic(v)) {
      d++; dyn++;
      const isConcat = /['"+]/.test(v);
      if (isConcat) { c++; concat++; if (concatSamples.length < 10) concatSamples.push(f + ' :: ' + v.slice(0, 100)); }
      else if (dynSamples.length < 10) dynSamples.push(f + ' :: ' + v.slice(0, 100));
      continue;
    }
    s++; stat++;
    const k = norm(v);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(f);
  }
  if (s + d) console.log(`${f.padEnd(24)} 真静态 ${String(s).padStart(3)}   动态 ${String(d).padStart(3)}（其中拼接式 ${c}）`);
}

console.log(`\n合计：真静态 ${stat}  动态 ${dyn}（拼接式 ${concat} + 插值式 ${dyn - concat}）`);
console.log(`真静态里不同声明串 ${groups.size} 个（即外提后新增约 ${groups.size} 条 CSS 规则）`);

const top = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
console.log('\n出现次数最多的 15 条静态声明串：');
top.slice(0, 15).forEach(([k, v], i) => console.log(String(i).padStart(2) + '  x' + String(v.length).padStart(3) + '  ' + k.slice(0, 130)));

console.log('\n动态（含 ${...}）样例：');
dynSamples.forEach((s) => console.log('   ' + s));
console.log('\n动态（字符串拼接式）样例：');
concatSamples.forEach((s) => console.log('   ' + s));
