/**
 * verify-no-skill.mjs — 「无技能」语义回归
 * 覆盖：UI 三态（自动 / 无技能 / 指定）→ getTeamSkill 的取值 → 回合是否真的不行动
 * 依据：用户实测 bug「两边都设无技能，仍用技能并拼点」
 *   · 根因：UI 把「无技能」存成 null，与「自动」撞车 → 引擎兜底 skills[0]
 *   · 修法：三态分离（auto=null / 无技能=-1 / 索引=number），引擎对 -1 返回 null
 */
import fs from 'node:fs';
import vm from 'node:vm';

const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement:el, addEventListener(){}, body:el(), head:el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve(); window.log = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };
const db = window.unitDatabase;
const mk = (tpl, name) => {
  const u = JSON.parse(JSON.stringify(tpl));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {}; u.flags = {};
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};
const getTeamSkill = window.getTeamSkill || (() => { throw new Error('getTeamSkill 未导出到 window'); });

console.log('=== ① getTeamSkill 三态取值 ===');
{
  const u = mk(db[0], '测试甲');
  u._selectedSkill = -1;
  check('_selectedSkill = -1（无技能）→ 返回 null（不行动）', getTeamSkill(u) === null, String(getTeamSkill(u)));

  u._selectedSkill = undefined;
  const auto1 = getTeamSkill(u);
  check('_selectedSkill = undefined（自动）→ 返回技能（兜底生效）', !!auto1, auto1 ? auto1.name : 'null');

  u._selectedSkill = null;
  const auto2 = getTeamSkill(u);
  check('_selectedSkill = null（自动, 旧存档兼容）→ 仍返回技能', !!auto2, auto2 ? auto2.name : 'null');

  u._selectedSkill = 1;
  const pick = getTeamSkill(u);
  check('_selectedSkill = 1（指定）→ 返回第 2 个技能', pick === u.skills[1], pick ? pick.name : 'null');

  const empty = mk(db[0], '测试空');
  empty.skills = [];
  check('无任何技能 → 返回 null', getTeamSkill(empty) === null, String(getTeamSkill(empty)));
}

console.log('\n=== ② UI 三态与引擎取值一致（源码层） ===');
{
  const ed = fs.readFileSync('js/editor_system.js', 'utf8');
  check('下拉含「自动选择技能」(value=auto)', /value="auto"/.test(ed));
  check('下拉含「无技能」(value=-1)', /value="-1"/.test(ed));
  check('setUnitSkill: auto/空串 → null（自动）', /skillIdx === 'auto' \|\| skillIdx === ''/.test(ed));
  check('setUnitSkill: -1 → -1（无技能）', /skillIdx === '-1' \? -1/.test(ed));

  const bs = fs.readFileSync('js/battle_system.js', 'utf8');
  check('引擎对 -1 显式返回 null（不再兜底 skills[0]）', /if \((?:u\._selectedSkill|selected) === -1\) return null;/.test(bs));
}

console.log('\n=== ③ 端到端：双方都「无技能」→ 回合无行动 ===');
{
  const ally = mk(db[0], '友A');
  const foe = mk(db[1], '敌A');
  ally._selectedSkill = -1; foe._selectedSkill = -1;
  // 复现行动表构造（battle_system 同款判定）
  const unitActions = [];
  [ally, foe].forEach(u => { const s = getTeamSkill(u); if (s) unitActions.push({ unit: u, skill: s }); });
  check('双方均「无技能」→ 行动表为空（对应"无可用技能"→ 回合结束）', unitActions.length === 0, '行动数=' + unitActions.length);

  // 反例：只有一方无技能 → 另一方仍应行动
  ally._selectedSkill = -1; foe._selectedSkill = 0;
  const acts2 = [];
  [ally, foe].forEach(u => { const s = getTeamSkill(u); if (s) acts2.push(u.name); });
  check('反例: 只有友方「无技能」→ 敌方照常行动（不误杀）', acts2.length === 1 && acts2[0] === '敌A', acts2.join(','));
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
