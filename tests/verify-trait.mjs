/**
 * ① 单位标签（traits）支撑「只对某类单位生效」的端到端验证。
 * 覆盖：checkCondition 的 trait 条件 / triggerEvents 事件门控 / set_unit_trait 效果写入
 *      / 编辑器「标签」字段的解析。
 * 运行: node tests\verify-trait.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const captured = new Map();
const makeEl = (id) => {
  const el = {
    id, style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', checked: false,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {},
    insertAdjacentHTML() {}, insertBefore() {}, querySelector: () => null,
    querySelectorAll: () => [], focus() {}, scrollIntoView() {}, getContext: () => null,
  };
  Object.defineProperty(el, 'innerHTML', {
    get() { return captured.get(id) || ''; },
    set(v) { captured.set(id, String(v)); },
  });
  return el;
};
globalThis.window = globalThis;
globalThis.document = {
  readyState: 'complete',
  // ★ 2026-10-22：列表页 / 人物编辑页分页后，本验证器断言的是编辑页里的「标签」字段 →
  //   模拟编辑页环境（无 #unit-list-container），否则 startEditUnit 会走 location 跳转分支。
  getElementById: (id) => (id === 'unit-list-container' ? null
    : (captured.has('__el_' + id) ? captured.get('__el_' + id)
      : (() => { const e = makeEl(id); captured.set('__el_' + id, e); return e; })())),
  querySelector: () => makeEl('qs'), querySelectorAll: () => [],
  createElement: (t) => makeEl('created_' + t), addEventListener() {}, body: makeEl('body'), head: makeEl('head'),
};
globalThis.location = { search: '', href: '' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
globalThis.confirm = () => false;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
globalThis.fetch = async () => { throw new Error('no network in test'); };

const src = ['js/icons.js', 'js/constants.js', 'js/core_logic.js', 'js/units_honglu.js',
             'js/units_yukari.js', 'js/battle_system.js', 'js/editor_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-trait-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

const mkUnit = (name, traits) => {
  const u = { name, type: 'HUMAN', level: 60, baseHp: 80, hpGrowth: 2.5, currentHp: 300,
              currentSp: 0, speedMin: 3, speedMax: 7, statuses: {}, skills: [], passives: [],
              traits: traits || [] };
  window.calculateStats(u);
  u.currentHp = u.hp;
  return u;
};
const honglu   = mkUnit('带「鸿璐」标签', ['鸿璐']);
const stranger = mkUnit('无标签单位', []);
window.allyTeam = [mkUnit('我方')];
window.enemyTeam = [honglu, stranger];

console.log('=== ② checkCondition 的 trait 条件 ===');
const C = (cond, self, target) => window.checkCondition(cond, 0, 0, self, target, {});
const onlyHonglu = { type: 'trait', target: 'target', trait: '鸿璐', op: '==', value: 1 };
check('target 带标签 → 条件成立',  C(onlyHonglu, stranger, honglu) === true);
check('target 无标签 → 条件不成立', C(onlyHonglu, stranger, stranger) === false);
const notHonglu = { type: 'trait', target: 'target', trait: '鸿璐', op: '==', value: 0 };
check('取反写法(==0)：无标签目标成立',  C(notHonglu, stranger, stranger) === true);
check('取反写法(==0)：带标签目标不成立', C(notHonglu, stranger, honglu) === false);
const selfTrait = { type: 'trait', trait: '鸿璐', op: '==', value: 1 };
check('缺省 target 为 self（自身带标签成立）', C(selfTrait, honglu, stranger) === true);
check('缺省 target 为 self（自身无标签不成立）', C(selfTrait, stranger, honglu) === false);
check('traits 缺失时安全返回 false（不抛错）',
      window.checkCondition(onlyHonglu, 0, 0, stranger, { name: 'x', statuses: {} }, {}) === false);

console.log('\n=== ③ triggerEvents 门控：只对带标签单位生效 ===');
const gated = {
  name: '标签门控被动',
  effects: [{
    trigger: 'on_use', action: 'apply_status',
    params: { status_id: 'burn', potency_base: 2, potency_mode: 'fixed' },
    condition: onlyHonglu,
  }],
};
const attacker = mkUnit('攻击者', []);
attacker.passives = [gated];
window.triggerEvents('on_use', attacker, honglu);
window.triggerEvents('on_use', attacker, stranger);
check('带标签目标被施加烧伤',   window.getStatusPotency(honglu, 'burn') === 2, 'potency=' + window.getStatusPotency(honglu, 'burn'));
check('无标签目标未被施加烧伤', window.getStatusPotency(stranger, 'burn') === 0, 'potency=' + window.getStatusPotency(stranger, 'burn'));

console.log('\n=== ④ set_unit_trait 效果写入 traits ===');
const labeler = mkUnit('贴标签者', []);
labeler.passives = [{
  name: '贴标签', effects: [{
    trigger: 'passive', action: 'set_unit_trait',
    params: { trait: 'H公司', value_base: 1 }, condition: { type: 'none' },
  }],
}];
window.calculateStats(labeler);
check('set_unit_trait 写入 unit.traits', Array.isArray(labeler.traits) && labeler.traits.includes('H公司'),
      JSON.stringify(labeler.traits));
window.calculateStats(labeler);
check('重复计算不产生重复标签', labeler.traits.filter(t => t === 'H公司').length === 1, JSON.stringify(labeler.traits));

console.log('\n=== ⑤ 编辑器「标签」字段解析 ===');
window.startEditUnit(0);
window.updateUnitTraits('鸿璐, H公司，W公司 焰斩');
const parsed = window.unitDatabase[0].traits;
check('英文逗号 / 中文逗号 / 空格 三种分隔符都识别',
      JSON.stringify(parsed) === JSON.stringify(['鸿璐', 'H公司', 'W公司', '焰斩']), JSON.stringify(parsed));
window.updateUnitTraits('');
check('清空输入 → 标签为空数组', Array.isArray(window.unitDatabase[0].traits) && window.unitDatabase[0].traits.length === 0,
      JSON.stringify(window.unitDatabase[0].traits));
window.updateUnitTraits('鸿璐');
check('重新写入可生效（供 ③ 的判定复用）', window.unitDatabase[0].traits.includes('鸿璐'));
window.updateUnitTraits('鸿璐, H公司, W公司, 焰斩');

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
