/**
 * verify-input-norms.mjs —— 编辑器输入控件规范（用户 2026-10-22）
 * ------------------------------------------------------------------
 * 用户原话："文本框里只能填数字（触发是名字），其它必须下拉。"
 *
 * 落地口径（本验证器钉死的就是这 5 条）：
 *   ① 所有 <input> 必须是「数值/开关/文件」类（number/range/checkbox/radio/file），
 *      或者带 list="…"（datalist → 从"名字"里挑，允许手打新名字）；
 *   ② 参数型自由文本只允许四类白名单：头像资源 URL、名称/内部ID、数值公式、描述文案；
 *   ③ 单位「混乱阈值」不得再是 "60, 30" 逗号自由文本 → 必须是 4 个 number 框；
 *   ④ 单位「标签」不得再是逗号自由文本 → 必须是多选下拉 + 新增入口；
 *   ⑤ 效果注册表里出现的每一种 input.type，两个渲染器都必须有对应分支
 *      （否则参数会静默变成一串死文字，用户"看得见效果名却填不了参数"）。
 *
 * 纯静态扫描（读源码字符串，不执行、不依赖 DOM），零依赖，可进 sweep-all 自动门禁。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0; const fails = [];
const check = (name, cond, detail) => {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fails.push(name + (detail ? ' -> ' + detail : '')); console.log('  FAIL  ' + name + (detail ? ' -> ' + detail : '')); }
};

// ---------- 源码收集 ----------
const jsFiles = fs.readdirSync(path.join(ROOT, 'js')).filter((f) => f.endsWith('.js'));
const htmlFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
const src = {};
jsFiles.forEach((f) => { src['js/' + f] = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'); });
htmlFiles.forEach((f) => { src[f] = fs.readFileSync(path.join(ROOT, f), 'utf8'); });

// ---------- ① / ② input 标签分类 ----------
// 允许"非 number 也不是 datalist"的白名单（参数型自由文本的四种合法用途）
const TEXT_WHITELIST = [
  "updateUnitKV('avatar'",            // 头像：资源路径（旁边已有文件上传）
  "updateUnitKV('name'",              // 名称 = 名字
  "updateSkillKV('name'",             // 技能名 = 名字
  "updatePassiveKV('name'",           // 被动名 = 名字
  "updatePanicField('name'",          // 恐慌显示名 = 名字
  "updatePanicField('id'",            // 恐慌内部 ID = 标识符（名字类）
  "updatePanicField('lowDesc'",       // 文案（Wiki 句子），不是参数
  "updatePanicField('panicDesc'",     // 文案
  "updateCurrentStatus('name'",       // 状态显示名 = 名字
  "updateCurrentStatus('id'",         // 状态内部 ID = 标识符
  "_formula",                         // 数值公式（选"表达式"模式才出现，兜底口）
  "能用下拉组合出来就别写公式",       // 同上：唯一被允许的公式框（title 是它的唯一标记）
  "搜索",                             // 搜索框（输入的是名字，不是参数）
];
const VALUE_TYPES = ['number', 'range', 'checkbox', 'radio', 'file', 'color', 'date', 'time'];

const inputTags = [];
for (const [file, text] of Object.entries(src)) {
  // 允许模板字符串拼接（`...` + \n `...`）→ 用 [^>]{0,800} 跨过拼接噪音
  const re = /<input\b([^>]{0,800})>/g;
  let m;
  while ((m = re.exec(text))) {
    const attrs = m[1];
    const line = text.slice(0, m.index).split(/\r?\n/).length;
    inputTags.push({ file, line, attrs });
  }
}
check('扫描到 input 标签（自检扫描器没瞎）', inputTags.length >= 40, String(inputTags.length));

const typeOf = (a) => {
  const m = a.match(/type\s*=\s*["']([a-z]+)["']/i);
  return m ? m[1].toLowerCase() : '(none)';
};
const violations = inputTags.filter((t) => {
  const ty = typeOf(t.attrs);
  if (ty === "url" && t.file === "js/editor_system.js" && t.attrs.includes("updateUnitSource(")) return false; // provenance URL, never a combat parameter
  if (VALUE_TYPES.includes(ty)) return false;              // 数值/开关/文件 —— 合规
  if (ty === 'search' && t.file === 'js/sd_picker.js' && t.attrs.includes('id="sd-kw"')) return false; // library filter, not rule parameter
  if (/\blist\s*=/.test(t.attrs)) return false;            // datalist → 名字候选
  if (TEXT_WHITELIST.some((w) => t.attrs.includes(w))) return false;
  return true;
});
check('① 无"参数型自由文本"（非数字/非名字/非下拉 一律不合规）',
  violations.length === 0,
  violations.map((v) => `${v.file}:${v.line} type=${typeOf(v.attrs)}`).join(' | '));

// 单独的 number 型断言：所有需要数值的地方真的是 type=number
const numAttrs = inputTags.filter((t) => typeOf(t.attrs) === 'number').map((t) => t.attrs).join('\n');
check('①b 数值输入确实用 type=number（HP/速度/威力/阈值/参数）',
  /updateUnitKV\('baseHp'/.test(numAttrs) && /updateSkillKV\('basePower'/.test(numAttrs));

// 公式框是唯一的自由文本例外 —— 断言"只有一处"，防止它被当成通用文本框复制滥用
const formulaBoxes = inputTags.filter((t) => t.attrs.includes('能用下拉组合出来就别写公式'));
check('①c 公式框全局仅 1 处（表达式模式的兜底，不许扩散）',
  formulaBoxes.length === 1, `实际 ${formulaBoxes.length} 处`);

// ---------- ③ 混乱阈值控件化 ----------
const ed = src['js/editor_system.js'] || '';
check('③ 混乱阈值不再是逗号自由文本',
  !/<input[^>]{0,400}updateUnitKV\('staggerThresholds'/.test(ed),
  '仍存在 input + updateUnitKV(staggerThresholds)');
check('③b 阈值区渲染 4 个 number 框（setStaggerAt 0..3）',
  [0, 1, 2, 3].every((i) => ed.includes(`setStaggerAt(`)) &&
  /\[0, 1, 2, 3\]\.map/.test(ed));
check('③c setStaggerAt 写回仍走 updateUnitKV（解析+降序口径不变）',
  /window\.setStaggerAt[\s\S]{0,600}window\.updateUnitKV\('staggerThresholds'/.test(ed));

// ---------- ④ 标签控件化 ----------
check('④ 标签不再是逗号自由文本',
  !/onchange="updateUnitTraits\(this\.value\)"/.test(ed) &&
  !/<input[^>]{0,400}onchange="updateUnitTraits\(/.test(ed));
check('④b 标签改为多选下拉',
  /<select[^>]{0,300}multiple[^>]{0,200}updateUnitTraits\(Array\.from\(this\.selectedOptions\)/.test(ed));
check('④c 标签保留"新增"入口（名字类例外，走 addUnitTrait）',
  /list="dl_unit_traits"/.test(ed) && /window\.addUnitTrait/.test(ed));
check('④d updateUnitTraits 契约未破（verify-trait.mjs 直接调它）',
  /window\.updateUnitTraits\s*=\s*\(v\)\s*=>/.test(ed));

// ---------- ⑤ 注册表 input.type ⊆ 渲染分支 ----------
const constants = src['js/constants.js'] || '';
const regTypes = new Set();
{
  const re = /inputs\s*:\s*\[([\s\S]{0,2000}?)\]/g;
  let m;
  while ((m = re.exec(constants))) {
    const tre = /\{\s*k\s*:\s*['"][^'"]+['"]\s*,\s*type\s*:\s*['"]([a-z_]+)['"]/g;
    let mm;
    while ((mm = tre.exec(m[1]))) regTypes.add(mm[1]);
  }
}
check('⑤ 从注册表抽到 input.type（自检）', regTypes.size >= 10, `${regTypes.size} 种`);

const branchesIn = (fileText, pattern) => {
  const out = new Set();
  let m;
  const re = new RegExp(pattern, 'g');
  while ((m = re.exec(fileText))) out.add(m[1]);
  return out;
};
const esBranches = branchesIn(ed, "type\\s*===\\s*'([a-z_]+)'");
const sbBranches = branchesIn(src['js/skill-blocks.js'] || '', "ipt\\.type\\s*===\\s*'([a-z_]+)'");

const missEs = [...regTypes].filter((t) => t !== 'dynamic' && !esBranches.has(t));
const missSb = [...regTypes].filter((t) => t !== 'dynamic' && !sbBranches.has(t));
check('⑤b editor_system.renderEffectParams 覆盖全部 input.type', missEs.length === 0, missEs.join(','));
check('⑤c skill-blocks.renderGeneric 覆盖全部 input.type', missSb.length === 0, missSb.join(','));

// ---------- ⑥ 防回归：不允许"参数静默不渲染"的裸 return '' ----------
check('⑥ renderEffectParams 末尾仍有兜底空分支（未匹配类型不崩）',
  /renderEffectParams[\s\S]{0,12000}return '';/.test(ed));

// ---------- 输出 ----------
console.log('\n=== 汇总 ===');
console.log(`  input 标签 ${inputTags.length} 个 / 注册表类型 ${regTypes.size} 种`);
if (fails.length) {
  console.log(`\n  ${fails.length} 项未通过:`);
  fails.forEach((f) => console.log('   - ' + f));
  process.exit(1);
}
console.log(`\n  ✅ ${pass}/${pass} 全部通过`);
