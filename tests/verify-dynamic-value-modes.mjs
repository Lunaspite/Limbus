/**
 * verify-dynamic-value-modes.mjs —— 结构化数值模式（含「基础值 + 每级增量」）
 * ------------------------------------------------------------------
 * 背景（用户 2026-10-22）："10 + max(0, target.level - self.level) * 10" 这类效果，
 * 编辑器里本该用「数字 + 下拉」配出来，却只能写表达式，操作者很难受。
 *
 * 本验证器锁死四件事：
 *   ① stat_diff 支持 level_diff / level_gap（反向等级差取 max(0, ...)）
 *   ② 所有换算模式支持 value_offset（基础值），旧数据不带该字段时行为完全不变
 *   ③ offense / defense 真正参与计算（此前下拉能选、求值恒 0）
 *   ④ 上限 clamp 依然生效，且是"含基础值之后"再夹
 */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0; const fails = [];
const check = (name, cond, detail) => { if (cond) { pass++; console.log('  PASS  ' + name); } else { fails.push(name + (detail ? ' → ' + detail : '')); console.log('  FAIL  ' + name + (detail ? ' → ' + detail : '')); } };

const el = () => ({ style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [], children: [] });
const sb = {};
sb.window = sb; sb.globalThis = sb;
sb.console = { log() {}, warn() {}, error() {} };
sb.document = { readyState: 'complete', getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, addEventListener() {}, body: el(), head: el() };
sb.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
sb.navigator = { userAgent: 'node' };
sb.setTimeout = (f) => { try { f(); } catch (e) {} return 0; };
vm.createContext(sb);
for (const f of ['js/constants.js', 'js/core_logic.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sb, { filename: f });
}

// 状态读取的最小实现（core_logic 的 potOf/cntOf 走 window 上的这两个函数）
sb.getStatusPotency = (u, sid) => (u && u._st && u._st[sid] && u._st[sid].potency) || 0;
sb.getStatusVal = (u, sid) => (u && u._st && u._st[sid] && u._st[sid].count) || 0;

const calc = (params, unit, target, ctx) => sb.calculateDynamicValue('value', params, unit, target, ctx || {});
const U = (lv, off, def) => ({ level: lv, offenseLevel: off, defenseLevel: def, currentHp: 100, hp: 100, currentSp: 0, currentSpeed: 5, _st: {} });
const T = (lv, off, def) => U(lv, off, def);

console.log('\n=== ① 等级差（目标-自身，反向）===');
{
  const unit = U(40), target = T(45);
  const v = calc({ value_mode: 'stat_diff', value_stat: 'level_gap', value_offset: 10, value_per_stack: 1, value_multiplier: 10 }, unit, target);
  check('level_gap: 10 + max(0,45-40)×10 = 60', v === 60, 'got ' + v);
  const v2 = calc({ value_mode: 'stat_diff', value_stat: 'level_gap', value_offset: 10, value_per_stack: 1, value_multiplier: 10 }, U(50), T(45));
  check('level_gap: 目标更低时只留基础值 10', v2 === 10, 'got ' + v2);
  const v3 = calc({ value_mode: 'stat_diff', value_stat: 'level_diff', value_offset: 10, value_per_stack: 1, value_multiplier: 10 }, U(45), T(40));
  check('level_diff（自身-目标）: 10 + 5×10 = 60', v3 === 60, 'got ' + v3);
  const v4 = calc({ value_mode: 'stat_diff', value_stat: 'level', value_offset: 0, value_per_stack: 1, value_multiplier: 1 }, U(45), T(40));
  check('stat_diff 用 level 时 = 自身等级-目标等级 = 5', v4 === 5, 'got ' + v4);
}

console.log('\n=== ② 旧数据行为不变（无 offset）===');
{
  const unit = U(40); unit._st.fragile = { potency: 7, count: 3 };
  const v = calc({ value_mode: 'status_potency', value_target: 'self', value_status_id: 'fragile', value_per_stack: 1, value_multiplier: 1 }, unit, T(40));
  check('status_potency 无 offset → 7', v === 7, 'got ' + v);
  const v2 = calc({ value_mode: 'stat_diff', value_stat: 'speed_diff', value_per_stack: 2, value_multiplier: 1, value_max_limit: 2 }, { ...U(40), currentSpeed: 9 }, { ...T(40), currentSpeed: 5 });
  check('speed_diff 无 offset：floor(4/2)×1=2，上限2', v2 === 2, 'got ' + v2);
}

console.log('\n=== ③ 攻防等级不再恒 0 ===');
{
  const v = calc({ value_mode: 'stat_diff', value_stat: 'offense', value_offset: 0, value_per_stack: 1, value_multiplier: 1 }, U(40, 55, 30), T(40, 40, 30));
  check('攻击等级差 55-40 = 15', v === 15, 'got ' + v);
  const v2 = calc({ value_mode: 'stat_diff', value_stat: 'defense', value_offset: 0, value_per_stack: 1, value_multiplier: 1 }, U(40, 50, 44), T(40, 50, 30));
  check('防御等级差 44-30 = 14', v2 === 14, 'got ' + v2);
}

console.log('\n=== ④ 上限夹在「基础值之后」===');
{
  const v = calc({ value_mode: 'stat_diff', value_stat: 'level_gap', value_offset: 10, value_per_stack: 1, value_multiplier: 10, value_max_limit: 30 }, U(40), T(45));
  check('基础10 + 5×10 = 60，上限30 → 30', v === 30, 'got ' + v);
  const v2 = calc({ value_mode: 'status_count', value_target: 'self', value_status_id: 'charge', value_offset: 5, value_per_stack: 2, value_multiplier: 1, value_max_limit: 9 }, (() => { const u = U(40); u._st.charge = { potency: 0, count: 40 }; return u; })(), T(40));
  check('基础5 + floor(40/2)×1 = 25，上限9 → 9', v2 === 9, 'got ' + v2);
}

console.log('\n=== ⑤ 模式表完整性 ===');
{
  // constants.js 用顶层 const 声明，不会挂到 sandbox 对象上，必须在 context 里求值
  const VM = vm.runInContext('typeof VALUE_MODES !== "undefined" ? VALUE_MODES : {}', sb);
  const so = vm.runInContext('typeof STAT_OPTIONS !== "undefined" ? STAT_OPTIONS : {}', sb);
  const scaleModes = ['stat_diff', 'status_potency', 'status_count', 'status_sum', 'status_count_sum', 'status_diff', 'status_count_diff', 'consumed_amount', 'consumed_total', 'remaining_coins', 'coin_index', 'skill_coins', 'skill_consumed'];
  const missing = scaleModes.filter((m) => !VM[m] || !(VM[m].params || []).includes('offset'));
  check('13 个换算模式都暴露了 offset', missing.length === 0, missing.join(','));
  check('属性下拉含 level / level_diff / level_gap', !!(so.level && so.level_diff && so.level_gap));
}

console.log('\n=== ⑥ 拼点次数（从第2次起）与旧表达式逐值等价 ===');
{
  const params = { value_mode: 'clash_count', value_offset: 10, value_per_stack: 1, value_multiplier: 2 };
  const cases = [1, 2, 3, 5];
  const bad = cases.filter((n) => calc(params, U(40), T(40), { clash_count: n }) !== (10 + (n - 1) * 2));
  check('10 + (n-1)×2：n=1/2/3/5', bad.length === 0, '不一致 n=' + bad.join(','));
  const rosa = { value_mode: 'clash_count', value_offset: 5, value_per_stack: 1, value_multiplier: 0.5 };
  const bad2 = [1, 2, 3, 4].filter((n) => calc(rosa, U(40), T(40), { clash_count: n }) !== (5 + (n - 1) * 0.5));
  check('5 + (n-1)×0.5：n=1..4', bad2.length === 0, '不一致 n=' + bad2.join(','));
  check('无 clash_count 上下文时退回基础值', calc(params, U(40), T(40), {}) === 10);
}

console.log('\n' + (fails.length ? '❌ ' + pass + '/' + (pass + fails.length) + ' 通过' : '✅ ' + pass + '/' + pass + ' 全绿'));
process.exit(fails.length ? 1 : 0);
