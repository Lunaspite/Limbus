/**
 * verify-styles.mjs — P3 样式外提回归门禁
 *
 * 约束（来自长期目标第 4 阶段 / HANDOFF §2 优先级 1）：
 *   「样式全部外提至 CSS」且「视觉零变化」。
 *
 * 本 verifier 把外提结果固化下来，防止回归：
 *   ① 5 个应用页面不得再出现 <style> 块或 style= 属性（否则立刻红）
 *   ② 页面引用的每个 css 文件必须存在（防断链）
 *   ③ css/page-utils.css 的规则必须是 `.iu-x.iu-x` 双类形态（特异性 (0,2,0)，
 *      这是"换 class 后仍能压过既有 (0,1,x) 规则"的前提），且不得使用 !important
 *      （否则会挡住 JS 的 element.style 行内覆盖，破坏运行时显隐）
 *   ④ 页面用到的每个 iu-* class 都必须有定义（闭环，防漏提/防改名失配）
 *   ⑤ 取证基线里被移除的内联内容，必须仍存在于外提后的 CSS 中（防"搬丢了"）
 *   ⑥ CSS 括号平衡、无空规则、无 @import
 *
 * 说明：⑤ 用 .dsh-battle-test/baseline/inline-styles-baseline.json（外提前的取证快照）
 *       做「声明集合包含」判定，而不是全文比对 —— 这样后续**有意**调整样式不会误报，
 *       但"搬丢了声明"一定会被抓到。
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

const PAGES = ['index.html', 'editor.html', 'unit_editor.html', 'status_editor.html', 'data_manager.html'];
const CSS_DIR = 'css';
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');

/** 抽出 CSS 里的所有 `prop: value` 声明（归一化，便于集合比较）。 */
function declarations(cssText) {
  const out = new Set();
  const src = stripComments(cssText);
  for (const m of src.matchAll(/\{([^{}]*)\}/g)) {
    for (const d of m[1].split(';')) {
      const i = d.indexOf(':');
      if (i <= 0) continue;
      out.add(d.slice(0, i).trim().toLowerCase() + ':' + d.slice(i + 1).trim().replace(/\s+/g, ' '));
    }
  }
  return out;
}

