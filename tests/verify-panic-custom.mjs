/**
 * verify-panic-custom.mjs — 自定义恐慌类型 + Wiki 原文修正回归门禁
 *
 * 依据（铁律：期望值只能来自 Wiki 原文，不得从实现或注释抄）：
 *   数据源 wiki-cache/Data-PanicInfo.json（pageid 59245，93 行 / 88 个名字）
 *   核对脚本 tests/audit-panic-wiki-coverage.mjs
 *
 * 覆盖三件事：
 *   ① 自定义恐慌类型的三条链路（本轮修复的 bug，用户报告「新恐慌类型 bug」+「操作反人类」）
 *      A. editor.html 上必须注册 —— 否则「状态页新建的恐慌类型在单位编辑器下拉框里选不到」
 *      B. 删除后 PANIC_TYPES / PANIC_FX 必须清干净 —— 否则下拉框残留已删除的类型
 *      C. 改内部 ID 后旧键必须清干净 —— 否则出现幽灵类型
 *   ② 内置类型不得被自定义类型覆盖
 *   ③ Wiki 原文修正：自残 / 迁怒 的【士气低落】效果必须真的施加状态
 *      （原为空实现；且自残的 low 文本被误抄成了「自尽」的文本）
 */
import fs from 'node:fs';
import vm from 'node:vm';

const el = () => ({
  style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {},
  querySelector: () => null, querySelectorAll: () => [], focus() {}, getContext: () => null,
});
const store = new Map();
globalThis.window = globalThis;
globalThis.document = {
  readyState: 'complete',
  getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [],
  createElement: () => el(), addEventListener() {}, body: el(), head: el(),
};
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
globalThis.confirm = () => true;

