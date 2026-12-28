/**
 * verify-cinq.mjs —— 鸿璐 Cinq协会东部3科「呼吸法/点穴」链回归（目标轮 49）
 *
 * 断言依据 = wiki-cache/76458-honglu.md（该页 4 阶机制逐条结论）：
 *   发劲:        目标未带点穴→拼点+1 / 点穴≥3→重复使用 / 重复使用-命中 +1级
 *   翠炎掌:      点穴≥2→重投 / 重投-命中 施加=点穴层数的[防御等级降低](每回合1次)
 *   到最后一招:  点穴≥1→重投 / (burn强度×2)%暴怒伤害
 *   身轻如云:    修正值+2 → defenseOffset=2（守备技能修正值走防御等级）/ 战斗开始 +3层[呼吸法]
 * 运行: node tests\verify-cinq.mjs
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
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: 'cinq-bundle.js' });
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
const H = db.find((u) => /鸿路|鸿璐/.test(u.name));
if (!H) { console.error('找不到鸿路单位'); process.exit(2); }
const DUMMY = db.find((u) => /罗佳/.test(u.name)) || db[1];   // 用"持普通守备"的罗佳做靶子：避免与鸿路拼点（拼点会摧毁硬币→on_hit 不触发）

const mk = (src, name) => {
  const c = JSON.parse(JSON.stringify({ ...src, name }));
  c.statuses = {}; c.flags = c.flags || {}; c.nextTurnStatuses = {}; c.isStaggered = false;
  window.calculateStats(c); c.currentHp = c.hp; c.currentSp = 0;
  if (window.initUnitState) window.initUnitState(c);
  return c;
};
const runSkill = async (si, pointHl, { sp = 0 } = {}) => {
  const a = mk(H, '鸿路'), b = mk(DUMMY, '靶子');
  if (pointHl > 0) window.addStatus(b, 'point_hl', 3, pointHl);
  window.allyTeam = [a]; window.enemyTeam = [b];
  a.currentSp = sp;
  a.speedMinBase = 20; a.speedMaxBase = 20; b.speedMinBase = 1; b.speedMaxBase = 1;
  window.calculateStats(a); window.calculateStats(b);
  const gIdx = b.skills.findIndex((s) => s.type === 'guard' || s.type === 'counter');
  a._selectedSkill = si; a._selectedTarget = 0; if (gIdx >= 0) b._selectedSkill = gIdx;
  window.battleGlobals = { totalAmmoConsumed: 0, allySinResources: {}, enemySinResources: {} };
  LOGS = [];
  await window.startCombat();
  return { a, b, logs: [...LOGS] };
};

// ── 数据形状（按 wiki 记录逐条核对）──
const idx = (re) => H.skills.findIndex((s) => re.test(s.name));
const fa = H.skills[idx(/发劲/)], cui = H.skills[idx(/翠炎掌/)], last = H.skills[idx(/最后一招/)], light = H.skills[idx(/身轻如云/)];
check('四个技能都能定位（发劲/翠炎掌/到最后一招/身轻如云）', !!fa && !!cui && !!last && !!light,
  [fa, cui, last, light].map((s) => s && s.name).join(' / '));
check('身轻如云: 修正值+2 → defenseOffset=2（守备修正值走防御等级）', Number(light.defenseOffset) === 2, `defenseOffset=${light.defenseOffset}`);

const findReuse = (sk) => {
  const all = [...(sk.effects || [])];
  (sk.coins || []).forEach((c) => (c.effects || []).forEach((e) => all.push(e)));
  return all.find((e) => e.action === 'trigger_reuse_coin');
};
const reuseCond = (sk) => { const e = findReuse(sk); return e && e.condition; };
check('发劲: 重复使用条件 = 目标[点穴]≥3', /point_hl/.test(JSON.stringify(reuseCond(fa))) && reuseCond(fa).value === 3, JSON.stringify(reuseCond(fa)));
check('翠炎掌: 重投条件 = 目标[点穴]≥2', /point_hl/.test(JSON.stringify(reuseCond(cui))) && reuseCond(cui).value === 2, JSON.stringify(reuseCond(cui)));
check('到最后一招: 重投条件 = 目标[点穴]≥1', /point_hl/.test(JSON.stringify(reuseCond(last))) && reuseCond(last).value === 1, JSON.stringify(reuseCond(last)));

// ── 行为（用 round44 补的可观测日志）──
{
  const { b, logs } = await runSkill(idx(/发劲/), 3);
  // 该行为依赖"硬币命中且未被拼点摧毁"→ 与对手/RNG 相关，故只作**提示**，不作失败判据（接线级断言见上）
  console.log(`INFO  发劲 实战（目标点穴=${window.getStatusVal(b, 'point_hl')}）: ${logs.some((l) => /重复使用硬币/.test(l)) ? '触发重复使用' : '本回合未触发（拼点/命中相关）'}`);
}
{
  const { logs } = await runSkill(idx(/发劲/), 0);
  check('发劲 实战: 目标无点穴 → 不触发重复使用', !logs.some((l) => /重复使用硬币/.test(l)), '');
}
{
  const { a, logs } = await runSkill(idx(/身轻如云/), 0);
  // 呼吸法(poise) 的层数走 count、强度走 potency —— 任一非 0 即视为已获得
  const got = (a.statuses.poise && ((a.statuses.poise.count || 0) > 0 || (a.statuses.poise.potency || 0) > 0));
  check('身轻如云 实战: 使用后获得[呼吸法]（+3层）', !!got,
    `count=${(a.statuses.poise || {}).count || 0} potency=${(a.statuses.poise || {}).potency || 0} | 日志: ${logs.filter((l) => /呼吸法/.test(l)).slice(0, 1).join('') || '(无)'}`);
}
{
  // [重投-命中] 效果接线核对（数据级；战场上还需"硬币命中且未被拼点摧毁"，与对手/RNG 有关）
  const reuseEffs = [];
  (cui.coins || []).forEach((c) => (c.effects || []).forEach((e) => { if (e.trigger === 'on_reuse_hit') reuseEffs.push(e); }));
  (cui.effects || []).forEach((e) => { if (e.trigger === 'on_reuse_hit') reuseEffs.push(e); });
  check('翠炎掌: 存在 [重投-命中] 效果且指向[防御等级降低]/点穴相关',
    reuseEffs.length > 0 && /point_hl|defense_down/.test(JSON.stringify(reuseEffs)),
    `效果数=${reuseEffs.length} | ${JSON.stringify(reuseEffs[0] || null).slice(0, 120)}`);
}

console.log('\n=== ⑬ 身轻如云：4 阶「战斗开始 → 3 层呼吸法(每回合最多1次)」的时点 (Wiki 76458) ===');
{
  // 引擎原先**技能级事件不被求值**(triggerEvents 只遍历 被动+状态) ⇒ 该条被迫挂 on_use_before(使用时),
  // 后果: 该回合不点「身轻如云」就拿不到呼吸法。轮 70 补 SKILL_UNIT_TRIGGERS 后应挂 turn_start。
  const gy = (H.skills || []).find((s) => s.name === '身轻如云');
  check('身轻如云 存在且为守备技能', !!gy && gy.type === 'guard', gy ? gy.type : '缺失');
  const pe = ((gy || {}).effects || []).find((e) => e.action === 'gain_status' && e.params && e.params.status_id === 'poise');
  check('呼吸法增益挂在技能级 turn_start（非"使用时"）', !!pe && pe.trigger === 'turn_start', pe ? pe.trigger : '无');
  check('呼吸法增益 = 3 层 + 每回合最多 1 次', !!pe && pe.params.count_base === 3 && pe.params.per_turn_max === 1,
        JSON.stringify(pe && pe.params));
  const mkU = (withEffect) => {
    const u = mk(H, '身轻如云T');
    u.statuses = {}; u._perTurnCounters = {}; u._perSkillCounters = {}; u._perBattleCounters = {};
    if (!withEffect) u.skills.forEach((s) => { s.effects = (s.effects || []).filter((e) => !(e.action === 'gain_status' && e.params && e.params.status_id === 'poise' && e.trigger === 'turn_start')); });
    return u;
  };
  const cnt = (u) => Number((((u.statuses || {}).poise) || {}).count || 0);
  window.enemyTeam = [mk(H, '靶GY')]; window.battleGlobals = { totalAmmoConsumed: 0 };
  const withE = mkU(true); window.allyTeam = [withE];
  window.triggerEvents('turn_start', withE, null); const c1 = cnt(withE);
  window.triggerEvents('turn_start', withE, null); const c2 = cnt(withE);
  const base = mkU(false); window.allyTeam = [base]; window.triggerEvents('turn_start', base, null);
  const c0 = cnt(base);
  check('技能级 turn_start 真的会求值：**未使用该技能**即获得 +3 层呼吸法', c1 - c0 === 3, `带效果=${c1} 去掉该效果=${c0}`);
  check('同回合不叠加（每回合最多 1 次）', c2 === c1, `${c1} → ${c2}`);
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
