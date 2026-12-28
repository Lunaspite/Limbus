// ============================================================================
// verify-effects-noop.mjs —— 空壳/死条件哨兵（目标③：清掉无实际意义的空壳）
//
// 扫描合并数据库 (window.loadData) 中所有单位技能/被动/状态的效果条目，命中即 FAIL：
//   N1 数值类动作(mod_*/set_*)的 params 里没有任何非零数值，且所有 *_mode 均为 'fixed'
//      → 该效果恒为 0，是"写了但永不生效"的空壳（典型: {value_base:0, value_mode:'fixed'}）
//   N2 params 缺失或为空对象 {}
//   N3 缺 status_id 的状态条件（status_count / status_potency）→ 死条件（N10 类）
//   N4 条件写了 op 却没有 value
// 例外：apply_status/gain_status 的 potency_base:0 合法（只施加层数），故 N1 只覆盖
//      以"改变数值"为目的的动作前缀，不覆盖 apply_status/gain_status/consume_status。
// ============================================================================
import fs from 'node:fs'; import vm from 'node:vm';
import { fileURLToPath } from 'node:url'; import path from 'node:path';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const el = () => ({ style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [], focus() {}, getContext: () => null });
globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, addEventListener() {}, body: el(), head: el() };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
vm.runInThisContext(['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n'), { filename: 'engine-bundle.js' });
window.log = () => {};
window.loadData();

const NUM_ACTIONS = /^(mod_|set_)/;
// 合法"无参动作"：这些动作的语义不依赖 params（置硬币不可摧毁/清除混乱等），空 params 不算空壳
const NO_PARAM_ACTIONS = new Set(['make_all_coins_indestructible', 'make_all_coins_severed', 'clear_stagger',
  'clear_chaos', 'clear_status', 'remove_all_status', 'reset_stagger', 'purge_debuff']);
const VALUE_KEYS = ['value_base', 'potency_base', 'count_base', 'value_per_stack', 'value_max_limit', 'value_multiplier', 'chance'];
const MODE_KEYS = ['value_mode', 'potency_mode', 'count_mode'];
const NONFIXED = new Set(['expression', 'stat_diff', 'status_potency', 'status_count', 'consumed_amount', 'multiplied', 'formula']);

const findings = [];
const checkConds = (c, where) => {
  if (!c || typeof c !== 'object') return;
  const list = c.type === 'all' || c.type === 'any' ? (c.conds || []) : [c];
  list.forEach((x) => {
    if (!x || typeof x !== 'object') return;
    if ((x.type === 'status_count' || x.type === 'status_potency') && !x.status_id) {
      findings.push(`N3 死条件(缺 status_id) ${where} cond=${JSON.stringify(x)}`);
    }
    if (x.op && x.value === undefined) findings.push(`N4 条件有 op 无 value ${where} cond=${JSON.stringify(x)}`);
  });
  if (Array.isArray(c.conds)) c.conds.forEach((x) => checkConds(x, where));
};
const checkEffect = (e, where) => {
  if (!e || typeof e !== 'object') { findings.push(`N2 非法效果对象 ${where}`); return; }
  const p = e.params;
  if ((!p || typeof p !== 'object' || Object.keys(p).length === 0) && !NO_PARAM_ACTIONS.has(String(e.action || ''))) findings.push(`N2 空 params ${where} ${e.trigger || '?'}/${e.action || '?'}`);
  else if (NUM_ACTIONS.test(String(e.action || ''))) {
    const anyNonZero = VALUE_KEYS.some((k) => p[k] !== undefined && Number(p[k]) !== 0 && !Number.isNaN(Number(p[k])));
    const modes = MODE_KEYS.map((k) => p[k]).filter(Boolean);
    const hasDynamic = modes.some((m) => NONFIXED.has(m)) || !!p.value_formula || !!p.value_source_a;
    if (!anyNonZero && !hasDynamic) findings.push(`N1 恒 0 空壳 ${where} ${e.trigger}/${e.action} params=${JSON.stringify(p)}`);
  }
  checkConds(e.condition, `${where} ${e.trigger || '?'}/${e.action || '?'}`);
};

const scan = (list, kind, owner) => (list || []).forEach((item, i) => {
  (item.effects || []).forEach((e, j) => checkEffect(e, `[${owner}] ${kind}${i + 1} "${item.name}" eff${j + 1}`));
  (item.coins || []).forEach((c, ci) => (c.effects || []).forEach((e, j) => checkEffect(e, `[${owner}] ${kind}${i + 1} "${item.name}" 硬币${ci + 1} eff${j + 1}`)));
});

const units = window.unitDatabase || [];
units.forEach((u) => { scan(u.skills, '技能', u.name); scan(u.passives, '被动', u.name); scan(u.statusEffects || [], '状态', u.name); });
const sts = window.statusDatabase || window.allStatuses || [];
(sts.forEach ? sts : []).forEach((s) => (s.events || []).forEach((e, j) => checkEffect(e, `[状态库] "${s.name || s.id}" ev${j + 1}`)));

console.log(`扫描单位 ${units.length} 个 · 状态 ${(sts.forEach ? sts.length : 0)} 条`);
if (!findings.length) { console.log('✅ 空壳/死条件 0 命中'); process.exit(0); }
console.log(`❌ 命中 ${findings.length} 处：`);
findings.forEach((f) => console.log('   ' + f));
process.exit(1);
