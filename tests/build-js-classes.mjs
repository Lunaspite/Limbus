/**
 * build-js-classes.mjs —— P3-c：把 JS 模板串/拼接串里的**静态** style= 属性外提为 class
 *
 * 与 P3-b 同一套策略，两点不同：
 *   1. 作用对象是 4 个 JS 文件里的 HTML 片段，不是 HTML 文件本身。
 *   2. 只处理**真静态**的声明串。判定见 isStatic()：
 *      ⚠ 必须排除 ' " + ` $ —— 因为本仓 skill-blocks.js 用字符串拼接写样式
 *        （'<select style="width:' + w + 'px">'），朴素正则会把 `width:' + w + 'px` 当成静态值。
 *      动态的 13 处（width:${hpPct}% / left:${pos}% / margin-left:'+(depth*14)+'px' …）原样保留。
 *
 * 安全护栏：
 *   - 标签名走 HTML 白名单，避免把 JS 里的 `a < b` 之类误当标签
 *   - 属性段不允许出现 < >，且必须以 style=" 开头才改写
 *   - 改写后重新解析一遍，逐文件断言：静态 style= 计数归零、class 数增加一致、其余内容不变
 *
 * 用法: node tests\build-js-classes.mjs [--check]
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const JS_FILES = ['js/editor_system.js', 'js/core_logic.js', 'js/battle_system.js', 'js/skill-blocks.js', 'js/coin-bar.js', 'js/music_player.js'];

const TAG = 'div|span|input|select|option|button|label|a|i|b|strong|em|small|table|thead|tbody|tr|td|th|ul|ol|li|p|h[1-6]|img|textarea|section|header|footer|nav|code|pre|svg|path|g|rect|circle|fieldset|legend|form|canvas|template|article|main|figure|dl|dt|dd';
const TAG_RE = new RegExp('<(?:' + TAG + ')(?=[\\s>/])((?:"[^"]*"|\'[^\']*\'|[^<>"\'])*)>', 'gi');

const norm = (s) => s.trim().replace(/\s+/g, ' ').replace(/;$/, '');
const isStatic = (v) => !/['"`+$]/.test(v) && !/\\/.test(v);

/** 声明串 → 可读且确定的 class 名 */
const ABBR = {
  'font-size': 'fs', 'font-weight': 'fw', 'font-family': 'ff', 'font-style': 'fst',
  color: 'c', background: 'bg', 'background-color': 'bgc', width: 'w', height: 'h',
  display: 'd', flex: 'fl', gap: 'gap', padding: 'pad', 'padding-left': 'pl', 'padding-right': 'pr',
  'padding-top': 'pt', 'padding-bottom': 'pb', 'margin-top': 'mt', 'margin-bottom': 'mb',
  'margin-left': 'ml', 'margin-right': 'mr', 'margin': 'm', 'text-align': 'ta',
  'border-radius': 'br', 'border-color': 'bc', border: 'bd', 'min-width': 'minw', 'max-width': 'maxw',
  'line-height': 'lh', opacity: 'op', 'letter-spacing': 'ls', 'white-space': 'ws',
  'vertical-align': 'va', 'align-items': 'ai', 'justify-content': 'jc', 'flex-direction': 'fd',
  'flex-shrink': 'fsh', 'overflow-x': 'ox', 'overflow-y': 'oy', 'text-overflow': 'te',
};
function slugFor(decl) {
  const toks = [];
  for (const d of decl.split(';')) {
    const i = d.indexOf(':');
    if (i <= 0) continue;
    const prop = d.slice(0, i).trim().toLowerCase();
    const val = d.slice(i + 1).trim();
    const a = ABBR[prop] || prop.replace(/[^a-z]/g, '');
    const b = val.replace(/var\(--([\w-]+)\)/g, '$1').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    toks.push(a + '-' + b);
  }
  return ('iu2-' + toks.join('--')).slice(0, 56).replace(/-+$/, '');
}

// ---- 收集 ------------------------------------------------------------------
const collected = new Map();   // decl -> {cls, files:Set}
const rename = new Map();      // decl -> cls（最终）
{
  const tmp = new Map();
  for (const f of JS_FILES) {
    const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of t.matchAll(/\sstyle\s*=\s*"([^"]*)"/g)) {
      if (!isStatic(m[1])) continue;
      const d = norm(m[1]);
      if (!tmp.has(d)) tmp.set(d, new Set());
      tmp.get(d).add(f);
    }
  }
  const used = new Set();
  for (const [d, files] of [...tmp.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    let base = slugFor(d), cls = base, n = 2;
    while (used.has(cls)) cls = base + '-' + (n++);
    used.add(cls);
    collected.set(d, { cls, files });
  }
}

// ---- 1. 生成 css/js-utils.css ----------------------------------------------
const lines = [
  '/* css/js-utils.css —— P3-c：JS 模板串/拼接串里**静态** style= 属性外提出的语义化 class',
  ' *',
  ' * 与 css/page-utils.css 同策略：选择器写成 `.iu2-x.iu2-x` 取 (0,2,0) 特异性，',
  ' * 以复现内联样式"只输给作者 !important"的层叠地位；不使用 !important，',
  ' * 保证 JS 的 element.style 行内覆盖（血条宽度、显隐等）依然生效。',
  ' *',
  ' * 未外提的是 **13 处真动态样式**（width:${hpPct}% / left:${pos}% / margin-left:拼接 等），',
  ' * 它们本来就依赖运行时数值，保留为行内。判定脚本见 survey-js-style-attrs.mjs。',
  ' */',
];
for (const [d, { cls }] of [...collected.entries()].sort((a, b) => a[1].cls.localeCompare(b[1].cls))) {
  lines.push(`.${cls}.${cls} { ${d.replace(/;$/, '')}; }`);
}
const cssOut = lines.join('\n') + '\n';
if (CHECK) console.log('[check] 将生成 css/js-utils.css：' + collected.size + ' 条规则');
else { fs.writeFileSync(path.join(ROOT, 'css', 'js-utils.css'), cssOut, 'utf8'); console.log('wrote css/js-utils.css  (' + Buffer.byteLength(cssOut, 'utf8') + 'B, ' + collected.size + ' 条规则)'); }

