/**
 * verify-passive-effects.mjs — P9c-b 被动效果**真实行为**验证
 *
 * 为什么要单独一个文件：verify-official-passives ⑧ 只证明"台账 ↔ 单位库一致"，
 * 那是**结构**一致，不是"效果真的会触发"。按 §3.5a 的教训（假断言），这里直接
 * 加载 core_logic、拿官方单位里**真实挂载**的 passives，跑 triggerEvents 看状态变化。
 *
 * 覆盖：
 *   ① 1020301 觉悟   —— turn_start + [呼吸法]层数≥4 → [迅捷]+2（正例）
 *   ② 同上反例        —— 层数=3 → 不变（条件真的在判，不是恒真）
 *   ③ 1010701 流血    —— on_crit_hit 触发 7 次，只生效 6 次（per_turn_max 真的在拦）
 *   ④ 1020201 自行充能 —— after_attack → [充能]层数+1
 *   ⑤ 结构性反例      —— passives 里没有挂载的单位，turn_start 不产生任何状态
 *
 * 运行：node .dsh-battle-test/verify-passive-effects.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

/* ---------- 浏览器环境桩（与 verify-ammo-capacity 同口径） ---------- */
const el = () => ({
  style: {}, classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
  appendChild() {}, setAttribute() {}, addEventListener() {}, innerHTML: '', textContent: '',
  querySelector: () => null, querySelectorAll: () => [], remove() {}, dataset: {},
});
globalThis.window = globalThis;
globalThis.document = {
  getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
  createElement: el, addEventListener() {}, body: el(), head: el(),
};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);

vm.runInThisContext(
  ['js/constants.js', 'js/core_logic.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n'),
  { filename: 'passive-bundle.js' },
);

if (typeof globalThis.triggerEvents !== 'function' || typeof globalThis.executeAction !== 'function') {
  console.error('❌ core_logic 未导出 triggerEvents / executeAction，桩环境不完整');
  process.exit(1);
}

/* ---------- 从生成物里取"真实挂载"的被动 ---------- */
const unitSrc = fs.readFileSync(path.join(ROOT, 'js/units_official.js'), 'utf8');
const m = unitSrc.match(/window\.OFFICIAL_UNIT_BASELINE = (\[[\s\S]*?\]);\n\}\)\(\);/);
if (!m) { console.error('❌ 无法解析 units_official 基线'); process.exit(1); }
const BASE = JSON.parse(m[1]);

const findPassive = (pid) => {
  for (const u of BASE) for (const p of u.passives || []) if (Number(p.passiveId) === pid) return { owner: u, passive: p };
  // Excluded asset owners are not imported. Use only the existing verified effect ledger as an isolated fixture.
  const excluded = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/official/maps/excluded-personas.json'))).ids.map(x => x.officialId));
  const entry = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/official/maps/passive-effects.json'))).entries.find(x => x.passiveId === pid);
  if (entry && entry.personalityIds.length && entry.personalityIds.every(id => excluded.has(id)) && entry.effects.length)
    return { owner: { name: '排除单位的既有台账测试夹具' }, passive: { passiveId: pid, name: entry.name, support: false, effects: entry.effects } };
  return null;
};

const mkUnit = (name, passives = []) => ({
  name,
  level: 30,
  baseHp: 100,
  hpGrowth: 2,
  hp: 100,
  currentHp: 100,
  currentSp: 0,
  maxSp: 45,
  statuses: {},
  passives: JSON.parse(JSON.stringify(passives)),
});

const cnt = (u, id) => (u.statuses && u.statuses[id] ? u.statuses[id].count || 0 : 0);
const pot = (u, id) => (u.statuses && u.statuses[id] ? u.statuses[id].potency || 0 : 0);

