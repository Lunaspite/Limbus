/**
 * verify-witch.mjs —— 魔女岛 橘雪莉「充能 → 怪力 → 怪力_g」资源链回归（目标轮 47）
 *
 * 断言依据 = 数据侧接线（units_yukari.js 魔女被动区）：
 *   · 怪力魔法: on_status_gain → redirect_status_gain{from:charge, normal_id:power_fist, witch_id:power_fist_g}
 *              on_consume   → potency_per_consumed{threshold:10, potency:1, status_ids:'power_fist,power_fist_g'}
 *              on_use       → gain_status charge 1
 *              turn_start   → 拥有 power_fist/power_fist_g 时获得 clash_power_up
 *   · 大魔女的诅咒: 首次获得 witch_yukari → convert_status{power_fist → power_fist_g, mode:1}
 *   · 残缺的感知: dmgTakenMult 0.5 / spFloor -40（未魔女化时）
 *   · 技能 A！A！O！: on_use consume_status{power_fist, count 10, max_consume 10, allow_partial 1}
 * 运行: node tests\verify-witch.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const el = () => ({ style: {}, dataset: {}, innerHTML: '', textContent: '', value: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {},
  insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [], focus() {}, getContext: () => null });
globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, addEventListener() {}, body: el(), head: el() };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
vm.runInThisContext(['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: 'witch-bundle.js' });
globalThis.sleep = () => Promise.resolve();
let LOGS = [];
window.log = (m) => LOGS.push(String(m).replace(/<[^>]+>/g, ''));
window.clearLog = () => {};
window.clashPanelStart = () => {}; window.clashPanelRound = () => {}; window.clashPanelCoinLoss = () => {};
window.clashPanelEnd = () => {}; window.updateBattleUI = () => {}; window.icon = () => '';
window.loadData();

const results = [];
const check = (l, c, e = '') => { results.push(!!c); console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${e ? '  → ' + e : ''}`); };
const db = window.unitDatabase;
const W = db.find((u) => /魔女/.test(u.name));
const D = db.find((u) => /罗佳/.test(u.name));
const mk = (src, name) => {
  const c = JSON.parse(JSON.stringify({ ...src, name }));
  c.statuses = {}; c.flags = c.flags || {}; c.nextTurnStatuses = {}; c.isStaggered = false;
  window.calculateStats(c); c.currentHp = c.hp; c.currentSp = 0;
  if (window.initUnitState) window.initUnitState(c);
  return c;
};
const a = mk(W, '魔女'), b = mk(D, '靶子');
window.allyTeam = [a]; window.enemyTeam = [b];
window.battleGlobals = { totalAmmoConsumed: 0, allySinResources: {}, enemySinResources: {} };
// 触发被动登记（passive 触发器 → 写入 flags）
window.triggerEvents('passive', a, null, {});

check('残缺的感知: 承伤倍率 0.5', Number(a.flags.dmgTakenMult) === 0.5, `dmgTakenMult=${a.flags.dmgTakenMult}`);
check('残缺的感知: 理智下限 -40（未魔女化）', Number(a.flags.spFloor) === -40, `spFloor=${a.flags.spFloor}`);
check('残缺的感知: 混乱阈值前移倍率 0.5', Number(a.flags.staggerShiftMult) === 0.5, `staggerShiftMult=${a.flags.staggerShiftMult}`);

// ① 充能 → 怪力（未魔女化: normal_id）
{
  const before = window.getStatusVal(a, 'power_fist');
  window.addStatus(a, 'charge', 0, 5);
  const after = window.getStatusVal(a, 'power_fist');
  check('怪力魔法: [充能] → [怪力]（未魔女化走 normal_id）', after > before, `怪力 ${before}→${after}，充能残留=${window.getStatusVal(a, 'charge')}`);
}
// ② 魔女化时 → power_fist_g
{
  const before = window.getStatusVal(a, 'power_fist_g');
  window.addStatus(a, 'witch_yukari', 0, 1);
  const after = window.getStatusVal(a, 'power_fist_g');
  check('大魔女的诅咒: 首次魔女化 → [怪力] 转化为 [怪力_g]', after > before, `怪力_g ${before}→${after}`);
}
// ③ on_consume: potency_per_consumed —— 用**实战**验证（合成 context 的键名与引擎读取口径不同，故走真实链路）
//    （断言并入下方 ④ 的 A！A！O！ 战斗：消耗 10 层后应出现「[累计消耗] … 强度+1」且怪力强度确实上升）
// ④ 技能 A！A！O！: 消耗 10 层怪力
{
  const c = mk(W, '魔女2'), d = mk(D, '靶子2');
  window.allyTeam = [c]; window.enemyTeam = [d];
  window.addStatus(c, 'power_fist', 3, 15);
  c.speedMinBase = 20; c.speedMaxBase = 20; d.speedMinBase = 1; d.speedMaxBase = 1;
  const gIdx = d.skills.findIndex((s) => s.type === 'guard' || s.type === 'counter');
  const si = c.skills.findIndex((s) => /A！A！O！/.test(s.name));
  c._selectedSkill = si; c._selectedTarget = 0; if (gIdx >= 0) d._selectedSkill = gIdx;
  window.battleGlobals = { totalAmmoConsumed: 0, allySinResources: {}, enemySinResources: {} };
  LOGS = [];
  await window.startCombat();
  const consumed = LOGS.filter((l) => /消耗/.test(l));
  check('A！A！O！: 消耗 10 层 [怪力]（allow_partial）', consumed.some((l) => /消耗 10/.test(l)), consumed.slice(0, 2).join(' | ') || '(无消耗日志)');
  check('A！A！O！: 实际扣减 怪力 层数', window.getStatusVal(c, 'power_fist') < 15, `剩余=${window.getStatusVal(c, 'power_fist')}`);
  // ③ 直接触发 on_consume，隔离战场结算，验证"强度真实落账"
  //   （战场里随后读到 0 属正常：A！A！O！ 的**硬币级** consume 又扣一次 → 层数归零 → 强度清零）
  {
    const u3 = mk(W, '魔女3'), t3 = mk(D, '靶子3');
    window.allyTeam = [u3]; window.enemyTeam = [t3];
    window.addStatus(u3, 'power_fist', 3, 15);
    u3._consumedById = { power_fist: 10 };
    window.triggerEvents('on_consume', u3, t3, { consumedAmount: 10 });
    check('怪力魔法: 累计消耗达阈值 10 → [力] 强度真实 +1（3→4）',
      window.getStatusPotency(u3, 'power_fist') === 4,
      `强度=${window.getStatusPotency(u3, 'power_fist')} 里程碑=${JSON.stringify(u3._consumedMilestone || null)}`);
  }
}

// ⑤ 侦探的直觉: 回合开始 → 速度最高的敌方获得 [反驳]
//   ★ 轮 93 更新: mod README 原文为「反驳: 最大层数5 / **回合结束时，本效果层数-1**」
//     ⇒ 引擎已把 `refute.decay` 从 `none` 改为 `count_per_turn 1`。
//     因此**不能再断言"战后仍在"**（1 层会在同回合末衰减掉）——改为两层断言：
//       ① 回合开始那一刻确实挂上（直接触发 turn_start 读值 = 绝对口径）
//       ② 完整一回合里日志出现过"施加 [反驳]"，且回合末按原文衰减为 0
{
  const c = mk(W, '魔女4'), d = mk(D, '靶子4');
  window.allyTeam = [c]; window.enemyTeam = [d];
  c.speedMinBase = 1; c.speedMaxBase = 1; c.currentSpeed = 1;
  d.speedMinBase = 20; d.speedMaxBase = 20; d.currentSpeed = 20;
  // ★ 2026-09-29: 侦探的直觉已接线「持有 嫉妒×2、傲慢×2」—— 资源不足→不挂 / 足→挂
  //   ⚠ battleGlobals.sinResources 是 allySinResources 的别名(startCombat 里一次性赋值)，
  //     测试手工构造时必须**同时带上两个键**(同引用)，否则 checkCondition 读到 undefined。
  // ⓪ 反例: 资源不足 → 不挂 [反驳]（先跑，避免覆盖正例的资源池）
  {
    const cN = mk(W, '魔女4n'), dN = mk(D, '靶子4n');
    window.allyTeam = [cN]; window.enemyTeam = [dN];
    cN.speedMinBase = 1; cN.speedMaxBase = 1; cN.currentSpeed = 1;
    dN.speedMinBase = 20; dN.speedMaxBase = 20; dN.currentSpeed = 20;
    window.battleGlobals = { totalAmmoConsumed: 0, allySinResources: { envy: 2, pride: 1 }, enemySinResources: {}, sinResources: { envy: 2, pride: 1 } };
    window.triggerEvents('turn_start', cN, dN);
    check('侦探的直觉(反例): 傲慢资源不足 → 不挂 [反驳]', window.getStatusVal(dN, 'refute') === 0,
      `refute=${window.getStatusVal(dN, 'refute')}`);
  }
  // ① 正例: 资源齐备 → 挂 [反驳]
  window.allyTeam = [c]; window.enemyTeam = [d];   // ★ 恢复阵营 (反例块换过)
  const _res4 = { envy: 2, pride: 2 };
  window.battleGlobals = { totalAmmoConsumed: 0, allySinResources: _res4, enemySinResources: {}, sinResources: _res4 };
  LOGS = [];
  window.triggerEvents('turn_start', c, d);          // 回合开始那一刻
  check('侦探的直觉: 回合开始给"速度最高的敌方"挂 [反驳]（层数=1）',
    window.getStatusVal(d, 'refute') === 1,
    `靶子反驳层数=${window.getStatusVal(d, 'refute')}`);

  // ② 完整一回合: 开局资源池为 0（startCombat 重建）→ 持有条件不满足 → **不应**施加
  //   (★ 资源齐备时的施加已由 ① 正例覆盖; 此处断言的正是"持有条件"语义本身)
  const c2 = mk(W, '魔女4b'), d2 = mk(D, '靶子4b');
  window.allyTeam = [c2]; window.enemyTeam = [d2];
  c2.speedMinBase = 1; c2.speedMaxBase = 1; c2.currentSpeed = 1;
  d2.speedMinBase = 20; d2.speedMaxBase = 20; d2.currentSpeed = 20;
  const gIdx = d2.skills.findIndex((s) => s.type === 'guard' || s.type === 'counter');
  c2._selectedSkill = 0; c2._selectedTarget = 0; if (gIdx >= 0) d2._selectedSkill = gIdx;
  LOGS = [];
  await window.startCombat();
  check('侦探的直觉: 开局罪孽资源为0 → 不施加[反驳]（持有条件生效）',
    !LOGS.some((l) => /施加 \[反驳\]/.test(l)),
    LOGS.filter((l) => /反驳/.test(l)).join(' | ') || '(无, 符合预期)');
  check('反驳: 回合结束时层数-1（mod README: 最大层数5 / 回合结束-1）',
    window.getStatusVal(d2, 'refute') === 0,
    `战后反驳层数=${window.getStatusVal(d2, 'refute')}`);
}

// ⑥ 支援被动「让我们开始大调查吧!」—— ★ 2026-09-29 起搁置（用户裁决）★
//   游戏里支援被动只在角色**不上场、在后台**时生效；引擎没有编队功能 →
//   支援被动统一打 support 标记，triggerEvents 跳过 → 临时不生效，等编队功能再启用。
//   本段断言相应反转为「搁置语义」：标记存在 + 效果确实不生效。
{
  const c = mk(W, '魔女5'), d = mk(D, '靶子5');
  window.allyTeam = [c]; window.enemyTeam = [d];
  window.battleGlobals = { totalAmmoConsumed: 0, allySinResources: {}, enemySinResources: {} };
  LOGS = [];
  const sp = (c.passives || []).find((p) => /支援被动/.test(p.name));
  check('支援被动(搁置): 「让我们开始大调查吧!」已标记 support', !!(sp && sp.support === true),
    `support=${JSON.stringify(sp ? sp.support : null)}`);
  window.triggerEvents('combat_start', c, null);
  check('支援被动(搁置): 战斗开始不生效 → 友方无 [嫉妒增伤]', !c.statuses.envy_dmg_up,
    `envy_dmg_up=${JSON.stringify(c.statuses.envy_dmg_up || null)}`);
  check('支援被动(搁置): 战斗开始不生效 → 友方无 [充能力场]',
    !c.statuses.charge_field || (c.statuses.charge_field.count || 0) === 0,
    `charge_field=${JSON.stringify(c.statuses.charge_field || null)}`);
}

// ⑦ 大魔女的诅咒: 魔女因子累积 + 三条件魔女化（每场一次）
{
  const c = mk(W, '魔女6'), d = mk(D, '靶子6');
  window.allyTeam = [c]; window.enemyTeam = [d];
  window.battleGlobals = { totalAmmoConsumed: 0, allySinResources: {}, enemySinResources: {} };
  const wf0 = window.getStatusVal(c, 'witch_factor');
  window.triggerEvents('on_hit', c, d, {});
  const wf1 = window.getStatusVal(c, 'witch_factor');
  window.triggerEvents('on_stagger_recover', c, d, {});
  const wf2 = window.getStatusVal(c, 'witch_factor');
  check('大魔女的诅咒: 命中 +3 层[魔女因子]', wf1 >= wf0 + 3, `${wf0}→${wf1}`);
  check('大魔女的诅咒: 混乱恢复 +10 层[魔女因子]', wf2 >= wf1 + 10, `${wf1}→${wf2}`);
  c.currentSp = -40;
  window.triggerEvents('turn_start', c, d, {});
  check('大魔女的诅咒: 理智≤-35 → 回合开始获得[魔女化-橘雪莉]', window.getStatusVal(c, 'witch_yukari') > 0,
    `witch_yukari=${window.getStatusVal(c, 'witch_yukari')} sp=${c.currentSp}`);
  const w1 = window.getStatusVal(c, 'witch_yukari');
  window.triggerEvents('turn_start', c, d, {});
  check('大魔女的诅咒: 魔女化每场战斗最多一次（不叠加）', window.getStatusVal(c, 'witch_yukari') === w1,
    `${w1}→${window.getStatusVal(c, 'witch_yukari')}`);
}

// ⑧ 次数限制参数的**效果对象级**写法必须同样生效（目标轮 52 修复点）
//   魔女「也就是力气大一点嘛」的 on_use_before: gain_status charge_field, per_turn_max: 1（写在效果对象上）
{
  const c = mk(W, '魔女7'), d = mk(D, '靶子7');
  window.allyTeam = [c]; window.enemyTeam = [d];
  window.battleGlobals = { totalAmmoConsumed: 0, allySinResources: {}, enemySinResources: {} };
  const sk = c.skills.find((s) => /也就是力气大一点嘛/.test(s.name));
  const eff = (sk.effects || []).find((e) => e.per_turn_max && e.action === 'gain_status');
  if (!eff) {
    check('次数限制: 找到"效果对象级 per_turn_max"的样本', false, '(数据里没找到，请检查数据是否被改)');
  } else {
    c._perTurnCounters = {};
    window.addStatus(c, 'witch_factor', 0, 15);   // 该效果的 count 是表达式 min(floor(魔女因子/15),5) ⇒ 给足 15 层才会得到 1
    const before = window.getStatusVal(c, 'charge_field');
    window.executeAction(eff, c, d, {});
    const mid = window.getStatusVal(c, 'charge_field');
    window.executeAction(eff, c, d, {});          // 第二次应被 per_turn_max 拦下
    const after = window.getStatusVal(c, 'charge_field');
    check('次数限制: 效果对象级 per_turn_max=1 生效（第二次不再叠加）',
      mid > before && after === mid,
      `charge_field ${before} → ${mid} → ${after}（计数器=${JSON.stringify(c._perTurnCounters)}）`);
  }
}

// ⑨ 反例断言（mod 记录 §四·④）：替换条件必须**两个条件同时满足**才替换
//   「也就是力气大一点嘛 → A！A！O！」的条件为 all[力强度≥5, 力层数≥10]
{
  const c = mk(W, '魔女8'), d = mk(D, '靶子8');
  window.allyTeam = [c]; window.enemyTeam = [d];
  const sk = c.skills.find((s) => /也就是力气大一点嘛/.test(s.name));
  const cond = sk && sk.replaceSkill ? sk.replaceCondition : null;
  check('替换条件存在且为 all[力强度≥5, 力层数≥10]',
    !!cond && cond.type === 'all' && cond.conds && cond.conds.length === 2
      && /power_fist/.test(JSON.stringify(cond)),
    JSON.stringify(cond || null));
  const evalWith = (pot, cnt) => {
    c.statuses = {}; c.statuses.power_fist = { potency: pot, count: cnt };
    return window.checkCondition(cond, cnt, pot, c, d, {});
  };
  check('反例: 只满足强度(5/5) → **不替换**', evalWith(5, 5) === false, `强度5/层数5 → ${evalWith(5, 5)}`);
  check('反例: 只满足层数(4/10) → **不替换**', evalWith(4, 10) === false, `强度4/层数10 → ${evalWith(4, 10)}`);
  check('正例: 强度5/层数10 → **替换**', evalWith(5, 10) === true, `强度5/层数10 → ${evalWith(5, 10)}`);
}

// ⑩ mod §四·② 验收：A！A！O！ 末枚硬币「追加 (5 + 本技能总消耗力层数) 点固定伤害，最多 25」
{
  const c = mk(W, '魔女9'), d = mk(D, '靶子9');
  window.allyTeam = [c]; window.enemyTeam = [d];
  const sk = c.skills.find((s) => /A！A！O！/.test(s.name));
  let eff = null;
  (sk.coins || []).forEach((co) => (co.effects || []).forEach((e) => {
    if (e.action === 'fixed_damage' && /skillConsumedBy/.test(JSON.stringify(e.params))) eff = e;
  }));
  check('A！A！O！: 末枚硬币的增伤已改为固定伤害表达式（百分比版已删）', !!eff,
    eff ? JSON.stringify(eff.params).slice(0, 120) : '(未找到)');
  if (eff) {
    const at = (n) => window.calculateDynamicValue('value', eff.params, c, d, { skillConsumedBy: { power_fist: n } });
    const r = [at(0), at(10), at(20), at(50)];
    check('A！A！O！: 消耗 0/10/20 层 → 追加 5/15/25 点（封顶25）',
      r[0] === 5 && r[1] === 15 && r[2] === 25 && r[3] === 25,
      `实算=[${r.join(', ')}]`);
  }
}

// ⑪ mod §四·① 的地基：表达式可读"本硬币威力"（coin_power）
{
  const c = mk(W, '魔女10'), d = mk(D, '靶子10');
  window.allyTeam = [c]; window.enemyTeam = [d];
  const at = (cp) => window.calculateDynamicValue('value', { value_mode: 'expression', value_formula: 'floor(coin_power / 2)' }, c, d, { coin_power: cp });
  const r = [at(0), at(7), at(13)];
  check('表达式可读 coin_power（威力/2 可表达）', r[0] === 0 && r[1] === 3 && r[2] === 6, `floor(coin_power/2) 实算=[${r.join(', ')}]`);
}

// ⑫ mod §四·① 落地：怪力魔法「基础攻击/守备命中 → 追加 (硬币威力/2) 固定伤害」
{
  const c = mk(W, '魔女11'), d = mk(D, '靶子11');
  window.allyTeam = [c]; window.enemyTeam = [d];
  const eff = (c.passives || []).find((p) => /怪力魔法/.test(p.name)).effects
    .find((e) => e.action === 'fixed_damage' && /coin_power/.test(JSON.stringify(e.params)));
  check('怪力魔法: 已挂「命中追加(硬币威力/2)固定伤害」效果', !!eff, eff ? JSON.stringify(eff.params) : '(未找到)');
  if (eff) {
    // ① 表达式真的打出伤害（直接执行，绕开条件层）
    const dmg = (() => {
      const u2 = mk(W, '魔女Y'), t2 = mk(D, '靶子Y');
      window.allyTeam = [u2]; window.enemyTeam = [t2];
      t2.currentHp = 1000;
      const before = t2.currentHp;
      window.executeAction(eff, u2, t2, { coin_power: 13, skill_type: 'attack' });
      return before - t2.currentHp;
    })();
    check('直接执行: coin_power=13 → 追加 6 点固定伤害', dmg === 6, `实际追加=${dmg}`);
    // ② 条件形状（数据级）：限定 attack/guard 且需持有 [力]/[怪力]
    const cj = JSON.stringify(eff.condition);
    check('条件形状: 限定 attack/guard 且需持有[力]/[怪力]',
      /"skill_type":"attack"/.test(cj) && /"skill_type":"guard"/.test(cj)
      && /point/.test(cj) === false && /power_fist/.test(cj) && /"type":"all"/.test(cj),
      cj.slice(0, 150));
  }
}

// ⑬ 任务 B（会话轮 93）mod §三「残缺的感知」:「不含固定伤害」限定
//   口径: `applyDamage` 的 takenMult 只乘 `finalDmg`(battle_system.js:1049/1104/1128);
//         `fixed_damage` 是**独立通路**(core_logic.js:3105 直接扣血, 无任何倍率)
//   ⇒ 用「同一单位、同一伤害数字」做确定性 A/B: 固定伤害不受 0.5 影响
{
  const c = mk(W, '魔女12');
  window.allyTeam = [c]; window.enemyTeam = [mk(D, '靶子12')];
  c.flags.dmgTakenMult = 0.5;                    // 残缺的感知（未魔女化时登记）
  c.currentHp = c.hp;
  const before = c.currentHp;
  window.executeAction({ trigger: 'on_use', action: 'fixed_damage', params: { value_base: 100, value_mode: 'fixed' } }, c, c, {});
  const lost = before - c.currentHp;
  check('残缺的感知: [固定伤害] 不受"受到伤害-50%"影响（不含固定伤害）', lost === 100, `损失=${lost}（期望 100）`);
}
// ⑭ 任务 B: mod README「大魔女的诅咒」的魔女化获得条件 —— **三条并列，引擎与原文逐条一致**
//   权威原文（README）:「回合开始时，满足以下任一条件时，获得[魔女化-橘雪莉]（每场战斗最多1次）：
//     理智值不高于-35 / **首次陷入混乱** / [魔女因子]达到100层」
//   ⇒ 引擎 3 条触发点 = turn_start(sp≤-35) / on_stagger / turn_start(魔女因子≥100)，**逐条对应**
//   ★ 自纠: 早期把「魔女因子：回合开始/**累计失去体力**相关的获得条件」读成第四条，
//     并据此登记"缺累计失去体力条件" —— README 全文到手后确认**原文没有这一条**，该登记撤回。
{
  const c = mk(W, '魔女13');
  window.allyTeam = [c]; window.enemyTeam = [mk(D, '靶子13')];
  const curse = c.passives.find((p) => /大魔女的诅咒/.test(p.name));
  const transformConds = curse.effects.filter((e) => e.per_battle_key === 'witch_transform');
  check('大魔女的诅咒: 魔女化获得条件恰为**3 条**（README 三条并列，不多不少）',
    transformConds.length === 3, `触发点数=${transformConds.length}`);
  const condStr = JSON.stringify(transformConds);
  check('大魔女的诅咒: 含 turn_start(理智≤-35)', /"stat":"sp"/.test(condStr) && /"value":-35/.test(condStr));
  check('大魔女的诅咒: 含 turn_start(魔女因子≥100)', /witch_factor/.test(condStr) && /"value":100/.test(condStr));
  check('大魔女的诅咒: 含 on_stagger（混乱时）', transformConds.some((e) => e.trigger === 'on_stagger'));
  // 三条共享同一个 per_battle 计数键 ⇒ 每场仍只变一次
  check('大魔女的诅咒: 三条魔女化触发点共享 per_battle 计数（每场一次）',
    new Set(transformConds.map((e) => e.per_battle_key)).size === 1
      && transformConds.every((e) => Number(e.per_battle_max) === 1),
    `keys=${JSON.stringify(transformConds.map((e) => e.per_battle_key))}`);
  // ★ 自纠（轮 93）: 原来这里有一条"只满足累计失去体力 → 不魔女化"的**登记用反例**，
  //   前提是"原文还有第四条（累计失去体力）"。README 全文到手后确认**原文只有三条**
  //   ⇒ 该反例失去意义（它测的是一个原文不存在的条件），已删除，改为对"三条逐条对应"的正断言。
  //   仍保留一条**独立性反例**：三条都不满足时**不得**魔女化。
  const c2 = mk(W, '魔女14');
  window.allyTeam = [c2]; window.enemyTeam = [mk(D, '靶子14')];
  c2._perBattleCounters = {};
  c2._hpLostTotal = Math.round(c2.hp * 0.5);          // 仅"累计失去体力"（原文并无此条）
  window.triggerEvents('turn_start', c2, null);
  check('大魔女的诅咒: 三条原文条件都不满足时**不**魔女化（独立性反例）',
    window.getStatusVal(c2, 'witch_yukari') === 0,
    `witch_yukari=${window.getStatusVal(c2, 'witch_yukari')} sp=${c2.currentSp} hp_lost_total=${c2._hpLostTotal}`);
}
// ⑮ 任务 B: mod §三「大魔女的诅咒」——「魔女化状态下用**减算**硬币技能作为基础技能, 否则用**加算**」
{
  const c = mk(W, '魔女15');
  window.allyTeam = [c]; window.enemyTeam = [mk(D, '靶子15')];
  check('大魔女的诅咒: baseSkillGroups = {default:[0..3], witch:[4..7]}',
    JSON.stringify(c.baseSkillGroups) === JSON.stringify({ default: [0, 1, 2, 3], witch: [4, 5, 6, 7] }),
    JSON.stringify(c.baseSkillGroups));
  const pickFrom = (witch) => {
    c.statuses = {}; c._selectedSkill = null; c._baseSkillTick = 0;
    if (witch) window.addStatus(c, 'witch_yukari', 0, 1);
    return [0, 1, 2, 3].map(() => window.getTeamSkill(c));
  };
  const normal = pickFrom(false);
  const witch = pickFrom(true);
  check('大魔女的诅咒: 未魔女化 → 基础技能取自 default 组（加算 4 技能）',
    normal.every((s) => [0, 1, 2, 3].includes(c.skills.indexOf(s))),
    `抽到=${[...new Set(normal.map((s) => s.name))].join(' / ')}`);
  check('大魔女的诅咒: 魔女化 → 基础技能取自 witch 组（减算 4 技能）',
    witch.every((s) => [4, 5, 6, 7].includes(c.skills.indexOf(s))),
    `抽到=${[...new Set(witch.map((s) => s.name))].join(' / ')}`);
  check('大魔女的诅咒: witch 组 4 技能全部为减算硬币',
    [4, 5, 6, 7].every((i) => c.skills[i].coinTypeDefault === 'minus'),
    [4, 5, 6, 7].map((i) => `${c.skills[i].name}:${c.skills[i].coinTypeDefault}`).join(' | '));
}

// ⑯ 轮 93 逐条核对（mod README 权威原文）—— 本轮修掉的 4 处差异 + 1 处登记项
//   取数: `https://raw.githubusercontent.com/LiHua5487/Limbus-TachibanaSherry-Mod/main/README.md`
//         （完整数据表；release 说明表亦同源）
{
  // ① 基础面板：README 明写 基础体力87 / 成长系数3.2 / 防御补正+4 / 速度4~7
  const c = mk(W, '魔女16');
  check('基础面板: baseHp=87 / hpGrowth=3.2（README 基础面板）',
    c.baseHp === 87 && c.hpGrowth === 3.2, `baseHp=${c.baseHp} hpGrowth=${c.hpGrowth}`);
  check('基础面板: 防御补正=+4（→ baseDefense = 60+4 = 64）',
    c.defenseVar === 4 && (c.defenseLevel === 64 || c.defenseLevel === 60 + 4),
    `defenseVar=${c.defenseVar} defenseLevel=${c.defenseLevel}`);
  check('基础面板: 速度 4～7（README）/ 60级 hp = 87+3.2×60 = 279',
    c.speedMinBase === 4 && c.speedMaxBase === 7 && c.hp === 279,
    `speed=${c.speedMinBase}~${c.speedMaxBase} hp=${c.hp}`);

  // ② 「我讨厌我自己」: 消耗10层怪力 → 基础威力+3（定值）；强度系 每1级+1（最多+5）
  const hate = c.skills.find((s) => /我讨厌我自己/.test(s.name));
  const conEff = (hate.effects || []).find((e) => e.action === 'mod_base_power' && /consumed_amount/.test(JSON.stringify(e.params)));
  const potEff = (hate.effects || []).find((e) => e.action === 'mod_base_power' && /power_fist_g/.test(JSON.stringify(e.params)));
  const at = (p, n) => window.calculateDynamicValue('value', p, c, mk(D, '靶16'), { consumedAmount: n, skillConsumedBy: { power_fist_g: n } });
  check('我讨厌我自己: 消耗系 = 每10层+3 且**封顶+3**（README「消耗10层→基础威力+3」）',
    !!conEff && at(conEff.params, 10) === 3 && at(conEff.params, 30) === 3 && at(conEff.params, 5) === 0,
    `5层→${conEff ? at(conEff.params, 5) : '?'} / 10层→${conEff ? at(conEff.params, 10) : '?'} / 30层→${conEff ? at(conEff.params, 30) : '?'}`);
  check('我讨厌我自己: 怪力强度系 = 每1级+1（最多+5）',
    !!potEff && potEff.params.value_max_limit === 5 && potEff.params.value_per_stack === 1,
    JSON.stringify(potEff ? potEff.params : null));

  // ③ 魔女 S3「我果然是个怪物」末币: 删除百分比增伤；固定伤害 = min(5+总消耗怪力, 25)
  const mon = c.skills.find((s) => /我果然是个怪物/.test(s.name));
  const lastCoin = mon.coins[mon.coins.length - 1];
  const hasPct = (lastCoin.effects || []).some((e) => e.action === 'mod_coin_dmg');
  const fx = (lastCoin.effects || []).find((e) => e.action === 'fixed_damage' && /skillConsumedBy/.test(JSON.stringify(e.params)));
  check('魔女S3末币: 百分比增伤（mod_coin_dmg）已删除', !hasPct,
    (lastCoin.effects || []).map((e) => e.action).join(','));
  const fv = (n) => window.calculateDynamicValue('value', fx.params, c, mk(D, '靶16b'), { skillConsumedBy: { power_fist_g: n } });
  const rr = fx ? [fv(0), fv(10), fv(20), fv(50)] : [];
  check('魔女S3末币: 固定伤害 = min(5+总消耗怪力, 25) → 消耗 0/10/20/50 层得 5/15/25/25',
    !!fx && rr[0] === 5 && rr[1] === 15 && rr[2] === 25 && rr[3] === 25, `实算=[${rr.join(', ')}]`);

  // ④ 反驳: 最大层数 5 + 回合结束 -1（README Buff 表）
  const rfDef = window.getStatusDef('refute');
  check('反驳: 最大层数=5 且 回合结束层数-1（README Buff 表）',
    rfDef.maxCount === 5 && rfDef.decay.mode === 'count_per_turn' && Number(rfDef.decay.amount) === 1,
    `maxCount=${rfDef.maxCount} decay=${JSON.stringify(rfDef.decay)}`);

  // ⑤ 【2026-09-29 接线】侦探的直觉的「持有 嫉妒×2、傲慢×2」条件已挂上（sin_resource 条件类型）
  const det = c.passives.find((p) => /侦探的直觉/.test(p.name));
  const detCond = det && det.effects && det.effects[0] && det.effects[0].condition;
  const condOk = !!detCond && detCond.type === 'all'
    && JSON.stringify(detCond.conds || []).includes('"sin_resource"')
    && JSON.stringify(detCond.conds || []).includes('"envy"')
    && JSON.stringify(detCond.conds || []).includes('"pride"');
  check('【已接线】侦探的直觉: 「持有 嫉妒×2、傲慢×2」条件已挂（all + sin_resource×2）',
    condOk, det ? `condition=${JSON.stringify(detCond || null).slice(0, 120)}` : '(未找到被动)');
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