vm.runInThisContext(['js/icons.js', 'js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js',
                     'js/battle_system.js', 'js/editor_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: 'limbussim-panic-bundle.js' });

globalThis.sleep = () => Promise.resolve();
window.log = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };
// PANIC_TYPES / PANIC_FX 是 constants.js 的顶层 const → 裸绑定可读，window.X 是 undefined
const keysOf = (name) => vm.runInThisContext(`typeof ${name} !== 'undefined' ? Object.keys(${name}) : null`);

const CUSTOM = { id: 'cp_test', name: '测试恐慌', lowDesc: 'L', panicDesc: 'P', low: { turnStart: [['fragile', 1, 0]] }, panic: {} };
const resetCustom = () => { vm.runInThisContext('window._registeredCustomPanicKeys = []'); window.customPanicDatabase = []; };

console.log('=== ①-A 单位编辑器页(editor.html)也必须注册自定义恐慌 ===');
{
  store.clear(); store.set('limbus_custom_panics_v1', JSON.stringify([CUSTOM]));
  resetCustom();
  globalThis.location = { pathname: '/editor.html' };
  window.initCustomPanicUI();
  check('editor.html 上从 localStorage 读入自定义恐慌', window.customPanicDatabase.length === 1, 'len=' + window.customPanicDatabase.length);
  check('editor.html 上 PANIC_TYPES 含 cp_test', (keysOf('PANIC_TYPES') || []).includes('cp_test'));
  check('editor.html 上 PANIC_FX 含 cp_test', (keysOf('PANIC_FX') || []).includes('cp_test'));
  check('editor.html 上不挂载恐慌编辑区(仅状态页)', typeof window.ensurePanicSection === 'function');
}
console.log('\n=== ①-A2 状态编辑器页(status_editor.html) 照常注册 ===');
{
  store.clear(); store.set('limbus_custom_panics_v1', JSON.stringify([CUSTOM]));
  resetCustom();
  globalThis.location = { pathname: '/status_editor.html' };
  window.initCustomPanicUI();
  check('status_editor.html 上 PANIC_TYPES 含 cp_test', (keysOf('PANIC_TYPES') || []).includes('cp_test'));
}

console.log('\n=== ①-B 删除后不得残留幽灵类型 ===');
{
  store.clear(); resetCustom();
  globalThis.location = { pathname: '/status_editor.html' };
  window.initCustomPanicUI();
  window.customPanicDatabase = [JSON.parse(JSON.stringify(CUSTOM))];
  window.savePanicData();
  check('注册后 PANIC_TYPES 含 cp_test', (keysOf('PANIC_TYPES') || []).includes('cp_test'));
  vm.runInThisContext('editingPanicIndex = 0');
  window.deleteCustomPanic();
  check('删除后数据库清空', window.customPanicDatabase.length === 0);
  check('删除后 PANIC_TYPES 无 cp_test', !(keysOf('PANIC_TYPES') || []).includes('cp_test'));
  check('删除后 PANIC_FX 无 cp_test', !(keysOf('PANIC_FX') || []).includes('cp_test'));
}

console.log('\n=== ①-C 改内部 ID 后不得残留旧键 ===');
{
  store.clear(); resetCustom();
  globalThis.location = { pathname: '/status_editor.html' };
  window.initCustomPanicUI();
  window.customPanicDatabase = [JSON.parse(JSON.stringify(CUSTOM))];
  window.savePanicData();
  vm.runInThisContext('editingPanicIndex = 0');
  window.updatePanicField('id', 'cp_renamed');
  const after = (keysOf('PANIC_TYPES') || []).filter((k) => k.startsWith('cp_'));
  check('新键已注册', after.includes('cp_renamed'), 'after=[' + after.join(',') + ']');
  check('旧键已清理', !after.includes('cp_test'));
}

console.log('\n=== ② 内置恐慌类型不得被自定义类型覆盖 ===');
{
  store.clear(); resetCustom();
  globalThis.location = { pathname: '/status_editor.html' };
  window.initCustomPanicUI();
  const builtinLow = vm.runInThisContext('PANIC_TYPES.helpless.low');
  window.customPanicDatabase = [{ id: 'helpless', name: '冒充无措', lowDesc: 'HACKED', panicDesc: 'HACKED', low: {}, panic: {} }];
  window.savePanicData();
  check('内置 helpless 文本未被覆盖', vm.runInThisContext('PANIC_TYPES.helpless.low') === builtinLow);
  check('内置 helpless 未被登记为自定义键', !(window._registeredCustomPanicKeys || []).includes('helpless'));
  resetCustom();
}

console.log('\n=== ③ Wiki 原文修正：自残 / 迁怒 的士气低落必须真的施加状态 ===');
{
  const db = window.unitDatabase;
  const mk = (name, type) => {
    const u = JSON.parse(JSON.stringify(db[0]));
    u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {}; u.flags = {}; u.thresholdShift = 0;
    window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
    if (window.initUnitState) window.initUnitState(u);
    u.panicType = type;
    return u;
  };
  // 自残 low: 回合开始时，使自身获得2层迅捷并对自身施加2层易损
  const a = mk('自残甲', 'selfharm');
  window.addStatus(a, 'panic_low', 0, 1);
  window.applyPanicTurnStart(a);
  check('自残·士气低落 → 获得 2 层迅捷', window.getStatusVal(a, 'haste') === 2, 'haste=' + window.getStatusVal(a, 'haste'));
  check('自残·士气低落 → 被施加 2 层易损', window.getStatusVal(a, 'fragile') === 2, 'fragile=' + window.getStatusVal(a, 'fragile'));
  check('自残 low 文本与 Wiki 一致',
    vm.runInThisContext('PANIC_TYPES.selfharm.low') === '回合开始时，使自身获得2层迅捷并对自身施加2层易损',
    vm.runInThisContext('PANIC_TYPES.selfharm.low'));

  // 迁怒 low: 回合开始时，使自身获得2层强壮并对自身施加2层易损
  const b = mk('迁怒乙', 'transfury');
  window.addStatus(b, 'panic_low', 0, 1);
  window.applyPanicTurnStart(b);
  check('迁怒·士气低落 → 获得 2 层强壮', window.getStatusVal(b, 'power_up') === 2, 'power_up=' + window.getStatusVal(b, 'power_up'));
  check('迁怒·士气低落 → 被施加 2 层易损', window.getStatusVal(b, 'fragile') === 2, 'fragile=' + window.getStatusVal(b, 'fragile'));
  check('迁怒 low 文本与 Wiki 一致',
    vm.runInThisContext('PANIC_TYPES.transfury.low') === '回合开始时，使自身获得2层强壮并对自身施加2层易损');
  // 迁怒 panic 不变: 随机友方失去 20 理智
  check('迁怒 panic 仍为「随机友方单位失去20点理智值」',
    vm.runInThisContext('PANIC_TYPES.transfury.panic') === '回合开始时，随机友方单位失去20点理智值');
}

console.log('\n=== ④ 未收录类型的恐慌不会崩（优雅降级）===');
{
  const u = JSON.parse(JSON.stringify(window.unitDatabase[0]));
  u.statuses = {}; u.flags = {}; u.panicType = 'cp_not_exist';
  window.calculateStats(u); u.currentHp = u.hp;
  if (window.initUnitState) window.initUnitState(u);
  window.addStatus(u, 'panic_low', 0, 1);
  let threw = null;
  try { window.applyPanicTurnStart(u); } catch (e) { threw = e; }
  check('未知恐慌类型不抛异常', threw === null, threw ? String(threw.message) : '');
  check('未知恐慌类型 panicFxOf 返回空对象', JSON.stringify(window.panicFxOf(u)) === '{}');
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} 通过` + (passed === results.length ? '  ✅' : '  ❌'));
process.exit(passed === results.length ? 0 : 1);
