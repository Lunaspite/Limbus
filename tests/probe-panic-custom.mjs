/**
 * probe-panic-custom.mjs —— 自定义恐慌类型链路复现探针
 *
 * 用户报告：「新恐慌类型 bug」+「操作反人类」。
 * 本探针在 vm 里按真实页面上下文加载 constants/core_logic/editor_system，
 * 复现三个候选缺陷，用证据确认哪一个（或哪几个）成立。
 *
 * 候选：
 *   A. 页面守卫把 loadPanicData() 一起挡掉 → 单位编辑器页里自定义恐慌类型根本没注册
 *   B. deleteCustomPanic 只删数组，不删已注册进 PANIC_TYPES / PANIC_FX 的键 → 删了还在
 *   C. updatePanicField('id') 改 ID 后旧键残留 → 下拉框出现幽灵类型
 *
 * 只读，不改任何项目文件。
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

const SRC = ['js/icons.js', 'js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js',
             'js/battle_system.js', 'js/editor_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(SRC, { filename: 'limbussim-panic-bundle.js' });

// PANIC_TYPES / PANIC_FX 是 constants.js 的顶层 const → 裸绑定可读, window.X 是 undefined
const keysOf = (name) => vm.runInThisContext(`typeof ${name} !== 'undefined' ? Object.keys(${name}) : null`);

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };

// 预置一条自定义恐慌记录（模拟用户已经建过）
const CUSTOM = { id: 'cp_test', name: '测试恐慌', lowDesc: 'L', panicDesc: 'P', low: { turnStart: [['fragile', 1, 0]] }, panic: {} };

console.log('=== A. 单位编辑器页（editor.html）是否注册自定义恐慌 ===');
{
  store.clear();
  store.set('limbus_custom_panics_v1', JSON.stringify([CUSTOM]));
  window.customPanicDatabase = [];
  globalThis.location = { pathname: '/editor.html' };
  window.initCustomPanicUI();
  const keys = keysOf('PANIC_TYPES') || [];
  const fx = keysOf('PANIC_FX') || [];
  check('editor.html 上 PANIC_TYPES 含 cp_test', keys.includes('cp_test'), '含 ' + keys.filter((k) => k.startsWith('cp_')).length + ' 个 cp_ 类型');
  check('editor.html 上 PANIC_FX 含 cp_test', fx.includes('cp_test'));
  check('editor.html 上 customPanicDatabase 已从 localStorage 读入', window.customPanicDatabase.length === 1,
    'len=' + window.customPanicDatabase.length);
}

console.log('\n=== B. 状态编辑器页（status_editor.html）是否注册 ===');
{
  store.clear();
  store.set('limbus_custom_panics_v1', JSON.stringify([CUSTOM]));
  window.customPanicDatabase = [];
  globalThis.location = { pathname: '/status_editor.html' };
  window.initCustomPanicUI();
  const keys = keysOf('PANIC_TYPES') || [];
  check('status_editor.html 上 PANIC_TYPES 含 cp_test', keys.includes('cp_test'));
}

console.log('\n=== C. 删除自定义恐慌后，已注册的键是否清理 ===');
{
  store.clear();
  window.customPanicDatabase = [];
  globalThis.location = { pathname: '/status_editor.html' };
  window.initCustomPanicUI();
  window.customPanicDatabase = [JSON.parse(JSON.stringify(CUSTOM))];
  window.savePanicData();                       // 注册
  check('注册后 PANIC_TYPES 含 cp_test', (keysOf('PANIC_TYPES') || []).includes('cp_test'));
  globalThis.editingPanicIndex = 0;             // deleteCustomPanic 依赖这个模块内变量
  vm.runInThisContext('editingPanicIndex = 0');
  window.deleteCustomPanic();
  const keys = keysOf('PANIC_TYPES') || [];
  const fx = keysOf('PANIC_FX') || [];
  check('删除后数据库已清空', window.customPanicDatabase.length === 0);
  check('删除后 PANIC_TYPES 不含 cp_test', !keys.includes('cp_test'), keys.includes('cp_test') ? '⚠ 幽灵残留' : '');
  check('删除后 PANIC_FX 不含 cp_test', !fx.includes('cp_test'), fx.includes('cp_test') ? '⚠ 幽灵残留' : '');
}

console.log('\n=== D. 修改内部 ID 后旧键是否残留 ===');
{
  store.clear();
  window.customPanicDatabase = [];
  globalThis.location = { pathname: '/status_editor.html' };
  window.initCustomPanicUI();
  window.customPanicDatabase = [JSON.parse(JSON.stringify(CUSTOM))];
  window.savePanicData();
  vm.runInThisContext('editingPanicIndex = 0');
  const before = (keysOf('PANIC_TYPES') || []).filter((k) => k.startsWith('cp_'));
  window.updatePanicField('id', 'cp_renamed');
  const after = (keysOf('PANIC_TYPES') || []).filter((k) => k.startsWith('cp_'));
  check('改 ID 后新键已注册', after.includes('cp_renamed'), 'after=[' + after.join(',') + ']');
  check('改 ID 后旧键已清理', !after.includes('cp_test'), 'before=[' + before.join(',') + '] 幽灵=' + after.filter((k) => k === 'cp_test').join(','));
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} 通过`);
