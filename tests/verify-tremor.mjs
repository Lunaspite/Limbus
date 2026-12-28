/**
 * verify-tremor.mjs — 震颤链路全量回归 (P1)
 * 依据 (P0 裁决, Data:Buff.tabx 震颤行 desc 逐字 + 技能原文):
 *   desc:「在{1}回合内，受到造成[[震颤引爆]]的攻击时，混乱阈值前移{0}。」
 *   skill:「…震颤引爆，并使其[震颤]层数减少1层」
 * 裁决:
 *   ① 震颤(含4变体)不自然衰减 — 层数只由引爆消耗 (库表无衰减字段, desc 无自衰减语句)
 *   ② 引爆 = 阈值前移(强度×倍率) + 层数-1 (0 时强度归零) + 变体层数-1
 *   ③ 无「任意受击自动引爆」— 已从 battle_system.js 删除 (源码层断言)
 */
import fs from 'node:fs';
import vm from 'node:vm';

const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement:el, addEventListener(){}, body:el(), head:el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
vm.runInThisContext(['js/icons.js','js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve(); window.log = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };
const db = window.unitDatabase;
const mk = (tpl, name) => {
  const u = JSON.parse(JSON.stringify(tpl));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {}; u.flags = {};
  u.thresholdShift = 0;
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};

console.log('=== ① 震颤不自然衰减（decay: none）===');
{
  const u = mk(db[0], '震颤甲');
  window.addStatus(u, 'tremor', 3, 5);
  for (let i = 0; i < 3; i++) window.processTurnEnd(u, null);
  const st = u.statuses.tremor;
  check('3 个回合结束后层数仍为 5（不随回合衰减）', st && st.count === 5, 'count=' + (st ? st.count : '无'));
  check('强度仍为 3', st && st.potency === 3, 'potency=' + (st ? st.potency : '无'));
}
console.log('\n=== ② 引爆 = 阈值前移 + 层数-1 ===');
{
  const u = mk(db[0], '震颤乙');
  window.addStatus(u, 'tremor', 4, 5);
  window.triggerTremorBurst(u, 1.0);
  check('引爆后阈值前移 = 强度4 × 倍率1', (u.thresholdShift || 0) === 4, 'shift=' + u.thresholdShift);
  check('引爆后层数 5 → 4（Wiki「减少1层」）', window.getStatusVal(u, 'tremor') === 4, 'count=' + window.getStatusVal(u, 'tremor'));
  check('强度不变', window.getStatusPotency(u, 'tremor') === 4, 'potency=' + window.getStatusPotency(u, 'tremor'));

  window.addStatus(u, 'tremor', 6, 1);   // 已是4层, addStatus 叠加到 5? 保守重置
  u.statuses.tremor = { count: 1, potency: 6 };
  window.triggerTremorBurst(u, 1.0);
  check('仅剩 1 层时引爆 → 0 层且强度归零', window.getStatusVal(u, 'tremor') === 0 && window.getStatusPotency(u, 'tremor') === 0,
    'count=' + window.getStatusVal(u, 'tremor') + ' potency=' + window.getStatusPotency(u, 'tremor'));

  const e = mk(db[1], '震颤空');
  window.triggerTremorBurst(e, 1.0);
  check('无震颤单位引爆 → 无效果不报错', (e.thresholdShift || 0) === 0);
}
console.log('\n=== ③ 变体：引爆时变体层数-1 + 各自效果 ===');
{
  const VARIANTS = [
    ['tremor_reverb',   '回响'],
    ['tremor_decay',    '崩坏'],
    ['tremor_fracture', '裂痕'],
    ['tremor_sear',     '灼热'],
  ];
  for (const [vid, vname] of VARIANTS) {
    const u = mk(db[0], '震颤-' + vname);
    window.addStatus(u, 'tremor', 3, 4);
    window.addStatus(u, vid, 2, 3);
    const before = u.statuses[vid].count;
    window.triggerTremorBurst(u, 1.0);
    check(`带[${vname}]引爆 → 变体层数-1`, u.statuses[vid].count === before - 1,
      `${before}→${u.statuses[vid].count}`);
    check(`带[${vname}]引爆 → 主震颤层数-1`, window.getStatusVal(u, 'tremor') === 3, 'count=' + window.getStatusVal(u, 'tremor'));
  }
}
console.log('\n=== ④ 无「任意受击自动引爆」（P0裁决②, 源码层）===');
{
  const bs = fs.readFileSync('js/battle_system.js', 'utf8');
  const cl = fs.readFileSync('js/core_logic.js', 'utf8');
  check('源码不再包含「受到伤害时自动触发」', !/受到伤害时自动触发/.test(bs));
  check('受击路径不再无条件调 triggerTremorBurst（1.0）',
    !/hpLoss > 0 && window\.getStatusVal\(defender, 'tremor'\) > 0\)[\s\S]{0,200}triggerTremorBurst\(defender, 1\.0\)/.test(bs));
  check('burst_tremor 效果入口仍存在（core_logic.js case burst_tremor）', /case 'burst_tremor':/.test(cl));
}
console.log('\n=== ⑤ 端到端：普通攻击不消耗震颤，引爆技能才消耗 ===');
{
  const A = mk(db[0], '攻方'), B = mk(db[1], '守方');
  window.allyTeam = [A]; window.enemyTeam = [B];
  window.battleGlobals = window.battleGlobals || {};
  window.addStatus(B, 'tremor', 3, 5);
  A._selectedSkill = 0; B._selectedSkill = 0;
  await window.startCombat();
  const cnt = window.getStatusVal(B, 'tremor');
  check('一回合普通互殴后，守方震颤层数 ≥ 4（仅可能被 burst_tremor 类技能消耗）',
    cnt >= 4, 'count=' + cnt);
}
console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
