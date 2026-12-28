/**
 * 「攻击容量」/ 群体技能 —— 按 Wiki《攻击容量》(pageid 7549) 实现后的行为验证。
 * 原文要点: 「技能的初始攻击容量与最终攻击容量不同，后者代表技能在获得其他效果加成后的最终攻击容量」
 *   「1个可被选中的行动槽都代表1个行动槽容量」→ 本引擎每单位 1 槽 ⇒ 容量 W = 至多命中 W 个单位
 *   「群体技能只与主要目标的技能拼点」「若次要目标使用了守备技能，则可应对群体技能的攻击」
 *   「次要目标按站位与速度从低到高自动选择」
 * 运行: node tests\verify-aoe.mjs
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
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
globalThis.alert = () => {};

const src = ['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-aoe-bundle.js' });
globalThis.sleep = () => Promise.resolve();
// ★ 确定性骰点: random=0.1 → 硬币必为正面 (10 < 50+SP), 且速度/暴击等都固定,
//   否则"拼点胜负不定 → 主要目标可能不掉血", 群攻的命中数就无法稳定断言。
Math.random = () => 0.1;
const LOGS = [];
window.log = (m) => LOGS.push(String(m).replace(/<[^>]+>/g, ''));
for (const k of ['clashPanelStart','clashPanelRound','clashPanelCoinLoss','clashPanelEnd','updateBattleUI',
                 'renderAll','renderBattle','renderTeam','showClashPanel','hideClashPanel','playMusic','sfx'])
  window[k] = () => {};
window.icon = () => '';

window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

const db = window.unitDatabase;
const mk = (tpl, name) => {
  const u = JSON.parse(JSON.stringify(tpl));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {};
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};

console.log('=== ① 攻击容量取值 (初始 + 最终) ===');
{
  const u = mk(db[3], '测试');
  check('未设置 attackWeight → 容量 1', window.attackCapacityOf(u, {}) === 1, String(window.attackCapacityOf(u, {})));
  check('attackWeight=3 → 容量 3', window.attackCapacityOf(u, { attackWeight: 3 }) === 3, String(window.attackCapacityOf(u, { attackWeight: 3 })));
  u._finalAttackWeight = 2;
  check('attackWeight=1 + 最终加成2 → 容量 3', window.attackCapacityOf(u, { attackWeight: 1 }) === 3, String(window.attackCapacityOf(u, { attackWeight: 1 })));
  u._finalAttackWeight = -5;
  check('最终加成不会把容量压到 1 以下', window.attackCapacityOf(u, { attackWeight: 1 }) === 1, String(window.attackCapacityOf(u, { attackWeight: 1 })));
}

console.log('\n=== ② mod_attack_weight 动作 (最终攻击容量的加法) ===');
{
  const u = mk(db[3], '测试'); u._finalAttackWeight = 0; u.tempModifiers = {};
  window.executeAction({ action: 'mod_attack_weight', params: { value_base: 2, value_mode: 'fixed' } }, u, null, {});
  check('执行一次 +2 → _finalAttackWeight = 2', u._finalAttackWeight === 2, String(u._finalAttackWeight));
  window.executeAction({ action: 'mod_attack_weight', params: { value_base: 1, value_mode: 'fixed' } }, u, null, {});
  check('再执行 +1 → 累加到 3', u._finalAttackWeight === 3, String(u._finalAttackWeight));
}

console.log('\n=== ③ ammo_is_last 条件 (「消耗了最后的[弹药]」) ===');
{
  const u = mk(db[4], '默尔索');
  const sk = { name: '测试', type: 'attack', ammoType: 'fierce_bullet', ammoCost: 0,
               coins: [{ coinType: 'plus', ammoCost: 1, effects: [] }, { coinType: 'plus', ammoCost: 1, effects: [] }] };
  u._currentSkill = sk;
  const at = (n) => {
    u.statuses = {}; window.addStatus(u, 'fierce_bullet', 0, n);
    return window.checkCondition({ type: 'ammo_is_last', op: '==', value: 1 }, 0, 0, u, null, {});
  };
  check('需求2发 / 剩2发 → "最后一份"成立', at(2) === true, '');
  check('需求2发 / 剩3发 → 不成立', at(3) === false, '');
  check('需求2发 / 剩1发 → 成立 (会消耗掉最后一份, 之后 0 发)',
        at(1) === true, '');
  check('需求2发 / 剩0发 → 不成立', at(0) === false, '');
}

console.log('\n=== ④ 群体技能实战: 容量决定命中几个单位 ===');
const battle = async (capacity, enemySpeeds, enemyGuard) => {
  const tpl = db[3];
  const atk = mk(tpl, '攻击者');
  // 造一个"攻击容量 = capacity"的基础攻击技能
  const sk = JSON.parse(JSON.stringify(atk.skills[0]));
  sk.name = '范围测试技';
  sk.attackWeight = 1;
  sk.effects = []; (sk.coins || []).forEach((c) => { c.effects = []; });
  // ⚠ 必须剥掉 _spMode/_spModeGroup —— 否则 startCombat 的加算/减算切换会把本技能替换回
  //   同组的「骑士的护佑 [加护]」, 范围效果根本不生效 (测试会静默测到别的技能)。
  delete sk._spMode; delete sk._spModeGroup;
  if (capacity !== 1) {
    sk.effects.push({ trigger: 'on_use', action: 'mod_attack_weight',
                      params: { value_base: capacity - 1, value_mode: 'fixed' }, condition: { type: 'none' } });
  }
  atk.skills.push(sk);
  atk._selectedSkill = atk.skills.length - 1;

  const foes = enemySpeeds.map((sp, i) => {
    const f = mk(tpl, '靶' + (i + 1));
    f.currentSpeed = sp;
    // ★ 给靶子换一个"必输的弱攻击技能":
    //   否则镜像同技会拼成 99 回合无胜负 → 主要目标不掉血, 命中数随机。
    //   次要目标默认不拼点(除非用守备技能), 所以它们本来就会被稳定打到。
    const weak = { name: '弱攻', type: 'attack', dmgType: 'slash', affinity: 'wrath',
                   basePower: 1, coinPower: 0, coinCount: 1, attackWeight: 1, effects: [],
                   coins: [{ coinType: 'plus', coinPower: 0, effects: [] }] };
    f.skills.push(weak);
    if (enemyGuard) {
      // 守备技能也一并合成一个"普通(非可拼点)防御", 避免 enhanced 的拼点不确定性
      const g = { name: '弱守', type: 'guard', dmgType: 'slash', affinity: 'wrath',
                  basePower: 1, coinPower: 0, coinCount: 1, attackWeight: 1, effects: [],
                  coins: [{ coinType: 'plus', coinPower: 0, effects: [] }] };
      f.skills.push(g);
      f._selectedSkill = f.skills.length - 1;
    } else {
      f._selectedSkill = f.skills.length - 1;
    }
    return f;
  });
  window.allyTeam = [atk]; window.enemyTeam = foes;
  window.battleGlobals = { totalAmmoConsumed: 0 };
  LOGS.length = 0;
  await window.startCombat();
  return { hit: foes.filter((f) => f.currentHp < f.hp).length, foes, logs: [...LOGS] };
};

const r1 = await battle(1, [3, 5, 7], false);
check('初始容量 1 → 只命中 1 个单位 (普通技能)', r1.hit === 1, '命中 ' + r1.hit + ' 个');
const r3 = await battle(3, [3, 5, 7], false);
check('最终容量 3 → 命中全部 3 个单位', r3.hit === 3, '命中 ' + r3.hit + ' 个');
const r2 = await battle(2, [3, 5, 7], false);
check('最终容量 2 → 命中 2 个单位', r2.hit === 2, '命中 ' + r2.hit + ' 个');
check('群体技能会打出"次要目标"日志',
      r3.logs.some((l) => l.indexOf('群体技能') >= 0 && l.indexOf('次要目标') >= 0),
      (r3.logs.find((l) => l.indexOf('群体技能') >= 0) || '(无)').slice(0, 70));

console.log('\n=== ⑤ 次要目标按速度从低到高自动选取 ===');
{
  // ⚠ startCombat 会 rollSpeed() 覆盖手工设的速度, 且主要目标由 getUnitTarget 决定,
  //   所以"哪个是次要目标"不确定。改为验证**日志顺序里次要目标的速度单调不减** —— 这才是可断言的规则。
  const r = await battle(3, [3, 5, 7], false);
  const secNames = r.logs.filter((l) => l.indexOf('次要目标') >= 0).map((l) => l.split('次要目标').pop().trim());
  const spd = secNames.map((n) => { const f = r.foes.find((x) => x.name === n); return f ? Number(f.currentSpeed) : NaN; });
  const ascending = spd.every((v, i) => i === 0 || spd[i - 1] <= v);
  check('次要目标按速度从低到高排序', secNames.length === 2 && ascending, `${secNames.join(',')} 速度=${spd.join(',')}`);
}

console.log('\n=== ⑥ 次要目标使用守备技能时可应对群体攻击 ===');
{
  const r = await battle(3, [3, 5, 7], true);
  // 主要目标会与守备技能拼点(可拼点防御), 胜败不定 → 它可能不掉血; 但 2 个次要目标必须都被打到。
  check('全体次要目标改守备 → 仍然全部受到群体攻击', r.hit >= 2, '命中 ' + r.hit + ' 个');
  check('群体技能仍会与主要目标拼点 (不是无差别绕开守备)',
        r.logs.some((l) => l.indexOf('拼点') >= 0) || r.hit === 3, '命中 ' + r.hit + ' 个');
}

console.log('\n=== ⑦ 回归: 现有预设全体 attackWeight=1, 不会被误判成群攻 ===');
{
  let bad = 0;
  window.unitDatabase.forEach((u) => (u.skills || []).forEach((s) => { if (Number(s.attackWeight) > 1) bad++; }));
  check('预设数据里 attackWeight>1 的技能数 = 0', bad === 0, String(bad));
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
