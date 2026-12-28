/**
 * 心-天退星（默尔索 黑兽-卯魁首）行为验证 —— 覆盖 Wiki pageid 52920 的两条
 * 需要"上下文"才能实现的挂点：
 *   ① 「令技能使敌方单位增加的震颤强度额外+3级，施加的震颤层数额外+1层」
 *   ② 「"二连斩-爆"与"三连击-爆"的最后一枚硬币转化为[不可摧毁的硬币]」
 * 用最小 DOM 桩加载真实 js/constants.js + core_logic.js + battle_system.js（含 units_*，
 * 与 battle-run.mjs 同构），不修改任何项目文件。
 * 运行: node tests\verify-heart-heaven.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const el = () => ({
  style: {}, dataset: {}, innerHTML: '', textContent: '', value: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {},
  insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [],
  scrollTop: 0, scrollHeight: 0, children: [], focus() {}, getContext: () => null,
});
globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, querySelector: () => null,
  querySelectorAll: () => [], createElement: el, addEventListener() {}, body: el(), head: el() };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
globalThis.fetch = async () => { throw new Error('no network in test'); };

for (const k of ['clashPanelStart', 'clashPanelRound', 'clashPanelCoinLoss', 'clashPanelEnd',
                 'updateBattleUI', 'renderAll', 'renderBattle', 'renderTeam', 'showClashPanel',
                 'hideClashPanel', 'playMusic', 'sfx'])
  window[k] = () => {};
window.icon = () => '';
window.prompt = () => null;

const src = ['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-bundle.js' });
// ★★★ 与浏览器同构: 状态库初始为空数组, 需 loadData() 才会填充并并入 STATUS_TYPES ★★★
window.loadData();
globalThis.sleep = () => Promise.resolve();
window.log = () => {};
window.clearLog = () => {};

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

// ---------- 构造单位 ----------
const mkUnit = (name, type) => {
  const u = { name, type, level: 60, baseHp: 80, hpGrowth: 2.5, currentHp: 300,
              currentSp: 0, speedMin: 3, speedMax: 7, statuses: {},
              skills: [], passives: [], traits: [],
              resistances: { slash: 1, pierce: 1, blunt: 1 } };
  window.calculateStats(u);
  u.currentHp = u.hp;
  return u;
};

const holder = mkUnit('默尔索(持心-天退星)', 'HUMAN');   // 施加者 / 我方
const plain  = mkUnit('对照罪人(无状态)', 'HUMAN');      // 对照施加者 / 我方
const foe    = mkUnit('敌方目标', 'HUMAN');              // 敌方
const mate   = mkUnit('我方队友', 'HUMAN');              // 友方

window.allyTeam = [holder, plain, mate];
window.enemyTeam = [foe];
window.addStatus(holder, 'heart_heaven', 0, 1);          // resource 类, 层数=1

// 注意: calc('potency') 走 calculateDynamicValue, mode 默认 'fixed' → 读 potency_base,
// 与真实 DB 写法一致 (见 core_logic.js:223 / units_honglu.js:14)。
const applied = (who, target, statusId, pot, cnt) => {
  // 清空目标身上该状态，避免叠加干扰读数
  if (target.statuses[statusId]) delete target.statuses[statusId];
  const params = { status_id: statusId, potency_base: pot, potency_mode: 'fixed',
                   count_base: cnt, count_mode: 'fixed' };
  window.executeAction({ action: 'apply_status', params }, who, target, {});
  const s = target.statuses[statusId] || { potency: 0, count: 0 };
  return { potency: s.potency, count: s.count };
};

console.log('=== ① 震颤强度+3级 / 层数+1层（仅对敌方） ===');
{
  const r = applied(holder, foe, 'tremor', 2, 1);
  check('持心-天退星 → 敌方：强度 2→5', r.potency === 5, `potency=${r.potency}`);
  check('持心-天退星 → 敌方：层数 1→2', r.count === 2, `count=${r.count}`);
}
{
  const r = applied(plain, foe, 'tremor', 2, 1);
  check('无状态对照 → 敌方：不额外加成（2/1 原样）', r.potency === 2 && r.count === 1, `${r.potency}/${r.count}`);
}
{
  const r = applied(holder, mate, 'tremor', 2, 1);
  check('持心-天退星 → 友方：不生效（"使敌方增加"）', r.potency === 2 && r.count === 1, `${r.potency}/${r.count}`);
}
{
  const r = applied(holder, foe, 'bleed', 2, 1);
  check('持心-天退星 → 敌方 流血：不生效（仅震颤）', r.potency === 2 && r.count === 1, `${r.potency}/${r.count}`);
}

console.log('\n=== ② 二连斩-爆 / 三连击-爆 最后一枚硬币不可摧毁 ===');const mkSkill = (name, n, flag) => ({
  name, coinCount: n, basePower: 8, coinPower: 4,
  coins: Array.from({ length: n }, (_, i) => (flag && i === 0 ? { isIndestructible: true } : {})),
});
const two  = mkSkill('二连斩-爆', 2);
const three = mkSkill('三连击-爆', 3);
const other = mkSkill('斩击', 3);
const flagged = mkSkill('二连斩-爆', 2, true);   // 硬币自带不可摧毁标记（回归）

check('持状态 + 二连斩-爆 末枚 → 不可摧毁', checkIndestructible(two, 1, holder) === true);
check('持状态 + 二连斩-爆 首枚 → 可摧毁',   checkIndestructible(two, 0, holder) === false);
check('持状态 + 三连击-爆 末枚 → 不可摧毁', checkIndestructible(three, 2, holder) === true);
check('持状态 + 三连击-爆 次枚 → 可摧毁',   checkIndestructible(three, 1, holder) === false);
check('无状态 + 二连斩-爆 末枚 → 可摧毁',   checkIndestructible(two, 1, plain) === false);
check('持状态 + 不相关技能 末枚 → 可摧毁',  checkIndestructible(other, 2, holder) === false);
check('硬币自带标记仍生效（回归）',         checkIndestructible(flagged, 0, holder) === true);
check('不传单位参数不报错（向后兼容）',      checkIndestructible(two, 1) === false);

console.log('\n=== ③ 端到端：真实预设「二连斩-爆」硬币效果 ===');
{
  // ★★★ R01: 数据只走 loadData() → window.unitDatabase。
  //           (原先这里又手拼了一份库, 造成 §③ 测到的不是线上那份数据 —— 98 处被动差异会被静默吞掉)
  const db = window.unitDatabase;
  const owner = db.find((u) => (u.skills || []).some((s) => s.name === '二连斩-爆'));
  check('预设库中存在持有「二连斩-爆」的人格', !!owner, owner ? owner.name : '(未找到)');
  if (owner) {
    const skill = owner.skills.find((s) => s.name === '二连斩-爆');
    const eff = skill.coins[0].effects.find((e) => e.action === 'apply_status' && e.params.status_id === 'tremor');
    check('首枚硬币带[tremor]施加效果', !!eff, eff ? JSON.stringify(eff.params) : '(无)');
    if (eff) {
      const mer = JSON.parse(JSON.stringify(owner));
      mer.name = owner.name + '(测试)';
      mer.statuses = {};
      window.calculateStats(mer);
      mer.currentHp = mer.hp;
      window.allyTeam = [mer];
      window.enemyTeam = [foe];

      delete foe.statuses.tremor;
      window.executeAction(eff, mer, foe, {});
      const withHH = { potency: window.getStatusPotency(foe, 'tremor'), count: window.getStatusVal(foe, 'tremor') };
      // 步骤②已证实末枚硬币不可摧毁；此处验证同一人格施加震颤时的 +3/+1
      window.addStatus(mer, 'heart_heaven', 0, 1);
      delete foe.statuses.tremor;
      window.executeAction(eff, mer, foe, {});
      const boosted = { potency: window.getStatusPotency(foe, 'tremor'), count: window.getStatusVal(foe, 'tremor') };

      check('无心-天退星：按技能原值施加', withHH.potency === 1 && withHH.count === 0, `${withHH.potency}/${withHH.count}`);
      check('持心-天退星：额外 +3 强度 / +1 层数', boosted.potency === withHH.potency + 3 && boosted.count === withHH.count + 1,
            `${withHH.potency}/${withHH.count} → ${boosted.potency}/${boosted.count}`);
      check('同一技能末枚硬币在持状态时不可摧毁', checkIndestructible(skill, skill.coins.length - 1, mer) === true);
    }
  }
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
