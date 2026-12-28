/**
 * verify-panic-blocks.mjs — P8 恐慌效果积木适配层 回归门禁
 *
 * 覆盖：
 *   ① 16 个合成动作注册表（id 唯一、字段与 PANIC_FX 一一对应）
 *   ② **双向无损往返**：全部 28 条内置 PANIC_FX × 2 档（low/panic）→ 积木 → 回模型，逐条深比较
 *   ③ 中文句式：Wiki 语序（回合开始/结束 → 对自身施加 → 数值 → 状态），状态名走 statusName
 *   ④ UI：startEditPanic 输出积木容器 + 原始字段仍在 <details> 里（fallback）
 *   ⑤ 编辑链路：addBlock / setParam / setKind / delBlock 写回 customPanicDatabase 并落盘
 *   ⑥ 引擎可读：savePanicData → registerCustomPanicTypes 后 PANIC_FX 里能读到同一形状
 *   ⑦ 零行内样式（verify-styles 的动态预算不给新文件留余量）
 *
 * 运行: node tests/verify-panic-blocks.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const nodes = new Map();
const mkEl = (id) => ({
  id, style: {}, dataset: {}, innerHTML: '', textContent: '', value: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {},
  insertBefore() {}, querySelector: () => null, querySelectorAll: () => [], focus() {},
  scrollIntoView() {}, remove() {}, closest: () => null, contains: () => false,
  getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 0 }),
  parentNode: null, matches: () => false,
});
const getEl = (id) => { if (!nodes.has(id)) nodes.set(id, mkEl(id)); return nodes.get(id); };

const store = new Map();
globalThis.window = globalThis;
globalThis.document = {
  readyState: 'complete',
  getElementById: getEl, querySelector: () => mkEl('qs'), querySelectorAll: () => [],
  createElement: (t) => mkEl('new_' + t), addEventListener() {}, body: mkEl('body'), head: mkEl('head'),
};
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
globalThis.confirm = () => true;
globalThis.location = { pathname: '/status_editor.html', href: 'status_editor.html' };

vm.runInThisContext(['js/icons.js', 'js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js',
                     'js/battle_system.js', 'js/editor_system.js', 'js/skill-blocks.js', 'js/panic-blocks.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: 'panic-blocks-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};
const PB = () => window.PanicBlocks;

/** 键序无关的深比较（数组保序） */
const norm = (v) => {
  if (Array.isArray(v)) return v.map(norm);
  if (v && typeof v === 'object') {
    const o = {};
    Object.keys(v).sort().forEach((k) => { o[k] = norm(v[k]); });
    return o;
  }
  return v;
};
const same = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));

console.log('=== ① 16 个合成动作 ===');
{
  const kinds = PB().KINDS;
  check('注册表恰好 16 个动作', kinds.length === 16, String(kinds.length));
  check('动作 id 无重复', new Set(kinds.map((k) => k.id)).size === 16);
  check('字段无重复（PANIC_FX 键一一对应）',
    new Set(kinds.filter((k) => k.field).map((k) => k.field)).size === 15,
    String(kinds.filter((k) => k.field).length));
  const required = ['hpLoss', 'allySpLoss', 'poiseLoss', 'allCoinsTails', 'clashHpCost', 'clashPowerFlat',
    'clashPenaltyOnTails', 'clashVsBleed', 'onClashWinDmgUp', 'onClashWinUp', 'onClashLoseDefUp',
    'onClashLoseTargetSpLoss', 'dmgVsSlower', 'dmgVsNonHonglu', 'healOnHitFromBleed'];
  const missing = required.filter((f) => !kinds.some((k) => k.field === f));
  check('覆盖 PANIC_FX 的全部 15 个标量字段', missing.length === 0, missing.join(',') || '全覆盖');
}