console.log('=== ① 1020301 觉悟 · 正例（[呼吸法]≥4 → [迅捷]+2） ===');
{
  const f = findPassive(1020301);
  check('单位库或排除台账夹具含 1020301', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('觉悟测试', f ? [f.passive] : []);
  window.addStatus(u, 'poise', 0, 4);
  // 迅捷的 count 维度是关闭的 → Wiki「2层」只能落在 potency（⑥ 有维度反例钉住这点）
  const before = pot(u, 'haste');
  triggerEvents('turn_start', u, null);
  check('[迅捷]强度 0 → 2', before === 0 && pot(u, 'haste') === 2, `before=${before} after=${pot(u, 'haste')}`);
}

console.log('\n=== ② 1020301 觉悟 · 反例（[呼吸法]=3 → 不触发） ===');
{
  const f = findPassive(1020301);
  const u = mkUnit('觉悟反例', f ? [f.passive] : []);
  window.addStatus(u, 'poise', 0, 3);
  triggerEvents('turn_start', u, null);
  check('[迅捷]强度保持 0', pot(u, 'haste') === 0, `haste=${pot(u, 'haste')}`);
}

console.log('\n=== ③ 1010701 · on_crit_hit 7 次，只生效 6 次 ===');
{
  const f = findPassive(1010701);
  check('单位库或排除台账夹具含 1010701', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('暴击测试', f ? [f.passive] : []);
  const t = mkUnit('目标');
  const b0 = pot(t, 'bleed');
  for (let i = 0; i < 7; i++) triggerEvents('on_crit_hit', u, t, {});
  const gained = pot(t, 'bleed') - b0;
  check('7 次暴击只加了 6×2=12 级[流血]强度', gained === 12, `gained=${gained}`);
}

console.log('\n=== ④ 1020201 自行充能 · after_attack ===');
{
  const f = findPassive(1020201);
  check('单位库或排除台账夹具含 1020201', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('充能测试', f ? [f.passive] : []);
  const b0 = cnt(u, 'charge');
  triggerEvents('after_attack', u, mkUnit('目标'), {});
  check('[充能]层数 +1', cnt(u, 'charge') - b0 === 1, `${b0} → ${cnt(u, 'charge')}`);
}

console.log('\n=== ⑤ 结构性反例：未挂被动的单位，turn_start 不产生状态 ===');{
  const u = mkUnit('空白单位');
  u.passives = [{ name: '占位空被动', support: false, effects: [] }];
  triggerEvents('turn_start', u, null);
  const total = Object.keys(u.statuses).reduce((s, k) => s + (u.statuses[k].count || 0) + (u.statuses[k].potency || 0), 0);
  check('没有任何状态被写入', total === 0, `sum=${total}`);
  const sup = mkUnit('支援被动单位');
  sup.passives = [{ name: '支援', support: true, effects: [{ trigger: 'turn_start', action: 'gain_status', params: { status_id: 'haste', potency_base: 0, potency_mode: 'fixed', count_base: 3, count_mode: 'fixed' }, condition: { type: 'none' } }] }];
  triggerEvents('turn_start', sup, null);
  check('support:true 的被动按用户裁决不生效', cnt(sup, 'haste') === 0, `haste=${cnt(sup, 'haste')}`);
}

console.log('\n=== ⑥ 维度一致性：写进「关闭维度」的数值会被静默丢弃 ===');
{
  // 本轮踩到的真坑：迅捷(haste) 的 count 维度是 **关闭** 的，只能写 potency。
  // 手写效果时若按 Wiki「2层[迅捷]」直接写 count_base:2，值会被 addStatus 静默丢掉 ——
  // 台账看起来有值、实战毫无效果。这里按真实 dims 逐条对账。
  const pe = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/official/maps/passive-effects.json'), 'utf8'));
  const bad = [];
  let checked = 0;
  for (const e of pe.entries) {
    for (const ef of e.effects || []) {
      const sid = ef.params && ef.params.status_id;
      if (!sid) continue;
      const rt = window.getStatusRuntime(sid);
      if (!rt) { bad.push(`${e.passiveId}: 状态 ${sid} 无 runtime`); continue; }
      checked++;
      const pv = Number(ef.params.potency_base || 0);
      const cv = Number(ef.params.count_base || 0);
      if (pv && rt.dims.potency.on === false) bad.push(`${e.passiveId}: ${sid} 强度维度关闭却写 potency=${pv}`);
      if (cv && rt.dims.count.on === false) bad.push(`${e.passiveId}: ${sid} 层数维度关闭却写 count=${cv}`);
    }
  }
  check('每条效果都只写该状态真实存在的维度', bad.length === 0, bad.slice(0, 3).join(' | ') || `${checked} 条通过`);
  const rtH = window.getStatusRuntime('haste');
  check('反例可复现：迅捷的 count 维度确实是关闭的（只能走 potency）', !!rtH && rtH.dims.count.on === false, 'dims.count.on=' + (rtH && rtH.dims.count.on));
}

console.log('\n=== ⑦ 1010901 课题评估 · 目标[流血]强度≥4 才回理智（且每回合封顶4次） ===');
{
  const f = findPassive(1010901);
  check('单位库或排除台账夹具含 1010901', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('课题评估', f ? [f.passive] : []);
  u.currentSp = 0;
  const t = mkUnit('目标');
  window.addStatus(t, 'bleed', 4, 0);            // potency 4 → 达标
  triggerEvents('on_hit', u, t, {});
  check('SP 0 → 2', u.currentSp === 2, `sp=${u.currentSp}`);
  for (let i = 0; i < 5; i++) triggerEvents('on_hit', u, t, {});   // 共 6 次，只该生效 4 次
  check('6 次命中只回 4×2=8 点（per_turn_max=4）', u.currentSp === 8, `sp=${u.currentSp}`);
  const u2 = mkUnit('课题评估反例', f ? [f.passive] : []);
  u2.currentSp = 0;
  const t2 = mkUnit('目标2');
  window.addStatus(t2, 'bleed', 3, 0);           // potency 3 → 不达标
  triggerEvents('on_hit', u2, t2, {});
  check('目标[流血]强度=3 → 不回理智', u2.currentSp === 0, `sp=${u2.currentSp}`);
}

console.log('\n=== ⑧ 1040101 万般皆艺 · 造成伤害 +25% / 受到伤害 ×1.25 ===');
{
  const f = findPassive(1040101);
  check('单位库或排除台账夹具含 1040101', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('万般皆艺', f ? [f.passive] : []);
  triggerEvents('turn_start', u, null);
  check('mod_damage_mult = +25', (u.tempModifiers && u.tempModifiers.mod_damage_mult) === 25, `mod=${u.tempModifiers && u.tempModifiers.mod_damage_mult}`);
  triggerEvents('combat_start', u, null);
  check('dmgTakenMult = 1.25', !!(u.flags && u.flags.dmgTakenMult === 1.25), `flags=${JSON.stringify(u.flags && u.flags.dmgTakenMult)}`);
}

console.log('\n=== ⑨ 1040201 刀·断 · 每回合 [斩击伤害强化]+10 ===');
{
  const f = findPassive(1040201);
  check('单位库或排除台账夹具含 1040201', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('刀断', f ? [f.passive] : []);
  triggerEvents('turn_start', u, null);
  check('[斩击伤害强化]强度 0 → 10', pot(u, 'slash_dmg_up') === 10, `pot=${pot(u, 'slash_dmg_up')}`);
}

console.log('\n=== ⑩ 1040501 次元魔刃 · 击杀 +3 层[充能]，每回合最多 3 次 ===');
{
  const f = findPassive(1040501);
  check('单位库或排除台账夹具含 1040501', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('次元魔刃', f ? [f.passive] : []);
  for (let i = 0; i < 5; i++) triggerEvents('on_kill', u, mkUnit('尸体'), {});
  check('5 次击杀只加 3×3=9 层（per_turn_max=3）', cnt(u, 'charge') === 9, `count=${cnt(u, 'charge')}`);
}

console.log('\n=== ⑪ 1071301 防御目的充能 · [防御等级提升]=[充能]强度（封顶6） ===');
{
  const f = findPassive(1071301);
  check('单位库或排除台账夹具含 1071301', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('防御充能', f ? [f.passive] : []);
  window.addStatus(u, 'charge', 4, 0);
  triggerEvents('turn_start', u, null);
  check('[防御等级提升]强度 = 4', pot(u, 'defense_up') === 4, `pot=${pot(u, 'defense_up')}`);
  const u2 = mkUnit('防御充能封顶', f ? [f.passive] : []);
  window.addStatus(u2, 'charge', 9, 0);
  triggerEvents('turn_start', u2, null);
  check('充能强度 9 → 封顶 6', pot(u2, 'defense_up') === 6, `pot=${pot(u2, 'defense_up')}`);
  const u3 = mkUnit('防御充能反例', f ? [f.passive] : []);
  window.addStatus(u3, 'charge', 0, 0);
  triggerEvents('turn_start', u3, null);
  check('充能强度 0 → 不给[防御等级提升]', pot(u3, 'defense_up') === 0, `pot=${pot(u3, 'defense_up')}`);
}

console.log('\n=== ⑫ 1071102 精确瞄准 · floor([呼吸法]强度/10) 层[迅捷]，封顶 2 ===');
{
  const f = findPassive(1071102);
  check('单位库或排除台账夹具含 1071102', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('精确瞄准', f ? [f.passive] : []);
  window.addStatus(u, 'poise', 25, 0);
  triggerEvents('turn_end', u, null);
  check('呼吸法强度25 → 下回合[迅捷] 2 级（floor 2 且封顶2）', !!(u.nextTurnStatuses && u.nextTurnStatuses.haste && u.nextTurnStatuses.haste.potency === 2), `next=${JSON.stringify(u.nextTurnStatuses && u.nextTurnStatuses.haste)}`);
  const u2 = mkUnit('精确瞄准反例', f ? [f.passive] : []);
  window.addStatus(u2, 'poise', 9, 0);
  triggerEvents('turn_end', u2, null);
  check('呼吸法强度9 → 不给[迅捷]', !(u2.nextTurnStatuses && u2.nextTurnStatuses.haste), `next=${JSON.stringify(u2.nextTurnStatuses || {})}`);
}

console.log('\n=== ⑬ 1070901 型号L37充能 · 充能强度分档给下回合[迅捷]/[拼点威力提升] ===');
{
  const f = findPassive(1070901);
  check('单位库或排除台账夹具含 1070901', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('L37', f ? [f.passive] : []);
  window.addStatus(u, 'charge', 2, 0);
  triggerEvents('turn_end', u, null);
  check('充能强度2 → 只给 1 层[迅捷]，不给[拼点威力提升]',
    !!(u.nextTurnStatuses && u.nextTurnStatuses.haste && u.nextTurnStatuses.haste.potency === 1) && !(u.nextTurnStatuses && u.nextTurnStatuses.clash_power_up),
    `next=${JSON.stringify(u.nextTurnStatuses || {})}`);
  const u2 = mkUnit('L37高', f ? [f.passive] : []);
  window.addStatus(u2, 'charge', 3, 0);
  triggerEvents('turn_end', u2, null);
  check('充能强度3 → [迅捷] 2 层 + [拼点威力提升] 1 层',
    !!(u2.nextTurnStatuses && u2.nextTurnStatuses.haste && u2.nextTurnStatuses.haste.potency === 2 &&
       u2.nextTurnStatuses.clash_power_up && u2.nextTurnStatuses.clash_power_up.potency === 1),
    `next=${JSON.stringify(u2.nextTurnStatuses || {})}`);
}

console.log('\n=== ⑭ 1070501 泪雨 · 战斗开始消耗1层[沉沦]并按强度掉理智 ===');
{
  const f = findPassive(1070501);
  check('单位库或排除台账夹具含 1070501', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('泪雨', f ? [f.passive] : []);
  u.currentSp = 0;
  window.addStatus(u, 'sinking', 5, 1);          // potency 5 / count 1
  triggerEvents('combat_start', u, null);
  check('[沉沦]层数 1 → 0（消耗 1 层）', cnt(u, 'sinking') === 0, `count=${cnt(u, 'sinking')}`);
  check('按强度掉 5 点理智（0 → -5）', u.currentSp === -5, `sp=${u.currentSp}`);
}

console.log('\n=== ⑮ 动态数值写进「关闭维度」也要被抓到（⑥ 的扩展） ===');
{
  // ⑥ 只查了 *_base 定值；本轮新增的 1071301 / 1071102 用的是 potency_mode='status_potency' 动态值，
  // 若目标状态维度关闭同样会被静默丢弃 → 一并纳入对账。
  const pe = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/official/maps/passive-effects.json'), 'utf8'));
  const bad = [];
  let dyn = 0;
  for (const e of pe.entries) {
    for (const ef of e.effects || []) {
      const p = ef.params || {};
      const sid = p.status_id;
      if (!sid) continue;
      const rt = window.getStatusRuntime(sid);
      if (!rt) continue;
      if (p.potency_mode && p.potency_mode !== 'fixed') {
        dyn++;
        if (rt.dims.potency.on === false) bad.push(`${e.passiveId}: ${sid} 强度维度关闭却写动态 potency (${p.potency_mode})`);
      }
      if (p.count_mode && p.count_mode !== 'fixed') {
        dyn++;
        if (rt.dims.count.on === false) bad.push(`${e.passiveId}: ${sid} 层数维度关闭却写动态 count (${p.count_mode})`);
      }
    }
  }
  check('动态维度写入全部合法', bad.length === 0, bad.slice(0, 3).join(' | ') || `${dyn} 处动态参数通过`);
}

console.log('\n=== ⑯ 1050101 觉悟 · 战斗开始 HP≤50% 才给[守护] ===');
{
  const f = findPassive(1050101);
  check('单位库或排除台账夹具含 1050101', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('觉悟默尔索', f ? [f.passive] : []);
  u.currentHp = 50;                                  // 恰好 50%
  triggerEvents('combat_start', u, null);
  check('HP=50% → [守护]强度 1', pot(u, 'protection') === 1, `pot=${pot(u, 'protection')}`);
  const u2 = mkUnit('觉悟反例', f ? [f.passive] : []);
  u2.currentHp = 60;                                 // 60% → 不达标
  triggerEvents('combat_start', u2, null);
  check('HP=60% → 不给[守护]', pot(u2, 'protection') === 0, `pot=${pot(u2, 'protection')}`);
}

console.log('\n=== ⑰ 1050301 坚韧不拔 · 拼点失败 +1 层[充能]，每场封顶 6 次 ===');
{
  const f = findPassive(1050301);
  check('单位库或排除台账夹具含 1050301', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('坚韧不拔', f ? [f.passive] : []);
  for (let i = 0; i < 9; i++) triggerEvents('on_clash_lose', u, mkUnit('对手'), {});
  check('9 次拼点失败只加 6 层（per_battle_max=6）', cnt(u, 'charge') === 6, `count=${cnt(u, 'charge')}`);
}

console.log('\n=== ⑱ 1050401 执念之锤 · HP≤50% → [强壮]1 + [守护]3 ===');
{
  const f = findPassive(1050401);
  check('单位库或排除台账夹具含 1050401', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('执念之锤', f ? [f.passive] : []);
  u.currentHp = 30;
  triggerEvents('combat_start', u, null);
  check('[强壮]强度 = 1', pot(u, 'power_up') === 1, `pot=${pot(u, 'power_up')}`);
  check('[守护]强度 = 3', pot(u, 'protection') === 3, `pot=${pot(u, 'protection')}`);
  const u2 = mkUnit('执念之锤反例', f ? [f.passive] : []);
  u2.currentHp = 80;
  triggerEvents('combat_start', u2, null);
  check('HP=80% → 两者都不给', pot(u2, 'power_up') === 0 && pot(u2, 'protection') === 0, `power=${pot(u2, 'power_up')} prot=${pot(u2, 'protection')}`);
}

console.log('\n=== ⑲ 1051101 决斗直播 · floor([呼吸法]强度/3) 层[迅捷]，封顶 2 ===');
{
  const f = findPassive(1051101);
  check('单位库或排除台账夹具含 1051101', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('决斗直播', f ? [f.passive] : []);
  window.addStatus(u, 'poise', 6, 0);               // 6/3 = 2
  triggerEvents('turn_end', u, null);
  check('呼吸法强度6 → 下回合[迅捷] 2 级', !!(u.nextTurnStatuses && u.nextTurnStatuses.haste && u.nextTurnStatuses.haste.potency === 2), `next=${JSON.stringify(u.nextTurnStatuses && u.nextTurnStatuses.haste)}`);
  const u2 = mkUnit('决斗直播封顶', f ? [f.passive] : []);
  window.addStatus(u2, 'poise', 30, 0);             // 30/3 = 10 → 封顶 2
  triggerEvents('turn_end', u2, null);
  check('呼吸法强度30 → 封顶 2 级', !!(u2.nextTurnStatuses && u2.nextTurnStatuses.haste && u2.nextTurnStatuses.haste.potency === 2), `next=${JSON.stringify(u2.nextTurnStatuses && u2.nextTurnStatuses.haste)}`);
  const u3 = mkUnit('决斗直播反例', f ? [f.passive] : []);
  window.addStatus(u3, 'poise', 2, 0);
  triggerEvents('turn_end', u3, null);
  check('呼吸法强度2 → 不给[迅捷]', !(u3.nextTurnStatuses && u3.nextTurnStatuses.haste), `next=${JSON.stringify(u3.nextTurnStatuses || {})}`);
}

console.log('\n=== ⑳ 1110101 处决 · 目标理智<0 才 +10% 伤害 ===');
{
  const f = findPassive(1110101);
  check('单位库或排除台账夹具含 1110101', !!f, f ? f.owner.name : 'not found');
  const t = mkUnit('目标');
  t.currentSp = -1;
  const u = mkUnit('处决', f ? [f.passive] : []);
  u._coinDmgMod = 0;
  triggerEvents('on_before_hit', u, t, { coin_index: 0 });
  check('目标 SP=-1 → 本硬币伤害 +10', u._coinDmgMod === 10, `mod=${u._coinDmgMod}`);
  const t2 = mkUnit('目标2');
  t2.currentSp = 0;
  const u2 = mkUnit('处决反例', f ? [f.passive] : []);
  u2._coinDmgMod = 0;
  triggerEvents('on_before_hit', u2, t2, { coin_index: 0 });
  check('目标 SP=0 → 不加伤（条件真的在判）', u2._coinDmgMod === 0, `mod=${u2._coinDmgMod}`);
}

console.log('\n=== ㉑ 1110201 冷静 · 目标 HP≤25% 才 +20% 伤害 ===');
{
  const f = findPassive(1110201);
  check('单位库或排除台账夹具含 1110201', !!f, f ? f.owner.name : 'not found');
  const t = mkUnit('残血目标');
  t.currentHp = 25;                                  // 25/100 = 25% → 达标
  const u = mkUnit('冷静', f ? [f.passive] : []);
  u._coinDmgMod = 0;
  triggerEvents('on_before_hit', u, t, { coin_index: 0 });
  check('HP=25% → 本硬币伤害 +20', u._coinDmgMod === 20, `mod=${u._coinDmgMod}`);
  const t2 = mkUnit('健康目标');
  t2.currentHp = 26;
  const u2 = mkUnit('冷静反例', f ? [f.passive] : []);
  u2._coinDmgMod = 0;
  triggerEvents('on_before_hit', u2, t2, { coin_index: 0 });
  check('HP=26% → 不加伤', u2._coinDmgMod === 0, `mod=${u2._coinDmgMod}`);
}

console.log('\n=== ㉒ 1090901 黄金时间-对抗 · 16%~20% 回 60% 上限体力并解除混乱 ===');
{
  const f = findPassive(1090901);
  check('单位库或排除台账夹具含 1090901', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('黄金时间', f ? [f.passive] : []);
  u.currentHp = 18;
  u.isStaggered = true;
  triggerEvents('turn_end', u, null);
  check('18% → 体力 +60（上限 60%×100）', Math.round(u.currentHp) === 78, `hp=${u.currentHp}`);
  check('同时解除混乱', u.isStaggered === false, `staggered=${u.isStaggered}`);
  const u2 = mkUnit('黄金时间反例', f ? [f.passive] : []);
  u2.currentHp = 21;                                  // 21% 超出 16~20 区间
  triggerEvents('turn_end', u2, null);
  check('21% → 不触发', Math.round(u2.currentHp) === 21, `hp=${u2.currentHp}`);
  const u3 = mkUnit('黄金时间下限', f ? [f.passive] : []);
  u3.currentHp = 15;                                  // 15% 低于下限
  triggerEvents('turn_end', u3, null);
  check('15% → 不触发（下限也在判）', Math.round(u3.currentHp) === 15, `hp=${u3.currentHp}`);
}

console.log('\n=== ㉓ 1111401 先锋队 · 每层[守护] +5% 伤害，封顶 +15% ===');
{
  const f = findPassive(1111401);
  check('单位库或排除台账夹具含 1111401', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('先锋队', f ? [f.passive] : []);
  window.addStatus(u, 'protection', 1, 0);
  triggerEvents('turn_start', u, null);
  check('[守护]1 层 → +5%', u.tempModifiers.mod_damage_mult === 5, `mod=${u.tempModifiers.mod_damage_mult}`);
  const u2 = mkUnit('先锋队封顶', f ? [f.passive] : []);
  window.addStatus(u2, 'protection', 3, 0);
  triggerEvents('turn_start', u2, null);
  check('[守护]3 层 → +15%', u2.tempModifiers.mod_damage_mult === 15, `mod=${u2.tempModifiers.mod_damage_mult}`);
  const u3 = mkUnit('先锋队超限', f ? [f.passive] : []);
  window.addStatus(u3, 'protection', 9, 0);
  triggerEvents('turn_start', u3, null);
  check('[守护]9 层 → 封顶 +15%', u3.tempModifiers.mod_damage_mult === 15, `mod=${u3.tempModifiers.mod_damage_mult}`);
}

console.log('\n=== ㉔ 1090801 炽热激情 · 目标每 6 级[烧伤] +10%，封顶 +30% ===');
{
  const f = findPassive(1090801);
  check('单位库或排除台账夹具含 1090801', !!f, f ? f.owner.name : 'not found');
  const mk = (burnPot) => {
    const t = mkUnit('烧伤目标');
    if (burnPot > 0) window.addStatus(t, 'burn', burnPot, 0);
    const u = mkUnit('炽热激情', f ? [f.passive] : []);
    u._coinDmgMod = 0;
    triggerEvents('on_before_hit', u, t, { coin_index: 0 });
    return u._coinDmgMod;
  };
  check('[烧伤]5 级 → 不足 6 级，不加伤', mk(5) === 0, `mod=${mk(5)}`);
  check('[烧伤]6 级 → +10%', mk(6) === 10, `mod=${mk(6)}`);
  check('[烧伤]18 级 → +30%', mk(18) === 30, `mod=${mk(18)}`);
  check('[烧伤]36 级 → 封顶 +30%', mk(36) === 30, `mod=${mk(36)}`);
}

console.log('\n=== ㉕ 1030501 崇高决斗 · 速度差 ×6%，封顶 +30% ===');
{
  const f = findPassive(1030501);
  check('单位库或排除台账夹具含 1030501', !!f, f ? f.owner.name : 'not found');
  const mk = (mySpd, tgtSpd) => {
    const t = mkUnit('敌人');
    t.currentSpeed = tgtSpd;
    const u = mkUnit('崇高决斗', f ? [f.passive] : []);
    u.currentSpeed = mySpd;
    u._coinDmgMod = 0;
    triggerEvents('on_before_hit', u, t, { coin_index: 0 });
    return u._coinDmgMod;
  };
  check('速度差 1 → +6%', mk(4, 3) === 6, `mod=${mk(4, 3)}`);
  check('速度差 5 → +30%', mk(8, 3) === 30, `mod=${mk(8, 3)}`);
  check('速度差 12 → 封顶 +30%', mk(15, 3) === 30, `mod=${mk(15, 3)}`);
  check('比目标慢 → 不触发', mk(2, 3) === 0, `mod=${mk(2, 3)}`);
}

console.log('\n=== ㉖ 1030901 黄金时间-收取 · 10%~20% 回 80% 上限体力并解除混乱 ===');
{
  const f = findPassive(1030901);
  check('单位库或排除台账夹具含 1030901', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('黄金时间收取', f ? [f.passive] : []);
  u.currentHp = 15;
  u.isStaggered = true;
  triggerEvents('turn_end', u, null);
  check('15% → 体力 +80', Math.round(u.currentHp) === 95, `hp=${u.currentHp}`);
  check('同时解除混乱', u.isStaggered === false, `staggered=${u.isStaggered}`);
  const u2 = mkUnit('收取反例', f ? [f.passive] : []);
  u2.currentHp = 21;
  triggerEvents('turn_end', u2, null);
  check('21% → 不触发', Math.round(u2.currentHp) === 21, `hp=${u2.currentHp}`);
}

console.log('\n=== ㉗ 1031101 翠炎玉器 · 每 3 级[呼吸法]强度 → 下回合 1 层[迅捷]，封顶 2 ===');
{
  const f = findPassive(1031101);
  check('单位库或排除台账夹具含 1031101', !!f, f ? f.owner.name : 'not found');
  const mk = (potency) => {
    const u = mkUnit('翠炎玉器', f ? [f.passive] : []);
    if (potency > 0) window.addStatus(u, 'poise', potency, 0);
    triggerEvents('turn_end', u, null);
    return u.nextTurnStatuses && u.nextTurnStatuses.haste ? u.nextTurnStatuses.haste.potency : 0;
  };
  check('呼吸法强度 2 → 不足 3 级，不给[迅捷]', mk(2) === 0, `pot=${mk(2)}`);
  check('呼吸法强度 5 → 1 层', mk(5) === 1, `pot=${mk(5)}`);
  check('呼吸法强度 9 → 封顶 2 层', mk(9) === 2, `pot=${mk(9)}`);
}

console.log('\n=== ㉘ 1120101 求死不得 · 战斗开始恢复 5 点体力（固定值） ===');
{
  const f = findPassive(1120101);
  check('单位库或排除台账夹具含 1120101', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('求死不得', f ? [f.passive] : []);
  u.currentHp = 50;
  triggerEvents('combat_start', u, null);
  check('50 → 55（固定 5 点，不是百分比）', u.currentHp === 55, `hp=${u.currentHp}`);
  const u2 = mkUnit('求死不得满血', f ? [f.passive] : []);
  triggerEvents('combat_start', u2, null);
  check('满血 100 → 不溢出（仍是 100）', u2.currentHp === 100, `hp=${u2.currentHp}`);
}

console.log('\n=== ㉙ 1120401 打包肉派 · 战斗开始恢复 8 点体力 ===');
{
  const f = findPassive(1120401);
  check('单位库或排除台账夹具含 1120401', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('打包肉派', f ? [f.passive] : []);
  u.currentHp = 80;
  triggerEvents('combat_start', u, null);
  check('80 → 88', u.currentHp === 88, `hp=${u.currentHp}`);
}

console.log('\n=== ㉚ 1120301 应急食粮 · HP≤25% 拼点胜利回体力上限 5% ===');
{
  const f = findPassive(1120301);
  check('单位库或排除台账夹具含 1120301', !!f, f ? f.owner.name : 'not found');
  const mk = (hp) => {
    const u = mkUnit('应急食粮', f ? [f.passive] : []);
    u.currentHp = hp;
    triggerEvents('on_clash_win', u, null);
    return u.currentHp;
  };
  check('20% (≤25%) → 回 5%（20→25）', mk(20) === 25, `hp=${mk(20)}`);
  check('30% (反例) → 不触发', mk(30) === 30, `hp=${mk(30)}`);
}

console.log('\n=== ㉛ 1080701 粉碎螃蟹 · 命中带[震颤]的目标 → 施加 1 层[沉沦] ===');
{
  const f = findPassive(1080701);
  check('单位库或排除台账夹具含 1080701', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('粉碎螃蟹', f ? [f.passive] : []);
  const t = mkUnit('带震颤');
  window.addStatus(t, 'tremor', 0, 2);
  triggerEvents('on_hit', u, t, {});
  check('目标有[震颤] → [沉沦]层数 +1（layer = count，不是强度）', cnt(t, 'sinking') === 1 && pot(t, 'sinking') === 0,
    `pot=${pot(t, 'sinking')} cnt=${cnt(t, 'sinking')}`);
  const t2 = mkUnit('无震颤');
  triggerEvents('on_hit', u, t2, {});
  check('目标无[震颤]（反例）→ 不施加', cnt(t2, 'sinking') === 0, `cnt=${cnt(t2, 'sinking')}`);
}

console.log('\n=== ㉜ 1080201 脑波集束 · 战斗开始失去 15 点理智值 ===');
{
  const f = findPassive(1080201);
  check('单位库或排除台账夹具含 1080201', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('脑波集束', f ? [f.passive] : []);
  triggerEvents('combat_start', u, null);
  check('SP 0 → -15', u.currentSp === -15, `sp=${u.currentSp}`);
  const u2 = mkUnit('脑波集束二次', f ? [f.passive] : []);
  u2.currentSp = 10;
  triggerEvents('combat_start', u2, null);
  check('SP 10 → -5（固定 15 点，不是按比例）', u2.currentSp === -5, `sp=${u2.currentSp}`);
}

console.log('\n=== ㉝ 1120901 无尽噩梦 · 目标每 1 级[沉沦]强度 → 伤害 +2%，封顶 +40% ===');
{
  const f = findPassive(1120901);
  check('单位库或排除台账夹具含 1120901', !!f, f ? f.owner.name : 'not found');
  const mk = (p) => {
    const t = mkUnit('目标');
    if (p) window.addStatus(t, 'sinking', p, 0);
    const u = mkUnit('无尽噩梦', f ? [f.passive] : []);
    u._coinDmgMod = 0;
    triggerEvents('on_before_hit', u, t, { coin_index: 0 });
    return u._coinDmgMod;
  };
  check('沉沦 0 → +0%', mk(0) === 0, `mod=${mk(0)}`);
  check('沉沦 5 级 → +10%', mk(5) === 10, `mod=${mk(5)}`);
  check('沉沦 10 级 → +20%', mk(10) === 20, `mod=${mk(10)}`);
  check('沉沦 20 级 → +40%（恰达上限）', mk(20) === 40, `mod=${mk(20)}`);
  check('沉沦 30 级 → 封顶 +40%', mk(30) === 40, `mod=${mk(30)}`);
}

console.log('\n=== ㉞ 1120801 黑云刀 · 拼点胜利使目标[流血]强度 +1（每回合最多 3 次） ===');
{
  const f = findPassive(1120801);
  check('单位库或排除台账夹具含 1120801', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('黑云刀', f ? [f.passive] : []);
  const t = mkUnit('目标');
  for (let i = 0; i < 5; i++) triggerEvents('on_clash_win', u, t, {});
  check('5 次拼点胜利 → [流血]强度 +3（per_turn_max 真的在拦）', pot(t, 'bleed') === 3, `pot=${pot(t, 'bleed')}`);
  check('[流血]层数不被误写（只加强度）', cnt(t, 'bleed') === 0, `cnt=${cnt(t, 'bleed')}`);
}

console.log('\n=== ㉟ 1120601 战斗盾牌 · HP≤50% 战斗开始获得 3 层[防御等级提升] ===');
{
  const f = findPassive(1120601);
  check('单位库或排除台账夹具含 1120601', !!f, f ? f.owner.name : 'not found');
  const mk = (hp) => {
    const u = mkUnit('战斗盾牌', f ? [f.passive] : []);
    u.currentHp = hp;
    triggerEvents('combat_start', u, null);
    return pot(u, 'defense_up');
  };
  check('50%（边界，≤50）→ 3', mk(50) === 3, `pot=${mk(50)}`);
  check('60%（反例）→ 0', mk(60) === 0, `pot=${mk(60)}`);
}

console.log('\n=== ㊱ 1081001 冲击抵消巨剑 · [防御等级提升] = 自身[震颤]层数，封顶 5 ===');
{
  const f = findPassive(1081001);
  check('单位库或排除台账夹具含 1081001', !!f, f ? f.owner.name : 'not found');
  const mk = (n) => {
    const u = mkUnit('冲击抵消巨剑', f ? [f.passive] : []);
    if (n) window.addStatus(u, 'tremor', 0, n);
    triggerEvents('combat_start', u, null);
    return pot(u, 'defense_up');
  };
  check('震颤 0 层 → 0', mk(0) === 0, `pot=${mk(0)}`);
  check('震颤 3 层 → 3', mk(3) === 3, `pot=${mk(3)}`);
  check('震颤 7 层 → 封顶 5', mk(7) === 5, `pot=${mk(7)}`);
}

console.log('\n=== ㊲ 1060601 清扫业务娴熟 · [充能]层数 ≥5/≥10 → 下回合[迅捷] 2/3 层 ===');
{
  const f = findPassive(1060601);
  check('单位库或排除台账夹具含 1060601', !!f, f ? f.owner.name : 'not found');
  const mk = (n) => {
    const u = mkUnit('清扫业务娴熟', f ? [f.passive] : []);
    window.addStatus(u, 'charge', 0, n);
    triggerEvents('combat_start', u, null);
    return u.nextTurnStatuses && u.nextTurnStatuses.haste ? u.nextTurnStatuses.haste.potency : 0;
  };
  check('充能 4 层（反例）→ 0', mk(4) === 0, `pot=${mk(4)}`);
  check('充能 5 层 → 2', mk(5) === 2, `pot=${mk(5)}`);
  check('充能 10 层 → 额外 +1（合计 3）', mk(10) === 3, `pot=${mk(10)}`);
}

console.log('\n=== ㊳ 1060701 锈蚀吊钩 · 击杀 → 下回合 1 层[强壮]（每回合最多 1 次） ===');
{
  const f = findPassive(1060701);
  check('单位库或排除台账夹具含 1060701', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('锈蚀吊钩', f ? [f.passive] : []);
  triggerEvents('on_kill', u, null);
  triggerEvents('on_kill', u, null);
  const got = u.nextTurnStatuses && u.nextTurnStatuses.power_up ? u.nextTurnStatuses.power_up.potency : 0;
  check('击杀 2 次 → 仍只有 1 层（per_turn_max 生效）', got === 1, `pot=${got}`);
}

console.log('\n=== ㊴ 1061001 愉快的狩猎 · 自身带[流血] 命中 → 目标[破裂]强度 +3（每回合最多 2 次） ===');
{
  const f = findPassive(1061001);
  check('单位库或排除台账夹具含 1061001', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('愉快的狩猎', f ? [f.passive] : []);
  window.addStatus(u, 'bleed', 0, 1);
  const t = mkUnit('目标');
  for (let i = 0; i < 3; i++) triggerEvents('on_hit', u, t, { coin_index: i });
  check('命中 3 次 → [破裂]强度 +6（只生效 2 次）', pot(t, 'rupture') === 6, `pot=${pot(t, 'rupture')}`);
  check('[破裂]层数不被误写（只加强度）', cnt(t, 'rupture') === 0, `cnt=${cnt(t, 'rupture')}`);
  const u2 = mkUnit('愉快的狩猎反例', f ? [f.passive] : []);
  const t2 = mkUnit('目标2');
  triggerEvents('on_hit', u2, t2, { coin_index: 0 });
  check('自身无[流血]（反例）→ 不施加', pot(t2, 'rupture') === 0, `pot=${pot(t2, 'rupture')}`);
}

console.log('\n=== ㊵ 1060201 黑云刀 · 最后一枚硬币命中 → 目标[流血]强度 +3 ===');
{
  const f = findPassive(1060201);
  check('单位库或排除台账夹具含 1060201', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('黑云刀', f ? [f.passive] : []);
  const t = mkUnit('目标');
  triggerEvents('on_hit', u, t, { coin_index: 2, remaining_coins: 1 });
  check('最后一枚 → +3', pot(t, 'bleed') === 3, `pot=${pot(t, 'bleed')}`);
  const t2 = mkUnit('目标2');
  triggerEvents('on_hit', u, t2, { coin_index: 0, remaining_coins: 2 });
  check('非最后一枚（反例）→ 0', pot(t2, 'bleed') === 0, `pot=${pot(t2, 'bleed')}`);
}

console.log('\n=== ㊶ 1101001 开始保护任务 · [防御等级提升] = 自身[震颤]层数，封顶 5 ===');
{
  const f = findPassive(1101001);
  check('单位库或排除台账夹具含 1101001', !!f, f ? f.owner.name : 'not found');
  const mk = (n) => {
    const u = mkUnit('开始保护任务', f ? [f.passive] : []);
    if (n) window.addStatus(u, 'tremor', 0, n);
    triggerEvents('combat_start', u, null);
    return pot(u, 'defense_up');
  };
  check('震颤 0 层 → 0', mk(0) === 0, `pot=${mk(0)}`);
  check('震颤 3 层 → 3', mk(3) === 3, `pot=${mk(3)}`);
  check('震颤 7 层 → 封顶 5', mk(7) === 5, `pot=${mk(7)}`);
}

console.log('\n=== ㊷ 1100101 觉悟（辛克莱）· 友方阵亡 → 下回合 1 层[强壮] ===');
{
  const f = findPassive(1100101);
  check('单位库或排除台账夹具含 1100101', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('觉悟辛克莱', f ? [f.passive] : []);
  triggerEvents('on_ally_death', u, mkUnit('阵亡友方'));
  const got = u.nextTurnStatuses && u.nextTurnStatuses.power_up ? u.nextTurnStatuses.power_up.potency : 0;
  check('友方阵亡 → 下回合 1 层', got === 1, `pot=${got}`);
  const u2 = mkUnit('觉悟反例', f ? [f.passive] : []);
  triggerEvents('combat_start', u2, null);
  const got2 = u2.nextTurnStatuses && u2.nextTurnStatuses.power_up ? u2.nextTurnStatuses.power_up.potency : 0;
  check('战斗开始（反例）→ 不给', got2 === 0, `pot=${got2}`);
}

console.log('\n=== ㊸ 1100201 杀手 · 最后一枚硬币伤害 +20% ===');
{
  const f = findPassive(1100201);
  check('单位库或排除台账夹具含 1100201', !!f, f ? f.owner.name : 'not found');
  const mk = (remaining) => {
    const u = mkUnit('杀手', f ? [f.passive] : []);
    u._coinDmgMod = 0;
    triggerEvents('on_before_hit', u, mkUnit('目标'), { coin_index: 0, remaining_coins: remaining });
    return u._coinDmgMod;
  };
  check('最后一枚 → +20%', mk(1) === 20, `mod=${mk(1)}`);
  check('非最后一枚（反例）→ 0', mk(3) === 0, `mod=${mk(3)}`);
}


console.log('\n=== ㊹ 1040301 黑云刀 · 目标带[流血] → 伤害 +10% ===');
{
  const f = findPassive(1040301);
  check('单位库或排除台账夹具含 1040301', !!f, f ? f.owner.name : 'not found');
  const mk = (bleed) => {
    const u = mkUnit('黑云刀', f ? [f.passive] : []);
    const t = mkUnit('目标');
    if (bleed) window.addStatus(t, 'bleed', 2, 1);
    u._coinDmgMod = 0;
    triggerEvents('on_before_hit', u, t, { coin_index: 0 });
    return u._coinDmgMod;
  };
  check('目标带[流血] → +10', mk(true) === 10, `mod=${mk(true)}`);
  check('目标无[流血]（反例）→ 0', mk(false) === 0, `mod=${mk(false)}`);
}

console.log('\n=== ㊺ 1080101 最后一搏 · HP≤25% → 拼点威力 +1 ===');
{
  const f = findPassive(1080101);
  check('单位库或排除台账夹具含 1080101', !!f, f ? f.owner.name : 'not found');
  const mk = (hp) => {
    const u = mkUnit('最后一搏', f ? [f.passive] : []);
    u.currentHp = hp;
    triggerEvents('on_clash_start', u, mkUnit('目标'));
    return (u.tempModifiers && u.tempModifiers.mod_clash_power) || 0;
  };
  check('HP 25% → +1', mk(25) === 1, `mod=${mk(25)}`);
  check('HP 26%（反例）→ 0', mk(26) === 0, `mod=${mk(26)}`);
}

console.log('\n=== ㊻ 1070101 无名怨愤 · 目标体力上限 ≥ 自身 → 伤害 +10% ===');
{
  const f = findPassive(1070101);
  check('单位库或排除台账夹具含 1070101', !!f, f ? f.owner.name : 'not found');
  const mk = (targetMax) => {
    const u = mkUnit('无名怨愤', f ? [f.passive] : []);
    const t = mkUnit('目标');
    t.hp = targetMax;
    t.currentHp = targetMax;
    u._coinDmgMod = 0;
    triggerEvents('on_before_hit', u, t, { coin_index: 0 });
    return u._coinDmgMod;
  };
  check('目标上限 120 ≥ 自身 100 → +10', mk(120) === 10, `mod=${mk(120)}`);
  check('目标上限 80（反例）→ 0', mk(80) === 0, `mod=${mk(80)}`);
}

console.log('\n=== ㊼ 1120201 引燃 · 第三枚及之后硬币命中 → [烧伤]强度 +1 ===');
{
  const f = findPassive(1120201);
  check('单位库或排除台账夹具含 1120201', !!f, f ? f.owner.name : 'not found');
  const mk = (idx) => {
    const u = mkUnit('引燃', f ? [f.passive] : []);
    const t = mkUnit('目标');
    triggerEvents('on_hit', u, t, { coin_index: idx });
    return pot(t, 'burn');
  };
  check('coin_index=2（第三枚）→ +1', mk(2) === 1, `pot=${mk(2)}`);
  check('coin_index=4 → +1', mk(4) === 1, `pot=${mk(4)}`);
  check('coin_index=1（第二枚，反例）→ 0', mk(1) === 0, `pot=${mk(1)}`);
}

console.log('\n=== ㊽ 1030801 共同呼吸 · 自身获得[呼吸法] → 队友 +1 级 ===');
{
  const f = findPassive(1030801);
  check('单位库或排除台账夹具含 1030801', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('共同呼吸', f ? [f.passive] : []);
  const mate = mkUnit('队友');
  window.allyTeam = [u, mate];
  window.addStatus(u, 'poise', 2, 1);
  const got = pot(mate, 'poise');
  check('自身获得[呼吸法] → 队友 +1', got === 1, `mate poise=${got}`);
  const u2 = mkUnit('共同呼吸反例', f ? [f.passive] : []);
  const mate2 = mkUnit('队友2');
  window.allyTeam = [u2, mate2];
  window.addStatus(u2, 'bleed', 1, 1);
  check('获得的是[流血]（反例）→ 队友不给[呼吸法]', pot(mate2, 'poise') === 0, `mate poise=${pot(mate2, 'poise')}`);
  window.allyTeam = null;
}

console.log('\n=== ㊾ 1070201 喘息未定 · 受击后本回合伤害 +10% ===');
{
  const f = findPassive(1070201);
  check('单位库或排除台账夹具含 1070201', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('喘息未定', f ? [f.passive] : []);
  triggerEvents('on_hit_taken', u, mkUnit('攻击者'));
  check('[伤害强化] 1 级（= +10%）', pot(u, 'dmg_up') === 1, `pot=${pot(u, 'dmg_up')}`);
}

console.log('\n=== ㊿ 1081301 抽洗控牌 · 反面命中回 5 理智 / 对恐慌目标 +10% ===');
{
  const f = findPassive(1081301);
  check('单位库或排除台账夹具含 1081301', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('抽洗控牌', f ? [f.passive] : []);
  u.currentSp = 0;
  triggerEvents('on_tails_hit', u, mkUnit('目标'), { coin_index: 0 });
  const sp1 = u.currentSp;
  triggerEvents('on_tails_hit', u, mkUnit('目标'), { coin_index: 1 });
  const sp2 = u.currentSp;
  check('反面命中 → 理智 +5', sp1 === 5, `sp=${sp1}`);
  check('每回合最多 1 次（第二次不再加）', sp2 === 5, `sp=${sp2}`);
  const u2 = mkUnit('抽洗控牌·正面', f ? [f.passive] : []);
  u2.currentSp = 0;
  triggerEvents('on_heads_hit', u2, mkUnit('目标'), { coin_index: 0 });
  check('正面命中（反例）→ 不加理智', u2.currentSp === 0, `sp=${u2.currentSp}`);
  const mkDmg = (sp) => {
    const a = mkUnit('抽洗控牌·增伤', f ? [f.passive] : []);
    const t = mkUnit('目标');
    t.currentSp = sp;
    a._coinDmgMod = 0;
    triggerEvents('on_before_hit', a, t, { coin_index: 0 });
    return a._coinDmgMod;
  };
  check('目标理智 -20（士气低落）→ +10', mkDmg(-20) === 10, `mod=${mkDmg(-20)}`);
  check('目标理智 0（反例）→ 0', mkDmg(0) === 0, `mod=${mkDmg(0)}`);
}

console.log('\n=== 51 1061101 集中精神 · 战斗开始 → 弹药不足不取消攻击 ===');
{
  const f = findPassive(1061101);
  check('单位库或排除台账夹具含 1061101', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('集中精神', f ? [f.passive] : []);
  triggerEvents('combat_start', u, null);
  check('flags.ammoNoCancel = 1', !!(u.flags && u.flags.ammoNoCancel === 1), `flags=${JSON.stringify(u.flags)}`);
}


console.log('\n=== 52 1030101 正义惩戒 · 拼点胜利 → [伤害强化] 1 级（= +10%） ===');
{
  const f = findPassive(1030101);
  check('单位库或排除台账夹具含 1030101', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('正义惩戒', f ? [f.passive] : []);
  triggerEvents('on_clash_win', u, mkUnit('目标'));
  check('[伤害强化] 1 级', pot(u, 'dmg_up') === 1, `pot=${pot(u, 'dmg_up')}`);
}

console.log('\n=== 53 1060401 真火热呢~ · 理智≥30 时命中 → [烧伤]层数 +1 ===');
{
  const f = findPassive(1060401);
  check('单位库或排除台账夹具含 1060401', !!f, f ? f.owner.name : 'not found');
  const mk = (sp) => {
    const u = mkUnit('真火热', f ? [f.passive] : []);
    u.currentSp = sp;
    const t = mkUnit('目标');
    triggerEvents('on_hit', u, t, { coin_index: 0 });
    return cnt(t, 'burn');
  };
  check('理智 30 → 层数 +1', mk(30) === 1, `cnt=${mk(30)}`);
  check('理智 29（反例）→ 0', mk(29) === 0, `cnt=${mk(29)}`);
}

console.log('\n=== 54 1080301 垂死挣扎 · HP<50% 命中 → [呼吸法]强度 +1 ===');
{
  const f = findPassive(1080301);
  check('单位库或排除台账夹具含 1080301', !!f, f ? f.owner.name : 'not found');
  const mk = (hp) => {
    const u = mkUnit('垂死挣扎', f ? [f.passive] : []);
    u.currentHp = hp;
    const t = mkUnit('目标');
    triggerEvents('on_hit', u, t, { coin_index: 0 });
    return pot(u, 'poise');
  };
  check('HP 40% → 强度 +1', mk(40) === 1, `pot=${mk(40)}`);
  check('HP 50%（反例，原文为"低于"）→ 0', mk(50) === 0, `pot=${mk(50)}`);
}

console.log('\n=== 55 1100901 烙印工造 · 命中追加[烧伤] 强度+1/层数+1，每回合 6 次 ===');
{
  const f = findPassive(1100901);
  check('单位库或排除台账夹具含 1100901', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('烙印工造', f ? [f.passive] : []);
  const t = mkUnit('目标');
  for (let i = 0; i < 7; i++) triggerEvents('on_hit', u, t, { coin_index: i });
  check('[烧伤]强度 = 6（第 7 次被 per_turn_max 拦下）', pot(t, 'burn') === 6, `pot=${pot(t, 'burn')}`);
  check('[烧伤]层数 = 6', cnt(t, 'burn') === 6, `cnt=${cnt(t, 'burn')}`);
}

console.log('\n=== 56 1080802 狩猎时间 · 目标带<大湖生物>标签 → +10% ===');
{
  const f = findPassive(1080802);
  check('单位库或排除台账夹具含 1080802', !!f, f ? f.owner.name : 'not found');
  const mk = (tag) => {
    const u = mkUnit('狩猎时间', f ? [f.passive] : []);
    const t = mkUnit('目标');
    if (tag) t.traits = ['大湖生物'];
    u._coinDmgMod = 0;
    triggerEvents('on_before_hit', u, t, { coin_index: 0 });
    return u._coinDmgMod;
  };
  check('目标带 <大湖生物> → +10', mk(true) === 10, `mod=${mk(true)}`);
  check('目标无标签（反例）→ 0', mk(false) === 0, `mod=${mk(false)}`);
}

console.log('\n=== 57 1121403 E.G.O装备精通手册 · 友方阵亡 → 下回合 2 层[突刺伤害强化] ===');
{
  const f = findPassive(1121403);
  check('单位库或排除台账夹具含 1121403', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('E.G.O手册', f ? [f.passive] : []);
  triggerEvents('on_ally_death', u, mkUnit('阵亡友方'));
  const got = u.nextTurnStatuses && u.nextTurnStatuses.pierce_dmg_up ? u.nextTurnStatuses.pierce_dmg_up.potency : 0;
  check('友方阵亡 → 下回合 2 层', got === 2, `pot=${got}`);
  triggerEvents('on_ally_death', u, mkUnit('阵亡友方2'));
  const got2 = u.nextTurnStatuses && u.nextTurnStatuses.pierce_dmg_up ? u.nextTurnStatuses.pierce_dmg_up.potency : 0;
  check('每回合最多 1 次（第二次不再加）', got2 === 2, `pot=${got2}`);
}

console.log('\n=== 58 1061401 大师的批评 · 命中回 4 理智（每回合3次）+ 满理智给下回合[斩击伤害强化] ===');
{
  const f = findPassive(1061401);
  check('单位库或排除台账夹具含 1061401', !!f, f ? f.owner.name : 'not found');
  const u = mkUnit('大师的批评', f ? [f.passive] : []);
  u.currentSp = 0;
  const t = mkUnit('目标');
  for (let i = 0; i < 5; i++) triggerEvents('on_hit', u, t, { coin_index: i });
  check('5 次命中只回 3 次 = +12 理智', u.currentSp === 12, `sp=${u.currentSp}`);
  const u2 = mkUnit('大师的批评·满理智', f ? [f.passive] : []);
  u2.currentSp = 45;
  triggerEvents('on_hit', u2, mkUnit('目标'), { coin_index: 0 });
  const got = u2.nextTurnStatuses && u2.nextTurnStatuses.slash_dmg_up ? u2.nextTurnStatuses.slash_dmg_up.potency : 0;
  check('理智=上限 → 下回合 1 层[斩击伤害强化]', got === 1, `pot=${got}`);
  const u3 = mkUnit('大师的批评·未满', f ? [f.passive] : []);
  u3.currentSp = 44;
  triggerEvents('on_hit', u3, mkUnit('目标'), { coin_index: 0 });
  const got3 = u3.nextTurnStatuses && u3.nextTurnStatuses.slash_dmg_up ? u3.nextTurnStatuses.slash_dmg_up.potency : 0;
  check('理智未满（反例）→ 不给', got3 === 0, `pot=${got3}`);
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} PASSED ${pass === results.length ? ' ✅' : ' ❌'}`);
process.exit(pass === results.length ? 0 : 1);
