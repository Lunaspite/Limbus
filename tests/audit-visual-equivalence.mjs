/**
 * audit-visual-equivalence.mjs —— 「视觉零变化」的计算样式级证明（只读项目文件）
 *
 * 原理：用 happy-dom（已探针验证层叠/特异性/!important 语义正确，6/6）把两份 HTML
 *       各自渲染成 DOM，逐元素比对 **计算样式**。差异为 0 才能声称视觉零变化。
 *
 * 对比对象：
 *   BEFORE = tests/baseline/html-pre-p3b/<page>   （P3-a 完成、P3-b 未开始的快照）
 *   AFTER  = 仓库当前的同名页面
 * 加 --reconstruct-p3a 时，BEFORE 侧会把 css/<page>.css 的 <link> 还原回内联 <style>，
 *   以此证明 **P3-a（<style> 外提）本身** 也没有改变任何计算样式。
 *
 * 用法: node tests\audit-visual-equivalence.mjs [--reconstruct-p3a]
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const RECON = process.argv.includes('--reconstruct-p3a');
const groupArg = (process.argv.find((a) => a.startsWith('--group=')) || '').split('=')[1] || 'all';

const { Window } = await import(pathToFileURL(
  path.join(ROOT, 'tests', 'domenv', 'node_modules', 'happy-dom', 'lib', 'index.js')).href);

/**
 * 比对分组：每组 = 基线快照目录 + 页面清单。
 *   p3b —— 5 个手写应用页面，基线取「P3-a 完成、P3-b 未开始」时
 *   p3c —— 2 个由 render-preview.mjs 生成的预览页，基线取「P3-c 未开始」时
 *           （这两个页面是 editor_system.js / skill-blocks.js 渲染结果的真实产物，
 *             是 JS 侧样式外提唯一可自动观测的窗口）
 */
const GROUPS = [
  { key: 'p3b', label: 'P3-a/P3-b 手写页面', dir: 'tests/baseline/html-pre-p3b', pages: ['index.html', 'editor.html', 'status_editor.html', 'data_manager.html'] },
  { key: 'p3c', label: 'P3-c JS 侧（预览页）', dir: 'tests/baseline/html-pre-p3c', pages: ['tests/preview.html', 'tests/preview-panic.html'] },
].filter((g) => groupArg === 'all' || g.key === groupArg);

/** 把 <link rel=stylesheet href=X> 就地换成 <style>内容</style>，保持层叠顺序不变。
 *  注意：href 是**站点根相对**路径，快照目录里没有 css/，所以一律按 ROOT 解析。 */
function inlineLinks(html, { reverse = false } = {}) {
  return html.replace(/<link\s+rel="stylesheet"\s+href="([^"]+)"\s*>/gi, (full, href) => {
    const abs = path.join(ROOT, href.replace(/^\//, ''));
    if (!fs.existsSync(abs)) return full;
    const css = fs.readFileSync(abs, 'utf8');
    if (reverse) {
      // 还原成外提前的内联形态：剥掉外提头部注释块
      const body = css.replace(/^\/\*[\s\S]*?\*\/\s*/, '');
      return `<style>\n${body}\n</style>`;
    }
    return `<style>\n${css}\n</style>`;
  });
}

/** 收集所有 CSS 文本里出现过的属性名，作为比对属性集。 */
function collectProps(html) {
  const props = new Set();
  const cssBlocks = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
  for (const css of cssBlocks) {
    for (const m of css.matchAll(/([a-zA-Z-]+)\s*:/g)) props.add(m[1].toLowerCase());
  }
  for (const m of html.matchAll(/\sstyle\s*=\s*"([^"]*)"/g)) {
    for (const d of m[1].split(';')) {
      const i = d.indexOf(':');
      if (i > 0) props.add(d.slice(0, i).trim().toLowerCase());
    }
  }
  return [...props];
}

function buildDom(html) {
  const w = new Window({
    url: 'http://127.0.0.1/',
    settings: {
      disableJavaScriptEvaluation: true,
      disableJavaScriptFileLoading: true,
      disableCSSFileLoading: true,
      errorCapture: 'disabled',
    },
  });
  w.document.write(html);
  return w;
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'TITLE', 'BASE', 'NOSCRIPT']);

