/**
 * 浮士德 黑兽-卯魁首 —— 按 Wiki 人格页(4阶)校正后的行为验证。
 * Wiki 取数: api.php?action=parse&pageid=48431&prop=wikitext&format=xml
 * 覆盖本轮补齐的: 速度差×自身天究星刀 / 速度差×目标破裂强度 / 币3速度增伤 /
 *                下回合迅捷 / 咒杀易伤 / 累计失去体力→等级 / 4阶硬币威力。
 * 运行: node tests\verify-faust.mjs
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

const src = ['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-faust-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = () => {};
window.clearLog = () => {};
window.icon = () => '';   // 端到端段要用 (handleClashWin 的日志会调它)
window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

const db = window.unitDatabase;   // 走真实载入路径(loadData 已在上方调用)
const faust = db[0];
const mk = (name) => {
  const u = JSON.parse(JSON.stringify(faust));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {}; u._hpLostTotal = 0;
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};
const foe = mk('靶子');
window.allyTeam = [mk('我方')];
window.enemyTeam = [foe];
const F = mk('浮士德');
const sk = (pre) => F.skills.find((s) => (s.name || '').startsWith(pre));

// 让速度差可控
const setup = (mySpeed, foeSpeed) => { F.currentSpeed = mySpeed; foe.currentSpeed = foeSpeed; F.tempModifiers = {}; };

console.log('=== ① 二技能: 速度差 × 自身[天究星刀]层数 → 伤害% ===');
const f2 = sk('我将开拓道路');
const dmgMult = (u, t) => { u.tempModifiers = {}; window.processSkillEffects(f2, 'on_use', u, t); return u.tempModifiers.mod_damage_mult || 0; };
{
  const u = mk('测试'); const t = mk('靶');
  u.currentSpeed = 5; t.currentSpeed = 1;                 // 速度差 4
  u.statuses.heaven_star_blade = { potency: 0, count: 3 }; // 3 层
  check('速度差4 × 天究星刀3层 = +12%', dmgMult(u, t) === 12, '+' + dmgMult(u, t));
}
{
  const u = mk('测试'); const t = mk('靶');
  u.currentSpeed = 1; t.currentSpeed = 5;                  // 速度更低
  u.statuses.heaven_star_blade = { potency: 0, count: 3 };
  check('速度不高于目标 → 不生效', dmgMult(u, t) === 0, '+' + dmgMult(u, t));
}
{
  const u = mk('测试'); const t = mk('靶');
  u.currentSpeed = 20; t.currentSpeed = 1;                 // 速度差 19
  u.statuses.heaven_star_blade = { potency: 0, count: 9 }; // 19×9 = 171
  check('超过上限 → 封顶 +50%', dmgMult(u, t) === 50, '+' + dmgMult(u, t));
}

console.log('\n=== ② 三/五技能: 速度差 × 目标[破裂]强度 → 伤害% ===');
[['目不能追', 4], ['黑兽-卯 奥义', 4]].forEach(([nm]) => {
  const s = F.skills.find((x) => (x.name || '').startsWith(nm));
  const eff = (s.effects || []).find((e) => e.action === 'mod_damage_mult');
  const u = mk('测试'); const t = mk('靶');
  u.currentSpeed = 6; t.currentSpeed = 2;                  // 速度差 4
  t.statuses.rupture = { potency: 5, count: 3 };           // 破裂强度 5
  u.tempModifiers = {};
  window.executeAction(eff, u, t, {});
  check(`${nm}: 4 × 5 = +20%`, (u.tempModifiers.mod_damage_mult || 0) === 20, '+' + (u.tempModifiers.mod_damage_mult || 0));
});

console.log('\n=== ③ 二技能: 迅捷改为「下回合」+ 每回合1次 ===');
{
  const u = mk('测试'); const t = mk('靶');
  u.currentSpeed = 5; t.currentSpeed = 1;
  window.processSkillEffects(f2, 'on_use', u, t);
  check('写入 nextTurnStatuses 而非本回合 statuses',
        window.getStatusVal(u, 'haste') === 0 && (u.nextTurnStatuses.haste || {}).potency === 2,
        `本回合=${window.getStatusVal(u, 'haste')} 下回合=${JSON.stringify(u.nextTurnStatuses.haste || null)}`);
}

console.log('\n=== ④ 币2: 目标带[咒杀]时本硬币伤害 +50% ===');
{
  const c2 = f2.coins[1];
  const eff = (c2.effects || []).find((e) => e.action === 'mod_coin_dmg');
  check('存在该词条且值为 50', !!eff && Number(eff.params.value_base) === 50, eff ? JSON.stringify(eff.params) : '(无)');
  const C = (cond, self, target) => window.checkCondition(cond, 0, 0, self, target, {});
  const t1 = mk('靶'); t1.statuses.curse_haste = { potency: 0, count: 1 };
  const t2 = mk('靶'); t2.statuses.curse_break = { potency: 0, count: 2 };
  const t3 = mk('靶');
  check('目标带咒杀【迅捷】→ 成立', C(eff.condition, F, t1) === true, '');
  check('目标带咒杀【破】→ 成立', C(eff.condition, F, t2) === true, '');
  check('目标无咒杀 → 不成立', C(eff.condition, F, t3) === false, '');
}

console.log('\n=== ⑤ 币3: 速度≥10 本硬币伤害 +30% ===');
[['目不能追'], ['黑兽-卯 奥义']].forEach(([nm]) => {
  const s = F.skills.find((x) => (x.name || '').startsWith(nm));
  const eff = ((s.coins || [])[2].effects || []).find((e) => e.action === 'mod_coin_dmg');
  check(`${nm} 币3 存在速度增伤词条`, !!eff && Number(eff.params.value_base) === 30, '');
});
{
  const s = F.skills.find((x) => (x.name || '').startsWith('目不能追'));
  const eff = (s.coins[2].effects || []).find((e) => e.action === 'mod_coin_dmg');
  const u = mk('测试'); u.currentSpeed = 10; u.tempModifiers = {};
  u._coinDmgMod = 0;
  // 硬币级 mod_coin_dmg 由 battle_system 的硬币循环处理, 这里直接断言条件
  check('速度10 → 条件成立', window.checkCondition(eff.condition, 0, 0, u, foe, {}) === true, '');
  u.currentSpeed = 9;
  check('速度9 → 条件不成立', window.checkCondition(eff.condition, 0, 0, u, foe, {}) === false, '');
}

console.log('\n=== ⑥ 币3 重复使用-命中时 施加咒杀 ===');
{
  const s3 = F.skills.find((x) => (x.name || '').startsWith('目不能追'));
  const s5 = F.skills.find((x) => (x.name || '').startsWith('黑兽-卯 奥义'));
  const reuse3 = (s3.coins[2].effects || []).filter((e) => e.trigger === 'on_reuse_hit');
  const reuse5 = (s5.coins[2].effects || []).filter((e) => e.trigger === 'on_reuse_hit');
  check('三技能 重投命中 → 施加咒杀【迅捷】',
        reuse3.length === 1 && reuse3[0].params.status_id === 'curse_haste', JSON.stringify(reuse3.map(e => e.params.status_id)));
  check('五技能 重投命中 → 施加咒杀【破】+【迅捷】',
        reuse5.length === 2 && reuse5.map((e) => e.params.status_id).sort().join(',') === 'curse_break,curse_haste',
        JSON.stringify(reuse5.map(e => e.params.status_id)));
}

console.log('\n=== ⑦ 四技能/七技能: 累计失去体力 → 攻击/防御等级 ===');
{
  const f4 = sk('遵命');
  const off = (f4.effects || []).find((e) => e.action === 'mod_offense_level');
  check('四技能 存在累计失去体力→攻击等级词条', !!off, '');
  const lv = (u) => { u.tempModifiers = {}; window.executeAction(off, u, foe, {}); return u.tempModifiers.mod_offense_level || 0; };
  const u0 = mk('测试'); u0._hpLostTotal = 0;
  check('未失血 → +0', lv(u0) === 0, '+' + lv(u0));
  const u1 = mk('测试'); u1._hpLostTotal = u1.hp * 0.35;   // 3 个 10%
  check('失去35%体力 → +3', lv(u1) === 3, '+' + lv(u1));
  const u2 = mk('测试'); u2._hpLostTotal = u2.hp * 2.0;    // 20 个 10%
  check('失去200%体力 → 封顶 +6', lv(u2) === 6, '+' + lv(u2));
}
{
  const f4 = sk('遵命');
  const bp = (f4.effects || []).find((e) => e.action === 'mod_base_power');
  check('四技能 存在速度差→基础威力词条', !!bp, '');
  const bpv = (spd, foeSpd) => {
    const u = mk('测试'); u.currentSpeed = spd; const t = mk('靶'); t.currentSpeed = foeSpd;
    u.tempModifiers = {};
    window.executeAction(bp, u, t, {});
    return u.tempModifiers.mod_base_power || 0;
  };
  check('速度差1 → +0 (每2点才+1)', bpv(3, 2) === 0, '+' + bpv(3, 2));
  check('速度差2 → +1', bpv(4, 2) === 1, '+' + bpv(4, 2));
  check('速度差6 → +2 (封顶)', bpv(8, 2) === 2, '+' + bpv(8, 2));
}
{
  const f7 = sk('超速护卫');
  check('七技能 4阶硬币威力 = +10', f7.coinPower === 10 && f7.coins[0].coinPower === 10,
        `skill=${f7.coinPower} coin=${f7.coins[0].coinPower}`);
  const def = (f7.effects || []).find((e) => e.action === 'mod_defense_level');
  check('七技能 存在累计失去体力→防御等级词条', !!def, '');
  const u = mk('测试'); u._hpLostTotal = u.hp * 0.25; u.tempModifiers = {};
  window.executeAction(def, u, foe, {});
  check('失去25%体力 → 防御等级 +2', (u.tempModifiers.mod_defense_level || 0) === 2, '+' + (u.tempModifiers.mod_defense_level || 0));
}

console.log('\n=== ⑧ 每回合次数上限 ===');
{
  const c3 = F.skills.find((x) => (x.name || '').startsWith('目不能追')).effects.find((e) => e.action === 'gain_status' && e.params.status_id === 'cover_defense');
  const prot = sk('超速护卫').effects.find((e) => e.action === 'gain_status' && e.params.status_id === 'protection');
  check('援护防御 标了每回合最多1次', !!c3 && c3.params.per_turn_max === 1, '');
  check('守护 标了每回合最多1次', !!prot && prot.params.per_turn_max === 1, '');
}

console.log('\n=== ⑨ 战斗被动「黑兽化【卯】/卯 魁首」(Wiki id 1021202) 的速度加伤 ===');
{
  const P = window.unitDatabase.find((u) => /^浮士德/.test(u.name || ''));
  const eff = ((P.passives || []).find((p) => /黑兽化/.test(p.name)) || {}).effects
    .find((e) => e.action === 'mod_damage_mult' && e.params && e.params.value_stat === 'speed_diff');
  check('被动存在速度差→伤害词条', !!eff, '');
  check('每 1 点速度差 +2% (原为 +1%)',
        !!eff && Number(eff.params.value_multiplier) === 2 && eff.params.value_per_stack === 1,
        eff ? JSON.stringify(eff.params) : '');
  check('上限 +10%', !!eff && eff.params.value_max_limit === 10, '');
  const run = (diff) => {
    const u = mk('测试'); const t = mk('靶');
    u.currentSpeed = 5 + diff; t.currentSpeed = 5;
    u.tempModifiers = {};
    window.executeAction(eff, u, t, {});
    return u.tempModifiers.mod_damage_mult || 0;
  };
  check('速度差3 → +6%', run(3) === 6, '+' + run(3));
  check('速度差8 → +10%(封顶)', run(8) === 10, '+' + run(8));
  check('速度差0 → +0', run(0) === 0, '+' + run(0));
}

console.log('\n=== ⑩ 支援被动「快刀」(Wiki id 1021221) ===');
{
  const P = db.find((u) => /^浮士德/.test(u.name || ''));
  const fast = (P.passives || []).find((p) => p.name === '快刀');
  check('支援被动「快刀」已实现', !!fast);
  check('回合开始把载体状态挂给速度最高的友方',
        !!fast && fast.effects[0].action === 'gain_status_fastest_ally'
             && fast.effects[0].params.status_id === 'fast_blade', '');
  const mark = window.getStatusDef('fast_blade');
  check('载体状态 fast_blade 存在', !!mark);
  check('载体结算: 造成[破裂]伤害 → 下回合获得1层[攻击等级提升](每回合最多3次)',
        !!mark && mark.events[0].action === 'gain_status_next_turn'
             && mark.events[0].params.status_id === 'attack_up'
             && Number(mark.events[0].params.per_turn_max) === 3
             && mark.events[0].condition.type === 'rupture_dealt', '');

  // 行为: 真实 on_hit 钩子 (mark 挂在速度最高的友方身上, 由该队友自己出手结算)
  const run = (ruptureDealt, times) => {
    const holder = mk('队友'); holder.statuses = {}; holder.nextTurnStatuses = {}; holder._perTurnCounters = {};
    window.addStatus(holder, 'fast_blade', 0, 1);
    holder._coinRuptureDealt = ruptureDealt;
    for (let i = 0; i < times; i++) window.triggerEvents('on_hit', holder, foe, {});
    return (holder.nextTurnStatuses.attack_up && holder.nextTurnStatuses.attack_up.potency) || 0;
  };
  check('造成破裂伤害1次 → 下回合+1层', run(true, 1) === 1, String(run(true, 1)));
  check('造成破裂伤害5次 → 被"每回合最多3次"截到 3', run(true, 5) === 3, String(run(true, 5)));
  check('未造成破裂伤害 → 不获得', run(false, 3) === 0, String(run(false, 3)));

  // 引擎侧判定口: rupture_dealt 读的是"本枚硬币打出过破裂伤害", 与"目标还有没有破裂层数"无关
  {
    const u = mk('测试'); u._coinRuptureDealt = true;
    check('rupture_dealt 条件: 打出过 → 成立',
          window.checkCondition({ type: 'rupture_dealt', op: '==', value: 1 }, 0, 0, u, foe, {}) === true, '');
    u._coinRuptureDealt = false;
    check('rupture_dealt 条件: 未打出 → 不成立',
          window.checkCondition({ type: 'rupture_dealt', op: '==', value: 1 }, 0, 0, u, foe, {}) === false, '');
    // ⚠ 关键反例: 破裂层数已被消耗到 0, 但本次确实打出了破裂伤害 → 仍须成立
    const v = mk('受害'); v.statuses = {}; v.currentHp = v.hp;
    const atk = mk('攻击者'); atk.statuses = {}; atk.tempModifiers = {}; atk.currentSpeed = 5; v.currentSpeed = 5;
    window.addStatus(v, 'rupture', 3, 1);
    const s = { name: '测试', type: 'attack', dmgType: 'slash', affinity: 'wrath',
                basePower: 20, coinPower: 0, coinCount: 1, attackWeight: 1, effects: [],
                coins: [{ coinType: 'plus', coinPower: 0, effects: [] }] };
    window.applyDamage(s, atk, v, 0, true, 0, false, 0);
    check('反例: 打出破裂伤害的那一击(层数被扣到0)仍判定为"造成了破裂伤害"',
          atk._coinRuptureDealt === true && window.getStatusVal(v, 'rupture') === 0,
          `flag=${atk._coinRuptureDealt} rupture=${window.getStatusVal(v, 'rupture')}`);
  }
}

console.log('\n=== ⑪ 持有型增伤被动端到端 A/B (R17 回归, Wiki 1021202) ===');
{
  // ★ 期望值来源: Wiki「若自身的速度值高于目标，则每高于目标1点，使自身造成的伤害+2%(最多+10%)」
  //   速度差 8 → 8×2%=16% → 封顶 +10% ⇒ 增伤 delta 必须落在 base×10% 的取整区间 [7,12]。
  //   R17: 原挂 turn_start 且 processTurnStart 的 target 为 null → speed_diff 恒 0 → 实战从未生效。
  const P = window.unitDatabase.find((u) => /^浮士德/.test(u.name || ''));
  const pas = (P.passives || []).find((p) => /黑兽化/.test(p.name || ''));
  check('「黑兽化【卯】/卯魁首」的速度加伤挂在 on_before_hit (伤害时点, 需真实 target)',
        !!pas && pas.effects.some((e) => e.action === 'mod_damage_mult' && e.trigger === 'on_before_hit'),
        pas ? pas.effects.map((e) => e.trigger + ':' + e.action).join(',') : '(无)');

  const SAVED_RANDOM = Math.random;
  Math.random = () => 0.1;
  const LOGS2 = [];
  const realLog = window.log;
  window.log = (m) => LOGS2.push(String(m).replace(/<[^>]+>/g, ''));
  const runBattle = async (withSpeed) => {
    const atk = mk('浮士德E2E'); const foe2 = mk('靶E2E');
    const one = { name: '单硬币测试技', type: 'attack', dmgType: 'slash', affinity: 'wrath',
                  basePower: 40, coinPower: 40, coinCount: 1, attackWeight: 1, effects: [],
                  coins: [{ coinType: 'plus', coinPower: 40, effects: [] }] };
    atk.skills.push(one); atk._selectedSkill = atk.skills.length - 1;
    const weak = { name: '弱攻', type: 'attack', dmgType: 'slash', affinity: 'wrath',
                   basePower: 1, coinPower: 0, coinCount: 1, attackWeight: 1, effects: [],
                   coins: [{ coinType: 'plus', coinPower: 0, effects: [] }] };
    foe2.skills.push(weak); foe2._selectedSkill = foe2.skills.length - 1;
    foe2.resistances = { slash: 1.0, pierce: 1.0, blunt: 1.0 };
    atk.statuses = {}; foe2.statuses = {};
    // ⚠ calculateStats 会从 speedMinBase 重算 speedMin (含 haste/bind), 直接改 speedMin 会被冲掉。
    if (withSpeed) { atk.speedMinBase = 9; atk.speedMaxBase = 10; foe2.speedMinBase = 1; foe2.speedMaxBase = 2;
      atk.speedMin = 9; atk.speedMax = 10; foe2.speedMin = 1; foe2.speedMax = 2; }
    window.allyTeam = [atk]; window.enemyTeam = [foe2];
    window.battleGlobals = { totalAmmoConsumed: 0 };
    LOGS2.length = 0;
    await window.startCombat();
    return Number((LOGS2.find((l) => /伤害 \(拼点增伤/.test(l)) || '').match(/正面 (\d+) 伤害/)?.[1] || 0);
  };
  (async () => {
    const base = await runBattle(false);
    const withS = await runBattle(true);
    window.log = realLog; Math.random = SAVED_RANDOM;
    check('速度差0 基线伤害 = ' + base, base > 0, String(base));
    const delta = withS - base;
    check(`速度差8 → 增伤 delta = ${delta} (期望落在 +7 ~ +12, 即 base×10% 封顶的取整区间)`,
          delta >= 7 && delta <= 12, `实际 ${withS} - ${base} = ${delta}`);
    finish();
  })();
  function finish() {
    console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
    process.exitCode = results.every(Boolean) ? 0 : 1;
  }
}


console.log('\n=== ⑫ counter 技能的「修正值」参与**攻击等级差**补点 (N04, Wiki《技能与拼点》) ===');
{
  // ★ 原文(逐字, wiki-cache/技能与拼点-counter修正值.md):
  //   「反击和强化反击类型守备技能的最终点数则使用双方攻击等级差值进行修正补点」
  //   → counter 作为**防御方**拼点时, 它的修正值(offenseOffset)必须计入等级差;
  //     N04 修正前走 skillDefense(防御等级+defenseOffset) → 修正值被丢掉。
  const SAVED_RANDOM = Math.random; Math.random = () => 0.1;
  const atk = mk('浮士德N04'); atk.offenseLevel = 60;
  const ko = sk('遵命');                       // counter, 修+2
  check('遵命是 counter 且修正值在 offenseOffset',
        ko.type === 'counter' && Number(ko.offenseOffset || 0) === 2,
        'type=' + ko.type + ' 修=' + ko.offenseOffset);
  const rollAsDefender = (foeOffense, withOffset) => {
    const foeX = mk('靶N04'); foeX.offenseLevel = foeOffense;
    foeX._currentSkill = foeX.skills[0];
    const skSnapshot = JSON.parse(JSON.stringify(ko));
    if (!withOffset) skSnapshot.offenseOffset = 0;
    return window.rollSkill(skSnapshot, atk, foeX, skSnapshot.coins, true).val;   // rollSkill 返回 {val}
  };
  // 对手(含其技能修+1)有效攻击等级 59: 计入+2 → 差值 62-59=3 → 补点 1;
  //   不计入 → 防御等级路径 58-59=-1 → 补点 0 (防御方等级差可为负, max(0,…) 后为 0)
  const withOff = rollAsDefender(58, true);
  const withoutOff = rollAsDefender(58, false);
  check('counter 拼点(防御方)计入修正值: 差值正好多 1 点补点', withOff - withoutOff === 1,
        '计入=' + withOff + ' 不计入=' + withoutOff);
  Math.random = SAVED_RANDOM;
}

console.log('\n=== ⑬ 浮士德 黑兽-卯魁首：4 阶数值 + 「战斗开始」时点 (Wiki pageid 48431, 取数见 wiki-cache/48431-faust.md) ===');
{
  const fu = window.unitDatabase.find((u) => /浮士德/.test(u.name));
  const S = (nm) => fu.skills.find((s) => s.name === nm);
  // (1) 4 阶「技能威力 +（硬币威力）× 硬币数 / 修正值」—— 全部以 Wiki 4 阶列为准
  const TABLE = [['瞬步', 3, 4, 1], ['我将开拓道路，主公。', 4, 6, 2], ['目不能追，耳未可及。', 5, 4, 3],
                 ['黑兽-卯 奥义-云解显现', 5, 4, 4], ['遵命', 5, 4, 2], ['超速护卫', 4, 10, 2]];
  TABLE.forEach(([nm, bp, cp, off]) => {
    const s = S(nm);
    if (!s) { check(`技能「${nm}」存在`, false); return; }
    const coinsOk = (s.coins || []).length > 0 && (s.coins || []).every((c) => c.coinPower === cp);
    const offGot = Number(s.offenseOffset || 0) + Number(s.defenseOffset || 0); // 守备技能走 defenseOffset
    check(`4阶 ${nm} = ${bp}+(${cp})×${s.coinCount} 修+${off}`,
          s.basePower === bp && s.coinPower === cp && coinsOk && offGot === off,
          `base=${s.basePower} coin=${s.coinPower} 硬币级=${(s.coins || []).map((c) => c.coinPower).join('/')} off=${s.offenseOffset} def=${s.defenseOffset}`);
  });
  // (2) 4 阶新写的「每高于目标 2 点 → +1（最多+2）」条款（3 阶是"至少2点→定值+1"，勿回退）
  const per2 = (nm, action) => {
    const e = (S(nm).effects || []).find((x) => x.action === action && x.params && x.params.value_mode === 'stat_diff');
    return !!e && e.params.value_per_stack === 2 && e.params.value_max_limit === 2;
  };
  check('目不能追: 速度差每2点→硬币威力+1(≤2)', per2('目不能追，耳未可及。', 'mod_coin_power'));
  check('云解显现: 速度差每2点→硬币威力+1(≤2)', per2('黑兽-卯 奥义-云解显现', 'mod_coin_power'));
  check('遵命: 速度差每2点→基础威力+1(≤2)', per2('遵命', 'mod_base_power'));
  const rup10 = (S('黑兽-卯 奥义-云解显现').effects || [])
    .find((e) => e.params && e.params.value_mode === 'status_potency' && e.params.value_status_id === 'rupture');
  check('云解显现: 目标每10级[破裂]强度→硬币威力+1(≤2)',
        !!rup10 && rup10.params.value_per_stack === 10 && rup10.params.value_max_limit === 2,
        JSON.stringify(rup10 && rup10.params));
  // (3) 目标③ 空壳：守备技能不得再有恒 0 的攻击等级修正（哨兵 verify-effects-noop 之外的单点锁）
  const dead = (S('超速护卫').effects || []).filter((e) => e.action === 'mod_offense_level' && Number(e.params && e.params.value_base || 0) === 0 && (e.params || {}).value_mode === 'fixed');
  check('超速护卫: 无恒 0 的 mod_offense_level 空壳', dead.length === 0, '命中 ' + dead.length);
  // (4) 「战斗开始 → 1层[援护防御](每回合最多1次)」：引擎原先无技能级事件 ⇒ 只能挂"使用时";
  //     现补 SKILL_UNIT_TRIGGERS 后可挂 turn_start。行为断言：**不使用该技能**也应获得，且不叠加。
  const cds = (nm) => (S(nm).effects || []).find((e) => e.action === 'gain_status' && e.params && e.params.status_id === 'cover_defense');
  check('目不能追/遵命: 援护防御挂在技能级 turn_start（非使用时）',
        (cds('目不能追，耳未可及。') || {}).trigger === 'turn_start' && (cds('遵命') || {}).trigger === 'turn_start',
        `目不能追=${(cds('目不能追，耳未可及。') || {}).trigger} 遵命=${(cds('遵命') || {}).trigger}`);
  const u = JSON.parse(JSON.stringify(fu));
  u.statuses = {}; u.isStaggered = false; u._perTurnCounters = {}; u._perSkillCounters = {}; u._perBattleCounters = {};
  window.allyTeam = [u]; window.enemyTeam = [JSON.parse(JSON.stringify(fu))]; window.battleGlobals = { totalAmmoConsumed: 0 };
  window.triggerEvents('turn_start', u, null);
  const c1 = Number(((u.statuses || {}).cover_defense || {}).count || 0);
  window.triggerEvents('turn_start', u, null);
  const c2 = Number(((u.statuses || {}).cover_defense || {}).count || 0);
  check('技能级 turn_start 真的会求值：未使用技能即获得[援护防御] 且每回合封顶 1 层',
        c1 === 1 && c2 === 1, `首轮=${c1} 同回合再次=${c2}`);
}
