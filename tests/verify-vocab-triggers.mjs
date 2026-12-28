/**
 * #21 词表缺口补齐验证 —— 三个新触发器 (2026-09-25, 库表 1424 行 desc 扫描后新增)
 *   T-01 on_death            「阵亡时 (自身/载体)」  派发点 handleKill (kill_self 亦汇入)
 *   T-02 on_clash_start      「拼点开始时」          派发点 resolveClash 开头 (整场一次)
 *   T-03 on_defend_before_hit「受到攻击前 (受击方)」 派发点 resolveOneSided 命中前段 (全命中路径)
 * 运行: node tests\verify-vocab-triggers.mjs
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

// 词表注册断言用: 单独求值 constants.js
const REG = vm.runInNewContext(fs.readFileSync('js/constants.js', 'utf8') + '\n;({TRIGGERS})',
  { window: {}, console, Math, JSON, Object, Array });

const src = ['js/constants.js', 'js/core_logic.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-vocab-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = window.log || (() => {});
window.icon = window.icon || (() => '');   // handleKill 日志用图标, stub
window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

const mkUnit = (name) => {
  const u = { name, type: 'HUMAN', level: 60, baseHp: 80, hpGrowth: 2.5, currentHp: 300,
              currentSp: 0, speedMin: 3, speedMax: 7, statuses: {}, skills: [], passives: [] };
  window.calculateStats(u);
  u.currentHp = u.hp;
  return u;
};

console.log('=== ① 词表注册 (TRIGGERS) ===');
check('T-01 on_death 已注册', !!REG.TRIGGERS['on_death']);
check('T-02 on_clash_start 已注册', !!REG.TRIGGERS['on_clash_start']);
check('T-03 on_defend_before_hit 已注册', !!REG.TRIGGERS['on_defend_before_hit']);

console.log('\n=== ② on_death「阵亡时」端到端 ===');
// Wiki 依据: 泄愤对象「自身阵亡时，对其他人格施加该效果」/ 受缚之王的绷带「阵亡时，使全体敌方…沉沦」
const victim = mkUnit('阵亡者');
victim.passives.push({ name: '阵亡遗志', effects: [{
  trigger: 'on_death', action: 'apply_status',
  params: { status_id: 'sinking', potency_base: 2, potency_mode: 'fixed', count_base: 0, count_mode: 'fixed' },
  condition: { type: 'none' } }] });
const killer = mkUnit('击杀者');
check('击杀前 killer 无沉沦', window.getStatusVal(killer, 'sinking') === 0);
handleKill(killer, victim);
check('击杀 → victim 的 on_death 触发, killer 获得 2 层沉沦', window.getStatusVal(killer, 'sinking') === 2,
      'sinking=' + window.getStatusVal(killer, 'sinking'));
// kill_self 路径 (痛觉阻断 onExpire 语义): 死亡也必须触发 on_death
//   k=null 时 apply_status 无目标 → 用受缚之王的绷带模式:「阵亡时，使全体敌方单位增加2级沉沦强度」
const selfDeather = mkUnit('自灭者');
selfDeather.passives.push({ name: '自灭遗志', effects: [{
  trigger: 'on_death', action: 'apply_status_all_enemies',
  params: { status_id: 'sinking', potency_base: 1, potency_mode: 'fixed', count_base: 0, count_mode: 'fixed' },
  condition: { type: 'none' } }] });
const witness = mkUnit('见证者');
window.allyTeam = [selfDeather]; window.enemyTeam = [witness];
window.executeAction({ action: 'kill_self', params: {} }, selfDeather, witness, {});
check('kill_self (handleKill(null,u)) → on_death 同样触发 (全体敌方模式)',
      window.getStatusVal(witness, 'sinking') === 1,
      'sinking=' + window.getStatusVal(witness, 'sinking'));
// 回归: 无被动单位死亡不误触发
const plainV = mkUnit('无被动者');
handleKill(killer, plainV);
check('回归: 无 on_death 效果的单位死亡不误触发 (sinking 不变)', window.getStatusVal(killer, 'sinking') === 2,
      'sinking=' + window.getStatusVal(killer, 'sinking'));

console.log('\n=== ③ on_clash_start「拼点开始时」端到端 ===');
// Wiki 依据: 瓦吉特之眼【先锋】「拼点开始时，首次拼点目标所有硬币朝向正面的概率减半」
const ca = mkUnit('拼方A'), cb = mkUnit('拼方B');
ca.passives.push({ name: '先声', effects: [{
  trigger: 'on_clash_start', action: 'gain_status',
  params: { status_id: 'power_up', potency_base: 1, potency_mode: 'fixed', count_base: 0, count_mode: 'fixed' },
  condition: { type: 'none' } }] });
const skillOf = (u) => ({ name: '测试斩击', type: 'attack', subtype: 'basic', dmgType: 'slash', affinity: 'wrath',
  basePower: 1, coinPower: 1, coinCount: 1, effects: [], coins: [{ coinType: 'plus', coinPower: 1, effects: [] }] });
const s1 = skillOf(ca), s2 = skillOf(cb);
await resolveClash(s1, ca, s2, cb);
check('拼点开始 → ca 被动触发, 获得 1 层强壮', window.getStatusVal(ca, 'power_up') === 1,
      'power_up=' + window.getStatusVal(ca, 'power_up'));
check('cb 无被动 → 不获得', window.getStatusVal(cb, 'power_up') === 0);
// 整场拼点只触发一次 (非每轮硬币): 用 3 硬币技能再拼一次
const s3 = { ...skillOf(ca), coinCount: 3, coins: [{ coinType:'plus', coinPower:1, effects:[] }, { coinType:'plus', coinPower:1, effects:[] }, { coinType:'plus', coinPower:1, effects:[] }] };
const s4 = skillOf(cb);
const ca2 = mkUnit('拼方A2'); ca2.passives.push({ name: '先声', effects: [{ trigger:'on_clash_start', action:'gain_status',
  params:{ status_id:'power_up', potency_base:1, potency_mode:'fixed', count_base:0, count_mode:'fixed' }, condition:{ type:'none' } }] });
await resolveClash(s3, ca2, s4, cb);
check('多轮硬币拼点 → on_clash_start 只触发 1 次', window.getStatusVal(ca2, 'power_up') === 1,
      'power_up=' + window.getStatusVal(ca2, 'power_up'));

console.log('\n=== ④ on_defend_before_hit「受到攻击前」端到端 ===');
// Wiki 依据: 野兽派-狼面「受到攻击前，若目标未带有[流血]，则对目标施加2层[流血]」
//           次元漂流「受到攻击前，使自身获得自身体力上限(层数)%的护盾」
const atk = mkUnit('攻击者'), def = mkUnit('受击者');
def.passives.push({ name: '狼面', effects: [{
  trigger: 'on_defend_before_hit', action: 'apply_status',
  params: { status_id: 'bleed', potency_base: 2, potency_mode: 'fixed', count_base: 0, count_mode: 'fixed' },
  condition: { type: 'none' } }] });
check('受击前 atk 无流血', window.getStatusVal(atk, 'bleed') === 0);
await resolveOneSided(skillOf(atk), atk, def, 1, 0);
check('单方面攻击 → 受击方 on_defend_before_hit 在伤害前触发, atk 获得 2 层流血',
      window.getStatusVal(atk, 'bleed') === 2, 'bleed=' + window.getStatusVal(atk, 'bleed'));
check('def 仍存活 (效果在受击前已结算, 不影响存活断言)', def.currentHp > 0);

console.log(`\n${results.every(Boolean) ? '✅ ALL CHECKS PASSED' : '❌ FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exit(results.every(Boolean) ? 0 : 1);
