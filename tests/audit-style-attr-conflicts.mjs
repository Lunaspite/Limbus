/**
 * audit-style-attr-conflicts.mjs —— P3-b 前置审计（只读）
 *
 * 目的：证明「把 style= 属性换成 class」不会改变层叠结果。
 *
 * 层叠事实：style 属性（内联）在层叠中位于「作者普通声明」之上，只有作者 !important 能压过它。
 *   → 换成语义化 class 后，任何**特异性高于该 class 且非 !important** 的既有规则会反过来压过它，
 *     这才是唯一会「视觉变化」的风险点。本脚本就是把这类规则找出来。
 *
 * 输出：每个待转换元素 × 每条可能冲突的规则（含特异性），供人工裁定。
 *
 * 用法: node tests\audit-style-attr-conflicts.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const PAGES = [
  { html: 'index.html',        css: ['css/style.css', 'css/battle.css'] },
  { html: 'editor.html',       css: ['css/style.css'] },
  { html: 'unit_editor.html',  css: ['css/style.css'] },
  { html: 'status_editor.html', css: ['css/style.css', 'css/status-editor.css'] },
  { html: 'data_manager.html', css: ['css/style.css', 'css/data-manager.css'] },
];

/** 极简 CSS 规则抽取（够用即可：本仓 CSS 结构规整，无嵌套、无 @import）。 */
function parseCss(text, file) {
  const rules = [];
  // 去掉注释
  const src = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const sel = m[1].trim();
    if (!sel || sel.startsWith('@')) continue;   // 跳过 @media/@keyframes 的头
    const decls = m[2].split(';').map((d) => d.trim()).filter(Boolean);
    const props = {};
    for (const d of decls) {
      const i = d.indexOf(':');
      if (i < 0) continue;
      const p = d.slice(0, i).trim().toLowerCase();
      const v = d.slice(i + 1).trim();
      props[p] = v;
    }
    rules.push({ file, sel, props, important: decls.filter((d) => /!important/i.test(d)).map((d) => d.split(':')[0].trim()) });
  }
  return rules;
}

const spec = (sel) => {
  const ids = (sel.match(/#[\w-]+/g) || []).length;
  const cls = (sel.match(/\.[\w-]+/g) || []).length + (sel.match(/\[[^\]]+\]/g) || []).length + (sel.match(/:(?!:)[\w-]+/g) || []).length;
  const tag = (sel.match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) || []).length;
  return ids * 100 + cls * 10 + tag;
};

/** 取选择器最后一个复合选择器（key），用于粗匹配。 */
function keyOf(sel) {
  const parts = sel.trim().split(/[\s>+~]+/);
  return parts[parts.length - 1] || sel;
}

function matchesKey(key, el) {
  const k = key.replace(/::?[\w-]+(\([^)]*\))?/g, '');   // 去掉伪类/伪元素
  const ids = (k.match(/#[\w-]+/g) || []).map((s) => s.slice(1));
  if (ids.length && !ids.includes(el.id)) return false;
  const cls = (k.match(/\.[\w-]+/g) || []).map((s) => s.slice(1));
  if (cls.some((c) => !el.classes.includes(c))) return false;
  const tm = /^[a-zA-Z][\w-]*/.exec(k);
  if (tm && el.tag && tm[0].toLowerCase() !== el.tag) return false;
  if (!ids.length && !cls.length && !tm) return false;
  return true;
}

let totalFlagged = 0, totalAttrs = 0;
for (const page of PAGES) {
  const t = read(page.html);
  const rules = page.css.flatMap((f) => (fs.existsSync(path.join(ROOT, f)) ? parseCss(read(f), f) : []));

  // 抽元素开标签，拿到 tag/id/class/style
  const tagRe = /<([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  let tm, findings = [];
  while ((tm = tagRe.exec(t)) !== null) {
    const attrs = tm[2];
    const sm = /\sstyle\s*=\s*"([^"]*)"/.exec(attrs);
    if (!sm) continue;
    totalAttrs++;
    const line = t.slice(0, tm.index).split('\n').length;
    const el = {
      tag: tm[1].toLowerCase(),
      id: (/id="([^"]*)"/.exec(attrs) || [])[1] || '',
      classes: ((/class="([^"]*)"/.exec(attrs) || [])[1] || '').split(/\s+/).filter(Boolean),
    };
    const props = sm[1].split(';').map((d) => d.trim()).filter(Boolean)
      .map((d) => d.slice(0, d.indexOf(':')).trim().toLowerCase()).filter(Boolean);

    const conflicts = [];
    for (const r of rules) {
      if (!props.some((p) => p in r.props)) continue;
      for (const one of r.sel.split(',')) {
        if (!matchesKey(keyOf(one), el)) continue;
        const s = spec(one);
        const imp = props.some((p) => r.important.includes(p));
        conflicts.push({ sel: one.trim(), s, imp, props: props.filter((p) => p in r.props), file: r.file });
        break;
      }
    }
    if (conflicts.length) {
      findings.push({ line, el, decl: sm[1], conflicts });
    }
  }

  if (findings.length) {
    console.log(`\n=== ${page.html} ===`);
    for (const f of findings) {
      totalFlagged++;
      console.log(`  L${f.line} <${f.el.tag}${f.el.id ? ' #' + f.el.id : ''}${f.el.classes.length ? ' .' + f.el.classes.join('.') : ''}>`);
      console.log(`      decl: ${f.decl}`);
      for (const c of f.conflicts) {
        console.log(`      ⚠ ${c.file}  [spec ${c.s}]${c.imp ? ' [!important]' : ''}  ${c.sel}   ← 命中属性 ${c.props.join(',')}`);
      }
    }
  }
}
console.log(`\n扫描 style= 属性 ${totalAttrs} 处，其中 ${totalFlagged} 处存在潜在层叠冲突需人工裁定。`);
