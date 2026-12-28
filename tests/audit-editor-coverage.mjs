/**
 * 编辑器表达力审计：
 *   ① 引擎 executeAction 支持的 action 是否都在 EFFECTS（编辑器动作下拉框的数据源）里
 *   ② 引擎 checkCondition 支持的 condition type 是否都在编辑器条件下拉框里
 *   ③ 参数输入框里是否还存在"非数字却用自由文本输入"的项（要求除数字外一律下拉框）
 * 运行: node tests\audit-editor-coverage.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'',
  classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){},
  setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null,
  querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[],
  createElement: el, addEventListener(){}, body: el(), head: el() };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent:'node' }, configurable:true });
globalThis.alert = () => {};
globalThis.confirm = () => false;
vm.runInThisContext(fs.readFileSync('js/constants.js','utf8'));

// ---- 从源码里抽取 switch 分支 ----
const core = fs.readFileSync('js/core_logic.js', 'utf8');
const sliceAfter = (marker) => {
  const i = core.indexOf(marker);
  if (i < 0) return '';
  const j = core.indexOf('\nwindow.', i + marker.length);
  return core.slice(i, j < 0 ? core.length : j);
};
const casesOf = (chunk) => {
  const out = new Set();
  for (const m of chunk.matchAll(/case\s+'([A-Za-z0-9_]+)'\s*:/g)) out.add(m[1]);
  return out;
};

const engineActions = casesOf(sliceAfter('window.executeAction = function'));
const engineConds   = casesOf(sliceAfter('window.checkCondition = function'));

const editorActions = new Set(Object.keys(EFFECTS || {}));

// 条件下拉框是硬编码在 renderConditionBuilder 里的, 直接从源码抽取 <option value="...">
const editorSrc = fs.readFileSync('js/editor_system.js', 'utf8');
const condBuilder = (() => {
  const i = editorSrc.indexOf('function renderConditionBuilder');
  const j = editorSrc.indexOf('\nwindow.', i);
  return editorSrc.slice(i, j < 0 ? editorSrc.length : j);
})();
const editorConds = new Set();
for (const m of condBuilder.matchAll(/<option value="([a-z_]+)"/g)) editorConds.add(m[1]);
editorConds.add('none');

const diff = (a, b) => [...a].filter((x) => !b.has(x)).sort();

console.log(`引擎 action 数: ${engineActions.size}   编辑器 EFFECTS 数: ${editorActions.size}`);
const missA = diff(engineActions, editorActions);
console.log(`\n=== ① 引擎有、编辑器下拉框没有的 action (${missA.length}) ===`);
missA.forEach((x) => console.log('  ✗ ' + x));
const extraA = diff(editorActions, engineActions);
if (extraA.length) { console.log(`\n(编辑器有、引擎无对应 case, 可能是别名或引擎在别处处理)`); extraA.forEach((x) => console.log('  ? ' + x)); }

const engineCondsClean = new Set([...engineConds].filter((c) => c !== 'none'));
// ★ 2026-10-15 (任务#6): `formula` 是**引擎内部/高级**条件 (自由表达式), 用户面已被
//   `level_compare`(下拉) 取代 —— 用户明确移除过它的自由文本框("逻辑文字只用下拉; 只有数字是输入框")。
//   故不计入"编辑器应暴露"清单, 但显式登记在此, 以免将来被当成遗漏。
const ENGINE_ONLY_CONDS = new Set(['formula']);
console.log(`\n引擎 condition 数: ${engineCondsClean.size}   编辑器条件下拉项数: ${editorConds.size}`);
const missC = diff(engineCondsClean, editorConds).filter((c) => !ENGINE_ONLY_CONDS.has(c));
console.log(`\n=== ② 引擎有、编辑器条件下拉框没有的 condition (${missC.length}) ===`);
missC.forEach((x) => console.log('  ✗ ' + x));
if (ENGINE_ONLY_CONDS.size) console.log(`  (引擎内部/高级, 有意不暴露: ${[...ENGINE_ONLY_CONDS].join(', ')})`);

// ---- ②b 积木编辑器 (js/skill-blocks.js, 任务#12 的新编辑器) 的条件覆盖 ----
//   ★ 2026-10-15: 此前本审计**只看 editor_system.js** —— 新积木编辑器完全没被审计过。
//   它的条件下拉来自 `const COND_TYPES = [...]`, 直接切出该数组再抽 id。
const sbSrc = fs.readFileSync('js/skill-blocks.js', 'utf8');
const sbConds = (() => {
  const i = sbSrc.indexOf('const COND_TYPES = [');
  if (i < 0) return new Set();
  const j = sbSrc.indexOf('];', i);
  return new Set([...sbSrc.slice(i, j).matchAll(/id:\s*'([a-z_]+)'/g)].map((m) => m[1]));
})();
console.log(`\n=== ②b 积木编辑器 COND_TYPES 项数: ${sbConds.size} ===`);
const missSB = diff(engineCondsClean, sbConds).filter((c) => !ENGINE_ONLY_CONDS.has(c));
console.log(`=== ②b 积木编辑器缺的 condition (${missSB.length}) ===`);
missSB.forEach((x) => console.log('  ✗ ' + x));
const extraSB = [...sbConds].filter((c) => !engineCondsClean.has(c) && !ENGINE_ONLY_CONDS.has(c) && !['none', 'all', 'any'].includes(c));
if (extraSB.length) console.log(`  (积木编辑器有、引擎无对应 case: ${extraSB.join(', ')})`);

// ---- ③ 非数字却用自由文本输入的项 (要求除数字外一律下拉框) ----
console.log('\n=== ③ 条件构建器里的自由文本输入 (应改为下拉框) ===');
const textInputs = [...condBuilder.matchAll(/<input(?![^>]*type="number")[^>]*>/g)].map((m) => m[0].slice(0, 110));
if (textInputs.length === 0) console.log('  (无)');
textInputs.forEach((x) => console.log('  · ' + x));

// ---- ④ EFFECTS 里仍是纯文本 (type:"text") 的输入项 —— 违反"除数字外一律下拉框" ----
console.log('\n=== ④ EFFECTS 里仍为纯文本输入的项 (应为下拉框) ===');
const textParams = [];
for (const [aid, def] of Object.entries(EFFECTS || {})) {
  for (const inp of (def.inputs || [])) {
    if (inp.type === 'text') textParams.push(`${aid}.${inp.k}`);
  }
}
console.log(textParams.length ? '  违规: ' + textParams.join(', ') : '  (无 — 全部为下拉或数字)');

// ---- ⑤ 渲染器是否覆盖 EFFECTS 里出现的所有 type (漏掉会静默 return '', 参数不可见) ----
console.log('\n=== ⑤ renderEffectParams 未覆盖的 input type ===');
const rp = (() => {
  const i = editorSrc.indexOf('function renderEffectParams');
  const j = editorSrc.indexOf('\nfunction ', i);
  return editorSrc.slice(i, j < 0 ? editorSrc.length : j);
})();
const handled = new Set(['dynamic', 'number']);
for (const m of rp.matchAll(/type === '([a-z_]+)'/g)) handled.add(m[1]);
const allTypes = new Set();
for (const def of Object.values(EFFECTS || {})) for (const inp of (def.inputs || [])) allTypes.add(inp.type);
const unhandled = [...allTypes].filter((t) => !handled.has(t)).sort();
console.log(unhandled.length ? '  未覆盖: ' + unhandled.join(', ') : '  (全部覆盖)');

// ---- ⑤b 积木编辑器 renderSlot 未覆盖的 input type ----
const sbHandled = new Set(['dynamic', 'number']);
for (const m of sbSrc.matchAll(/ipt\.type === '([a-z_]+)'/g)) sbHandled.add(m[1]);
const sbUnhandled = [...allTypes].filter((t) => !sbHandled.has(t)).sort();
console.log(`\n=== ⑤b 积木编辑器 renderSlot 未覆盖的 input type (${sbUnhandled.length}) ===`);
console.log(sbUnhandled.length ? '  未覆盖: ' + sbUnhandled.join(', ') : '  (全部覆盖)');

const fail = missA.length + missC.length + missSB.length + textInputs.length + textParams.length + unhandled.length + sbUnhandled.length;
console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${fail} 项问题)`);
process.exitCode = fail === 0 ? 0 : 1;

console.log(`VALUE_MODES 键: ${Object.keys(VALUE_MODES || {}).join(', ')}`);
