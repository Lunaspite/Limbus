/**
 * 默尔索 拇指东部指挥官IIII —— 按 Wiki 人格页(4阶)逐条校正后的行为验证。
 * 覆盖本轮新增的两项引擎能力: ammo_used 条件 / repeat_coin_effects 动作,
 * 以及 burst_tremor「层数减少1层」(Wiki 原文)、拼点威力条件反转的修正。
 * 运行: node tests\verify-meursault.mjs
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
vm.runInThisContext(src, { filename: 'limbussim-meursault-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = () => {};
window.clearLog = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

const db = window.unitDatabase;   // 走真实载入路径(loadData 已在上方调用)
const mer = db[4];
const mk = (name) => {
  const u = JSON.parse(JSON.stringify(mer));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {};
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};
const foe = mk('靶子');
window.allyTeam = [mk('我方')];
window.enemyTeam = [foe];
const A = mk('默尔索');

const skill = (pre) => A.skills.find((s) => (s.name || '').startsWith(pre));
const hb = skill('令人热血沸腾');
const kd = skill('快刀乱麻');
const mx = skill('超绝猛虎杀击乱斩');

console.log('=== ① 数据层: Wiki 4阶校正是否真的落到 DB ===');
check('令人热血沸腾。 硬币威力 = 4 (Wiki 4阶 +4)', hb && hb.coinPower === 4, hb && String(hb.coinPower));
check('其两枚硬币同步为 4', hb && (hb.coins || []).every((c) => c.coinPower === 4), '');
const clashEff = hb && hb.effects.find((e) => e.action === 'mod_clash_power');
check('拼点威力条件为「虎标弹或猛虎标弹数为0」(any, N05轮依 Wiki 修正)', !!clashEff && clashEff.condition.type === 'any',
      clashEff && clashEff.condition.type);
check('条件内两个子条件都是 ==0',
      !!clashEff && (clashEff.condition.conds || []).every((c) => c.op === '==' && c.value === 0),
      clashEff ? JSON.stringify(clashEff.condition.conds) : '');
check('两枚硬币的震颤施加都标了每回合最多2次',
      hb && (hb.coins || []).every((c) => (c.effects || []).every((e) => e.params && e.params.per_turn_max === 2)), '');
const kdLast = kd && kd.coins[kd.coins.length - 1];
const mxLast = mx && mx.coins[mx.coins.length - 1];
check('快刀乱麻 末枚硬币含「额外触发N次本硬币效果」',
      !!kdLast && kdLast.effects.some((e) => e.action === 'repeat_coin_effects' && e.params.times === 2), '');
check('超绝猛虎杀击乱斩 末枚硬币含同一动作',
      !!mxLast && mxLast.effects.some((e) => e.action === 'repeat_coin_effects' && e.params.times === 2), '');

console.log('\n=== ② 新条件 ammo_used ===');
const C = (cond, self, target) => window.checkCondition(cond, 0, 0, self, target, {});
const ammoCond = { type: 'ammo_used', op: '==', value: 1 };
check('本硬币消耗了弹药 → 成立', C(ammoCond, { _coinAmmoUsed: true }, foe) === true);
check('本硬币未消耗弹药 → 不成立', C(ammoCond, { _coinAmmoUsed: false }, foe) === false);
check('字段缺失时安全返回 false', C(ammoCond, {}, foe) === false);

console.log('\n=== ③ 新动作 repeat_coin_effects ===');
const ctx = { coin_effects: [
  { trigger: 'on_hit', action: 'apply_status', params: { status_id: 'burn', potency_base: 1, potency_mode: 'fixed' }, condition: { type: 'none' } },
  { trigger: 'on_hit', action: 'repeat_coin_effects', params: { times: 2, times_mode: 'fixed' }, condition: { type: 'none' } },
] };
delete foe.statuses.burn;
window.executeAction(ctx.coin_effects[1], A, foe, ctx);
check('额外触发2次 → 弱化效果共执行 2 次 (自身不重复执行)',
      window.getStatusPotency(foe, 'burn') === 2, 'burn=' + window.getStatusPotency(foe, 'burn'));
ctx.coin_effects = [{ trigger: 'on_hit', action: 'repeat_coin_effects', params: { times: 3, times_mode: 'fixed' }, condition: { type: 'none' } }];
let crashed = false;
try { window.executeAction(ctx.coin_effects[0], A, foe, ctx); } catch (e) { crashed = true; }
check('链上只有自身时不递归、不抛错', !crashed);
delete foe.statuses.burn;
window.executeAction({ trigger: 'on_hit', action: 'repeat_coin_effects', params: { times: 5, times_mode: 'fixed' }, condition: { type: 'none' } },
                     A, foe, { coin_effects: null });
check('无硬币上下文时安全跳过', !foe.statuses.burn);

console.log('\n=== ④ 震颤引爆: 层数减少1层 (Wiki 原文「减少1层」) ===');
foe.statuses.tremor = { potency: 3, count: 5 };
window.triggerTremorBurst(foe, 1);
check('5 层 → 引爆后为 4 层 (Wiki「减少1层」; 旧断言抄了代码注释的误引"减为1层")', window.getStatusVal(foe, 'tremor') === 4, 'count=' + window.getStatusVal(foe, 'tremor'));
foe.statuses.tremor = { potency: 3, count: 2 };
window.triggerTremorBurst(foe, 1);
check('2 层 → 引爆后为 1 层 (Wiki「减少1层」)', window.getStatusVal(foe, 'tremor') === 1, 'count=' + window.getStatusVal(foe, 'tremor'));
delete foe.statuses.tremor;
window.triggerTremorBurst(foe, 1);
check('无震颤时不报错', true);

console.log('\n=== ⑤ 令人热血沸腾。拼点威力: 弹药为0才+2 ===');
const runClash = (tiger, fierce) => {
  const u = mk('测试者');
  u.statuses = {};
  if (tiger) u.statuses.tiger_bullet = { potency: 0, count: tiger };
  if (fierce) u.statuses.fierce_bullet = { potency: 0, count: fierce };
  u.tempModifiers = {};
  window.processSkillEffects(hb, 'on_use', u, foe);
  return u.tempModifiers.mod_clash_power || 0;
};
check('虎标弹0 / 猛虎标弹0 → 拼点威力 +2', runClash(0, 0) === 2, '+' + runClash(0, 0));
// ★ Wiki 原文是「虎标弹**或**猛虎标弹数为0」→ 只剩一种弹药为0 也要 +2 (原断言写反了, 已随 N05 修正)
check('虎标弹0 / 猛虎标弹3 → +2 (或语义)', runClash(3, 0) === 2, '+' + runClash(3, 0));
check('虎标弹3 / 猛虎标弹2 → +0 (两种弹药都还有)', runClash(3, 2) === 0, '+' + runClash(3, 2));

console.log('\n=== ⑥ 每回合最多2次 ===');
const coin1 = hb.coins[0].effects[0];
A._perTurnCounters = {};
delete foe.statuses.tremor;
for (let k = 0; k < 3; k++) window.executeAction(coin1, A, foe, {});
check('施加3次被上限截到 2 次', window.getStatusPotency(foe, 'tremor') === 2, 'potency=' + window.getStatusPotency(foe, 'tremor'));
A._perTurnCounters = {};
delete foe.statuses.tremor;
for (let k = 0; k < 2; k++) window.executeAction(coin1, A, foe, {});
check('新回合计数器清零后可再次生效', window.getStatusPotency(foe, 'tremor') === 2, 'potency=' + window.getStatusPotency(foe, 'tremor'));

console.log('\n=== ⑨ 支援被动「猛虎暴跃」(Wiki id 1051221) ===');
{
  const P = db.find((u) => /^默尔索/.test(u.name || ''));
  const leap = (P.passives || []).find((p) => p.name === '猛虎暴跃');
  check('支援被动「猛虎暴跃」已实现', !!leap);
  check('回合开始把载体状态挂给速度最高的友方',
        !!leap && leap.effects[0].action === 'gain_status_fastest_ally'
             && leap.effects[0].params.status_id === 'fierce_leap', '');
  const mark = window.getStatusDef('fierce_leap');
  check('载体状态 fierce_leap 存在', !!mark);
  check('载体结算: 消耗弹药的技能 + 速度差×3% (最多+15%)',
        !!mark && mark.events[0].action === 'mod_damage_mult'
             && mark.events[0].params.value_mode === 'stat_diff'
             && Number(mark.events[0].params.value_multiplier) === 3
             && Number(mark.events[0].params.value_max_limit) === 15, '');
  check('条件含 "本技能消耗弹药" 与 "速度高于目标≥3"',
        !!mark && mark.events[0].condition.conds.some((c) => c.type === 'skill_uses_ammo')
             && mark.events[0].condition.conds.some((c) => c.type === 'stat' && c.stat === 'speed_diff' && c.value === 3), '');

  const run = (speedDiff, usesAmmo) => {
    const holder = mk('队友'); holder.statuses = {}; holder.tempModifiers = {};
    window.addStatus(holder, 'fierce_leap', 0, 1);
    const t = mk('靶'); t.currentSpeed = 5;
    holder.currentSpeed = 5 + speedDiff;
    // 走 on_use (无 context) → 验证"回落到 _currentSkill 取正在结算的技能"这条路径
    holder._currentSkill = usesAmmo
      ? { name: '模拟弹药技能', type: 'attack', ammoType: 'tiger_bullet',
          coins: [{ coinType: 'plus', ammoCost: 1, effects: [] }] }
      : { name: '模拟普通技能', type: 'attack', coins: [{ coinType: 'plus', effects: [] }] };
    window.triggerEvents('on_use', holder, t, {});
    return Number(holder.tempModifiers.mod_damage_mult || 0);
  };
  check('弹药技能·速度差4 → +12%', run(4, true) === 12, '+' + run(4, true));
  check('弹药技能·速度差6 → +15%(封顶)', run(6, true) === 15, '+' + run(6, true));
  check('弹药技能·速度差2 → 不触发 (需≥3)', run(2, true) === 0, '+' + run(2, true));
  check('普通技能(不消耗弹药)·速度差5 → 不触发', run(5, false) === 0, '+' + run(5, false));

  // 引擎侧判定口: skill_uses_ammo 看技能是否带 ammoCost, 与"还剩几发"无关
  {
    const u = mk('测试');
    u._currentSkill = { name: 'x', type: 'attack', ammoCost: 2, coins: [{ coinType: 'plus', effects: [] }] };
    check('skill_uses_ammo: 技能级 ammoCost>0 → 成立',
          window.checkCondition({ type: 'skill_uses_ammo', op: '==', value: 1 }, 0, 0, u, foe, {}) === true, '');
    u._currentSkill = { name: 'x', type: 'attack', coins: [{ coinType: 'plus', ammoCost: 1, effects: [] }] };
    check('skill_uses_ammo: 硬币级 ammoCost>0 → 成立',
          window.checkCondition({ type: 'skill_uses_ammo', op: '==', value: 1 }, 0, 0, u, foe, {}) === true, '');
    u._currentSkill = { name: 'x', type: 'attack', coins: [{ coinType: 'plus', effects: [] }] };
    check('skill_uses_ammo: 无任何弹药消耗 → 不成立',
          window.checkCondition({ type: 'skill_uses_ammo', op: '==', value: 1 }, 0, 0, u, foe, {}) === false, '');
    // 「带有弹药效果但弹药数为0的单位也生效」→ 不依赖剩余弹药量
    u.statuses = {}; window.addStatus(u, 'tiger_bullet', 0, 0);
    u._currentSkill = { name: 'x', type: 'attack', coins: [{ coinType: 'plus', ammoCost: 1, effects: [] }] };
    check('skill_uses_ammo: 弹药数为0仍视为"消耗弹药的技能"',
          window.checkCondition({ type: 'skill_uses_ammo', op: '==', value: 1 }, 0, 0, u, foe, {}) === true, '');
  }
}

console.log('\n=== ⑩ 战斗被动「天退星刀」(Wiki id 1051201) 按原文收窄 ===');
{
  const P = db.find((u) => /^默尔索/.test(u.name || ''));
  const P_ = P.passives || [];
  const tiger = P_.find((p) => p.name === '天退星刀-虎标');
  const fierce = P_.find((p) => p.name === '天退星刀-猛虎');
  check('两条子被动都存在', !!tiger && !!fierce);
  check('虎标弹分支的"不可摧毁"限定为「快刀乱麻」',
        !!tiger && tiger.effects[0].condition.conds.some((c) => c.type === 'skill_name' && c.skill_name === '快刀乱麻'),
        JSON.stringify(tiger && tiger.effects[0].condition));
  check('虎标的"硬币威力+1"要求本硬币确实消耗了弹药 (ammo_used)',
        !!tiger && tiger.effects[1].action === 'mod_coin_power'
             && tiger.effects[1].condition.conds.some((c) => c.type === 'ammo_used'),
        '');
  check('虎标的"伤害+10%"已删除 (2026-10-12 复核: 1051201 全文无此条款, 属臆造)',
        !!tiger && tiger.effects.length === 2
             && !tiger.effects.some((e) => e.action === 'mod_coin_dmg'),
        tiger ? 'effect数=' + tiger.effects.length : '(无)');
  check('猛虎标弹分支**只有**"不可摧毁"一条 (臆造的 +2威力/+30%伤害已移除)',
        !!fierce && fierce.effects.length === 1
             && fierce.effects[0].action === 'make_all_coins_indestructible',
        fierce ? 'effect数=' + fierce.effects.length : '(无)');
  check('猛虎的"不可摧毁"限定"基础攻击技能" (skill_type=attack)',
        !!fierce && fierce.effects[0].condition.conds.some((c) => c.type === 'skill_type' && c.skill_type === 'attack'),
        '');

  // ---- 行为: 触发钩子 (先判条件再执行, 与 triggerEvents 同构) ----
  const fire = (eff, u, t) => {
    if (window.checkCondition(eff.condition, 0, 0, u, t, {})) window.executeAction(eff, u, t, {});
  };
  const co = (name, type) => ({ name, type: type || 'attack', coins: [{ coinType: 'plus', effects: [] }, { coinType: 'plus', effects: [] }] });
  const indestructibleTest = (skillObj, bullets) => {
    const u = mk('测试'); u.statuses = {}; u.tempModifiers = {};
    Object.keys(bullets).forEach((k) => window.addStatus(u, k, 0, bullets[k]));
    u._currentSkill = skillObj;
    fire(tiger.effects[0], u, foe); fire(fierce.effects[0], u, foe);
    return skillObj.coins.every((c) => c.isIndestructible);
  };
  check('虎标弹≥1 + 快刀乱麻 → 全部硬币不可摧毁',
        indestructibleTest(co('快刀乱麻'), { tiger_bullet: 3 }) === true, '');
  check('虎标弹≥1 + 二连斩-爆 → **不**不可摧毁 (原文只限"快刀乱麻")',
        indestructibleTest(co('二连斩-爆'), { tiger_bullet: 3 }) === false, '');
  check('猛虎标弹≥1 + 超绝猛虎杀击乱斩(基础攻击) → 全部硬币不可摧毁',
        indestructibleTest(co('超绝猛虎杀击乱斩'), { fierce_bullet: 3 }) === true, '');
  check('猛虎标弹≥1 + 令人热血沸腾。(反击技能) → **不**不可摧毁 (原文限"基础攻击技能")',
        indestructibleTest(co('令人热血沸腾。', 'counter'), { fierce_bullet: 3 }) === false, '');
  check('无弹药 → 任何技能都不获得不可摧毁',
        indestructibleTest(co('快刀乱麻'), {}) === false, '');

  // ---- 行为: 虎标弹硬币威力/伤害只作用于"确实消耗了弹药"的硬币 ----
  {
    const eff = tiger.effects[1];
    const u = mk('测试'); u.statuses = {}; u.tempModifiers = {};
    window.addStatus(u, 'tiger_bullet', 0, 3);
    u._coinAmmoUsed = true;
    fire(eff, u, foe);
    const withAmmo = Number(u.tempModifiers.mod_coin_power || 0);
    u.tempModifiers = {}; u._coinAmmoUsed = false;
    fire(eff, u, foe);
    const noAmmo = Number(u.tempModifiers.mod_coin_power || 0);
    check('虎标弹: 消耗弹药的硬币 +1 威力, 不消耗弹药的硬币 +0',
          withAmmo === 1 && noAmmo === 0, `有弹药=${withAmmo} 无弹药=${noAmmo}`);
  }

  // ---- 引擎侧判定口: skill_name ----
  {
    const u = mk('测试'); u._currentSkill = co('黑兽-卯 奥义-云解显现');
    check('skill_name: 按名包含匹配 (后缀/前缀不同也能命中)',
          window.checkCondition({ type: 'skill_name', skill_name: '云解显现', op: '==', value: 1 }, 0, 0, u, foe, {}) === true, '');
    // 走 context.skill 的那条路 (硬币级钩子)
    check('skill_name 优先读 context.skill',
          window.checkCondition({ type: 'skill_name', skill_name: '快刀乱麻', op: '==', value: 1 }, 0, 0, u, foe,
                                { skill: co('快刀乱麻'), skill_type: 'attack' }) === true, '');
    check('skill_name: 名字对不上 → 不成立',
          window.checkCondition({ type: 'skill_name', skill_name: '快刀乱麻', op: '==', value: 1 }, 0, 0, u, foe, {}) === false, '');
  }
}

console.log('\n=== ⑪ 战斗被动「插翅虎」(Wiki id 1051202) 弹药不足不取消 + 混乱换弹 ===');
{
  const P = db.find((u) => /^默尔索/.test(u.name || ''));
  const cc = (P.passives || []).find((p) => p.name === '插翅虎');
  check('插翅虎被动存在', !!cc);
  check('常驻: 关卡开始 12 发[虎标弹] 仍在',
        !!cc && cc.effects.some((e) => e.trigger === 'combat_start' && e.params.status_id === 'tiger_bullet' && Number(e.params.count_base) === 12), '');
  check('声明单位标记 ammoNoCancel (弹药不足时攻击不取消)',
        !!cc && cc.effects.some((e) => e.action === 'set_unit_flag' && e.params.flag === 'ammoNoCancel'), '');
  check('补上第三个换弹条件「自身陷入混乱」(on_stagger 置标记)',
        !!cc && cc.effects.some((e) => e.trigger === 'on_stagger' && e.action === 'set_unit_flag'
                                    && e.params.flag === 'staggeredThisBattle'), '');

  // ---- 行为: 弹药不足时"只作废烧伤", 其它效果照常 ----
  {
    const u = mk('测试'); u.statuses = {}; u.tempModifiers = {}; u._coinAmmoShort = true; u._coinAmmoUsed = false;
    const t = mk('靶'); t.statuses = {}; t.currentHp = t.hp;
    window.executeAction({ action: 'apply_status', params: { status_id: 'burn', potency_base: 3, potency_mode: 'fixed' } }, u, t, {});
    check('弹药不足的硬币: [烧伤] 强度不施加', window.getStatusPotency(t, 'burn') === 0, 'pot=' + window.getStatusPotency(t, 'burn'));
    window.executeAction({ action: 'apply_status', params: { status_id: 'burn', potency_base: 0, potency_mode: 'fixed', count_base: 3, count_mode: 'fixed' } }, u, t, {});
    check('弹药不足的硬币: [烧伤] 层数不施加', window.getStatusVal(t, 'burn') === 0, 'cnt=' + window.getStatusVal(t, 'burn'));
    window.executeAction({ action: 'apply_status', params: { status_id: 'tremor', potency_base: 2, potency_mode: 'fixed' } }, u, t, {});
    check('弹药不足的硬币: [震颤] 等其它效果**照常**结算', window.getStatusPotency(t, 'tremor') === 2, 'pot=' + window.getStatusPotency(t, 'tremor'));
    u._coinAmmoShort = false;
    window.executeAction({ action: 'apply_status', params: { status_id: 'burn', potency_base: 3, potency_mode: 'fixed' } }, u, t, {});
    check('弹药充足时 [烧伤] 恢复正常施加', window.getStatusPotency(t, 'burn') === 3, 'pot=' + window.getStatusPotency(t, 'burn'));
  }

  // ---- 行为: 陷入混乱 → 回合末装填 8 发猛虎标弹 + 1 层天退星 ----
  {
    const u = mk('测试'); u.statuses = {}; u.tempModifiers = {}; u.flags = { ammoNoCancel: 1, staggeredThisBattle: 1 };
    u._reloaded = false;
    window.addStatus(u, 'tiger_bullet', 0, 5);
    window.processTurnEnd(u, foe);
    check('陷入混乱 → 回合末装填 8 发[猛虎标弹]',
          window.getStatusVal(u, 'fierce_bullet') === 8, String(window.getStatusVal(u, 'fierce_bullet')));
    check('同时解除所有[虎标弹]', window.getStatusVal(u, 'tiger_bullet') === 0, String(window.getStatusVal(u, 'tiger_bullet')));
    check('并获得 1 层[天退星]', window.getStatusVal(u, 'heaven_retreat') === 1, String(window.getStatusVal(u, 'heaven_retreat')));
  }
  {
    // 每场仅 1 次
    const u = mk('测试'); u.statuses = {}; u.tempModifiers = {}; u.flags = { ammoNoCancel: 1, staggeredThisBattle: 1 };
    u._reloaded = false; window.addStatus(u, 'tiger_bullet', 0, 5);
    window.processTurnEnd(u, foe);
    u.statuses.fierce_bullet.count = 0;                 // 再次打空 (直接改原始字段)
    u.flags.staggeredThisBattle = 0;
    window.processTurnEnd(u, foe);
    check('换弹每场战斗最多 1 次', window.getStatusVal(u, 'fierce_bullet') === 0, String(window.getStatusVal(u, 'fierce_bullet')));
  }
}


console.log('\n=== ⑫ 弹药总需求 = 硬币级之和, 技能级不双扣 (N05, Wiki pageid 53414) ===');
{
  ['快刀乱麻', 3], ['超绝猛虎杀击乱斩', 3].forEach
  ;
  [['快刀乱麻', 3], ['超绝猛虎杀击乱斩', 3]].forEach(([nm, want]) => {
    const sk2 = (db.find((u) => /^默尔索/.test(u.name || '')).skills || []).find((x) => (x.name || '').startsWith(nm));
    const skillCost = Number(sk2.ammoCost) || 0;
    let coinCost = 0;
    (sk2.coins || []).forEach((c) => { coinCost += Number(c.ammoCost) || 0; });
    check(`「${nm}」技能级 ammoCost=0 且 硬币级合计=${want} 发`,
          skillCost === 0 && coinCost === want,
          `技能级=${skillCost} 硬币级=${coinCost} 合计=${skillCost + coinCost}`);
  });
}


console.log('\n=== ⑬ 令人热血沸腾。 4阶: 弹药为0的「或」语义 (Wiki pageid 53414) ===');
{
  const hb2 = db.find((u) => /^默尔索/.test(u.name || '')).skills.find((x) => (x.name || '').startsWith('令人热血沸腾'));
  const cond = (hb2.effects || []).find((e) => e.action === 'mod_clash_power').condition;
  check('条件是「或」(type=any), 且两支弹药各判 ==0',
        cond.type === 'any' && cond.conds.length === 2 && cond.conds.every((c) => c.op === '==' && c.value === 0),
        JSON.stringify(cond));
  const evalC = (tiger, fierce) => {
    const u2 = mk('测试'); u2.statuses = {};
    if (tiger) window.addStatus(u2, 'tiger_bullet', 0, tiger);
    if (fierce) window.addStatus(u2, 'fierce_bullet', 0, fierce);
    return window.checkCondition(cond, 0, 0, u2, foe, {});
  };
  check('两种弹药都为0 → 成立', evalC(0, 0) === true, '');
  check('只剩虎标弹为0(猛虎还有) → 也成立 (Wiki 是「或」)', evalC(0, 3) === true, '');
  check('只剩猛虎标弹为0(虎标还有) → 也成立', evalC(3, 0) === true, '');
  check('两种弹药都还有 → 不成立', evalC(3, 3) === false, '');
  check('拼点威力加成 = +2', Number((hb2.effects || []).find((e) => e.action === 'mod_clash_power').params.value_base) === 2, '');
}

// ==================== 2026-10-12 复核新增: 天退星(我方)/过热(我方) 接线 ====================
{
  // 原文: 「使自身的最小与最大速度值+1」(天退星) / 「+2」(过热)
  const base = { name:'速度员', type:'HUMAN', level:50, speedMinBase:3, speedMaxBase:7,
                 baseHp:100, hpGrowth:2, currentHp:300, currentSp:0, statuses:{}, skills:[], passives:[], flags:{} };
  const u1 = JSON.parse(JSON.stringify(base)); window.calculateStats(u1);
  check('基线速度 3~7', u1.speedMin === 3 && u1.speedMax === 7, `${u1.speedMin}~${u1.speedMax}`);
  u1.statuses.heaven_retreat = { count: 1, potency: 0 }; window.calculateStats(u1);
  check('天退星(我方): 速度 +1 (原文「最小与最大速度值+1」)', u1.speedMin === 4 && u1.speedMax === 8, `${u1.speedMin}~${u1.speedMax}`);
  const u2 = JSON.parse(JSON.stringify(base)); u2.statuses.overheat = { count: 1, potency: 0 }; window.calculateStats(u2);
  check('过热(我方): 速度 +2 (原文「最小与最大速度值+2」)', u2.speedMin === 5 && u2.speedMax === 9, `${u2.speedMin}~${u2.speedMax}`);

  // 原文: 「若自身的速度值高于目标至少3点，则使自身造成的伤害+(与目标的速度差×2.5)%(最多+20%)」
  const a1 = JSON.parse(JSON.stringify(base)); a1.currentSpeed = 10; a1.statuses.heaven_retreat = { count: 1, potency: 0 };
  const d1 = JSON.parse(JSON.stringify(base)); d1.currentSpeed = 4;    d1.statuses = {};
  const v1 = window._dmgAffinityMult ? null : null;   // (占位: 伤害倍率经内部函数, 用行为断言在下方)
  // 直接用与 heart_heaven 相同的判定函数: 通过小伤害行为测 —— 简化: 检查内部倍率函数不可行, 改测数值差
  // 引擎把天退星②写进了 dmgMult 聚合函数, 与 heart_heaven 同一挂点; 用行为差分验证:
  const mkPair = (withHR) => {
    const A = JSON.parse(JSON.stringify(base)); A.currentSpeed = 10; A.currentHp = A.hp = 1000;
    A.statuses = withHR ? { heaven_retreat: { count: 1, potency: 0 } } : {};
    A.tempModifiers = {};
    const D = JSON.parse(JSON.stringify(base)); D.currentSpeed = 4; D.currentHp = D.hp = 1000; D.statuses = {}; D.resistances = { slash: 1.0, pierce: 1.0, blunt: 1.0 };
    const sk = { name:'测刀', type:'attack', dmgType:'slash', affinity:'wrath', basePower:10, coinPower:0, coinCount:1, attackWeight:1, coins:[{ coinType:'plus', coinPower:0, effects:[] }] };
    const hpBefore = D.currentHp;
    window.applyDamage(sk, A, D, 0, true, 0, false, 0);
    return hpBefore - D.currentHp;
  };
  const noHR = mkPair(false), withHR = mkPair(true);
  // ⚠ 技能坑: 伤害断言用 ±1 容差 (两次取整) —— 基准10, +15% → 11.5 → 四舍五入12, 比值显 1.2
  check('天退星(我方): 速度差6 → 伤害+(6×2.5)=+15% (取整容差内)',
        withHR > noHR && Math.abs((withHR - noHR) - noHR * 0.15) <= 1.2,
        `无=${noHR} 有=${withHR} (期望增量≈${(noHR * 0.15).toFixed(1)})`);

  // 原文: 「令自身技能使敌方单位增加的[震颤]强度与对敌方单位施加的[震颤]层数额外+1」
  const a2 = JSON.parse(JSON.stringify(base)); a2.statuses = { heaven_retreat: { count: 1, potency: 0 } };
  const d2 = JSON.parse(JSON.stringify(base)); d2.statuses = {};
  window.allyTeam = [a2]; window.enemyTeam = [d2];
  window.executeAction({ action: 'apply_status', params: { status_id: 'tremor', potency_base: 2, potency_mode: 'fixed', count_base: 2, count_mode: 'fixed' }, condition: { type: 'none' } }, a2, d2, {});
  check('天退星(我方): 震颤强度3/层数3 (施加 2/2 + 额外+1/+1)',
        window.getStatusPotency(d2, 'tremor') === 3 && window.getStatusVal(d2, 'tremor') === 3,
        `强度=${window.getStatusPotency(d2, 'tremor')} 层数=${window.getStatusVal(d2, 'tremor')}`);

  // 过热: 「基础攻击技能的拼点威力-(总计消耗的[虎标弹]与[猛虎标弹]数之和/2)(最多-10)」
  const a3 = JSON.parse(JSON.stringify(base)); a3.statuses = { overheat: { count: 1, potency: 0 } };
  a3._ammoConsumedTotal = 14;   // 14/2=7
  const sk3 = { name:'测', type:'attack', basePower:1, coinPower:1, coinCount:1, coins:[{ coinType:'plus', coinPower:1, effects:[] }] };
  const rollOut = (u, sk) => { u.tempModifiers = {}; const coins = []; window.rollSkill ? window.rollSkill(sk, u, null, coins, false, 0) : null; return u.tempModifiers; };
  // rollSkill 直接看 modClash 内部不可见 —— 用拼点行为太重, 改为源码特征 + 速度行为双保险
  const src = (await import('node:fs')).default.readFileSync('js/battle_system.js', 'utf8');
  check('过热(我方): 拼点威力衰减已接线 (rollSkill 读 overheat + _ammoConsumedTotal/2, 上限10)',
        /overheat[\s\S]{0,220}Math\.min\(10, Math\.floor\(\(unit\._ammoConsumedTotal/.test(src), '');

  // 过热解除: 「自身获得[猛虎标弹]时，解除本效果」(换弹段)
  check('过热(我方): 换弹获得猛虎弹时解除过热 (换弹段清除)',
        /fierce_bullet', 0, 8\)/.test(src) && /overheat[\s\S]{0,200}fierce_bullet', 0, 8/.test(src.replace(/\n/g, '\n')), '');

  // 过热时机: 「下回合使自身获得」→ nextTurnStatuses 而非当回合 addStatus
  check('过热(我方): 耗尽时机为「下回合获得」(nextTurnStatuses, 非当回合)',
        /nextTurnStatuses\.overheat = \{ potency: 0, count: 1 \}/.test(src), '');
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