console.log('\n=== ② 双向无损往返（28 条内置 PANIC_FX × 2 档） ===');
{
  const ids = Object.keys(PANIC_FX);
  check('内置 PANIC_FX 条目数 = 28', ids.length === 28, String(ids.length));
  let bad = [];
  ids.forEach((id) => {
    ['low', 'panic'].forEach((lvl) => {
      const fx = PANIC_FX[id][lvl] || {};
      const blocks = PB().toBlocks(fx);
      const back = PB().fromBlocks(blocks, fx);
      if (!same(fx, back)) bad.push(id + '.' + lvl);
    });
  });
  check('28 条 × 两档往返全部一致', bad.length === 0, bad.slice(0, 6).join(',') || '56/56 一致');

  // 具体样例：自残 panic = { hpLoss: 10 }
  const b1 = PB().toBlocks({ hpLoss: 10 });
  check('标量 → 积木', b1.length === 1 && b1[0].kind === 'panic_hp_loss' && b1[0].value === 10,
    JSON.stringify(b1));
  const b2 = PB().toBlocks({ turnStart: [['power_down', 2, 0]], turnEnd: [['sinking', 0, 3]] });
  check('状态数组 → 积木（两档时机各自成块）',
    b2.length === 2 && b2[0].when === 'turnStart' && b2[1].when === 'turnEnd', JSON.stringify(b2));
  const f2 = PB().fromBlocks(b2);
  check('积木 → 状态数组（0 值不丢）',
    same(f2, { turnStart: [['power_down', 2, 0]], turnEnd: [['sinking', 0, 3]] }), JSON.stringify(f2));
  const f3 = PB().fromBlocks(PB().toBlocks({ clashPowerFlat: -1 }), { clashPowerFlat: -1 });
  check('负值保留（暗腕 -1）', f3.clashPowerFlat === -1, String(f3.clashPowerFlat));
  const f4 = PB().fromBlocks(PB().toBlocks({ allCoinsTails: true }), { allCoinsTails: true });
  check('布尔保留（苍白恐慌 allCoinsTails）', f4.allCoinsTails === true, String(f4.allCoinsTails));
  const f5 = PB().fromBlocks([], { special: { note: '未知字段' }, hpLoss: 5 });
  check('未知键原样保留、已知键按积木重建', f5.special && f5.special.note === '未知字段' && f5.hpLoss === undefined,
    JSON.stringify(f5));
}

console.log('\n=== ③ 中文句式（Wiki 语序） ===');
{
  // 状态名走项目统一口径 window.statusName（power_down 的显示名是「威力降低(虚弱)」，
  // 与状态栏/战斗日志完全一致 —— 句式里再写死「虚弱」会与 UI 对不上）
  const nm = window.statusName('power_down');
  const d = PB().describePanic('helpless');
  check('helpless.low 句式 = 回合开始时，对自身施加2层<状态名>',
    d.low[0] === '回合开始时，对自身施加2层' + nm, d.low[0]);
  check('helpless.panic 无机械效果 → 0 句', d.panic.length === 0);
  const cower = PB().describePanic('cower');
  check('cower.panic = 4层<状态名>', cower.panic[0] === '回合开始时，对自身施加4层' + nm, cower.panic[0]);
  const pale = PB().describePanic('pale');
  check('pale.panic 含「所有硬币朝向必定是反面」',
    pale.panic.some((s) => s.includes('所有硬币的朝向都必定是反面')), pale.panic.join(' / '));
  const ambush = PB().describePanic('ambush');
  check('暗算 → 伤害 +10%', ambush.low[0] && ambush.low[0].includes('伤害+10%'), ambush.low[0]);
  const zeal = PB().describePanic('zeal');
  check('狂热 → 强壮1层 + 防御等级降低3层（两句）', zeal.panic.length === 2, zeal.panic.join(' / '));
  check('未知类型返回空档', PB().describePanic('__nope__').low.length === 0);
}

