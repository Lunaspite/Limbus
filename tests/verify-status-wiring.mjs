/**
 * ③ 通用状态接线验证 —— 覆盖本轮与 Wiki 对齐的两条：
 *   · E.G.O资源获取量提升 (pageid 2241) → core_logic.js generateSinResource()
 *   · 理智值恢复效率减少            → core_logic.js adjustSP()
 * 运行: node tests\verify-status-wiring.mjs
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
globalThis.fetch = async () => { throw new Error('no network in test'); };

const src = ['js/constants.js', 'js/core_logic.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-wiring-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

const mkUnit = (name) => {
  const u = { name, type: 'HUMAN', level: 60, baseHp: 80, hpGrowth: 2.5, currentHp: 300,
              currentSp: 0, speedMin: 3, speedMax: 7, statuses: {}, skills: [], passives: [] };
  window.calculateStats(u);
  u.currentHp = u.hp;
  return u;
};

console.log('=== ① E.G.O资源获取量提升 (Wiki pageid 2241) ===');
const u = mkUnit('测试罪人');
window.allyTeam = [u];
window.enemyTeam = [mkUnit('敌方')];
const skill = { name: '测试技能', affinity: 'wrath' };
const pool = () => ({ wrath: 0, lust: 0, sloth: 0, gluttony: 0, gloom: 0, pride: 0, envy: 0 });

let p = pool();
window.generateSinResource(skill, p, u);
check('无状态：使用技能获得 1 点对应罪孽资源', p.wrath === 1, 'wrath=' + p.wrath);

window.addStatus(u, 'sin_gain_up', 2, 0);
check('状态强度已写入', window.getStatusPotency(u, 'sin_gain_up') === 2, 'potency=' + window.getStatusPotency(u, 'sin_gain_up'));
p = pool();
window.generateSinResource(skill, p, u);
check('2 层：获得 1+2 = 3 点', p.wrath === 3, 'wrath=' + p.wrath);

window.addStatus(u, 'sin_gain_up', 3, 0);   // 5 层
p = pool();
window.generateSinResource(skill, p, u);
check('5 层：获得 1+5 = 6 点', p.wrath === 6, 'wrath=' + p.wrath);

delete u.statuses.sin_gain_up;
p = { wrath: 98, lust: 0, sloth: 0, gluttony: 0, gloom: 0, pride: 0, envy: 0 };
window.generateSinResource(skill, p, u);
check('资源池上限 99（回归）', p.wrath === 99, 'wrath=' + p.wrath);

p = pool();
window.generateSinResource({ name: '无属性技能', affinity: 'nonexistent' }, p, u);
check('技能无对应罪孽时不产生资源（回归）', p.wrath === 0);

console.log('\n=== ② 理智值恢复效率减少 ===');
const v = mkUnit('受测罪人');
window.allyTeam = [v];
v.currentSp = -40;
window.adjustSP(v, 20);
check('无状态：回复 +20（-40 → -20）', v.currentSp === -20, 'sp=' + v.currentSp);

v.currentSp = -40;
window.addStatus(v, 'sp_heal_nerf', 2, 0);
window.adjustSP(v, 20);
check('2 层：回复打 8 折 +16（-40 → -24）', v.currentSp === -24, 'sp=' + v.currentSp);

v.currentSp = -40;
window.addStatus(v, 'sp_heal_nerf', 5, 0);   // 累加到 7 → 上限 5
check('强度封顶 5（min(5,强度)）', Math.min(5, window.getStatusPotency(v, 'sp_heal_nerf')) === 5,
      'potency=' + window.getStatusPotency(v, 'sp_heal_nerf'));
window.adjustSP(v, 20);
check('5 层：回复打 5 折 +10（-40 → -30）', v.currentSp === -30, 'sp=' + v.currentSp);

v.currentSp = -20;
delete v.statuses.sp_heal_nerf;
window.adjustSP(v, -10);
check('减益只影响回复、不影响扣减（-20 → -30）', v.currentSp === -30, 'sp=' + v.currentSp);

console.log('\n=== ③ 名称与 Wiki 逐字对齐 ===');
check('sin_gain_up 名称 = E.G.O资源获取量提升', STATUS_TYPES.sin_gain_up.name === 'E.G.O资源获取量提升', STATUS_TYPES.sin_gain_up.name);
check('sp_heal_nerf 名称 = 理智值恢复效率减少', STATUS_TYPES.sp_heal_nerf.name === '理智值恢复效率减少', STATUS_TYPES.sp_heal_nerf.name);
check('强壮 = 威力提升(强壮)', STATUS_TYPES.power_up.name.includes('强壮'), STATUS_TYPES.power_up.name);
check('虚弱 = 威力降低(虚弱)', STATUS_TYPES.power_down.name.includes('虚弱'), STATUS_TYPES.power_down.name);

console.log('\n=== ④ 加/减算硬币强化·弱化接线（2026-09-25 库表全表取证） ===');
// 库表《加算硬币强化/减算硬币强化/加算硬币弱化/减算硬币弱化》desc 逐字：
//   「本回合内变动值为加算/减算/乘算的技能硬币威力+{0}」——按硬币类型分别生效
const cw = mkUnit('硬币词测试');
cw.statuses.plus_coin_boost = { count: 1, potency: 3 };
cw.statuses.minus_coin_drop = { count: 1, potency: 2 };
check('词表四条齐全', !!(STATUS_TYPES.plus_coin_boost && STATUS_TYPES.minus_coin_boost && STATUS_TYPES.plus_coin_drop && STATUS_TYPES.minus_coin_drop));
check('plus 硬币读 plus_coin_boost(+3)', coinTypePowerMod(cw, false) === 3, 'mod=' + coinTypePowerMod(cw, false));
check('minus 硬币读 minus_coin_drop(-2)', coinTypePowerMod(cw, true) === -2, 'mod=' + coinTypePowerMod(cw, true));
cw.statuses.minus_coin_boost = { count: 1, potency: 4 };
check('minus 双词并存时求差(+4-2=+2)', coinTypePowerMod(cw, true) === 2, 'mod=' + coinTypePowerMod(cw, true));
const dmgSrc = fs.readFileSync('js/battle_system.js', 'utf8');
check('applyDamage 伤害路径已接线 coinTypePowerMod', /effectiveCoinPower = Math\.max\(0, effectiveCoinPower \+ coinTypePowerMod\(attacker, isMinusCoin\) \+ _dmgCoinPowMod\)/.test(dmgSrc));
check('rollSkill 拼点路径保持接线', /coinTypePowerMod\(unit, isMinusCoin\)/.test(dmgSrc));

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