function walk(el, out) {
  if (SKIP_TAGS.has(el.tagName)) return out;   // 样式/脚本承载元素本身没有视觉意义，且两侧数量会不同
  out.push(el);
  for (const c of el.children) walk(c, out);
  return out;
}

let totalDiff = 0, totalClassDiff = 0;
for (const group of GROUPS) {
  console.log(`\n########## ${group.label}（基线 ${group.dir}）##########`);
  for (const page of group.pages) {
  const liveAbs = path.join(ROOT, page);
  // 基线快照以 basename 存放
  const snapAbs = path.join(ROOT, group.dir, path.basename(page));
  if (!fs.existsSync(snapAbs)) { console.log(`skip ${page}（无基线快照）`); continue; }

  const before = inlineLinks(fs.readFileSync(snapAbs, 'utf8'), { reverse: RECON });
  const after = inlineLinks(fs.readFileSync(liveAbs, 'utf8'));

  const props = [...new Set([...collectProps(before), ...collectProps(after)])];
  const wb = buildDom(before), wa = buildDom(after);
  // html/body 自身也纳入比对（背景、字体等），其余只走 body 子树并跳过 script/style/link
  const eb = [wb.document.documentElement, ...walk(wb.document.body, [])];
  const ea = [wa.document.documentElement, ...walk(wa.document.body, [])];

  const diffs = [];        // 结构性差异（必须为 0）
  const classDiffs = [];   // class 名单变化（外提的预期结果，仅记录）
  if (eb.length !== ea.length) diffs.push(`元素数量不同: before=${eb.length} after=${ea.length}`);
  const n = Math.min(eb.length, ea.length);
  for (let i = 0; i < n; i++) {
    const b = eb[i], a = ea[i];
    const path_ = describe(b);
    if (b.tagName !== a.tagName) { diffs.push(`${path_}: 标签不同 ${b.tagName} → ${a.tagName}`); continue; }
    const clsB = (b.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).sort().join(' ');
    const clsA = (a.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).sort().join(' ');
    if (clsB !== clsA) classDiffs.push(`${path_}: [${clsB}] → [${clsA}]`);
    const idB = b.getAttribute('id') || '', idA = a.getAttribute('id') || '';
    if (idB !== idA) diffs.push(`${path_}: id 不同 ${idB} → ${idA}`);
    const sb = wb.getComputedStyle(b), sa = wa.getComputedStyle(a);
    for (const p of props) {
      const vb = sb.getPropertyValue(p), va = sa.getPropertyValue(p);
      if (String(vb) !== String(va)) diffs.push(`${path_}: ${p}: ${JSON.stringify(vb)} → ${JSON.stringify(va)}`);
    }
  }

  totalDiff += diffs.length;
  totalClassDiff += classDiffs.length;
  console.log(`\n=== ${page} ===  元素 ${eb.length}→${ea.length}，比对属性 ${props.length} 个`);
  console.log(`    计算样式差异 ${diffs.length}    class 名单变化 ${classDiffs.length}（外提的预期结果）`);
  for (const d of diffs.slice(0, 40)) console.log('   ❌ ' + d);
  if (diffs.length > 40) console.log(`   … 其余 ${diffs.length - 40} 条省略`);

  wb.happyDOM?.close?.(); wa.happyDOM?.close?.();
  }
}

function describe(el) {
  const id = el.getAttribute?.('id');
  const cls = el.getAttribute?.('class');
  return `${el.tagName?.toLowerCase?.() || '?'}${id ? '#' + id : ''}${cls ? '.' + cls.trim().split(/\s+/).join('.') : ''}`;
}

console.log(`\n计算样式差异合计 ${totalDiff} 处` + (totalDiff ? '  ❌ 存在视觉变化' : '  ✅ 计算样式完全一致（视觉零变化）'));
console.log(`class 名单变化合计 ${totalClassDiff} 处（外提带来的预期变化，不计入失败）`);
process.exit(totalDiff ? 1 : 0);
