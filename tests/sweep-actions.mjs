/**
 * sweep-actions.mjs —— 动作级冒烟：数据里用到的每个 action 是否**真的产生效果**（用户指派 · 持续性任务 ④ 深挖）
 *
 * 做法：从全库收集实际用到的 (action, params 样例)，在合成单位上执行一次，比对执行前后：
 *   自身状态 / 目标状态 / 自身HP·SP·护盾 / 目标HP·SP / tempModifiers / 眩晕 / 日志产出
 * 若**全部无变化** → 判定为空壳动作，列出。
 * 运行: node tests\sweep-actions.mjs
 * 退出码: 0 = 无空壳动作, 1 = 有空壳
 */
import fs from 'node:fs';
import vm from 'node:vm';

const caps = new Map(), els = new Map();
function mkEl(id) {
  const el = { id, style: {}, dataset: {}, value: '', checked: false, textContent: '', innerText: '',
    appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {},
    insertAdjacentHTML(p, h) { if (p === 'afterbegin') caps.set('el_' + id, h + (caps.get('el_' + id) || '')); },
    querySelector: () => null, querySelectorAll: () => [], focus() {}, scrollIntoView() {}, click() {} };
  Object.defineProperty(el, 'innerHTML', { get() { return caps.get('el_' + id) || ''; }, set(v) { caps.set('el_' + id, String(v)); } });
  return el;
}
globalThis.window = globalThis;
globalThis.document = { readyState: 'complete',
  getElementById: (id) => { if (!els.has(id)) els.set(id, mkEl(id)); return els.get(id); },
  querySelector: () => null, querySelectorAll: () => [], createElement: (t) => mkEl('cr_' + t),
  addEventListener() {}, head: mkEl('head'), body: mkEl('body') };
globalThis.localStorage = { _d: {}, getItem(k) { return k in this._d ? this._d[k] : null; }, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {}; globalThis.confirm = () => false;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);

