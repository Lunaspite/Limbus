/**
 * build-page-utils.mjs —— P3-b：把 5 个手写页面的 style= 属性外提为语义化 class
 *
 * 为什么写成 `.iu-x.iu-x`（类名重复两次）？
 *   内联 style 在层叠里只输给作者 !important。换成 class 后，任何**特异性更高且非 !important**
 *   的既有规则会反过来压过它 —— 这就是唯一的"视觉变化"风险。
 *   把选择器写成 `.iu-x.iu-x` 得到特异性 (0,2,0)，可压过本仓绝大多数既有规则（多为 (0,1,0)/(0,1,1)），
 *   同时仍然低于 ID 选择器与 !important —— 与内联 style 的相对关系保持一致。
 *   真正是否等价不靠推理，靠 audit-visual-equivalence.mjs 的计算样式逐元素比对来判。
 *
 * 用法: node tests\build-page-utils.mjs [--check]
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');

/** 声明串 → class 名。键做了归一（去掉行尾分号、折叠空白）。 */
const MAP = {
  // ---- index.html ----
  'display:none': 'iu-hidden',
  'display:none; padding:5px 10px; background:#0b0b0e; border-bottom:1px solid #26262c; font-size:0.7rem;': 'iu-sin-resource-bar',
  'background:#2a1210; color:#e56b6b; border-color:#5e2a26; font-size:0.65rem; padding:8px;': 'iu-btn-danger-sub',
  'font-size:1.15rem;': 'iu-music-fab-glyph',
  'transform:scaleX(-1)': 'iu-flip-x',
  'font-size:0.75rem;': 'iu-music-loop-label',
  // ---- 通用间距 ----
  'padding:12px;': 'iu-page-pad',
  'padding:15px;': 'iu-page-pad-15',
  'margin-top:8px;': 'iu-mt-8',
  'margin-top:10px;': 'iu-mt-10',
  'margin-top:20px;': 'iu-mt-20',
  // ---- status_editor.html ----
  'border-color:rgba(201,163,92,0.5); color:var(--gold-bright);': 'iu-btn-gold-outline',
  'border-color:rgba(201,163,92,0.5); color:var(--gold-bright); margin-top:10px;': 'iu-btn-gold-outline-mt',
  'display:grid; grid-template-columns: 1fr 1fr; gap:8px;': 'iu-status-grid',
  'margin-top:20px; display:none;': 'iu-editor-area',
  'color:var(--gold-bright);': 'iu-gold-text',
  'color:var(--gold-bright); font-size:0.8rem; font-weight:bold;': 'iu-field-label',
  'color:var(--gold-bright); font-size:0.8rem; font-weight:bold; cursor:pointer;': 'iu-field-label-click',
  'width:100%; margin-top:5px; padding:6px; background:#0c0c0f; color:#e6e2d8; border:1px solid #3c3c44; border-radius:3px;': 'iu-select-block',
  'display:none; margin-top:8px; border-top:1px dashed rgba(201,163,92,0.3); padding-top:8px;': 'iu-advanced-block',
  'font-size:0.7rem; color:var(--text-dim); margin-bottom:6px;': 'iu-hint',
  'font-size:0.7rem; color:var(--text-dim); margin:6px 0 2px;': 'iu-hint-tight',
  'display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:8px;': 'iu-row-g10',
  'display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-bottom:8px;': 'iu-row-g6',
  'font-size:0.72rem; color:#c9c4b8; display:flex; align-items:center; gap:4px;': 'iu-inline-label',
  'width:70px; font-size:0.7rem;': 'iu-num-70',
  'width:80px; font-size:0.7rem;': 'iu-num-80',
  'flex:1; min-width:130px; font-size:0.72rem;': 'iu-select-grow',
  'width:110px; font-size:0.72rem;': 'iu-num-110',
  'font-size:0.68rem; color:var(--text-faint);': 'iu-faint-xs',
  'color:var(--text-faint);': 'iu-faint',
  'font-size:0.8rem; color:#a8a49a;': 'iu-textarea-desc',
  'background:#141419; border:1px solid #3a3a4a; border-radius:8px; padding:8px 10px; margin-top:10px; line-height:1.55; min-height:34px;': 'iu-wiki-box',
  'margin-top:20px; border-top: 1px dashed rgba(201,163,92,0.35); padding-top:10px;': 'iu-section-sep',
  'color:var(--gold-bright); margin:0 0 10px 0; font-size:0.9rem;': 'iu-section-title',
  'font-size:0.72rem; display:block; margin-bottom:8px;': 'iu-check-label',
  'width:100%; margin-top:20px;': 'iu-btn-block-mt20',
  // ---- skill_editor.html ----
  'color:#9a9ab0;font-size:0.78rem;': 'iu-sb-label',
  'font-size:0.7rem;color:#8b8b9e;': 'iu-sb-faint-07',
  'font-size:0.68rem;color:#8b8b9e;': 'iu-sb-faint',
  'border-color:#c9a35c;': 'iu-card-gold',
  'border-color:#5a4a2a;': 'iu-card-dim',
  'display:flex;flex-wrap:wrap;gap:8px;align-items:center;': 'iu-sb-row',
  'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px;': 'iu-sb-row-mb',
  'background:#17171d;color:#e8e8f0;border:1px solid #3a3a4a;border-radius:8px;padding:4px 8px;font-size:0.84rem;flex:1;min-width:120px;': 'iu-sb-input-wide',
  'background:#17171d;color:#e8e8f0;border:1px solid #3a3a4a;border-radius:8px;padding:4px;width:56px;text-align:center;': 'iu-sb-num-56',
  'background:#17171d;color:#e8e8f0;border:1px solid #3a3a4a;border-radius:8px;padding:4px;width:48px;text-align:center;': 'iu-sb-num-48',
  'background:#17171d;color:#e8e8f0;border:1px solid #3a3a4a;border-radius:8px;padding:4px;font-size:0.78rem;': 'iu-sb-select',
  'background:#141419;border:1px solid #3a3a4a;border-radius:8px;padding:8px 10px;line-height:1.55;min-height:40px;': 'iu-sb-wiki',
  'width:100%;margin-bottom:8px;': 'iu-sb-btn-block',
  // ---- data_manager.html ----
  'color:#a8a49a; font-size:0.9rem; margin-top:8px;': 'iu-stats',
  'width:100%; margin-top:10px;': 'iu-btn-block-mt10',
  'width:100%; margin-top:10px; background:#2a1210; color:#e56b6b; border:1px solid #5e2a26;': 'iu-btn-danger-block',
  'color:#fff': 'iu-white',
};

