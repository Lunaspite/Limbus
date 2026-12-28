/**
 * verify-sp-rules.mjs —— 理智值规则数据驱动化验证 (2026-09-29, #34)
 *
 * 背景: Wiki 每个人格页「理智值」栏位描述该人格的基础理智值增加/减少条件
 *   (Data:Personalities.json mentalConditionInfo + Data:MentalCondition.json, 取证见
 *    wiki-cache/理智值-各人格收割.md)。引擎原先硬编码 (拼点胜利+10+(n-1)*2 / 击杀+10 /
 *   命中+2 / 拼点失败不掉), 且「友方击杀+5」「友方阵亡-等级差」「击杀等级门槛」缺失。
 *
 * 本轮改造:
 *   · 基础条件组预置进 unit.spRules (seedSpBaseRules, 编辑器可见可改, 幂等 _spBaseSeeded)
 *   · handleClashWin/handleKill 不再硬编码 SP —— 由 spRules 规则结算 (数值与原行为一致)
 *   · 新增派发: on_ally_kill(旁观友方) / on_ally_death 重定义为幸存友方(原为阵亡者自身, 零消费方)
 *   · 新增拦截口: on_sp_gain/on_sp_loss (adjustSP 钳制前, context._spDelta 可被 mod_sp_delta 修改)
 *
 * 运行: node tests/verify-sp-rules.mjs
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
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent:'node' }, configurable:true });
globalThis.alert = () => {};

const src = ['js/constants.js', 'js/core_logic.js', 'js/battle_system.js', 'js/skill-blocks.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-sp-rules-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = () => {}; window.icon = () => '';
window.clearLog = () => {}; window.clashPanelStart=()=>{}; window.clashPanelRound=()=>{};
window.clashPanelCoinLoss=()=>{}; window.clashPanelEnd=()=>{}; window.updateBattleUI=()=>{};

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

// ---------- 0) 加载与种子 ----------
window.loadData();
const db = window.unitDatabase;
const faust = db.find((u) => /浮士德/.test(u.name));
const rody = db.find((u) => /罗佳/.test(u.name));
check('默认库存在 浮士德/罗佳', !!faust && !!rody);

const baseRules = (faust.spRules || []).filter((r) => r.spBase);
check('浮士德 spRules 预置标准组 4 条 (拼点胜/击杀/友方击杀/友方阵亡)', baseRules.length === 4,
  'spRules=' + (faust.spRules || []).length + ' spBase=' + baseRules.length);
check('种子规则等级门槛用 level_compare 下拉条件 (2026-09-29 用户裁决: 自由文本不参与判定)',
  baseRules.filter((r) => r.condition && r.condition.type === 'level_compare').length === 3,
  baseRules.map((r) => r.condition && r.condition.type).join(','));
check('浮士德 _spBaseSeeded=true', faust._spBaseSeeded === true);
const rodyBase = (rody.spRules || []).filter((r) => r.spBase);
check('罗佳 spRules 预置 5 条 (标准组 + 拼点失败 OnLoseDuel...10Percent)',
  rodyBase.length === 5 && rodyBase.some((r) => r.trigger === 'on_clash_lose'),
  'spBase=' + rodyBase.length);
check('ABNO 不种子', window.seedSpBaseRules({ name:'测试', type:'ABNO' }) === false);

// ---------- 1) 行为保持: 拼点胜利 (与原硬编码数值一致) ----------
const mk = (src1, name) => {
  const c = JSON.parse(JSON.stringify({ ...src1, name }));
  c.statuses = {}; c.flags = c.flags || {}; c.nextTurnStatuses = {}; c.isStaggered = false;
  window.calculateStats(c); c.currentHp = c.hp; c.currentSp = 0;
  if (window.initUnitState) window.initUnitState(c);
  return c;
};
const W0 = mk(faust, '胜者'), L0 = mk(faust, '败者');
window.allyTeam = [W0]; window.enemyTeam = [L0];
window.handleClashWin(W0, L0, 1);
check('拼点胜利 n=1 → +10 (与原硬编码一致)', W0.currentSp === 10, 'sp=' + W0.currentSp);
W0.currentSp = 0;
window.handleClashWin(W0, L0, 3);
check('拼点胜利 n=3 → +14 (10+(3-1)*2, 递进=每次+20%读法)', W0.currentSp === 14, 'sp=' + W0.currentSp);

// ---------- 2) 击杀 + 等级门槛 ----------
const K1 = mk(faust, '击杀者'), V1 = mk(faust, ' victim同级');
K1.level = 60; V1.level = 60; window.calculateStats(K1); window.calculateStats(V1);
K1.currentHp = K1.hp; V1.currentHp = 1;
window.allyTeam = [K1]; window.enemyTeam = [V1];
window.handleKill(K1, V1);
check('击杀同级 (60≥60) → +10', K1.currentSp === 10, 'sp=' + K1.currentSp);

const K2 = mk(faust, '击杀者低级'); K2.level = 30; window.calculateStats(K2); K2.currentHp = K2.hp;
const V2 = mk(faust, ' victim高级'); V2.level = 60; window.calculateStats(V2); V2.currentHp = 1;
window.allyTeam = [K2]; window.enemyTeam = [V2];
window.handleKill(K2, V2);
check('击杀低级打高级 (60≥30 成立 → 仍+10)', K2.currentSp === 10, 'sp=' + K2.currentSp);
// 反向: 高级击杀低级 → 门槛不成立 → +0
const K3 = mk(faust, '击杀者高级'); K3.level = 60; window.calculateStats(K3); K3.currentHp = K3.hp;
const V3 = mk(faust, ' victim低级'); V3.level = 30; window.calculateStats(V3); V3.currentHp = 1;
window.allyTeam = [K3]; window.enemyTeam = [V3];
window.handleKill(K3, V3);
check('击杀高级打低级 (30≥60 不成立 → +0, Wiki 等级门槛)', K3.currentSp === 0, 'sp=' + K3.currentSp);

// ---------- 3) 友方击杀 +5 (旁观友方视角) ----------
const AK = mk(faust, '动手队友'), OB = mk(faust, '旁观者'), VK = mk(faust, ' victim击杀');
AK.level = 60; OB.level = 60; VK.level = 60;
window.calculateStats(AK); window.calculateStats(OB); window.calculateStats(VK);
AK.currentHp = AK.hp; OB.currentHp = OB.hp; VK.currentHp = 1;
window.allyTeam = [AK, OB]; window.enemyTeam = [VK];
window.handleKill(AK, VK);
check('友方击杀: 旁观者 +5 (同级)', OB.currentSp === 5, 'sp=' + OB.currentSp);
check('友方击杀: 击杀者本体走 on_kill +10 (不受+5影响)', AK.currentSp === 10, 'sp=' + AK.currentSp);
const OB2 = mk(faust, '高级旁观'); OB2.level = 70; window.calculateStats(OB2); OB2.currentHp = OB2.hp; OB2.currentSp = 0;
window.allyTeam = [AK, OB2]; window.enemyTeam = [VK];
window.handleKill(AK, VK);
check('友方击杀: 60≥70 不成立 → 旁观高级者 +0', OB2.currentSp === 0, 'sp=' + OB2.currentSp);

// ---------- 4) 友方阵亡 -10×等级差 (幸存友方承担) ----------
const SUR = mk(faust, '幸存者'), DEAD = mk(faust, '阵亡者'), ENE = mk(faust, '敌方刽子手');
SUR.level = 60; DEAD.level = 60; ENE.level = 60;
window.calculateStats(SUR); window.calculateStats(DEAD); window.calculateStats(ENE);
SUR.currentHp = SUR.hp; DEAD.currentHp = 1; ENE.currentHp = ENE.hp;
window.allyTeam = [SUR, DEAD]; window.enemyTeam = [ENE];
window.handleKill(ENE, DEAD);
check('友方同级阵亡 → 幸存者 -10', SUR.currentSp === -10, 'sp=' + SUR.currentSp);
const SUR2 = mk(faust, '低级幸存'); SUR2.level = 59; window.calculateStats(SUR2); SUR2.currentHp = SUR2.hp; SUR2.currentSp = 0;
const DEAD2 = mk(faust, '高级阵亡'); DEAD2.level = 60; window.calculateStats(DEAD2); DEAD2.currentHp = 1;
window.allyTeam = [SUR2, DEAD2]; window.enemyTeam = [ENE];
window.handleKill(ENE, DEAD2);
check('友方阵亡等级差1 → -20 (10 + 1×10)', SUR2.currentSp === -20, 'sp=' + SUR2.currentSp);
const SUR3 = mk(faust, '高级幸存'); SUR3.level = 60; window.calculateStats(SUR3); SUR3.currentHp = SUR3.hp; SUR3.currentSp = 0;
const DEAD3 = mk(faust, '低级阵亡'); DEAD3.level = 40; window.calculateStats(DEAD3); DEAD3.currentHp = 1;
window.allyTeam = [SUR3, DEAD3]; window.enemyTeam = [ENE];
window.handleKill(ENE, DEAD3);
check('阵亡者等级低于自身 (40≥60 不成立) → 0 (Wiki 门槛)', SUR3.currentSp === 0, 'sp=' + SUR3.currentSp);

// ---------- 5) 罗佳专属: 拼点失败 -5 (递进 5+(n-1)*0.5) ----------
const R = mk(rody, '罗佳测试'), RW = mk(faust, '拼点胜者');
window.calculateStats(R); window.calculateStats(RW);
R.currentHp = R.hp; RW.currentHp = RW.hp;
window.allyTeam = [R]; window.enemyTeam = [RW];
window.triggerEvents('on_clash_lose', R, RW, { clash_count: 1 });
check('罗佳拼点失败 n=1 → -5 (OnLoseDuel...基础5)', R.currentSp === -5, 'sp=' + R.currentSp);
R.currentSp = 0;
window.triggerEvents('on_clash_lose', R, RW, { clash_count: 3 });
check('罗佳拼点失败 n=3 → -6 (5+2*0.5=6)', R.currentSp === -6, 'sp=' + R.currentSp);
const F2 = mk(faust, '标准组败者'); window.calculateStats(F2); F2.currentHp = F2.hp;
window.triggerEvents('on_clash_lose', F2, RW, { clash_count: 1 });
check('标准组 (非罗佳) 拼点失败 → 0 (5人 min 侧无此条款)', F2.currentSp === 0, 'sp=' + F2.currentSp);

// ---------- 6) 拦截口: on_sp_loss + mod_sp_delta ----------
const IT = mk(faust, '拦截测试'); window.calculateStats(IT); IT.currentHp = IT.hp;
IT.spRules = (IT.spRules || []).concat([
  { trigger: 'on_sp_loss', action: 'mod_sp_delta', params: { op: 'zero' }, condition: { type: 'sp_change_kind', kind: 'damage' } }
]);
window.adjustSP(IT, -10, { kind: 'damage' });
check('拦截: 理智伤害(-10)被 sp_change_kind=damage 规则归零', IT.currentSp === 0, 'sp=' + IT.currentSp);
window.adjustSP(IT, -10, { kind: 'skill' });
check('拦截: 非 damage 来源(-10)不受影响', IT.currentSp === -10, 'sp=' + IT.currentSp);

const IT2 = mk(faust, '拦截减半'); window.calculateStats(IT2); IT2.currentHp = IT2.hp;
IT2.spRules = [{ trigger: 'on_sp_loss', action: 'mod_sp_delta', params: { op: 'percent', value_base: 50, value_mode: 'fixed' }, condition: { type: 'none' } }];
window.adjustSP(IT2, -10, {});
check('拦截: percent 50 → -10 变 -5', IT2.currentSp === -5, 'sp=' + IT2.currentSp);

// ---------- 7) 递归守卫: 规则内再调 adjustSP 不死循环 ----------
const RG = mk(faust, '递归测试'); window.calculateStats(RG); RG.currentHp = RG.hp;
RG.spRules = [{ trigger: 'on_sp_loss', action: 'lose_sp', params: { value_base: 1, value_mode: 'fixed' }, condition: { type: 'none' } }];
window.adjustSP(RG, -10, {});
check('递归守卫: -10 触发规则内 -1 → 共 -11 (不嵌套派发, 不死循环)', RG.currentSp === -11, 'sp=' + RG.currentSp);

// ---------- 8) 向后兼容: on_sp_decrease 依旧派发 ----------
const BC = mk(faust, '兼容测试'); window.calculateStats(BC); BC.currentHp = BC.hp;
BC.spRules = [{ trigger: 'on_sp_decrease', action: 'gain_status', params: { status_id: 'power_up', potency_base: 1, potency_mode: 'fixed', count_mode: 'fixed' }, condition: { type: 'none' } }];
window.adjustSP(BC, -5, {});
check('向后兼容: on_sp_decrease 仍派发 (旧接口不破坏)', window.getStatusVal(BC, 'power_up') === 1,
  'power_up=' + window.getStatusVal(BC, 'power_up'));

// ---------- 9) 存档持久化 + 用户删除不回种 ----------
window.saveData();
const savedLen = (JSON.parse(store['lc_sim_units_v40']).find((u) => /浮士德/.test(u.name)).spRules || []).length;
check('saveData 持久化 spRules (浮士德 ' + savedLen + ' 条)', savedLen === 4);
delete faust.spRules;                       // 模拟用户整组删除
window.saveData();
window.loadData();
const faust2 = window.unitDatabase.find((u) => /浮士德/.test(u.name));
check('用户删除后重新加载 **不回种** (_spBaseSeeded 已置位)', (faust2.spRules || []).length === 0,
  'spRules=' + (faust2.spRules || []).length);

// ---------- 10) 旧存档迁移: 无 spRules 的存档加载后补齐 ----------
const oldSave = JSON.parse(store['lc_sim_units_v40']);
oldSave.forEach((u) => { delete u.spRules; delete u._spBaseSeeded; });
store['lc_sim_units_v40'] = JSON.stringify(oldSave);
window.loadData();
const faust3 = window.unitDatabase.find((u) => /浮士德/.test(u.name));
check('旧存档 (无 spRules) 加载后自动补齐标准组', (faust3.spRules || []).filter((r) => r.spBase).length === 4);

// ---------- 11) 编辑器积木接入冒烟 ----------
check('SkillBlocks.renderSpRules API 存在', typeof window.SkillBlocks.renderSpRules === 'function');
let smokeOk = true;
try {
  const idx3 = window.unitDatabase.indexOf(faust3);
  const before3 = faust3.spRules.length;          // 步骤10已重种 → 4 条
  window.SkillBlocks.renderSpRules(idx3);         // host 为 null → 渲染早退, 但 _spUnit 已设
  window.SkillBlocks.addEffect('sp');             // sp 通道增删必须可用
  smokeOk = faust3.spRules.length === before3 + 1;
} catch (e) { smokeOk = false; console.log('  smoke err:', e.message); }
check('积木 sp 通道: renderSpRules + addEffect 可用 (新增 1 条)', smokeOk);

// ---------- 汇总 ----------
const pass = results.filter(Boolean).length;
console.log(`\n=== verify-sp-rules: ${pass}/${results.length} ${pass === results.length ? 'PASSED ✓' : 'FAILED ✗'} ===`);
if (pass !== results.length) process.exit(1);
