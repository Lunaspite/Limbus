/**
 * 良秀 黑兽-卯 —— 按 Wiki 人格页(4阶)校正后的行为验证。
 * Wiki 取数: api.php?action=parse&pageid=44770&prop=wikitext&format=xml
 * 运行: node tests\verify-ryoshu.mjs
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
vm.runInThisContext(src, { filename: 'limbussim-ryoshu-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = () => {};
window.icon = () => '';   // R17 端到端段要用 (handleClashWin 的日志会调它)
window.clearLog = () => {};
// ★★★ 只调用一次 loadData() (N03 去重) ★★★
//   走真实载入路径: 支援被动(部分黑兽化修炼)是在 applyExtraUnitWikiFixes() 里补进去的,
//   只在 loadData() 后可见 —— 全部断言读的都是 window.unitDatabase 这同一份数据。
window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

const db = window.unitDatabase;
const ryoshu = db[1];
const mk = (name) => {
  const u = JSON.parse(JSON.stringify(ryoshu));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {};
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};
const foe = mk('靶子');
window.allyTeam = [mk('我方')];
window.enemyTeam = [foe];
const R = mk('良秀');
const sk = (pre) => R.skills.find((s) => (s.name || '').startsWith(pre));

console.log('=== ① 数值层: Wiki 4阶 技能威力/硬币威力/修正值 ===');
// [技能名, 4阶技能威力, 4阶硬币威力, 修正值]
[['瞬步', 3, 4, 1], ['如镌刻所示', 4, 6, 2], ['以镌刻诅咒之剑刺穿吧', 5, 4, 4], ['脚力。解放。呵。', 5, 8, 1]]
  .forEach(([nm, bp, cp, off]) => {
    const s = sk(nm);
    check(`${nm}: ${bp}+(${cp})×${s ? s.coinCount : '?'} 修${off}`,
          !!s && s.basePower === bp && s.coinPower === cp && Number(s.offenseOffset || 0) === off,
          s ? `实际 ${s.basePower}+(${s.coinPower}) 修${s.offenseOffset || 0}` : '(未找到)');
  });

console.log('\n=== ② 二技能: 迅捷改为「下回合」+ 每回合1次 ===');
{
  const u = mk('测试'); const t = mk('靶');
  u.currentSpeed = 5; t.currentSpeed = 1;
  window.processSkillEffects(sk('如镌刻所示'), 'on_use', u, t);
  check('写入 nextTurnStatuses 而非本回合',
        window.getStatusVal(u, 'haste') === 0 && (u.nextTurnStatuses.haste || {}).potency === 2,
        `本回合=${window.getStatusVal(u, 'haste')} 下回合=${JSON.stringify(u.nextTurnStatuses.haste || null)}`);
  const eff = (sk('如镌刻所示').effects || []).find((e) => e.params && e.params.status_id === 'haste');
  check('标了每回合最多1次', !!eff && eff.params.per_turn_max === 1, '');
}

console.log('\n=== ③ 二技能: 速度差 × 目标[破裂]强度 → 伤害% ===');
{
  const eff = (sk('如镌刻所示').effects || []).find((e) => e.action === 'mod_damage_mult');
  const run = (spd, foeSpd, rupPot) => {
    const u = mk('测试'); const t = mk('靶');
    u.currentSpeed = spd; t.currentSpeed = foeSpd;
    t.statuses = { rupture: { potency: rupPot, count: 3 } };
    u.tempModifiers = {};
    window.executeAction(eff, u, t, {});
    return u.tempModifiers.mod_damage_mult || 0;
  };
  check('速度差4 × 破裂5 = +20%', run(5, 1, 5) === 20, '+' + run(5, 1, 5));
  check('速度不高于目标 → +0', run(1, 5, 5) === 0, '+' + run(1, 5, 5));
  check('超上限 → 封顶 +50%', run(20, 1, 20) === 50, '+' + run(20, 1, 20));
}

console.log('\n=== ④ 二技能「如镌刻所示」: 速度≥10 的附加效果 (Wiki pageid 44770, 4阶) ===');
{
  // ★ 期望值来源: Wiki 4阶逐字原文 (wiki-cache/44770-liangxiu.md):
  //   「{{硬币|1}}{{颜色|命中时}}使目标增加1级破裂强度
  //     {{颜色|命中时}}若自身的速度值不低于10，则对目标施加1层破裂」
  //   → 「速度≥10 → 施加1层破裂」是**硬币1 专属**, 不在技能级(否则硬币2 也会多施加一次)。
  const s2 = sk('如镌刻所示');
  const coin1 = (s2.coins || [])[0];
  const coin2 = (s2.coins || [])[1];

  // ① 技能级不再有这条 (反例断言 —— 防止将来又被挂回技能级)
  const lvlSkill = (s2.effects || []).find((e) => e.trigger === 'on_hit' && e.action === 'apply_status'
                                               && e.params && e.params.status_id === 'rupture');
  check('技能级**不再**有「速度≥10 → 施加1层破裂」(Wiki 限定硬币1)', !lvlSkill,
        lvlSkill ? '仍在技能级: ' + JSON.stringify(lvlSkill.params) : '(已移除)');

  // ② 效果落在硬币1, 且参数/条件与原文一致 (期望值: 原文的"1层"+"速度值不低于10")
  const lvl1 = (coin1.effects || []).find((e) => e.action === 'apply_status' && e.params.status_id === 'rupture'
                                              && e.condition && e.condition.stat === 'speed');
  check('硬币1 存在「速度≥10 → 对目标施加1层破裂」',
        !!lvl1 && Number(lvl1.params.count_base) === 1 && lvl1.condition.op === '>=' && lvl1.condition.value === 10,
        lvl1 ? JSON.stringify(lvl1.params) + ' / ' + JSON.stringify(lvl1.condition) : '(无)');
  check('硬币1 另有「命中时使目标增加1级破裂强度」(强度通道, 与层数分开)',
        (coin1.effects || []).some((e) => e.action === 'apply_status' && e.params.status_id === 'rupture'
                                        && Number(e.params.potency_base) === 1 && !e.condition.stat), '');

  // ③ 正例/反例: 硬币1 的效果 (速度10 → 施加1层; 速度9 → 不施加)
  //   ⚠ executeAction **不判条件**(调用方判) —— 必须先 checkCondition 再执行, 与 triggerEvents 同构。
  const C = (cond, self) => window.checkCondition(cond, 0, 0, self, foe, {});
  const u10 = mk('测试'); u10.currentSpeed = 10;
  const u9 = mk('测试'); u9.currentSpeed = 9;
  check('速度10 → 条件成立', C(lvl1.condition, u10) === true, '');
  check('速度9 → 条件不成立', C(lvl1.condition, u9) === false, '');
  {
    const t = mk('靶'); t.statuses = {};
    if (window.checkCondition(lvl1.condition, 0, 0, u10, t, {})) window.executeAction(lvl1, u10, t, {});
    // R05: 破裂层数必须读原始字段 (getStatusVal 对破裂返回的是强度)
    const cRaw = (t.statuses.rupture && t.statuses.rupture.count) || 0;
    check('正例: 硬币1 命中后目标破裂**层数** = 1', cRaw === 1,
          `raw count=${cRaw} / getStatusVal=${window.getStatusVal(t, 'rupture')}`);
  }
  {
    const t = mk('靶'); t.statuses = {};
    if (window.checkCondition(lvl1.condition, 0, 0, u9, t, {})) window.executeAction(lvl1, u9, t, {});
    const cRaw = (t.statuses.rupture && t.statuses.rupture.count) || 0;
    check('反例: 速度9 → 条件不成立 → 不执行 → 层数 = 0', cRaw === 0, 'raw count=' + cRaw);
  }

  // ④ 反例: 硬币2 把自己的效果全跑一遍 → **不**额外施加破裂层数
  //   (硬币2 的原文只有「速度≥10 → 本硬币伤害+30%」与「命中时 +1级破裂强度」; 后者是强度通道, 不动层数)
  {
    const t = mk('靶'); t.statuses = {};
    (coin2.effects || []).forEach((e) => {
      if (e.trigger !== 'on_hit' && e.trigger !== 'on_coin_toss') return;
      if (window.checkCondition(e.condition, 0, 0, u10, t, {})) window.executeAction(e, u10, t, {});
    });
    const cRaw = (t.statuses.rupture && t.statuses.rupture.count) || 0;
    const pRaw = (t.statuses.rupture && t.statuses.rupture.potency) || 0;
    check('反例: 硬币2 全效果执行 → 破裂**层数**不增加 (仍是 0), 强度+1',
          cRaw === 0 && pRaw === 1, `raw count=${cRaw} potency=${pRaw}`);
    const c2dmg = (coin2.effects || []).find((e) => e.action === 'mod_coin_dmg');
    check('硬币2「速度≥10 → 本硬币伤害+30%」仍在',
          !!c2dmg && Number(c2dmg.params.value_base) === 30, '');
  }
}

console.log('\n=== ⑤ 三技能 币3: 速度增伤 与 重投命中施加咒杀 ===');
{
  const s3 = sk('以镌刻诅咒之剑刺穿吧');
  const c3 = s3.coins[2];
  const dmg = (c3.effects || []).find((e) => e.action === 'mod_coin_dmg');
  check('币3 存在「速度≥10 → 本硬币伤害+30%」', !!dmg && Number(dmg.params.value_base) === 30, '');
  const reuse = (c3.effects || []).filter((e) => e.trigger === 'on_reuse_hit');
  check('币3 重投命中 → 施加咒杀【迅捷】',
        reuse.length === 1 && reuse[0].params.status_id === 'curse_haste', JSON.stringify(reuse.map((e) => e.params.status_id)));
  const reuseEff = reuse[0];
  if (reuseEff) {
    const u = mk('测试'); const t = mk('靶'); t.statuses = {};
    window.executeAction(reuseEff, u, t, {});
    check('实际施加后目标获得咒杀【迅捷】', window.getStatusVal(t, 'curse_haste') === 3, 'count=' + window.getStatusVal(t, 'curse_haste'));
  }
}

console.log('\n=== ⑥ 回归: 原本就正确的部分不动 ===');
{
  const s1 = sk('瞬步');
  check('瞬步 速度差≥3→硬币威力+1',
        (s1.effects || []).some((e) => e.action === 'mod_coin_power' && e.params.value_mode !== 'status_potency'), '');
  check('瞬步 币2 速度≥10 重投',
        (s1.coins[1].effects || []).some((e) => e.action === 'trigger_reuse_coin'), '');
  const s4 = sk('脚力。解放。呵。');
  check('四技能 可拼点反击 (subtype=enhanced)', s4.subtype === 'enhanced', String(s4.subtype));
  check('四技能 速度差→基础威力',
        (s4.effects || []).some((e) => e.action === 'mod_base_power'), '');
  check('四技能 使用时获得3层脚力【卯】',
        (s4.effects || []).some((e) => e.action === 'gain_status' && e.params.status_id === 'foot_power_u' && e.params.count_base === 3), '');
}

console.log('\n=== ⑦ 支援被动「部分黑兽化修炼」(Wiki id 1041121) ===');
{
  const P = window.unitDatabase.find((u) => /^良秀/.test(u.name || ''));
  check('良秀共 2 个被动', (P.passives || []).length === 2, String((P.passives || []).length));
  const sup = (P.passives || []).find((p) => p.name === '部分黑兽化修炼');
  check('支援被动已挂上', !!sup, '');
  check('其效果为「回合结束时使速度最高的友方下回合获得2层迅捷」',
        !!sup && sup.effects[0].action === 'gain_status_next_turn_fastest_ally'
        && sup.effects[0].params.status_id === 'haste' && sup.effects[0].params.potency_base === 2,
        sup ? JSON.stringify(sup.effects[0].params) : '');
  check('支援被动(搁置): 已标记 support', !!sup && sup.support === true,
        sup ? `support=${JSON.stringify(sup.support)}` : '');

  // 编队: 良秀 + 两个速度不同的队友
  const R2 = mk('良秀');
  const slow = mk('慢队友'); slow.currentSpeed = 2;
  const fast = mk('快队友'); fast.currentSpeed = 9;
  window.allyTeam = [R2, slow, fast];
  check('getFastestAlly 选中速度最高的友方', window.getFastestAlly(R2) === fast,
        (window.getFastestAlly(R2) || {}).name);
  window.triggerEvents('turn_end', R2, foe);
  // ★ 2026-09-29 支援被动搁置: 效果临时不生效 (等编队功能)
  check('支援被动(搁置): 队友下回合**不**获得迅捷',
        !(fast.nextTurnStatuses.haste && fast.nextTurnStatuses.haste.potency === 2),
        JSON.stringify(fast.nextTurnStatuses.haste || null));
  check('支援被动(搁置): 本回合也不立刻生效', window.getStatusVal(fast, 'haste') === 0, '');
  check('慢队友没有被波及', !slow.nextTurnStatuses.haste, JSON.stringify(slow.nextTurnStatuses.haste || null));
}

console.log('\n=== ⑧ 持有型增伤被动必须挂在伤害时点 (R17 回归) ===');
{
  // ★ 期望值来源: Wiki 1041101 (pageid 75931 表, trigger=持有)「若自身带有脚力【卯】，则使自身造成的伤害+5%」
  //   → 每一次造成伤害都要 ×1.05, 包括**第一枚硬币**。
  //   R17: 原实现挂 on_hit —— on_hit 在 applyDamage **之后**触发, 且下一枚硬币开始时
  //   tempModifiers 被重置回技能级快照 ⇒ 增伤从未生效(单硬币技能增量恒为 0)。
  const P = window.unitDatabase.find((u) => /^良秀/.test(u.name || ''));
  const pas = (P.passives || []).find((p) => /黑兽化/.test(p.name || ''));
  check('「黑兽化【卯】」两条增伤都挂在 on_before_hit (伤害时点)',
        !!pas && (pas.effects || []).length === 2
             && (pas.effects || []).every((e) => e.trigger === 'on_before_hit' && e.action === 'mod_damage_mult'),
        (pas.effects || []).map((e) => e.trigger).join(','));

  // 端到端: 真实战斗, 单硬币 + 单回合, 隔离出"持有型增伤"的贡献
  //   ⚠ 不能拿良秀现成技能做 A/B: 「脚力。解放。呵。」on_use 自给 3 层脚力, 两个分支条件相同;
  //     多回合又会引入 迅捷/破裂 的二阶差异 → 必须合成"1 硬币、无其它效果"的技能, 只跑第一回合。
  const SAVED_RANDOM = Math.random;
  Math.random = () => 0.1;                        // 全正面 + 固定速度/暴击
  const LOGS2 = [];
  const realLog = window.log;
  window.log = (m) => LOGS2.push(String(m).replace(/<[^>]+>/g, ''));
  const runBattle = async (withFoot) => {
    const atk = mk('良秀E2E'); const foe2 = mk('靶E2E');
    const one = { name: '单硬币测试技', type: 'attack', dmgType: 'slash', affinity: 'wrath',
                  basePower: 40, coinPower: 40, coinCount: 1, attackWeight: 1, effects: [],
                  coins: [{ coinType: 'plus', coinPower: 40, effects: [] }] };
    atk.skills.push(one); atk._selectedSkill = atk.skills.length - 1;
    const weak = { name: '弱攻', type: 'attack', dmgType: 'slash', affinity: 'wrath',
                   basePower: 1, coinPower: 0, coinCount: 1, attackWeight: 1, effects: [],
                   coins: [{ coinType: 'plus', coinPower: 0, effects: [] }] };
    foe2.skills.push(weak); foe2._selectedSkill = foe2.skills.length - 1;
    foe2.resistances = { slash: 1.0, pierce: 1.0, blunt: 1.0 };   // 中性抗性 → firstMult = 1, 比例干净
    atk.statuses = {};
    if (withFoot) window.addStatus(atk, 'foot_power_u', 3, 3);
    window.allyTeam = [atk]; window.enemyTeam = [foe2];
    window.battleGlobals = { totalAmmoConsumed: 0 };
    LOGS2.length = 0;
    await window.startCombat();
    // 只取**第一回合**的硬币伤害 (第一回合里只有攻击者的 1 枚硬币)
    return Number((LOGS2.find((l) => /伤害 \(拼点增伤/.test(l)) || '').match(/正面 (\d+) 伤害/)?.[1] || 0);
  };
  (async () => {
    const base = await runBattle(false);
    const withF = await runBattle(true);
    window.log = realLog; Math.random = SAVED_RANDOM;
    check('无[脚力] 基线伤害 = ' + base, base > 0, String(base));
    // Wiki 规则: 每一次造成伤害 ×1.05 (四舍五入) —— 增伤必须作用在**这一次**伤害上
    // ★ 期望口径来自 Wiki 原文「使自身造成的伤害+5%」→ 增量应 ≈ base × 5%。
    //   引擎在浮点上乘 1.05 后才取整, 且 secondMult 里有少量其它来源(±1%),
    //   所以用**取整区间**断言: delta 必须落在 [+3, +6] ——
    //   R17 修复前 delta = 0 (on_hit 时序 → 从未生效), 双重生效会到 ~+9, 两者都会被抓出来。
    const delta = withF - base;
    check(`有[脚力] → 增伤 delta = ${delta} (期望落在 +3 ~ +6, 即 base×5% 的取整区间)`,
          delta >= 3 && delta <= 6, '实际 ' + withF + ' - ' + base + ' = ' + delta);
    finish();
  })();

  function finish() {
    console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
    process.exitCode = results.every(Boolean) ? 0 : 1;
  }
}

// console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
// process.exitCode = results.every(Boolean) ? 0 : 1;
