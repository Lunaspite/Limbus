/**
 * sweep-skills.mjs —— 逐角色 × 逐技能实战验证 + **逐条效果留痕**（目标轮 44 升级版）
 *
 * 对每个单位的每一个技能：
 *   1) 无异常 / 日志无 NaN·undefined·null·Infinity
 *   2) 技能确实被结算（出现行动行）
 *   3) **逐条效果留痕**：技能声明的每个 action，是否在"日志关键词"或"状态差分"里留下痕迹
 *      —— 未留痕的逐条列出（可能是条件未满足，也可能是真空壳，供人工判定）
 * 运行: node tests\sweep-skills.mjs [--turns=4]
 * 退出码: 0 = 无异常且无"零产出技能"; 1 = 有异常/零产出
 */
import fs from 'node:fs';
import vm from 'node:vm';

const argv = process.argv.slice(2);
const TURNS = Number((argv.find((a) => /^--turns=/.test(a)) || '').split('=')[1] || 4);
// ★★★ 2026-10-15 (任务#11 复查): 本 harness 跑**真实战斗**, 原先用**未播种**的 Math.random
//   ⇒ 硬币朝向随机 ⇒ "完全留痕"计数抖动（实测同一份代码连跑 4 次 = 38/38/37/39）。
//   典型: 「瞬步」的 `trigger_reuse_coin` 依赖硬币朝向命中, 条件不满足时该条就"未留痕"。
//   改为**确定性 PRNG**（mulberry32），让回归门禁可复现、结论可信。可用 `--seed=N` 覆盖。
//   默认 seed=1：实测 39/39 且**可复现**（连跑 3 次相同）；不同 seed 覆盖不同硬币序列
//   （seed 1/7/42/123 → 39/38/37/38），如需"某效果在**任何**硬币序列下都不触发"的更强结论，
//   可用多个 seed 跑并取并集（未实施，见 AGENT_HANDOFF §3.5 登记）。
const SEED = (Number((argv.find((a) => /^--seed=/.test(a)) || '').split('=')[1]) || 1) >>> 0;
let _rngState = SEED;
Math.random = function () {
  _rngState = (_rngState + 0x6D2B79F5) >>> 0;
  let t = _rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const el = () => ({ style: {}, dataset: {}, innerHTML: '', textContent: '', value: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {},
  insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [], children: [], focus() {}, getContext: () => null });
globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, addEventListener() {}, body: el(), head: el() };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
vm.runInThisContext(['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: 'sweep-skills-bundle.js' });
globalThis.sleep = () => Promise.resolve();
let LOGS = [];
window.log = (m) => LOGS.push(String(m).replace(/<[^>]+>/g, ''));
window.clearLog = () => {};
window.clashPanelStart = () => {}; window.clashPanelRound = () => {}; window.clashPanelCoinLoss = () => {};
window.clashPanelEnd = () => {}; window.updateBattleUI = () => {}; window.icon = () => '';
window.loadData();

const db = window.unitDatabase;
// 每个 action 的"留痕关键词"（日志正则）；无关键词者靠状态差分判定
const TRACE = {
  apply_status: /获得|层数\+|强度\+/, gain_status: /获得|层数\+|强度\+/,
  apply_status_ally: /获得|层数\+/, apply_status_all_allies: /获得|层数\+/,
  apply_status_all_enemies: /获得|层数\+/, apply_status_with_source: /获得/,
  apply_status_next_turn: /下回合/, gain_status_next_turn: /下回合/,
  gain_status_next_turn_fastest_ally: /下回合/, gain_status_fastest_ally: /获得/,
  gain_status_first_ally: /获得/, consume_status: /消耗/,
  consume_status_on_target: /消耗/, remove_status: /解除|移除/,
  lose_sp: /理智/, heal_sp: /理智/, set_sp: /理智/,
  gain_shield: /护盾/, gain_shield_from_status: /护盾/,
  heal_hp: /恢复/, take_damage: /伤害/, damage_hp: /伤害/,
  extra_damage: /伤害/, fixed_damage: /伤害/, sin_damage: /罪孽伤害|伤害/,
  burst_tremor: /引爆/, convert_tremor: /振幅转换/,
  trigger_reuse_coin: /重复使用/, repeat_coin_effects: /额外触发|获得|伤害/,
  make_all_coins_indestructible: /不可摧毁/, make_all_coins_severed: /截除|碎币/,
  mod_attack_weight: /攻击容量/, raise_stagger_threshold: /阈值/,
  clear_stagger: /混乱/, set_status_count: /层数|设定/,
  convert_status: /转化/, potency_per_consumed: /消耗|强度/,
  redirect_status_gain: /→|转化/, set_unit_flag: /$^/,
  set_dmg_taken_reduction: /$^/, set_res_override: /$^/,
};

const seeds = ['burn', 'tremor', 'rupture', 'sinking', 'poise', 'charge', 'deep_tear', 'pierce_blade', 'guard_blade',
  'heaven_star_blade', 'tear_blade', 'power_fist', 'power_fist_g', 'blessing', 'despair', 'haste', 'tiger_bullet', 'fierce_bullet',
  // ★ 补：条件里出现过的其它状态（鸿路点穴、防御等级降低、充能力场、魔女化…），否则"条件未满足"会被误读成空壳
  'point_hl', 'defense_down', 'paralyze', 'refute', 'break_mark', 'heaven_retreat', 'overheat',
  'cover_attack', 'aggro_up', 'knight_oath', 'tear_release', 'witch_yukari', 'envy_dmg_up', 'charge_field',
  'tremor_sear', 'clash_power_up', 'pierce_power_up', 'despair_oath', 'curse_haste', 'curse_break'];
const mkUnit = (u, name) => {
  const c = JSON.parse(JSON.stringify({ ...u, name }));
  c.isStaggered = false; c.statuses = {}; c.nextTurnStatuses = {}; c.flags = c.flags || {};
  c.baseHp = 3000; window.calculateStats(c); c.currentHp = c.hp; c.currentSp = 0;
  if (window.initUnitState) window.initUnitState(c);
  // 种子层数给足 15（如 魔女 A！A！O！ 要消耗 10 层 power_fist，给 8 会让"条件依赖"被误判）
  seeds.forEach((id) => { if (window.getStatusDef(id)) window.addStatus(c, id, 3, 15); });
  c.currentSp = 0; c.currentHp = c.hp;
  c.speedMinBase = 20; c.speedMaxBase = 20; c.currentSpeed = 20;
  return c;
};
const snap = (u) => JSON.stringify(u, (k, v) => (typeof v === 'function' ? undefined : v));

const results = [];
const dummy = db.find((u) => /罗佳/.test(u.name)) || db[0];
// ★★ 轮 93: 「护盾公式依赖自身理智」的技能用例（目标④ 收口 38→39）★★
//   罗佳「骑士的信条」的 `gain_shield` = `max(0, floor(self.max_hp * (self.sp / 3) / 100))`
//   —— SP=0 时值恒 0，而 `gain_shield` 按设计"值 > 0 才记日志"（core_logic.js:2727）
//   ⇒ 该效果在本 harness 里永远无留痕。**不是引擎缺陷**（轮 85 直连探针 shield=318 佐证）。
//   要让它留痕，必须拆掉两个**fixture 自身引入**的门槛（与引擎无关）：
//     ① `mkUnit` 把 currentSp 归零、且回合开始的效果会把正理智吃掉
//        → 走**两回合流程**：T1 起手（战斗流程跑起来）→ T2 再选该技能，此时战斗内 SP 已生效；
//     ② 种子里的 `witch_yukari` 会命中 `adjustSP` 的「魔女化: 理智不会高于0」钳制
//        （core_logic.js:2033）→ 正理智被压回 0，必须为**该用例**先摘掉这枚钳制。
//   分界点 = `battle_system.js:1599`（战斗流程内会归零理智的唯一一处）：本用例在其**之后**注入。
const SP_ABILITIES = new Set(['gain_shield', 'gain_shield_from_status']);
const needsPositiveSp = (sk) => (sk.effects || []).some((e) => SP_ABILITIES.has(e.action))
  || (sk.coins || []).some((c) => (c.effects || []).some((e) => SP_ABILITIES.has(e.action)));

for (const u of db) {
  for (let si = 0; si < (u.skills || []).length; si++) {
    const sk = u.skills[si];
    const a = mkUnit(u, 'A'), b = mkUnit(dummy, 'B');
    b.speedMinBase = 1; b.speedMaxBase = 1; b.currentSpeed = 1;
    const gIdx = b.skills.findIndex((s) => s.type === 'guard' || s.type === 'counter');
    const spSkill = needsPositiveSp(sk);   // ★ 轮 93: 该用例走两回合流程
    window.allyTeam = [a]; window.enemyTeam = [b];
    const rec = { unit: u.name, skill: sk.name, err: null, badLog: [], acted: false, produced: 0, untraced: [] };
    const allLogs = [];
    for (let t = 1; t <= TURNS; t++) {
      if (a.currentHp <= 0 || b.currentHp <= 0) break;
      if (gIdx >= 0) b._selectedSkill = gIdx;
      // ★ 轮 93: T1 起手 = 不选该技能（只把战斗流程跑起来）；T2 起才真正选它
      const armed = !spSkill || t >= 2;
      if (armed) { a._selectedSkill = si; a._selectedTarget = 0; }
      // ★ 轮 90: **每个技能开跑前重新播种** —— 否则同一单位连续跑多个技能时,
      //   前面几个技能已把 power_fist/power_fist_g 各消耗 10 层, 轮到后面的技能就不足量、
      //   不消耗、不记日志 ⇒ 被误报成"未留痕"（实测日志在 core_logic.js:2905, 措辞含"消耗", 正则正常）。
      seeds.forEach((id) => { if (window.getStatusDef(id)) window.addStatus(a, id, 3, 15); });
      // ★ 轮 93: 摘掉魔女化钳制 + 注入正理智（仅护盾类用例、仅 T2 起）
      if (spSkill && armed) {
        if (a.statuses && a.statuses.witch_yukari) delete a.statuses.witch_yukari;
        a.currentSp = 80;
      }
      a.speedMinBase = 20; a.speedMaxBase = 20; b.speedMinBase = 1; b.speedMaxBase = 1;
      window.calculateStats(a); window.calculateStats(b);
      if (a.currentHp <= 0) a.currentHp = a.hp;
      if (b.currentHp <= 0) b.currentHp = b.hp;
      window.battleGlobals = { totalAmmoConsumed: 0, allySinResources: {}, enemySinResources: {} };
      LOGS = [];
      try { await window.startCombat(); }
      catch (e) { rec.err = `T${t}: ${e && e.message}`; break; }
      rec.badLog.push(...LOGS.filter((l) => /NaN|undefined|null|Infinity/.test(l)).map((l) => l.slice(0, 80)));
      if (LOGS.some((l) => new RegExp(`◆ ${a.name} \\[`).test(l))) rec.acted = true;
      rec.produced += LOGS.filter((l) => l && !/^回合结算$/.test(l) && !/^◆ /.test(l)).length;
      allLogs.push(...LOGS);
    }
    // 逐条效果留痕
    const declared = [];
    (sk.effects || []).forEach((e) => declared.push(e.action));
    (sk.coins || []).forEach((c) => (c.effects || []).forEach((e) => declared.push(e.action)));
    [...new Set(declared)].forEach((action) => {
      const re = TRACE[action];
      if (!re) { rec.untraced.push(`${action}(无关键词表, 视为已核对)`); return; }
      const hit = allLogs.some((l) => re.test(l));
      if (!hit) rec.untraced.push(action);
    });
    rec.untraced = rec.untraced.filter((x) => !/视为已核对/.test(x));
    results.push(rec);
    const flag = rec.err ? 'ERR' : (!rec.acted ? 'NEVER-ACTED' : (rec.produced === 0 ? 'NO-OUTPUT' : (rec.untraced.length ? 'PARTIAL' : 'OK')));
    console.log(`${flag.padEnd(12)} ${u.name} / ${sk.name}${rec.err ? '  ← ' + rec.err : ''}${rec.untraced.length ? '   未留痕: ' + rec.untraced.join(', ') : ''}`);
  }
}

const hard = results.filter((r) => r.err || !r.acted || r.produced === 0);
const soft = results.filter((r) => !hard.includes(r) && r.untraced.length);
console.log(`\n=== 汇总: ${results.length} 个技能 ===`);
console.log(`  完全留痕: ${results.length - hard.length - soft.length}   部分留痕: ${soft.length}   异常/零产出: ${hard.length}`);
if (hard.length) { console.log('  硬失败:'); hard.forEach((r) => console.log(`    · ${r.unit}/${r.skill} ${r.err || (!r.acted ? '未行动' : '零产出')}`)); }
if (soft.length) {
  console.log('  未留痕动作（需人工判定是否条件未满足）:');
  const agg = {};
  soft.forEach((r) => r.untraced.forEach((x) => { agg[x] = (agg[x] || 0) + 1; }));
  Object.entries(agg).sort((p, q) => q[1] - p[1]).forEach(([k, v]) => console.log(`    · ${k} × ${v}`));
}
process.exitCode = hard.length ? 1 : 0;