const PAGES = ['index.html', 'editor.html', 'unit_editor.html', 'status_editor.html', 'data_manager.html'];
const norm = (s) => s.trim().replace(/\s+/g, ' ').replace(/;$/, '');

// ---- 1. 生成 css/page-utils.css ----
const byClass = new Map();
for (const [decl, cls] of Object.entries(MAP)) {
  if (!byClass.has(cls)) byClass.set(cls, decl);
  else if (norm(byClass.get(cls)) !== norm(decl)) throw new Error('同一 class 映射到不同声明: ' + cls);
}
const cssLines = [
  '/* css/page-utils.css —— P3-b：页面内联 style= 属性外提出的语义化 class',
  ' *',
  ' * 选择器写成 `.iu-x.iu-x`（重复一次类名）是为了拿到 (0,2,0) 特异性：',
  ' * 内联 style 原本只输给作者 !important，换 class 后必须能压过仓内既有的 (0,1,0)/(0,1,1) 规则，',
  ' * 否则会出现"内联时生效、换 class 后失效"的视觉变化。仍然低于 ID 选择器与 !important，',
  ' * 与内联 style 的相对关系保持一致；且不使用 !important，保证 JS 的行内覆盖依旧生效。',
  ' *',
  ' * 等价性由 tests/audit-visual-equivalence.mjs 逐元素比对计算样式来证明。',
  ' */',
];
for (const [cls, decl] of [...byClass.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  cssLines.push(`.${cls}.${cls} { ${decl.trim().replace(/;$/, '')}; }`);
}
const cssOut = cssLines.join('\n') + '\n';

if (CHECK) {
  console.log('[check] 将生成 css/page-utils.css，' + byClass.size + ' 条规则');
} else {
  fs.writeFileSync(path.join(ROOT, 'css', 'page-utils.css'), cssOut, 'utf8');
  console.log('wrote css/page-utils.css  (' + Buffer.byteLength(cssOut, 'utf8') + 'B, ' + byClass.size + ' 条规则)');
}

// ---- 2. 改写 HTML ----
let totalReplaced = 0, unmapped = [];
for (const page of PAGES) {
  const abs = path.join(ROOT, page);
  let text = fs.readFileSync(abs, 'utf8');
  const before = text;

  text = text.replace(/<([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g, (whole, tag, attrs) => {
    const sm = /\sstyle\s*=\s*"([^"]*)"/.exec(attrs);
    if (!sm) return whole;
    const decl = norm(sm[1]);
    const cls = MAP[decl] || MAP[decl + ';'];
    if (!cls) { unmapped.push(page + ' :: ' + decl); return whole; }

    let rest = attrs.replace(/\sstyle\s*=\s*"[^"]*"/, '');
    const cm = /\sclass\s*=\s*"([^"]*)"/.exec(rest);
    if (cm) {
      const list = cm[1].split(/\s+/).filter(Boolean);
      if (!list.includes(cls)) list.push(cls);
      rest = rest.replace(/\sclass\s*=\s*"([^"]*)"/, ' class="' + list.join(' ') + '"');
    } else {
      // 在 id 之后插入 class，保持属性顺序自然
      const im = /\sid\s*=\s*"[^"]*"/.exec(rest);
      if (im) rest = rest.slice(0, im.index + im[0].length) + ' class="' + cls + '"' + rest.slice(im.index + im[0].length);
      else rest = ' class="' + cls + '"' + rest;
    }
    totalReplaced++;
    return '<' + tag + rest + '>';
  });

  if (unmapped.length) continue;

  // 插入 page-utils.css 的 <link>（放在最后一个 stylesheet link 之后，保证层叠最后）
  if (!text.includes('css/page-utils.css')) {
    const links = [...text.matchAll(/[ \t]*<link\s+rel="stylesheet"[^>]*>/g)];
    if (!links.length) { console.log('❌ ' + page + ' 没有 stylesheet link'); continue; }
    const last = links[links.length - 1];
    const at = last.index + last[0].length;
    text = text.slice(0, at) + '\n    <link rel="stylesheet" href="css/page-utils.css">' + text.slice(at);
  }

  if (!CHECK && text !== before) {
    fs.writeFileSync(abs, text, 'utf8');
    console.log('  ✏ ' + page + ' 已改写');
  }
}

console.log('\n替换 style= 属性 ' + totalReplaced + ' 处');
if (unmapped.length) { console.log('❌ 未映射的声明串:'); unmapped.forEach((u) => console.log('   ' + u)); process.exit(1); }
console.log(CHECK ? '(check 模式，未写盘)' : '✅ 完成');
