/**
 * scan-encoding.mjs —— 全仓文本编码损伤扫描（只读，不改任何项目文件）
 *
 * 目的：铁律 #1 说「禁止 Get-Content | Set-Content 往返（会毁 UTF-8 中文）」，本仓无 git。
 * 该脚本用于取证：哪些文件、哪些行已经带有 GBK/UTF-8 往返留下的乱码残迹。
 *
 * 判定口径（两条独立证据）：
 *   A. 常见「UTF-8 被当 GBK 读」的乱码汉字（绌/纭/竵/鏉/瑙/寲/绾/娓/煋/浠/姟/鐘/舵/侀/緫/鏋/勫/椤/甸/潰/璺/宠/浆/鍒/锛/鐨/鏄/鎴/璇/鍑/鍏/鏂 …）
 *      —— 单个字可能合法（如「叉」「缓」），故要求**同串 2 个以上**才记为命中，降低误报。
 *   B. 半角 '?' 紧跟在汉字之后或之前（如「纯渲染? 任务」）—— 典型的信息丢失标记。
 *
 * 用法: node tests\scan-encoding.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const EXTS = ['.html', '.js', '.mjs', '.css', '.json', '.md', '.py', '.toml', '.yml'];
const SKIP_DIRS = new Set(['node_modules', '.git', '.playwright-cli', 'wiki-cache', 'assets', 'image', 'icon', 'limbussim']);

// UTF-8 → GBK 误读后常见的「高频乱码字」。这些字在正常中文技术文本里极少连续出现。
const MOJI = '绌纭竵鏉瑙寲绾娓煋浠姟鐘舵侀緫鏋勫椤甸潰璺宠浆鍒锛鐨鏄鎴璇鍑鍏鏂鏈鍦ㄦ垜浠娇鐢ㄨ繑鍥炴暟鎹爜鐐癸紝';
const MOJI_SET = new Set([...MOJI]);

function scanFile(abs) {
  const text = fs.readFileSync(abs, 'utf8');
  const lines = text.split(/\r?\n/);
  const hits = [];
  lines.forEach((ln, i) => {
    // 证据 A：连续 >=2 个乱码字
    let run = 0, best = 0, sample = '';
    for (const ch of ln) {
      if (MOJI_SET.has(ch)) { run++; if (run > best) { best = run; } }
      else run = 0;
    }
    // 证据 B：汉字 + 半角? 
    const q = /[\u4e00-\u9fff]\?|\?[\u4e00-\u9fff]/.test(ln);
    if (best >= 2 || q) {
      hits.push({
        line: i + 1,
        why: [best >= 2 ? `乱码串x${best}` : null, q ? '汉字旁半角问号' : null].filter(Boolean).join('+'),
        text: ln.trim().slice(0, 120),
      });
    }
    if (sample) { /* noop */ }
  });
  return hits;
}

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') && e.name !== 'tests' && e.name !== '.workbuddy') continue;
    if (SKIP_DIRS.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p, out); continue; }
    if (!EXTS.includes(path.extname(e.name).toLowerCase())) continue;
    if (e.name.endsWith('.bak-wiki-p0')) continue;
    out.push(p);
  }
}

const files = [];
walk(ROOT, files);
let total = 0;
for (const f of files) {
  const hits = scanFile(f);
  if (!hits.length) continue;
  total += hits.length;
  console.log('=== ' + path.relative(ROOT, f) + '  (' + hits.length + ') ===');
  for (const h of hits) console.log('  L' + h.line + '  [' + h.why + ']  ' + h.text);
}
console.log('\n扫描文件数 ' + files.length + '，命中行数 ' + total);
process.exit(total ? 0 : 0);