console.log('\n=== ④ UI：积木容器 + 原始字段 fallback ===');
{
  window.customPanicDatabase.length = 0;
  window.customPanicDatabase.push({
    id: 'cp_test', name: '测试恐慌', lowDesc: 'L', panicDesc: 'P',
    low: { turnStart: [['fragile', 2, 0]] }, panic: { allCoinsTails: true }
  });
  window.startEditPanic(0);
  const area = getEl('panic-edit-area');
  check('编辑区插入 #panic-blocks-host', area.innerHTML.includes('id="panic-blocks-host"'));
  check('原始字段被收进 <details>（fallback 仍在）',
    area.innerHTML.includes('<details>') && area.innerHTML.includes("'allCoinsTails'"));
  const host = getEl('panic-blocks-host');
  check('渲染出两档面板', host.innerHTML.includes('士气低落') && host.innerHTML.includes('陷入恐慌'));
  check('状态块渲染成句子（2层<状态名>）', host.innerHTML.includes('对自身施加2层' + window.statusName('fragile')));
  check('布尔块渲染成句子', host.innerHTML.includes('所有硬币的朝向都必定是反面'));
  check('动作下拉含全部 16 个', PB().KINDS.every((k) => host.innerHTML.includes('value="' + k.id + '"')));
  check('无行内样式（style 属性）', !/\sstyle\s*=/.test(host.innerHTML));
}

console.log('\n=== ⑤ 编辑链路落盘 ===');
{
  const p = window.customPanicDatabase[0];
  PB().addBlock('low', 'panic_hp_loss');
  check('addBlock 追加到 low', Array.isArray(p.low.turnStart) && p.low.hpLoss === 10, JSON.stringify(p.low));
  const persisted = JSON.parse(store.get('limbus_custom_panics_v1') || '[]');
  check('已落盘 limbus_custom_panics_v1', (persisted[0] || {}).low && persisted[0].low.hpLoss === 10);

  PB().setParam('low', 1, 'value', 15);
  check('setParam 改数值', p.low.hpLoss === 15, String(p.low.hpLoss));

  PB().setParam('low', 0, 'count', 3);
  check('状态块 setParam 改层数', same(p.low.turnStart[0], ['fragile', 2, 3]), JSON.stringify(p.low.turnStart));

  PB().setKind('low', 1, 'panic_clash_hp_cost');
  check('setKind 换成另一种动作', p.low.clashHpCost === 2 && p.low.hpLoss === undefined, JSON.stringify(p.low));

  PB().delBlock('panic', 0);
  check('delBlock 移除布尔块', p.panic.allCoinsTails === undefined, JSON.stringify(p.panic));

  PB().addBlock('panic', 'panic_dmg_vs_slower');
  check('陷入恐慌档新增伤害修正', p.panic.dmgVsSlower === 10, JSON.stringify(p.panic));
}

console.log('\n=== ⑥ 引擎侧读同一形状 ===');
{
  window.savePanicData();     // → registerCustomPanicTypes()
  const fx = PANIC_FX.cp_test;
  check('PANIC_FX 注册了自定义类型', !!fx && !!fx.low && !!fx.panic);
  check('引擎读到 low.clashHpCost = 2', fx && fx.low.clashHpCost === 2, fx ? String(fx.low.clashHpCost) : '');
  check('引擎读到 panic.dmgVsSlower = 10', fx && fx.panic.dmgVsSlower === 10, fx ? String(fx.panic.dmgVsSlower) : '');
  check('PANIC_TYPES 同步了名称', (PANIC_TYPES.cp_test || {}).name === '测试恐慌');
}

console.log('\n=== ⑦ 样式预算（零行内） ===');
{
  const src = fs.readFileSync('js/panic-blocks.js', 'utf8');
  check('js/panic-blocks.js 无 style= 属性', !/\sstyle\s*=\s*"/.test(src));
  check('样式走运行时注入的 <style id="pb-style">',
    src.includes("getElementById('pb-style')") && src.includes('document.createElement(\'style\')'));
  check('未使用未定义的 iu2- 类名', !/class="[^"]*iu2-/.test(src));
  const styles = fs.readFileSync('tests/verify-styles.mjs', 'utf8');
  check('verify-styles 已把 panic-blocks 纳入零预算', /'js\/panic-blocks\.js':\s*0/.test(styles));
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} PASSED`);
process.exit(pass === results.length ? 0 : 1);
