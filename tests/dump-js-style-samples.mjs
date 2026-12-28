/** dump-js-style-samples.mjs —— 抽样看 JS 里 style= 的上下文形态，确认改写规则安全。只读。 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const FILES = ['js/editor_system.js', 'js/battle_system.js', 'js/skill-blocks.js', 'js/core_logic.js'];

for (const f of FILES) {
  const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const lines = t.split(/\r?\n/);
  const out = [];
  lines.forEach((ln, i) => {
    if (/\sstyle\s*=\s*"/.test(ln)) out.push({ n: i + 1, ln: ln.trim() });
  });
  console.log(`\n=== ${f} (${out.length} 行含 style=) ===`);
  const step = Math.max(1, Math.floor(out.length / 8));
  for (let i = 0; i < out.length; i += step) {
    console.log(`  L${String(out[i].n).padStart(4)}  ${out[i].ln.slice(0, 170)}`);
  }
}