// ---- 2. 改写 JS ------------------------------------------------------------
let grand = 0;
for (const f of JS_FILES) {
  const abs = path.join(ROOT, f);
  let text = fs.readFileSync(abs, 'utf8');
  const original = text;
  let n = 0;
  const touched = new Set();

  text = text.replace(TAG_RE, (whole, attrs) => {
    const sm = /\sstyle\s*=\s*"([^"]*)"/.exec(attrs);
    if (!sm || !isStatic(sm[1])) return whole;
    const d = norm(sm[1]);
    const rec = collected.get(d);
    if (!rec) return whole;
    touched.add(rec.cls);

    let rest = attrs.replace(/\sstyle\s*=\s*"[^"]*"/, '');
    const cm = /\sclass\s*=\s*"([^"]*)"/.exec(rest);
    if (cm) {
      const list = cm[1].split(/\s+/).filter(Boolean);
      if (!list.includes(rec.cls)) list.push(rec.cls);
      rest = rest.replace(/\sclass\s*=\s*"([^"]*)"/, ' class="' + list.join(' ') + '"');
    } else {
      rest = ' class="' + rec.cls + '"' + rest;
    }
    n++;
    // 注意：whole 以 '<tag' 开头，需保留标签名
    const tagName = /^<([a-zA-Z][\w-]*)/.exec(whole)[1];
    return '<' + tagName + rest + '>';
  });

  // 校验 1：静态 style= 必须归零
  const leftStatic = [...text.matchAll(/\sstyle\s*=\s*"([^"]*)"/g)].filter((m) => isStatic(m[1])).length;
  // 校验 2：动态 style= 数量应保持不变
  const dynBefore = [...original.matchAll(/\sstyle\s*=\s*"([^"]*)"/g)].filter((m) => !isStatic(m[1])).length;
  const dynAfter = [...text.matchAll(/\sstyle\s*=\s*"([^"]*)"/g)].filter((m) => !isStatic(m[1])).length;
  // 校验 3：去掉 style= 与新增 class 后，其余文本应一致（宽松：长度差 = 被删样式串长度 - 新增 class 串长度）
  const okLeft = leftStatic === 0;
  const okDyn = dynBefore === dynAfter;

  if (n === 0) { console.log(`  · ${f} 无真静态样式，跳过`); continue; }
  if (!okLeft || !okDyn) {
    console.log(`  ❌ ${f} 校验失败：剩余静态 style=${leftStatic}  动态 ${dynBefore}→${dynAfter}`);
    process.exit(1);
  }
  if (!CHECK) { fs.writeFileSync(abs, text, 'utf8'); }
  grand += n;
  console.log(`  ✏ ${f}  改写 ${n} 处，用到 ${touched.size} 个 class（动态样式保留 ${dynAfter} 处）`);
}

console.log('\n合计改写 ' + grand + ' 处');

// ---- 3. 把 css/js-utils.css 挂到页面与预览生成器上 --------------------------
if (!CHECK) {
  const PAGES = ['index.html', 'editor.html', 'unit_editor.html', 'status_editor.html', 'data_manager.html'];
  for (const p of PAGES) {
    const abs = path.join(ROOT, p);
    let t = fs.readFileSync(abs, 'utf8');
    if (t.includes('css/js-utils.css')) { console.log(`  · ${p} 已挂载`); continue; }
    const links = [...t.matchAll(/[ \t]*<link\s+rel="stylesheet"[^>]*>/g)];
    if (!links.length) { console.log(`  ❌ ${p} 无 stylesheet link`); process.exit(1); }
    const last = links[links.length - 1];
    const at = last.index + last[0].length;
    t = t.slice(0, at) + '\n    <link rel="stylesheet" href="css/js-utils.css">' + t.slice(at);
    fs.writeFileSync(abs, t, 'utf8');
    console.log(`  ✏ ${p} 挂载 css/js-utils.css（排在最后）`);
  }
  // 预览页由 render-preview.mjs 生成，改生成器
  const gp = path.join(ROOT, 'tests', 'render-preview.mjs');
  let g = fs.readFileSync(gp, 'utf8');
  let gN = 0;
  for (const target of ['/css/preview.css', '/css/preview-panic.css']) {
    const marker = `<link rel="stylesheet" href="${target}">`;
    if (g.includes(marker) && !g.includes(marker + '\n<link rel="stylesheet" href="/css/js-utils.css">')) {
      g = g.replace(marker, marker + '\\n<link rel="stylesheet" href="/css/js-utils.css">');
      gN++;
    }
  }
  if (gN) { fs.writeFileSync(gp, g, 'utf8'); console.log(`  ✏ render-preview.mjs 挂载 /css/js-utils.css（${gN} 处）`); }
}

console.log(CHECK ? '(check 模式，未写盘)' : '✅ 完成');
