/**
 * 奥提斯 黑兽-卯 —— 按 Wiki 人格页(4阶)校正后的行为验证。
 * Wiki 取数: api.php?action=parse&pageid=44769&prop=wikitext&format=xml
 * 运行: node tests\verify-outis.mjs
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
vm.runInThisContext(src, { filename: 'limbussim-outis-bundle.js' });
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

// ★★★ 走真实载入路径: 支援被动是在 applyExtraUnitWikiFixes() 里补进去的, 只在 loadData() 后可见 ★★★
const db = window.unitDatabase;
const outis = db[2];
const mk = (name) => {
  const u = JSON.parse(JSON.stringify(outis));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {};
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};
const foe = mk('靶子');
window.allyTeam = [mk('我方')];
window.enemyTeam = [foe];
const O = mk('奥提斯');
const sk = (pre) => O.skills.find((s) => (s.name || '').startsWith(pre));

console.log('=== ① 数值层: Wiki 4阶 技能威力/硬币威力/修正值 ===');
[['瞬步', 4, 3, 2], ['刺杀', 4, 6, 3], ['刻咒杀剑', 5, 4, 5], ['部分黑兽化', 5, 7, 0]]
  .forEach(([nm, bp, cp, off]) => {
    const s = sk(nm);
    check(`${nm}: ${bp}+(${cp})×${s ? s.coinCount : '?'} 修${off}`,
          !!s && s.basePower === bp && s.coinPower === cp && Number(s.offenseOffset || 0) === off,
          s ? `实际 ${s.basePower}+(${s.coinPower}) 修${s.offenseOffset || 0}` : '(未找到)');
  });

console.log('\n=== ② 刺杀: Wiki 4阶里没有「速度差×破裂强度→伤害%」—— 多余效果必须移除 ===');
{
  const s2 = sk('刺杀');
  const extra = (s2.effects || []).filter((e) => e.action === 'mod_damage_mult');
  check('刺杀 不含 mod_damage_mult', extra.length === 0, `找到 ${extra.length} 条`);
  const s3 = sk('刻咒杀剑');
  const own = (s3.effects || []).find((e) => e.action === 'mod_damage_mult');
  check('刻咒杀剑 仍保留自身的速度差×破裂强度增伤', !!own, '');
}

console.log('\n=== ③ 刺杀: 「下回合」获得迅捷 + 每回合最多2次 ===');
{
  const s2 = sk('刺杀');
  const c1 = s2.coins[0];
  const haste = (c1.effects || []).find((e) => e.params && e.params.status_id === 'haste');
  check('币1 用 gain_status_next_turn (下回合)', !!haste && haste.action === 'gain_status_next_turn',
        haste ? haste.action : '(无)');
  check('币1 标了每回合最多2次', !!haste && haste.params.per_turn_max === 2, '');
  const u = mk('测试'); const t = mk('靶');
  window.executeAction(haste, u, t, {});
  check('生效后写入 nextTurnStatuses 而非本回合',
        window.getStatusVal(u, 'haste') === 0 && (u.nextTurnStatuses.haste || {}).potency === 1,
        `本回合=${window.getStatusVal(u, 'haste')} 下回合=${JSON.stringify(u.nextTurnStatuses.haste || null)}`);
}

console.log('\n=== ④ 刺杀 币2: 速度≥10 → 本硬币伤害 +30% ===');
{
  const dmg = ((sk('刺杀').coins || [])[1].effects || []).find((e) => e.action === 'mod_coin_dmg');
  check('存在该词条且值为 30', !!dmg && Number(dmg.params.value_base) === 30, dmg ? JSON.stringify(dmg.params) : '(无)');
  const u10 = mk('测试'); u10.currentSpeed = 10;
  const u9 = mk('测试'); u9.currentSpeed = 9;
  check('速度10 → 条件成立', window.checkCondition(dmg.condition, 0, 0, u10, foe, {}) === true, '');
  check('速度9 → 条件不成立', window.checkCondition(dmg.condition, 0, 0, u9, foe, {}) === false, '');
}

console.log('\n=== ⑤ 刻咒杀剑 币3: 重复使用-命中时 施加咒杀【迅捷】 ===');
{
  const c3 = sk('刻咒杀剑').coins[2];
  const reuse = (c3.effects || []).filter((e) => e.trigger === 'on_reuse_hit');
  check('存在该词条且目标为咒杀【迅捷】',
        reuse.length === 1 && reuse[0].params.status_id === 'curse_haste', JSON.stringify(reuse.map((e) => e.params.status_id)));
  if (reuse[0]) {
    const u = mk('测试'); const t = mk('靶'); t.statuses = {};
    window.executeAction(reuse[0], u, t, {});
    check('实际施加后目标咒杀【迅捷】层数 = 3', (t.statuses.curse_haste || {}).count === 3,
          'count=' + ((t.statuses.curse_haste || {}).count || 0));
  }
}

console.log('\n=== ⑥ 回归: 原本就正确的部分不动 ===');
{
  const s1 = sk('瞬步');
  check('瞬步 速度差≥3→硬币威力+1',
        (s1.effects || []).some((e) => e.action === 'mod_coin_power' && e.params.value_mode !== 'status_potency'), '');
  check('瞬步 币2 速度≥10 重投',
        (s1.coins[1].effects || []).some((e) => e.action === 'trigger_reuse_coin'), '');
  check('瞬步 无「拼点胜利」词条 (Wiki 4阶确实没有)',
        !(s1.effects || []).some((e) => e.trigger === 'on_clash_win'), '');
  const s4 = sk('部分黑兽化');
  check('四技能 可拼点反击 (subtype=enhanced)', s4.subtype === 'enhanced', String(s4.subtype));
  check('四技能 速度差→基础威力(每2点+1最多+2)',
        (s4.effects || []).some((e) => e.action === 'mod_base_power' && e.params.value_per_stack === 2 && e.params.value_max_limit === 2), '');
  const s3 = sk('刻咒杀剑');
  check('三技能 单方面攻击时施加2层破裂',
        (s3.effects || []).some((e) => e.trigger === 'on_one_sided' && e.params.count_base === 2), '');
}

console.log('\n=== ⑦ 战斗被动「黑兽化[卯]」(Wiki id 1111201) ===');
{
  const P = window.unitDatabase.find((u) => /^奥提斯/.test(u.name || ''));
  const eff = ((P.passives || [])[0] || {}).effects.find((e) => e.action === 'mod_damage_mult');
  check('被动存在 mod_damage_mult', !!eff, '');
  check('每 1 层脚力【卯】+5% (原为 per_stack:20 → 恒 0)',
        !!eff && eff.params.value_per_stack === 1 && eff.params.value_multiplier === 5, eff ? JSON.stringify(eff.params) : '');
  check('上限 +15%', !!eff && eff.params.value_max_limit === 15, '');
  const conds = (eff.condition && eff.condition.conds) || [];
  check('条件为「自身带脚力【卯】且目标带咒杀【迅捷】」',
        eff.condition.type === 'all' && conds.length === 2
        && conds.some((c) => c.target === 'self' && c.status_id === 'foot_power_u')
        && conds.some((c) => c.target === 'target' && c.status_id === 'curse_haste'),
        JSON.stringify(conds));

  // 行为: 直接跑 executeAction 读 tempModifiers
  const run = (selfCnt, targetCurse) => {
    const u = mk('测试'); u.statuses = {}; u.tempModifiers = {};
    if (selfCnt) u.statuses.foot_power_u = { potency: 0, count: selfCnt };
    const t = mk('靶'); t.statuses = {};
    if (targetCurse) t.statuses.curse_haste = { potency: 0, count: targetCurse };
    const ok = window.checkCondition(eff.condition, 0, 0, u, t, {});
    if (!ok) return 0;
    window.executeAction(eff, u, t, {});
    return u.tempModifiers.mod_damage_mult || 0;
  };
  check('脚力1层 + 目标带咒杀 → +5%', run(1, 1) === 5, '+' + run(1, 1));
  check('脚力3层 + 目标带咒杀 → +15%', run(3, 1) === 15, '+' + run(3, 1));
  check('脚力3层 + 目标**不带**咒杀 → +0 (原实现漏了这半个条件)', run(3, 0) === 0, '+' + run(3, 0));
  check('无脚力层数 + 目标带咒杀 → +0', run(0, 1) === 0, '+' + run(0, 1));

  // 良秀的同名被动是**两条独立的 +5%**, 不应被这次改动波及
  const R2 = window.unitDatabase.find((u) => /^良秀/.test(u.name || ''));
  const rEffs = (((R2.passives || [])[0] || {}).effects || []).filter((e) => e.action === 'mod_damage_mult');
  check('良秀同名被动仍是两条独立的 +5% (未被波及)',
        rEffs.length === 2 && rEffs.every((e) => Number(e.params.value_base) === 5),
        JSON.stringify(rEffs.map((e) => e.params.value_base)));
}

console.log('\n=== ⑧ 支援被动「成群之兔」(Wiki id 1111221) ===');
{
  const P = window.unitDatabase.find((u) => /^奥提斯/.test(u.name || ''));
  check('奥提斯共 2 个被动', (P.passives || []).length === 2, String((P.passives || []).length));
  const sup = (P.passives || []).find((p) => p.name === '成群之兔');
  check('支援被动已挂上', !!sup, '');

  // ★ 2026-09-29 支援被动搁置 (用户裁决): 无编队功能前支援被动不生效。
  //   本段从「成群之兔生效」断言改为「搁置语义」: 标记存在 + 三条效果全部不触发。
  const O2 = mk('奥提斯核心');
  const slow = mk('慢队友'); slow.currentSpeed = 2;
  const fast = mk('快队友'); fast.currentSpeed = 9;
  window.allyTeam = [O2, slow, fast];
  const sup2 = (O2.passives || []).find((p) => p.name === '成群之兔');
  check('支援被动(搁置): 「成群之兔」已标记 support', !!(sup2 && sup2.support === true),
    `support=${JSON.stringify(sup2 ? sup2.support : null)}`);

  // ① 回合开始 → 不再挂载体状态
  window.triggerEvents('turn_start', O2, foe);
  check('支援被动(搁置): 回合开始 → 速度最高的队友**不**获得载体状态',
        window.getStatusVal(fast, 'rabbit_swarm') === 0, 'count=' + window.getStatusVal(fast, 'rabbit_swarm'));
  check('慢队友没有被挂上', window.getStatusVal(slow, 'rabbit_swarm') === 0, '');
  check('自身不会被挂上 (只对"友方")', window.getStatusVal(O2, 'rabbit_swarm') === 0, '');

  // ② 该队友出手时 → 无载体 → 无 +10% (机制本体保留, 等编队功能后随 support 解锁)
  const swing = (withRupture) => {
    const t = mk('靶'); t.statuses = {};
    if (withRupture) t.statuses.rupture = { potency: 3, count: 3 };
    fast.tempModifiers = {};
    window.triggerEvents('on_use', fast, t);
    return fast.tempModifiers.mod_damage_mult || 0;
  };
  check('支援被动(搁置): 队友出手 → 伤害不加 (效果随载体挂载一起停用)', swing(true) === 0, '+' + swing(true));

  // ③ 回合结束 → 不再写迅捷
  window.triggerEvents('turn_end', O2, foe);
  check('支援被动(搁置): 回合结束 → 队友下回合**不**获得迅捷',
        !(fast.nextTurnStatuses.haste && fast.nextTurnStatuses.haste.potency === 1),
        JSON.stringify(fast.nextTurnStatuses.haste || null));
}

console.log('\n=== ⑧ 持有型增伤被动端到端 A/B (R17 回归, Wiki 1111201) ===');
{
  // ★ 期望值来源: Wiki「自身每带有1层[脚力【卯】]，使自身造成的伤害+5%(最多+15%)」
  //   3 层脚力 = +15% ⇒ 增伤 delta 必须落在 base×15% 的取整区间 [11,16]。
  //   R17: 原挂 on_hit → 实战从未生效 (delta=0); 只直接 executeAction 是自证, 必须真实战斗 A/B。
  const P = window.unitDatabase.find((u) => /^奥提斯/.test(u.name || ''));
  const pas = (P.passives || []).find((p) => /黑兽化/.test(p.name || ''));
  check('「黑兽化[卯]」挂在 on_before_hit (伤害时点)',
        !!pas && (pas.effects || []).length === 1 && pas.effects[0].trigger === 'on_before_hit',
        pas ? pas.effects[0].trigger : '(无)');

  const SAVED_RANDOM = Math.random;
  Math.random = () => 0.1;
  const LOGS2 = [];
  const realLog = window.log;
  window.log = (m) => LOGS2.push(String(m).replace(/<[^>]+>/g, ''));
  const runBattle = async (withCond) => {
    const atk = mk('奥提斯E2E'); const foe2 = mk('靶E2E');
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
    if (withCond) {
      window.addStatus(atk, 'foot_power_u', 3, 3);   // 自身 3 层[脚力【卯】]
      window.addStatus(foe2, 'curse_haste', 0, 3);   // 目标带[咒杀【迅捷】]
    }
    window.allyTeam = [atk]; window.enemyTeam = [foe2];
    window.battleGlobals = { totalAmmoConsumed: 0 };
    LOGS2.length = 0;
    await window.startCombat();
    return Number((LOGS2.find((l) => /伤害 \(拼点增伤/.test(l)) || '').match(/正面 (\d+) 伤害/)?.[1] || 0);
  };
  (async () => {
    const base = await runBattle(false);
    const withC = await runBattle(true);
    window.log = realLog; Math.random = SAVED_RANDOM;
    check('无条件 基线伤害 = ' + base, base > 0, String(base));
    const delta = withC - base;
    check(`3层脚力+咒杀 → 增伤 delta = ${delta} (期望落在 +11 ~ +16, 即 base×15% 的取整区间)`,
          delta >= 11 && delta <= 16, `实际 ${withC} - ${base} = ${delta}`);
    finish();
  })();
  function finish() {
    console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
    process.exitCode = results.every(Boolean) ? 0 : 1;
  }
}