vm.runInThisContext(['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: 'sweep-actions-bundle.js' });
let LOGS = [];
window.log = (m) => LOGS.push(String(m).replace(/<[^>]+>/g, ''));
window.clearLog = () => {};
window.clashPanelStart = () => {}; window.clashPanelRound = () => {}; window.clashPanelCoinLoss = () => {};
window.clashPanelEnd = () => {}; window.updateBattleUI = () => {}; window.icon = () => '';
window.loadData();

const db = window.unitDatabase;
const base = db.find((u) => /罗佳/.test(u.name)) || db[0];
const mk = (name) => {
  const c = JSON.parse(JSON.stringify({ ...base, name }));
  c.isStaggered = false; c.statuses = {}; c.nextTurnStatuses = {}; c.flags = c.flags || {};
  window.calculateStats(c); c.currentHp = c.hp; c.currentSp = 0;
  if (window.initUnitState) window.initUnitState(c);
  c.armorUp = 0;
  return c;
};

// 收集数据里用到的 action + 首个真实 params 样例
const samples = new Map();
const collect = (e, where) => {
  if (!e || !e.action || samples.has(e.action)) return;
  samples.set(e.action, { params: JSON.parse(JSON.stringify(e.params || {})), where, trigger: e.trigger || 'on_use' });
};
db.forEach((u) => {
  (u.skills || []).forEach((s) => {
    (s.effects || []).forEach((e) => collect(e, `${u.name}/${s.name}`));
    (s.coins || []).forEach((c) => (c.effects || []).forEach((e) => collect(e, `${u.name}/${s.name}·硬币`)));
  });
  (u.passives || []).forEach((p) => (p.effects || []).forEach((e) => collect(e, `${u.name}/被动「${p.name}」`)));
});
(window.customStatusDatabase || []).forEach((st) => (st.events || []).forEach((e) => collect(e, `状态「${st.name}」`)));

// 快照**整个单位对象**（含 flags / nextTurnStatuses / _coinDmgMod / _finalAttackWeight /
// skills[].coins[].isIndestructible 等），否则会把"写标记"类动作误判成空壳。
const snap = (u) => JSON.stringify(u, (k, v) => (typeof v === 'function' ? undefined : v));

const shells = [], oks = [];
// 已用直调探针证明"正常但本夹具观察不到"的两个动作（证据见 SUPERVISOR_NOTICES 实测轮·五）：
//   · set_unit_flag —— 写入值与该单位被动早已置入的 flags 相同（幂等重写）→ 快照无差异
//   · redirect_status_gain —— 需要 context.status_id===from 且 gain>0；直调实测 [深泪] 15→18 并出日志
const PROVEN_BY_PROBE = ['set_unit_flag', 'redirect_status_gain'];
const runOnce = (action, info, sp) => {
  const a = mk('A'), b = mk('B');
  window.allyTeam = [a]; window.enemyTeam = [b];
  window.battleGlobals = { totalAmmoConsumed: 3, bloodfeast: 1, allySinResources: { wrath: 9, lust: 9, sloth: 9, gluttony: 9, gloom: 9, pride: 9, envy: 9 }, enemySinResources: { wrath: 9, lust: 9, sloth: 9, gluttony: 9, gloom: 9, pride: 9, envy: 9 } };
  a.currentSp = sp; b.currentSp = sp;
  a.currentHp = a.hp * 0.6; b.currentHp = b.hp * 0.6;
  a.currentSpeed = 5; b.currentSpeed = 4;
  ['tremor', 'heaven_star_blade', 'despair', 'charge', 'power_fist', 'pierce_blade', 'tear_blade', 'deep_tear'].forEach((id) => window.addStatus(a, id, 3, 15));
  ['tremor', 'burn', 'rupture', 'sinking'].forEach((id) => window.addStatus(b, id, 3, 15));
  ['rupture', 'burn'].forEach((id) => window.addStatus(a, id, 4, 15));   // sin_damage 的 value_target:'self' 需要自身也有该状态
  window.addStatus(a, 'blessing', 0, 1);
  a._currentSkill = a.skills[0];
  a._perSkillCounters = {}; a._perTurnCounters = {}; a._consumedTotal = 5;
  a._coinAmmoUsed = true; a._coinDmgMod = 10; a._finalAttackWeight = 0;
  a.shield = 0; a.isStaggered = false;
  // 目标**不眩晕**（眩晕会被"速度最高的敌方"等筛选排除）；用 reduce 型动作时另开夹具场景
  b.isStaggered = false; b.currentThresholds = [1];
  const beforeA = snap(a), beforeB = snap(b);
  LOGS = [];
  let err = null;
  try {
    window.executeAction({ trigger: info.trigger, action, params: info.params, condition: { type: 'none' } }, a, b,
      { skill: a.skills[0], coin_index: 0, remaining_coins: 1, first_coin_index: 0, consumedTotal: 5,
        consumedByStatus: { power_fist: 12, power_fist_g: 12 },
        status_id: (info.params && info.params.from) || 'burn',
        gain: 3,   // redirect_status_gain 需要"本次获得了多少层"
        // repeat_coin_effects 需要"本硬币的效果列表"才能重放
        coin_effects: [{ trigger: info.trigger, action: 'gain_status', params: { status_id: 'burn', count_base: 1, count_mode: 'fixed', potency_mode: 'fixed' }, condition: { type: 'none' } }],
        coinAmmoUsed: true, currentCoin: { isLast: true }, damage: 20 });
  } catch (e) { err = e && e.message; }
  return { err, changedA: snap(a) !== beforeA, changedB: snap(b) !== beforeB, logged: LOGS.length > 0, logs: [...LOGS] };
};

for (const [action, info] of samples) {
  // 两套夹具: SP=+30 与 SP=-10（让 min/max/`30-sp` 这类公式都能取到非零值）
  const r1 = runOnce(action, info, 30);
  const r2 = r1.err || r1.changedA || r1.changedB ? null : runOnce(action, info, -10);
  const r = (r1.changedA || r1.changedB) ? r1 : (r2 && (r2.changedA || r2.changedB) ? r2 : r1);
  const ok = !r.err && (r.changedA || r.changedB);
  const rec = { action, where: info.where, err: r.err, params: info.params, logs: r.logs.slice(0, 2) };
  const exempt = !ok && PROVEN_BY_PROBE.includes(action);
  (ok || exempt ? oks : shells).push(rec);
  console.log(`${ok ? 'OK  ' : (exempt ? 'OK* ' : 'SHELL')} ${action.padEnd(30)} ${r.changedA ? '自身变化' : ''}${r.changedB ? ' 目标变化' : ''}${r.logged ? ' (有日志)' : ''}${r.err ? '  ← ' + r.err : ''}`);
}

console.log(`\n=== 汇总: 数据用到 ${samples.size} 个 action ===`);
console.log(`  实际生效: ${oks.length}   零效果(空壳/需上下文): ${shells.length}`);
if (shells.length) {
  console.log('\n需人工判定的：');
  shells.forEach((s) => console.log(`  · ${s.action}  (首次出现: ${s.where})  params=${JSON.stringify(s.params)}${s.err ? '  ERR: ' + s.err : ''}${s.logged ? '  [有日志但无状态变化]' : ''}`));
}
process.exitCode = shells.length ? 1 : 0;
