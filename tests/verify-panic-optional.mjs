/**
 * verify-panic-optional.mjs —— 士气低落"可选 + 默认无"验证 (2026-09-28)
 *
 * 依据（铁律：期望值只能来自 Wiki 原文 + 用户明确决策）：
 *   Wiki《理智值》(pageid 472) 原文:
 *     「当拥有理智槽的单位的理智值**不高于 -20** 且不为 -45 时，将根据自身恐慌类型进入
 *       不同的『士气低落』状态，此时敌人会被赋予 1 层自身恐慌类型的士气低落效果」
 *     「理智值为 -45 时……进入『陷入恐慌』状态」
 *   用户决策: 士气低落改为**可选且默认无** —— 引擎逐人格恐慌类型数据缺失时,
 *     不猜 'helpless', 而是不进入士气低落 (单位编辑器勾选后才生效)。
 *
 * 覆盖:
 *   ① 注册/默认值: 未配置单位 ≠ 自动获得无措
 *   ② 默认无: SP 到 -20 不施加 panic_low / 不写日志 / 不给对方层
 *   ③ 恐慌档保留: SP 到 -45 仍进入陷入恐慌 (Wiki 的默认恐慌有原文依据)
 *   ④ 勾选后有: hasLowMorale + helpless → 施加 + 对方 1 层 + 回合开始 2 层虚弱
 *   ⑤ 空效果类型不产生空壳 (lonely: low 无文本无机械效果)
 *   ⑥ ABNO 豁免
 * 运行: node tests\verify-panic-optional.mjs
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

const src = ['js/constants.js', 'js/core_logic.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-panic-optional-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.icon = () => '';
// 日志收集器 (loadData 之后再覆盖, 否则会被引擎自己的 log 覆盖)
window.loadData();
const LOGS = [];
window.log = (m) => { LOGS.push(String(m)); };
window.loadData();   // 二次: 让 stub 的 log 生效于初始化路径

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};
const mkUnit = (name, extra = {}) => {
  const u = Object.assign({ name, type: 'HUMAN', level: 60, baseHp: 80, hpGrowth: 2.5,
    currentHp: 300, currentSp: 0, speedMin: 3, speedMax: 7, statuses: {}, skills: [], passives: [] }, extra);
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0; return u;
};

console.log('=== ① 默认值: 不再自动获得「无措」 ===');
const plain = mkUnit('未配置者');
check('未配置单位 panicType 为空 (不再兜底 helpless)', !plain.panicType, 'panicType=' + JSON.stringify(plain.panicType));
check('getPanicTypeId 返回 null', window.getPanicTypeId(plain) === null);
check('getPanicType().name = 未配置', window.getPanicType(plain).name === '未配置');

console.log('\n=== ② 默认无: SP 到 -20 不进入士气低落 ===');
window.allyTeam = [plain]; window.enemyTeam = [mkUnit('敌方'), mkUnit('敌方2')];
LOGS.length = 0;
window.adjustSP(plain, -21);
check('未配置 → 无 panic_low 载体', !plain.statuses.panic_low, JSON.stringify(Object.keys(plain.statuses)));
check('未配置 → 不写「进入士气低落」日志', !LOGS.some((m) => m.includes('士气低落')));
check('未配置 → 敌人未被赋予 1 层', !window.enemyTeam[0].statuses.panic_low);
check('未配置 → panicLevelOf 为空', window.panicLevelOf(plain) === null);

console.log('\n=== ③ 恐慌档保留 (Wiki「默认恐慌」) ===');
window.adjustSP(plain, -24);   // → -45
check('SP=-45 → 仍进入陷入恐慌', !!plain.statuses.panic_full, 'sp=' + plain.currentSp);
check('panic 档的 _panicTurns 已置位 (一回合后解除 + 理智归 0)', plain._panicTurns === 1);
check('panicLevelOf = panic', window.panicLevelOf(plain) === 'panic');

console.log('\n=== ④ 勾选后才有: hasLowMorale + helpless ===');
const armed = mkUnit('开启者', { panicType: 'helpless', hasLowMorale: true });
const foe = mkUnit('对手');
window.allyTeam = [armed]; window.enemyTeam = [foe];
LOGS.length = 0;
window.adjustSP(armed, -21);
check('勾选 → 施加 panic_low 载体', !!armed.statuses.panic_low);
check('勾选 → 写「进入士气低落」日志', LOGS.some((m) => m.includes('士气低落')));
check('勾选 → 敌人被赋予 1 层 (Wiki 原文)', !!foe.statuses.panic_low);
window.applyPanicTurnStart(armed);
check('回合开始 → 获得 2 层虚弱 (Wiki: 对自身施加2层虚弱)',
      window.getStatusVal(armed, 'power_down') === 2, 'power_down=' + window.getStatusVal(armed, 'power_down'));

console.log('\n=== ⑤ 空效果类型不产生空壳 (lonely: low 无文本无机械效果) ===');
const lonely = mkUnit('孤独者', { panicType: 'lonely', hasLowMorale: true });
const foe2 = mkUnit('对手2');
window.allyTeam = [lonely]; window.enemyTeam = [foe2];
LOGS.length = 0;
window.adjustSP(lonely, -21);
check('low 档无文本无效果 → 不施加载体', !lonely.statuses.panic_low);
check('low 档空 → 不给对方层', !foe2.statuses.panic_low);
check('low 档空 → 无日志', !LOGS.some((m) => m.includes('士气低落')));

console.log('\n=== ⑥ 异想体豁免 ===');
const abno = mkUnit('异想体', { type: 'ABNO' });
window.allyTeam = [abno]; window.enemyTeam = [mkUnit('对手3')];
LOGS.length = 0;
window.adjustSP(abno, -50);
check('ABNO → 不进入士气低落/恐慌', !abno.statuses.panic_low && !abno.statuses.panic_full);

// ===== ⑥ 恐慌「无法行动」通用拦截 + fixedPanic 删除 (2026-09-29 用户实测裁决) =====
//   原实现只认 helpless/selfharm → 其余类型(含未配置)恐慌挂着但照样行动 (体感=无)。
//   Wiki《理智值》默认恐慌 = 该回合无法行动, 一回合后解除且理智归 0 → 通用拦截。
console.log('\n=== ⑥ 恐慌默认=无法行动 (通用拦截) ===');
{
  const mk2 = (name, extra = {}) => {
    const u = mkUnit(name, extra);
    u.currentSp = 0;
    return u;
  };
  const un = mk2('未配置恐慌者');               // 无 panicType
  window.adjustSP(un, -45, { kind: 'damage' });
  check('⑥ 未配置单位 -45 → 进入恐慌 (panic_full)', !!un.statuses.panic_full);
  check('⑥ 未配置单位恐慌 → 本回合无法行动 (checkStaggerSkip=true)',
    window.checkStaggerSkip && window.checkStaggerSkip(un) === true);

  const wr = mk2('愤怒恐慌者', { panicType: 'wrath' });   // 非 helpless 类型
  window.adjustSP(wr, -45, { kind: 'damage' });
  check('⑥ 其它类型 (愤怒) 恐慌 → 同样无法行动', window.checkStaggerSkip(wr) === true);

  const hs = mk2('无措恐慌者', { panicType: 'helpless', hasLowMorale: true });
  window.adjustSP(hs, -45, { kind: 'damage' });
  check('⑥ helpless 恐慌 → 无法行动 (原行为保持)', window.checkStaggerSkip(hs) === true);

  const ok = mk2('正常人');
  check('⑥ 未恐慌单位 → 可行动', window.checkStaggerSkip(ok) === false);

  const ab2 = mkUnit('异想体2', { type: 'ABNO' });
  ab2.statuses = ab2.statuses || {}; ab2.statuses.panic_full = { potency: 0, count: 1 };
  check('⑥ ABNO 不受恐慌拦截 (无理智槽)', window.checkStaggerSkip(ab2) === false);

  check('⑥ fixedPanic 词条已删除 (UNIT_FLAG_OPTIONS 不再收录)',
    (typeof UNIT_FLAG_OPTIONS === 'undefined') || UNIT_FLAG_OPTIONS.fixedPanic === undefined);
  const sp = mk2('换类型者', { panicType: 'helpless' });
  sp.flags = {};
  const r1 = window.setPanicType(sp, 'wrath');
  check('⑥ setPanicType 不再被 fixedPanic 阻断 (切换生效)', r1 === true && sp.panicType === 'wrath');
}

console.log(`\n${results.every(Boolean) ? '✅ ALL CHECKS PASSED' : '❌ FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exit(results.every(Boolean) ? 0 : 1);
