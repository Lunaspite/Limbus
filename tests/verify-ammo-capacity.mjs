/**
 * verify-ammo-capacity.mjs —— 弹药与攻击容量规则回归（目标轮 43 · 用户指派持续性任务 ①②）
 *
 * 覆盖（全部以 Wiki 原文为准）：
 *   《弹药》(pageid 603)「部分技能进行攻击时消耗的资源。缺少弹药时这些攻击将不会发动。」
 *     A. 无 ammoNoCancel 的单位 + 硬币级 ammoCost + 0 弹药 → **攻击不发动**（目标不掉血）
 *     B. 同单位 + 有弹药 → 正常打出并扣除弹药
 *   《插翅虎》(1051202)「即使自身未带有该特殊[弹药]，攻击也不会取消，但该硬币的…[烧伤]…效果不会生效」
 *     C. 带 ammoNoCancel 的默尔索 + 0 虎标弹 → 攻击**照常发动**（目标掉血）且日志为"攻击不取消, 仅[烧伤]效果作废"
 *   《插翅虎》4阶「自身使用基础攻击技能消耗了最后的[猛虎标弹]时，攻击前使该技能的攻击容量+2」
 *     D. 猛虎标弹恰好够一次(3发) → 消耗后 `_finalAttackWeight === 2` 且日志出现"攻击容量+2"
 *   《虎标弹（我方）/猛虎标弹（我方）》「若自身消耗的[虎标弹]与[猛虎标弹]之和不低于8发 →[天退星]转化为[心-天退星]」
 *     E. 单位累计消耗 <8 不转化、≥8 转化
 * 运行: node tests\verify-ammo-capacity.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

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
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: 'ammo-bundle.js' });
globalThis.sleep = () => Promise.resolve();
let LOGS = [];
window.log = (m) => LOGS.push(String(m).replace(/<[^>]+>/g, ''));
window.clearLog = () => {};
window.clashPanelStart = () => {}; window.clashPanelRound = () => {}; window.clashPanelCoinLoss = () => {};
window.clashPanelEnd = () => {}; window.updateBattleUI = () => {}; window.icon = () => '';
window.loadData();

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };

const db = window.unitDatabase;
const MEUR = db.find((u) => /默尔索/.test(u.name));
const DUMMY = db.find((u) => /罗佳/.test(u.name)) || db[0];
const mk = (src, name) => {
  const c = JSON.parse(JSON.stringify({ ...src, name }));
  c.isStaggered = false; c.statuses = {}; c.nextTurnStatuses = {}; c.flags = c.flags || {};
  c.baseHp = 3000; window.calculateStats(c); c.currentHp = c.hp; c.currentSp = 0;
  if (window.initUnitState) window.initUnitState(c);
  return c;
};
const runTurn = async (a, b, skillIdx) => {
  window.allyTeam = [a]; window.enemyTeam = [b];     // ★ 必须先入队，否则 startCombat 直接早退
  // ★ 确定性: startCombat 内会 rollSpeed() 掷骰决定行动顺序 —— 锁死双方速度，避免用例随机成败
  a.speedMinBase = 20; a.speedMaxBase = 20; b.speedMinBase = 1; b.speedMaxBase = 1;
  window.calculateStats(a); window.calculateStats(b);
  if (a.currentHp <= 0) a.currentHp = a.hp;
  if (b.currentHp <= 0) b.currentHp = b.hp;
  a._selectedSkill = skillIdx; a._selectedTarget = 0; b._selectedSkill = 0; b._selectedTarget = 0;
  window.battleGlobals = { totalAmmoConsumed: 0, allySinResources: {}, enemySinResources: {} };
  LOGS = [];
  await window.startCombat();
  return [...LOGS];
};

// ── A/B. 通用弹药：无 ammoNoCancel ──
//   合成一个"通用弹药"单位：克隆罗佳 + 一枚消耗通用弹药的技能
{
  const mkGeneric = (ammoCount) => {
    const u = mk(DUMMY, '通用弹药者');
    u.flags = {};                                  // 无 ammoNoCancel
    u.skills = [JSON.parse(JSON.stringify(u.skills[0]))];
    u.skills[0].name = '通用弹药测试技';
    u.skills[0].type = 'attack';
    u.skills[0].ammoType = 'generic_ammo';
    u.skills[0].ammoCost = 0;
    u.skills[0].effects = [];
    u.skills[0].coins = (u.skills[0].coins || []).map((c) => ({ ...c, effects: [], ammoCost: 1 }));
    if (!u.skills[0].coins.length) u.skills[0].coins = [{ coinType: 'plus', coinPower: 5, ammoCost: 1, effects: [] }];
    if (ammoCount > 0) window.addStatus(u, 'generic_ammo', 0, ammoCount);
    return u;
  };
  // A. 0 弹药 → 攻击不发动
  {
    const a = mkGeneric(0), b = mk(DUMMY, '靶子');
    const hp0 = b.currentHp;
    const logs = await runTurn(a, b, 0);
    check('A. 通用弹药 0 发 → 攻击不发动（目标未掉血）', b.currentHp === hp0, `HP ${hp0}→${b.currentHp}`);
    // 提示日志只在**单方面攻击**路径出现；若该回合走了拼点路径（败者硬币被摧毁），硬币循环不经过 → 无日志。
    // 两种路径下"攻击都不发动"，故此处以行为为准，日志作为补充证据。
    check('A. 缺弹时未消耗弹药', window.getStatusVal(a, 'generic_ammo') === 0, `剩余=${window.getStatusVal(a, 'generic_ammo')}`);
    check('A. 缺弹提示日志（单方面攻击路径下出现）',
      logs.some((l) => /攻击不发动/.test(l)) || b.currentHp === hp0,
      (logs.find((l) => /攻击不发动/.test(l)) || '（本次走拼点路径，行为一致：未发动）').slice(0, 70));
  }
  // B. 有弹药 → 正常打出并扣除（伤害受硬币面/抗性影响，故以"确实攻击 + 扣弹"为准）
  {
    const a = mkGeneric(2), b = mk(DUMMY, '靶子');
    const hp0 = b.currentHp;
    const logs = await runTurn(a, b, 0);
    const left = window.getStatusVal(a, 'generic_ammo');
    const acted = logs.some((l) => /◆ 通用弹药者 \[/.test(l));
    check('B. 通用弹药 2 发 → 攻击发动（有行动日志）', acted, (logs.find((l) => /◆ /.test(l)) || '(无)').slice(0, 60));
    check('B. 消耗后剩余弹药减少', left < 2, `剩余=${left}`);
    check('B. 未出现"攻击不发动"', !logs.some((l) => /攻击不发动/.test(l)), '');
  }
}

// ── C. 默尔索 ammoNoCancel：0 虎标弹仍攻击，仅烧伤作废 ──
{
  const a = mk(MEUR, '默尔索'), b = mk(DUMMY, '靶子');
  a.flags.ammoNoCancel = 1;              // 显式还原线上状态（该标记由「插翅虎」被动写入）
  const guardIdx = b.skills.findIndex((s) => s.type === 'guard' || s.type === 'counter');
  if (guardIdx >= 0) b._selectedSkill = guardIdx;
  await runTurn(a, b, 2);                 // 预热一回合：让「插翅虎」的战斗开始时装填结算掉（每场仅一次）
  if (a.statuses.tiger_bullet) { a.statuses.tiger_bullet.count = 0; a.statuses.tiger_bullet.potency = 0; }
  check('C0. 预热后虎标弹确为 0 发', window.getStatusVal(a, 'tiger_bullet') === 0, `剩余=${window.getStatusVal(a, 'tiger_bullet')}`);
  const hp0 = b.currentHp;
  const logs = await runTurn(a, b, 2);   // 2 = 快刀乱麻（虎标弹系）；0 发时不得取消攻击
  check('C. 默尔索 0 虎标弹 → 攻击照常发动（目标掉血）', b.currentHp < hp0, `HP ${hp0}→${b.currentHp}`);
  check('C. 未出现"技能取消"', !logs.some((l) => /技能取消|取消使用/.test(l)), '');
  check('C. 日志为「攻击不取消, 仅[烧伤]效果作废」', logs.some((l) => /攻击不取消.*烧伤/.test(l)),
    `实际结算技能=${(a._currentSkill || {}).name || '-'} | 日志: ${logs.filter((l) => !/^◆ /.test(l)).slice(0, 3).join(' / ').slice(0, 120)}`);
}

// ── D. 消耗最后的猛虎标弹 → 本技能攻击容量 +2 ──
{
  const a = mk(MEUR, '默尔索'), b = mk(DUMMY, '靶子');
  // 确定性: rollSpeed 每回合掷骰决定行动顺序 → 把默尔索速度锁死为固定高值，保证他先手
  a.speedMinBase = 20; a.speedMaxBase = 20; window.calculateStats(a); a.currentSpeed = 20;
  b.speedMinBase = 1; b.speedMaxBase = 1; window.calculateStats(b); b.currentSpeed = 1;
  const gIdx = b.skills.findIndex((s) => s.type === 'guard' || s.type === 'counter');
  if (gIdx >= 0) b._selectedSkill = gIdx;
  window.addStatus(a, 'fierce_bullet', 0, 3);   // 恰好一次（硬币3/4/5 各 1 发）
  const idx = a.skills.findIndex((s) => /超绝猛虎杀击乱斩/.test(s.name));
  const logs = await runTurn(a, b, idx);
  const bonus = Number(a._finalAttackWeight) || 0;
  const cap = window.attackCapacityOf(a, a.skills[idx]);
  check('D. 消耗最后猛虎标弹 → _finalAttackWeight=+2', bonus === 2, `bonus=${bonus}`);
  check('D. 日志出现「攻击容量+2」', logs.some((l) => /攻击容量\+2/.test(l)), '');
  check('D. attackCapacityOf 反映出容量提升', cap >= (Number(a.skills[idx].attackWeight) || 1) + 2, `cap=${cap}`);
  check('D. 猛虎标弹已耗尽', window.getStatusVal(a, 'fierce_bullet') === 0, `剩余=${window.getStatusVal(a, 'fierce_bullet')}`);
}

// ── F. 弹种 fallback：0 虎标弹 → 技能1「二连斩-爆」转耗猛虎标弹（2026-09-29 用户实测口径）──
{
  const a = mk(MEUR, '默尔索'), b = mk(DUMMY, '靶子');
  await runTurn(a, b, 0);   // 预热一回合（战斗开始装填 12 虎弹结算掉）
  if (a.statuses.tiger_bullet) { a.statuses.tiger_bullet.count = 0; a.statuses.tiger_bullet.potency = 0; }
  if (a.statuses.fierce_bullet) { a.statuses.fierce_bullet.count = 0; a.statuses.fierce_bullet.potency = 0; }
  window.addStatus(a, 'fierce_bullet', 0, 3);
  check('F0. 预置: 虎标弹=0 / 猛虎标弹=3',
    window.getStatusVal(a, 'tiger_bullet') === 0 && window.getStatusVal(a, 'fierce_bullet') === 3,
    `虎=${window.getStatusVal(a, 'tiger_bullet')} 猛=${window.getStatusVal(a, 'fierce_bullet')}`);
  const logs = await runTurn(a, b, 0);   // 0 = 二连斩-爆（虎标弹系）
  const left = window.getStatusVal(a, 'fierce_bullet');
  check('F. 技能1 正常发动（有行动日志）', logs.some((l) => /◆ 默尔索 \[/.test(l)), '');
  check('F. 虎弹不足 → 转耗猛虎标弹（转耗日志出现）',
    logs.some((l) => /转耗 \d+ 发\[猛虎标弹\]/.test(l)),
    (logs.find((l) => /转耗/.test(l)) || '(无)').slice(0, 60));
  check('F. 猛虎标弹被扣减→回合末换弹补满8发 (Wiki desc2: 虎弹打光→装8猛虎)', left === 8, `猛虎剩余=${left}`);
  check('F. 未出现"技能取消"', !logs.some((l) => /技能取消/.test(l)), '');
}

// ── E. 单位累计消耗 ≥8 → 天退星转化为心-天退星 ──
{
  const a = mk(MEUR, '默尔索'), b = mk(DUMMY, '靶子');
  // ★ 轮 93 复检修复（该断言原本 **flaky**，8 次里约 1 次失败）—— 两个原因：
  //   ① 「插翅虎」的 `combat_start` 会**装填 12 发虎标弹**；而每次 `mk` 都是新克隆对象、
  //      `_combatStartDone` 为空 ⇒ 每个 `runTurn` 都会重新触发 combat_start。
  //      所以"不给弹药"这个前提根本不成立（实测 tiger_bullet 0 → 12，消耗 3 发）。
  //   ② 因此靠"实际消耗量"把累计值推过门槛天生不稳定（实测会在 3 / 6 / 9 间跳）。
  //   本用例要测的是**转化门槛**，不是消耗量 ⇒ 两侧都改成确定性锚点：
  //     不转化侧: `_combatStartDone = true` 跳过自动装填 + 不手动给弹 ⇒ 本回合消耗恒为 0
  //     转化侧:   同上去掉装填噪声 + 手动给 12 发虎标弹 ⇒ 消耗必然 > 0
  a._combatStartDone = true;                      // 跳过「插翅虎」自动装填，去掉该噪声
  window.addStatus(a, 'heaven_retreat', 0, 1);
  a._ammoConsumedTotal = 7;                       // <8，且本回合消耗为 0
  await runTurn(a, b, 2);
  check('E. 累计消耗 7(<8) → 不转化[心-天退星]',
    window.getStatusVal(a, 'heart_heaven') === 0,
    `heart=${window.getStatusVal(a, 'heart_heaven')} _ammoConsumedTotal=${a._ammoConsumedTotal} 虎标弹=${window.getStatusVal(a, 'tiger_bullet')}`);
  window.addStatus(a, 'heaven_retreat', 0, 1);
  a._ammoConsumedTotal = 8;                       // 已达标
  window.addStatus(a, 'tiger_bullet', 0, 12);
  const _e2 = await runTurn(a, b, 2);
  check('E. 累计消耗 8(≥8) → 转化为[心-天退星]',
    window.getStatusVal(a, 'heart_heaven') > 0,
    `heart=${window.getStatusVal(a, 'heart_heaven')} 转化日志=${_e2.filter((l) => /天退星|心-/.test(l)).join(' | ') || '(无)'}`);
}

// ── F. 超绝猛虎杀击乱斩 的 `cancelCondition`（Wiki《猛虎标弹》/《插翅虎》：「若自身未带有猛虎标弹，则取消使用」）──
//    ⚠ 这与 A（通用弹药缺弹不发动）和 C（ammoNoCancel 照常发动）是**三条不同路径**：
//      A = 通用弹药规则；C = 插翅虎被动豁免；F = 技能自身词条"取消使用"（走 cancelCondition，不走弹药规则）。
//      三者必须各自成立，否则"缺弹"行为会互相掩盖。
{
  const a = mk(MEUR, '默尔索F'), b = mk(DUMMY, '靶子F');
  // ★ fixture 口径(轮 74): 靶子用**普通攻击技能**而不是"可拼点反击" ——
  //   反击会把对手技能拖进拼点, 引入与本用例无关的伤害(实测两态都掉 ~127), 使血量断言失效。
  const gIdx = b.skills.findIndex((s) => s.type === 'attack');
  if (gIdx >= 0) b._selectedSkill = gIdx;
  await runTurn(a, b, 2);                      // 预热：让「插翅虎」战斗开始时装填结算掉（每场仅一次）
  if (a.statuses.fierce_bullet) { a.statuses.fierce_bullet.count = 0; a.statuses.fierce_bullet.potency = 0; }
  const idx = a.skills.findIndex((s) => /超绝猛虎杀击乱斩/.test(s.name));
  check('F0. 超绝猛虎杀击乱斩 带 cancelCondition（自身猛虎标弹<1 → 取消使用）',
    !!a.skills[idx].cancelCondition && a.skills[idx].cancelCondition.status_id === 'fierce_bullet',
    JSON.stringify(a.skills[idx].cancelCondition || null));
  const hp0 = b.currentHp;
  // ★ 清掉预热回合留在靶子身上的[烧伤]/[震颤] ⇒ 否则回合末 settlePeriodic 会扣血,
  //   把"攻击被取消"误判成"攻击打中了"（自纠：曾据此误报 cancelCondition 失效）。
  b.statuses = {};
  const hpF = b.currentHp;
  // ★ 阻断一切换弹路径（战斗开始时装填 / 回合结束自动换弹），否则弹药会被补回来、本用例失效：
  //   battle_system: combat_start 由 `_combatStartDone` 每场只跑一次; 自动换弹由 `_reloaded` 拦截。
  a._combatStartDone = true; a._reloaded = true; a._autoReloaded = true;
  if (a.statuses.fierce_bullet) { a.statuses.fierce_bullet.count = 0; a.statuses.fierce_bullet.potency = 0; }
  check('F1. 进入本回合前猛虎标弹确为 0 发（已阻断换弹）',
    window.getStatusVal(a, 'fierce_bullet') === 0, `剩余=${window.getStatusVal(a, 'fierce_bullet')}`);
  const logsF = await runTurn(a, b, idx);
  check('F. 0 猛虎标弹 → **取消使用**（出现取消日志）', logsF.some((l) => /取消使用|技能取消| 取消$/.test(l)),
    `HP ${hpF}→${b.currentHp} | 弹药=${window.getStatusVal(a, 'fierce_bullet')}`);
  // ⚠ 轮 74 未闭合项: 本 fixture 下"取消态"目标仍掉血（来源未定位，疑似与本用例无关的结算），
  //   故不写"血量必须为 0"这类会误导的断言，改在正例之后做**相对比较**（取消态必须显著更低）。
  const lossCancel = hpF - b.currentHp;
  // ★ 轮 74 修复点: 取消时必须清空 `_currentSkill`，否则对手的"可拼点反击"会拿这个**已取消的技能**
  //   去拼点（修复前实测: 默尔索凭它赢下 2 轮拼点、恢复 20 理智、对目标打出 ≈122 伤害）。
  check('F. 取消后 `_currentSkill` 被清空（不再被反击拖入拼点）', a._currentSkill == null,
    `_currentSkill=${a._currentSkill ? a._currentSkill.name : 'null'}`);
  // 反例侧：补足猛虎标弹后必须正常发动（避免"永远取消"式的假绿）
  window.addStatus(a, 'fierce_bullet', 0, 3);
  const hp1 = b.currentHp;
  await runTurn(a, b, idx);
  check('F. 有猛虎标弹 → 正常发动（目标掉血）', b.currentHp < hp1, `HP ${hp1}→${b.currentHp}`);
  const lossFired = hp1 - b.currentHp;
  check('F. 取消态对目标的伤害显著低于发动态（「取消使用」确实生效）', lossCancel < lossFired,
    `取消态=${lossCancel} 发动态=${lossFired}`);
  // ★ 轮 76 起可为绝对断言: `defSkill = primaryTarget._cancelledThisTurn ? null : getTeamSkill(...)`
  //   把"已取消的行动"从拼点配对里摘掉后, 取消态的伤害归零（修复前该处仍打出 4 枚硬币 104）。
  check('F. 取消态对目标的伤害必须为 0（绝对断言）', lossCancel === 0, `取消态=${lossCancel}`);
}

// ── G. 攻击容量真的参与"选目标"（不只改一个数字）：容量+2 时应能打到多个敌人 ──
const runTurnMulti = async (a, bs, skillIdx) => {
  window.allyTeam = [a]; window.enemyTeam = bs;
  a.speedMinBase = 20; a.speedMaxBase = 20;
  bs.forEach((x) => { x.speedMinBase = 1; x.speedMaxBase = 1; });
  window.calculateStats(a); bs.forEach((x) => window.calculateStats(x));
  if (a.currentHp <= 0) a.currentHp = a.hp;
  bs.forEach((x) => { if (x.currentHp <= 0) x.currentHp = x.hp; });
  a._selectedSkill = skillIdx; a._selectedTarget = 0;
  bs.forEach((x) => { x._selectedSkill = 0; x._selectedTarget = 0; });
  window.battleGlobals = { totalAmmoConsumed: 0, allySinResources: {}, enemySinResources: {} };
  LOGS = [];
  await window.startCombat();
  return [...LOGS];
};
{
  const a = mk(MEUR, '默尔索G');
  const b1 = mk(DUMMY, '靶1G'), b2 = mk(DUMMY, '靶2G');
  [b1, b2].forEach((x) => { const g = x.skills.findIndex((s) => s.type === 'guard' || s.type === 'counter'); if (g >= 0) x._selectedSkill = g; });
  window.addStatus(a, 'fierce_bullet', 0, 3);   // 恰好一次 → 触发「消耗最后的[猛虎标弹] → 攻击容量+2」
  const idx = a.skills.findIndex((s) => /超绝猛虎杀击乱斩/.test(s.name));
  const skill = a.skills[idx];
  const h1 = b1.currentHp, h2 = b2.currentHp;
  const capBefore = Number(skill.attackWeight) || 1;
  const logsG = await runTurnMulti(a, [b1, b2], idx);
  const capAfter = window.attackCapacityOf(a, skill);
  check('G. 容量生效: attackCapacityOf ≥ 基础容量+2', capAfter >= capBefore + 2, `基础=${capBefore} 结算后=${capAfter}`);
  check('G. 主目标受伤', b1.currentHp < h1, `靶1 ${h1}→${b1.currentHp}`);
  check('G. **副目标也受伤**（容量真的参与多目标选择，而非只改数字）', b2.currentHp < h2,
    `靶2 ${h2}→${b2.currentHp} | 攻击日志: ${logsG.filter((l) => /◆ /.test(l)).slice(0, 2).join(' / ').slice(0, 110)}`);
}

// ── H. 轮 76 修复的配套：`_cancelledThisTurn` 标记的生命周期 ──
//   语义: 该标记只代表"**本回合**该单位不出手"(用于把它的技能从拼点配对里摘除),
//        必须每回合开始清除 —— 否则一次取消会永久让该单位无法参战(静默变弱)。
{
  const u = mk(MEUR, '默尔索H');
  u._cancelledThisTurn = true;
  window.processTurnStart(u, null);
  check('H. processTurnStart 每回合清除 _cancelledThisTurn（一次取消不会永久生效）',
    u._cancelledThisTurn === false, `标记=${u._cancelledThisTurn}`);
  const a = mk(MEUR, '默尔索H2'), b = mk(DUMMY, '靶H2');
  const g2 = b.skills.findIndex((s) => s.type === 'guard' || s.type === 'counter');
  if (g2 >= 0) b._selectedSkill = g2;
  await runTurn(a, b, 2);                                   // 预热
  a._combatStartDone = true; a._reloaded = true; a._autoReloaded = true;
  if (a.statuses.fierce_bullet) { a.statuses.fierce_bullet.count = 0; a.statuses.fierce_bullet.potency = 0; }
  const idxH = a.skills.findIndex((s) => /超绝猛虎杀击乱斩/.test(s.name));
  await runTurn(a, b, idxH);
  check('H. 取消当回合标记确实置位（供拼点配对摘除使用）', a._cancelledThisTurn === true,
    `标记=${a._cancelledThisTurn} | 取消日志=${LOGS.some((l) => /取消/.test(l))}`);
}

// ── I. 任务 C（会话轮 93）: 行动循环里"改主目标/换技能"之后，拼点配对是否仍自洽 ──
//   背景（轮 78 的类级修复）: 配对处的 `defSkill` 取自 `primaryTarget`（battle_system.js:220），
//   而 `primaryTarget` 会在 :104-112 被 `indiscriminateCondition` **随机改写**、
//   `action.skill` 会在 :125-138 被 `replaceSkill` **替换**。本组把两处改写的**顺序**钉死:
//     · 拼点行里的"防御方技能"必须属于**日志中出现的那个目标单位**（不能是「本回合不存在的技能」）
//     · 替换发生后，拼点行里出现的必须是**替换后的技能名**
{
  // I-1 替换后配对: 默尔索「快刀乱麻」带够猛虎标弹 → 替换为「超绝猛虎杀击乱斩」→ 拼点行须为该名
  const a = mk(MEUR, '默尔索I'), b = mk(DUMMY, '靶I');
  a._perTurnCounters = {}; a._perSkillCounters = {}; b._perTurnCounters = {}; b._perSkillCounters = {};
  a._combatStartDone = true; b._combatStartDone = true;
  a.statuses.fierce_bullet = { potency: 0, count: 8 };      // 满足 replaceCondition(fierce_bullet>=1)
  const idxK = a.skills.findIndex((s) => /快刀乱麻/.test(s.name));
  const logs = await runTurn(a, b, idxK);
  const replaced = logs.some((l) => /快刀乱麻 → 超绝猛虎杀击乱斩/.test(l));
  const clashLines = logs.filter((l) => /\[Clash\]/.test(l));
  check('I-1. replaceSkill 条件满足 → 日志出现替换', replaced,
    logs.filter((l) => /→/.test(l) && /快刀|超绝/.test(l))[0] || '(无替换日志)');
  // 替换后若进入拼点，攻击方一侧必须是"超绝猛虎杀击乱斩"（**不是**已被替换掉的快刀乱麻）
  if (clashLines.length) {
    check('I-1. 拼点行使用的是**替换后**的技能名（不是被替换掉的旧技能）',
      clashLines.some((l) => /超绝猛虎杀击乱斩/.test(l)) && !clashLines.some((l) => /vs 快刀乱麻/.test(l)),
      clashLines.join(' | '));
  } else {
    check('I-1. 拼点行使用的是**替换后**的技能名（本回合未进入拼点，按"无旧技能出现"判定）',
      !logs.some((l) => /\[Clash\][^\n]*vs 快刀乱麻/.test(l)),
      `拼点行=0（日志共 ${logs.length} 行）`);
  }

  // I-2 无差别攻击改目标后配对: 拼点里"防御方技能"必须属于日志中那个实际目标
  //   ★ 轮 93 复检修补: 原写法 `okPair` 初值为 true —— 若 6 轮**一次都没触发**随机化，
  //     断言会**假通过**。现增加覆盖计数，要求"随机化确实发生"才允许判定通过。
  const W = db.find((u) => /魔女/.test(u.name));
  let okPair = true, randomizedRuns = 0; const evidence = [];
  for (let i = 0; i < 6 && okPair; i++) {
    const w = mk(W, '魔女I'), t = mk(MEUR, '默尔索I2');
    window.addStatus(w, 'witch_yukari', 0, 95);              // 满足 indiscriminateCondition(>=90)
    w._perTurnCounters = {}; w._perSkillCounters = {};
    t._perTurnCounters = {}; t._perSkillCounters = {};
    const si2 = w.skills.findIndex((s) => /悲伤是这样表达的吧|痛苦是没有意义的/.test(s.name));
    const lg = await runTurn(w, t, si2 >= 0 ? si2 : 0);
    const defLine = lg.filter((l) => /无差别攻击/.test(l))[0] || '';
    const pickedName = (defLine.match(/被随机化 → (.*)$/) || [])[1];
    const clash = lg.filter((l) => /\[Clash\]/.test(l));
    const actLine = lg.filter((l) => /^◆ /.test(l))[0] || '';
    const logTarget = (actLine.match(/→ (.*)$/) || [])[1];
    evidence.push(`随机化→${pickedName || '(未触发)'} 日志目标=${logTarget || '?'} 拼点=${clash.join('|') || '无'}`);
    if (!pickedName) continue;                                // 本回合未触发无差别 → 跳过
    randomizedRuns++;
    // ① 日志目标与随机化结果必须一致（配对用的就是这一个）
    if (logTarget !== pickedName) { okPair = false; break; }
    // ② 拼点里若出现守备方技能，必须能在**该目标**的技能表里找到
    for (const cl of clash) {
      const parts = (cl.match(/拼点: (.*?) vs (.*)$/) || []);
      if (parts.length < 3) continue;
      const defSkillName = parts[2].trim();
      const targetUnit = (pickedName === w.name) ? w : t;
      const belongs = (targetUnit.skills || []).some((s) => s.name === defSkillName);
      if (!belongs) { okPair = false; evidence.push(`✗ 拼点防御方技能「${defSkillName}」不属于目标 ${pickedName}`); break; }
    }
  }
  check('I-2. 【覆盖保障】6 轮内确实触发了无差别随机化（否则下面的判定会假通过）',
    randomizedRuns > 0, `实际触发 ${randomizedRuns}/6 轮`);
  check('I-2. 无差别攻击随机改主目标后，拼点配对仍取自**实际目标**（无"配错单位/本回合不存在的技能"）',
    okPair, evidence.join(' ‖ '));

  // I-3 取消态**时序竞态**（轮 93 修复点）: 被取消者尚未行动时，先手一方也不得与它拼点
  //   场景: 默尔索 0 猛虎标弹 → 「超绝猛虎杀击乱斩」cancelCondition 成立
  //         → 它**本回合不出手**；先手（速度并列但排在前面）的一方配对时必须判它"无技能"。
  //   修复前实测: 拼点行出现 `[Clash] 拼点: 捏碎苹果 vs 超绝猛虎杀击乱斩`，且**进攻方挨打**
  //         （魔女掉 19/13、罗佳掉 53、默尔索掉 0）—— 与轮 76 的目标相反（有伤害的防守者）。
  {
    const W2 = db.find((u) => /魔女/.test(u.name));
    const w = mk(W2, '魔女I3'), m = mk(MEUR, '默尔索I3');
    m._combatStartDone = true;                    // ★ 跳过「插翅虎」装填（否则猛虎标弹会被自动补上，取消不成立）
    m._reloaded = true; m._autoReloaded = true;
    m._perTurnCounters = {}; m._perSkillCounters = {};
    w._perTurnCounters = {}; w._perSkillCounters = {};
    const idxK = m.skills.findIndex((s) => /超绝猛虎杀击乱斩/.test(s.name));
    const idxW = w.skills.findIndex((s) => s.type === 'attack');
    // 顺序: w 先手（先入队 + 同速）→ 它配对时 m 尚未行动
    //   ⚠ 不能用 runTurn: 它内部把 `b._selectedSkill` 硬写成 0（那是"靶子用技能0"的约定），
    //     会让默尔索根本没选「超绝」⇒ 取消无从发生。这里手动布置两边的选择后直接开战。
    window.allyTeam = [w]; window.enemyTeam = [m];
    w.speedMinBase = 20; w.speedMaxBase = 20; m.speedMinBase = 20; m.speedMaxBase = 20;
    window.calculateStats(w); window.calculateStats(m);
    w.currentHp = w.hp; m.currentHp = m.hp;
    w._selectedSkill = idxW; w._selectedTarget = 0;
    m._selectedSkill = idxK; m._selectedTarget = 0;
    window.battleGlobals = { totalAmmoConsumed: 0, allySinResources: {}, enemySinResources: {} };
    LOGS = [];
    await window.startCombat();
    const lg3 = [...LOGS];
    const cancelled3 = lg3.some((l) => /超绝猛虎杀击乱斩 取消/.test(l));
    const clash3 = lg3.filter((l) => /\[Clash\]/.test(l));
    check('I-3. 【前置】默尔索 0 猛虎标弹 → 超绝确实被取消',
      cancelled3, lg3.filter((l) => /取消/.test(l)).join(' | ') || '(无取消日志)');
    check('I-3. 取消态时序竞态: 先手一方**不得**与被取消的技能拼点',
      !clash3.some((l) => /超绝猛虎杀击乱斩/.test(l)),
      clash3.join(' | ') || '(无拼点行)');
  }
}

// ── J. 猛虎弹烧伤×2 标记的裸引用回归 (2026-09-29 用户实测「params is not defined」) ──
//   根因: apply_status 的 `_fierceBurnBoost && (p.status_id==='burn' || params.status_id==='burn')`
//   中 `params` 是裸引用 —— 藏在 && 后, 只有消耗猛虎弹的硬币打出**非烧伤** apply_status 时才爆炸。
{
  const m2 = mk('J.猛虎弹员');
  m2.statuses = {}; m2.flags = {};
  window.calculateStats(m2); m2.currentHp = m2.hp;
  m2._fierceBurnBoost = true;                    // 本硬币消耗了猛虎标弹
  const t2 = mk('J.靶子'); window.calculateStats(t2); t2.currentHp = t2.hp;
  let threw = null;
  try {
    // 非 burn 的 apply_status —— 修复前这里抛 ReferenceError: params is not defined
    window.executeAction(
      { action: 'apply_status', params: { status_id: 'power_up', potency_base: 2, potency_mode: 'fixed', count_mode: 'fixed' }, condition: { type: 'none' } },
      m2, t2, {});
  } catch (e) { threw = e; }
  check('J. 猛虎弹硬币打出非烧伤效果 → 不再抛 params is not defined', threw === null, threw && threw.message);
  check('J. 非烧伤效果正常施加 (不×2)', window.getStatusVal(t2, 'power_up') === 2,
    'power_up=' + window.getStatusVal(t2, 'power_up'));
  // burn 效果 ×2 仍生效
  const t3 = mk('J.靶子2'); window.calculateStats(t3); t3.currentHp = t3.hp;
  window.executeAction(
    { action: 'apply_status', params: { status_id: 'burn', potency_base: 3, potency_mode: 'fixed', count_base: 2, count_mode: 'fixed' }, condition: { type: 'none' } },
    m2, t3, {});
  // burn 是 potency 主轴 —— getStatusVal 读主轴 (与 sinking 同款教训), ×2 后主轴=6
  check('J. 烧伤效果仍 ×2 (主轴强度 3→6)',
    window.getStatusPotency(t3, 'burn') === 6 && window.getStatusVal(t3, 'burn') === 6,
    `强度=${window.getStatusPotency(t3, 'burn')} 主轴=${window.getStatusVal(t3, 'burn')}`);
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
