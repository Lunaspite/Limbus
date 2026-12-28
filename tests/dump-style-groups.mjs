/** dump-style-groups.mjs —— 把 5 个手写页面的 style= 属性按「声明串完全相同」分组，供命名归类。只读。 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const FILES = ['index.html', 'editor.html', 'status_editor.html', 'skill_editor.html', 'data_manager.html'];

const groups = new Map();
for (const f of FILES) {
  const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const re = /<([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  let m;
  while ((m = re.exec(t)) !== null) {
    const sm = /\sstyle\s*=\s*"([^"]*)"/.exec(m[2]);
    if (!sm) continue;
    const key = sm[1].trim();
    if (!groups.has(key)) groups.set(key, []);
    const id = (/id="([^"]*)"/.exec(m[2]) || [])[1] || '';
    groups.get(key).push(f.replace('.html', '') + (id ? '#' + id : '') + '<' + m[1] + '>');
  }
}
const arr = [...groups.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
console.log('distinct declaration strings = ' + arr.length + '   total attrs = ' + arr.reduce((s, [, v]) => s + v.length, 0));
arr.forEach(([k, v], i) => {
  console.log(String(i).padStart(2) + '  x' + String(v.length).padStart(2) + '  ' + k);
  console.log('        ' + v.join(' '));
});
