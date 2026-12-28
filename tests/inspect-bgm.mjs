/** inspect-bgm.mjs —— BGM 链路静态体检（只读） */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const html = read('index.html');
console.log('=== index.html <script> 顺序 ===');
[...html.matchAll(/<script([^>]*)>/g)].forEach((m, i) => {
  const src = /src="([^"]+)"/.exec(m[1]);
  console.log(`  ${i + 1}. ${src ? src[1].split('?')[0] : '(内联)'}`);
});

console.log('\n=== 音乐相关元素是否存在 ===');
for (const id of ['music-fab', 'music-panel', 'music-list', 'music-now', 'music-seek', 'music-play-btn',
                  'music-loop-btn', 'music-vol', 'music-vol-label', 'music-file-input']) {
  const m = new RegExp(`<[^>]*id="${id}"[^>]*>`).exec(html);
  console.log(`  ${m ? 'OK  ' : 'MISS'} ${id.padEnd(18)} ${m ? m[0].replace(/\s+/g, ' ').slice(0, 130) : ''}`);
}

console.log('\n=== window.onload / DOMContentLoaded 竞争 ===');
for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter((x) => x.endsWith('.js'))) {
  const t = read('js/' + f);
  const onload = (t.match(/window\.onload\s*=/g) || []).length;
  const dcl = (t.match(/addEventListener\(\s*['"]DOMContentLoaded['"]/g) || []).length;
  if (onload || dcl) console.log(`  ${f.padEnd(22)} window.onload=${onload}  DOMContentLoaded=${dcl}`);
}

console.log('\n=== music_player.js 对外导出 vs HTML 里调用 ===');
const mp = read('js/music_player.js');
const exported = new Set([...mp.matchAll(/window\.(music\w+|toggleMusicPanel)\s*=/g)].map((m) => m[1]));
console.log('  导出: ' + [...exported].sort().join(', '));
const called = new Set([...html.matchAll(/on(?:click|input|change)="([^"]*)"/g)]
  .flatMap((m) => [...m[1].matchAll(/([A-Za-z_$][\w$]*)\s*\(/g)].map((x) => x[1])));
const missing = [...called].filter((c) => c.startsWith('music') || c === 'toggleMusicPanel').filter((c) => !exported.has(c));
console.log('  HTML 调用但未导出: ' + (missing.length ? missing.join(', ') : '（无）'));