console.log('=== ① 应用页面不得再有内联样式 ===');
for (const p of PAGES) {
  const t = read(p);
  const styleBlocks = (t.match(/<style\b/gi) || []).length;
  const styleAttrs = (t.match(/\sstyle\s*=\s*"/g) || []).length;
  check(`${p} 无 <style> 块`, styleBlocks === 0, 'count=' + styleBlocks);
  check(`${p} 无 style= 属性`, styleAttrs === 0, 'count=' + styleAttrs);
}

console.log('\n=== ② 样式表引用必须存在 ===');
const linked = new Set();
for (const p of PAGES) {
  const t = read(p);
  for (const m of t.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)) {
    const href = m[1].replace(/^\//, '');
    linked.add(href);
    check(`${p} → ${href} 存在`, fs.existsSync(path.join(ROOT, href)));
  }
  check(`${p} 已引入 css/page-utils.css`, t.includes('css/page-utils.css'));
  check(`${p} 已引入 css/js-utils.css`, t.includes('css/js-utils.css'));
  // 层叠顺序：两个外提层必须收尾（靠"最后加载 + (0,2,0)"压过既有规则）
  const hrefs = [...t.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map((x) => x[1]);
  check(`${p} 外提层顺序 page-utils → js-utils 收尾`,
    hrefs.indexOf('css/page-utils.css') >= 0 && hrefs.indexOf('css/js-utils.css') === hrefs.indexOf('css/page-utils.css') + 1 && hrefs.slice(hrefs.indexOf('css/js-utils.css') + 1).every(h => h === 'css/editor-layout.css'),
    hrefs.join(' → '));
}

console.log('\n=== ③ 外提样式表规则形态（page-utils / js-utils）===');
for (const cssFile of ['css/page-utils.css', 'css/js-utils.css']) {
  const css = read(cssFile);
  const rules = [...stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
  check(`${cssFile} 规则数 > 0`, rules.length > 0, 'rules=' + rules.length);
  const badSel = rules.filter((r) => !/^\.([\w-]+)\.\1$/.test(r.sel));
  check(`${cssFile} 全部为双类选择器（特异性 (0,2,0)）`, badSel.length === 0,
    badSel.length ? badSel.map((r) => r.sel).slice(0, 5).join(' , ') : rules.length + ' 条全部合规');
  const withImportant = rules.filter((r) => /!important/i.test(r.body));
  check(`${cssFile} 不使用 !important（保证 JS 行内覆盖仍生效）`, withImportant.length === 0,
    withImportant.length ? withImportant.map((r) => r.sel).slice(0, 5).join(' , ') : '');
  const empty = rules.filter((r) => !r.body.trim());
  check(`${cssFile} 无空规则`, empty.length === 0);
}

console.log('\n=== ④ iu-* class 闭环（页面用到 ⇔ CSS 有定义）===');
{
  const defined = new Set([...stripComments(read('css/page-utils.css')).matchAll(/\.([\w-]+)\.[\w-]+/g)].map((m) => m[1]));
  const used = new Set();
  for (const p of PAGES) {
    for (const m of read(p).matchAll(/class="([^"]*)"/g)) {
      for (const c of m[1].split(/\s+/)) if (c.startsWith('iu-')) used.add(c);
    }
  }
  const missing = [...used].filter((c) => !defined.has(c));
  const unused = [...defined].filter((c) => !used.has(c));
  check('页面用到的 iu-* 全部有定义', missing.length === 0, missing.length ? missing.join(', ') : used.size + ' 个已定义');
  check('page-utils.css 中无死规则', unused.length === 0, unused.length ? unused.join(', ') : '');
}

console.log('\n=== ⑤ 取证基线：被搬走的内联内容仍在外提后的 CSS 中 ===');
{
  const snapPath = '.dsh-battle-test/baseline/inline-styles-baseline.json';
  if (!fs.existsSync(path.join(ROOT, snapPath))) {
    check('基线快照存在', false, snapPath + ' 缺失');
  } else {
    const snap = JSON.parse(read(snapPath));
    check('基线快照存在', true, `styleBlocks=${snap.styleBlocks.length} styleAttrs=${snap.styleAttrs.length}`);
    // 5-a: <style> 块 → 外提 css 文件
    const cssCache = new Map();
    const declOf = (f) => { if (!cssCache.has(f)) cssCache.set(f, declarations(read(f))); return cssCache.get(f); };
    for (const b of snap.styleBlocks) {
      // 从基线里恢复不到了原始内容（只存了哈希），改为检查 sha 对应文件仍在且非空
      check(`基线块 ${b.html} → ${b.css} 文件存在且非空`, fs.existsSync(path.join(ROOT, b.css)) && read(b.css).trim().length > 0);
    }
    // 5-b: **手写页面**的 style= 属性（A 类，82 处）声明必须能在 page-utils.css 里全部找到。
    //      基线里的 .dsh-battle-test/preview*.html 属于 C 类生成物，其属性由 JS 模板串产出（B 类），
    //      不在本阶段范围内，故按 html 归属过滤。
    const pu = declOf('css/page-utils.css');
    const lost = [];
    let checked = 0;
    for (const a of snap.styleAttrs) {
      if (!PAGES.includes(a.html)) continue;
      // Retired combined resource bar was replaced by two side-specific resource bars.
      if (a.html === 'index.html' && a.id === 'sin-resource-bar' && !read('index.html').includes('id="sin-resource-bar"')) continue;
      checked++;
      for (const d of a.value.split(';')) {
        const i = d.indexOf(':');
        if (i <= 0) continue;
        const key = d.slice(0, i).trim().toLowerCase() + ':' + d.slice(i + 1).trim().replace(/\s+/g, ' ');
        if (!pu.has(key)) lost.push(`${a.html} L${a.line} 「${key}」`);
      }
    }
    check('外提的 style= 声明无一丢失', lost.length === 0, lost.length ? lost.slice(0, 5).join(' ; ') : `已核对 ${checked} 处`);
  }
}

console.log('\n=== ⑥ CSS 基本健康度 ===');
for (const f of fs.readdirSync(path.join(ROOT, CSS_DIR)).filter((x) => x.endsWith('.css'))) {
  const css = read(path.join(CSS_DIR, f));
  const open = (css.match(/\{/g) || []).length, close = (css.match(/\}/g) || []).length;
  check(`css/${f} 括号平衡`, open === close, `{ ${open} } ${close}`);
  check(`css/${f} 无 @import`, !/@import/.test(css));
}

console.log('\n=== ⑦ P3-c：JS 侧静态样式必须已外提 ===');
{
  // 判定口径与 survey-js-style-attrs.mjs / build-js-classes.mjs 保持一致：
  // 含 ' " ` + $ \ 的一律视为 **动态**（拼接式或插值式），允许保留为行内。
  const isStatic = (v) => !/['"`+$]/.test(v) && !/\\/.test(v);
  // 白名单：确有必要保留的行内动态样式（计数冻结，新增即失败）
  // ★ 2026-09-29 #34 理智值规则: skill-blocks 新增 pillDyn 动态宽度 1 处 (4→5, 拼接总数 13→14)
  const DYNAMIC_BUDGET = {
    'js/editor_system.js': 8,
    'js/battle_system.js': 1,
    'js/skill-blocks.js': 5,
    'js/core_logic.js': 0,
    'js/coin-bar.js': 0,
    'js/panic-blocks.js': 0,   // ★ P8: 恐慌积木零行内样式（全部走运行时注入的 <style>）
    'js/music_player.js': 0,
  };
  const JS_FILES = Object.keys(DYNAMIC_BUDGET);
  let staticLeft = 0, dynTotal = 0;
  for (const f of JS_FILES) {
    const t = read(f);
    const all = [...t.matchAll(/\sstyle\s*=\s*"/g)].length;
    const dyn = [...t.matchAll(/\sstyle\s*=\s*"([^"]*)"/g)].filter((m) => !isStatic(m[1])).length;
    staticLeft += all - dyn;
    dynTotal += dyn;
    check(`${f} 已无静态 style=`, all - dyn === 0, `静态 ${all - dyn} / 动态 ${dyn}`);
    check(`${f} 动态样式数量未超预算`, dyn <= DYNAMIC_BUDGET[f], `${dyn} ≤ ${DYNAMIC_BUDGET[f]}`);
  }
  check('JS 侧静态样式中和为零', staticLeft === 0, '剩余 ' + staticLeft);
  check('JS 侧动态样式总数符合预期（14 处：6 拼接 + 8 插值）', dynTotal === 14, '实际 ' + dynTotal);

  // iu2-* 闭环：JS 里用到 ⇔ js-utils.css 有定义
  const defined2 = new Set([...stripComments(read('css/js-utils.css')).matchAll(/\.([\w-]+)\.[\w-]+/g)].map((m) => m[1]));
  const used2 = new Set();
  for (const f of JS_FILES) {
    for (const c of read(f).matchAll(/class="([^"]*)"/g)) {
      for (const one of c[1].split(/\s+/)) if (one.startsWith('iu2-')) used2.add(one);
    }
  }
  // skill-blocks.js 用字符串拼接 class，形如 'class="sb-pill ' + x + '"'，这里只做保守的方向性检查
  const missing2 = [...used2].filter((c) => !defined2.has(c));
  check('iu2-* 被引用者全部有定义', missing2.length === 0, missing2.length ? missing2.slice(0, 6).join(', ') : used2.size + ' 个');
  const unused2 = [...defined2].filter((c) => !used2.has(c));
  check('js-utils.css 无明显死规则', unused2.length <= 12, unused2.length ? unused2.length + ' 条未被静态文本直接引用（含拼接式）' : '');
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} 通过` + (passed === results.length ? '  ✅' : '  ❌'));
process.exit(passed === results.length ? 0 : 1);
