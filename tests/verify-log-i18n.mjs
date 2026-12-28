/**
 * verify-log-i18n.mjs —— 战斗日志/UI 英文与占位符哨兵 (2026-09-28)
 *
 * 目标：**玩家可见的战斗文本里不允许出现英文 id / wiki 编号占位符 / undefined**。
 * 三层防护：
 *   A. 静态: 源码 log() 调用里不得再出现硬编码英文标签 ([Tremor-*] / [Cover] / [Retal] / Error:)
 *   B. 单元: prettifyLog 兜底必须能清掉 占位符 {N} / 英文标签 / 裸露英文 id
 *   C. 运行: statusName/sinName 对未注册 id 不返回英文
 * 运行: node tests\verify-log-i18n.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

// ---------- A. 静态扫描 ----------
console.log('=== A. 静态: 源码不得再含硬编码英文标签 ===');
const BS = fs.readFileSync('js/battle_system.js', 'utf8');
const CL = fs.readFileSync('js/core_logic.js', 'utf8');
const badPatterns = [
  [/\[Tremor(-[A-Za-z]+)?\]/, '源码残留 [Tremor-*] 英文标签'],
  [/\[Cover\]/, '源码残留 [Cover] 英文标签'],
  [/\[Retal\]/, '源码残留 [Retal] 英文标签'],
  [/`Error: \$\{err/, '源码残留 "Error:" 英文前缀'],
  [/console\.log\(`\[\$\{rt\.name\}\]/, '源码仍用 rt.name 拼日志 (可能 undefined)'],
];
badPatterns.forEach(([re, label]) => {
  const hit = re.test(BS) || re.test(CL);
  check(label, !hit);
});
// log() 调用里不得直接拼 ammoType 原文 (必须经 statusName)
const ammoRaw = /log\(`[^`]*\$\{ammoType\}[^`]*`/.test(BS);
check('弹药日志不再直接拼 ammoType 原文', !ammoRaw);

// ---------- B. 单元: prettifyLog 兜底 ----------
console.log('\n=== B. 单元: prettifyLog 兜底 ===');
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
const src = ['js/constants.js', 'js/core_logic.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-i18n-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = () => {}; window.icon = () => '';
window.loadData();

check('prettifyLog 可达', typeof prettifyLog === 'function');
const cases = [
  ['[Tremor-Reverb] 5怠惰伤害', '[Tremor-Reverb]', '震颤-回响'],
  ['[Tremor] 混乱阈值前移 3', '[Tremor]', '震颤'],
  ['[Cover] 甲 [援护防御] 替 乙 拦截!', '[Cover]', '援护拦截'],
  ['[Retal] 甲 触发[不可摧毁]反击!', '[Retal]', '反击'],
  ['甲 受到 {0} 点伤害', '{0}', null],
  ['乙 获得 [undefined] 层数', 'undefined', null],
];
cases.forEach(([input, forbid, expect]) => {
  const out = String(prettifyLog(input));
  const okForbid = out.indexOf(forbid) === -1;
  const okExpect = expect === null ? true : out.indexOf(expect) !== -1;
  check(`prettifyLog("${input}") 不含「${forbid}」${expect ? ` 且含「${expect}」` : ''}`,
        okForbid && okExpect, '→ ' + out.replace(/<[^>]+>/g, ''));
});

// ---------- C. 运行: statusName / sinName ----------
console.log('\n=== C. statusName / sinName 不泄漏英文 ===');
check('statusName 未注册 id → 未知状态', window.statusName('no_such_status_xyz') === '未知状态');
check('statusName 已注册 id → 中文名', window.statusName('deep_tear') === '深泪', window.statusName('deep_tear'));
check('statusName 空值 → 空串', window.statusName('') === '' && window.statusName(null) === '');
check('sinName 罪孽 → 中文', window.sinName('gluttony') === '暴食', window.sinName('gluttony'));
check('sinName 未注册 → 原样 (仅罪孽枚举, 非玩家文本)', window.sinName('xyz') === 'xyz');

// ---------- D. 内部状态标记 ----------
console.log('\n=== D. 内部结算状态标记 ===');
const internals = ['knight_oath', 'tear_release'];
internals.forEach((id) => {
  const rt = window.getStatusRuntime(id);
  check(`${id} 标记 internal`, !!(rt && rt.internal));
});
['deep_tear', 'tear_blade'].forEach((id) => {
  const rt = window.getStatusRuntime(id);
  check(`${id} 是玩家可见资源 (未标 internal)`, !!(rt && !rt.internal));
});

console.log(`\n${results.every(Boolean) ? '✅ ALL CHECKS PASSED' : '❌ FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exit(results.every(Boolean) ? 0 : 1);
