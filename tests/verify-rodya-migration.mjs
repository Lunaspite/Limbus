/**
 * verify-rodya-migration.mjs —— 罗佳 深泪/泪锋「旧存档迁移」验证 (2026-09-28)
 *
 * 背景（已实证的根因）：
 *   深泪获取 / 骑士誓约接线原先只写在 createDefaultDB() 内；
 *   loadData() 命中 localStorage 旧存档(lc_sim_units_v40) 时**完全不执行** createDefaultDB()，
 *   而 applyExtraUnitWikiFixes() 只补被动、不补技能级深泪 →
 *   旧存档里的罗佳深泪/泪锋恒为 0 → 三技能"消耗深泪"整条链失效 → 玩家看不到这两个效果。
 *   实测旁证: verify-rodya.mjs 之所以全绿, 是因为它用 localStorage=null 走的是全新路径。
 *
 * 覆盖:
 *   ① 旧存档(剥掉接线 + 缺 4 条内置状态) 加载后, 接线被补齐
 *   ② 缺失的内置状态被补种 (deep_tear / tear_blade / knight_oath / tear_release)
 *   ③ 幂等: 连续 loadData 多次, 深泪效果数不翻倍
 *   ④ 用户已有状态定义不被覆盖
 * 运行: node tests\verify-rodya-migration.mjs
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

const src = ['js/constants.js', 'js/core_logic.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-rodya-migration-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = () => {}; window.icon = () => '';

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

// ---------- 0) 造一份"旧存档" ----------
window.loadData();   // 无存档 → 完整默认库
const fullUnits = JSON.parse(JSON.stringify(window.unitDatabase));
const rody = fullUnits.find((u) => /罗佳/.test(u.name));
check('默认库里存在罗佳单位', !!rody, rody && rody.name);

const WIRE_IDS = ['deep_tear', 'knight_oath'];
let stripped = 0;
(rody.skills || []).forEach((sk) => {
  const before = (sk.effects || []).length;
  sk.effects = (sk.effects || []).filter((e) => !(e.params && WIRE_IDS.includes(e.params.status_id)));
  (sk.coins || []).forEach((c) => {
    c.effects = (c.effects || []).filter((e) => !(e.params && WIRE_IDS.includes(e.params.status_id)));
  });
  stripped += before - (sk.effects || []).length;
});
check('已从罗佳技能剥离接线效果 (模拟旧存档)', stripped > 0, '剥离 ' + stripped + ' 条');
const sk0 = (pre) => (rody.skills || []).find((s) => (s.name || '').startsWith(pre));
const hasTearGain = (u, pre) => {
  const s = (u.skills || []).find((x) => (x.name || '').startsWith(pre));
  return !!(s && (s.effects || []).some((e) => e.trigger === 'on_hit' && e.action === 'gain_status'
    && e.params && e.params.status_id === 'deep_tear'));
};
check('剥离后 以正义之力 确实没有深泪获取', !hasTearGain(rody, '以正义之力'));

const fullStatus = JSON.parse(JSON.stringify(window.customStatusDatabase));
const MISSING = ['deep_tear', 'tear_blade', 'knight_oath', 'tear_release'];
const oldStatus = fullStatus.filter((s) => !MISSING.includes(s.id));
// 放一条**旧版** deep_tear 定义 (缺 events 的旧存档特征) —— 2026-09-29 起 deep_tear 属于
// 「内部机制状态强同步」列表: 旧版会被引擎默认**覆盖** (这是修复行为, 不是数据破坏)
oldStatus.push({ id: 'deep_tear', name: '深泪', category: 'resource', maxCount: 20, description: '旧版残缺定义' });
// 再放一条**非内部**状态的修改版 (验证通用补种仍不覆盖用户数据)
const wf = oldStatus.find((s) => s.id === 'witch_factor');
if (wf) wf.name = '我的魔女因子';
check('旧状态库已剔除 4 条内置 + 放入旧版 deep_tear', oldStatus.length === fullStatus.length - 3);

store['lc_sim_units_v40'] = JSON.stringify(fullUnits);
store['lc_sim_status_v40'] = JSON.stringify(oldStatus);

// ---------- 1) 旧存档路径加载 ----------
console.log('\n=== ① 旧存档路径: 接线补齐 ===');
window.loadData();
const r2 = window.unitDatabase.find((u) => /罗佳/.test(u.name));
check('以正义之力 深泪获取已补齐', hasTearGain(r2, '以正义之力'));
check('骑士的护佑 深泪获取已补齐', hasTearGain(r2, '骑士的护佑'));
check('骑士的信条 knight_oath 已补齐', (sk0('骑士的信条') && (() => {
  const s = r2.skills.find((x) => (x.name || '').startsWith('骑士的信条'));
  return (s.effects || []).some((e) => e.params && e.params.status_id === 'knight_oath');
})()) === true);

console.log('\n=== ② 内置状态补种 + 强同步 ===');
check('deep_tear 可查', !!window.getStatusDef('deep_tear'));
check('tear_blade 可查', !!window.getStatusDef('tear_blade'));
check('knight_oath 可查', !!window.getStatusDef('knight_oath'));
check('tear_release 可查', !!window.getStatusDef('tear_release'));
const builtinDef = JSON.parse(JSON.stringify(window.customStatusDatabase.find((x) => x.id === 'deep_tear')));
check('【强同步】旧版 deep_tear 被引擎默认覆盖 (内容与默认库一致)',
      JSON.stringify(window.getStatusDef('deep_tear')).includes('"maxCount":20')
      && window.getStatusDef('deep_tear').name === '深泪'
      && window.getStatusDef('deep_tear').description !== '旧版残缺定义',
      'name=' + window.getStatusDef('deep_tear').name);
const wfDef = window.getStatusDef('witch_factor');
check('非内部状态的用户修改未被覆盖 (witch_factor 仍为「我的魔女因子」)',
      wfDef && wfDef.name === '我的魔女因子', wfDef && wfDef.name);

// ---------- 2) 幂等 ----------
console.log('\n=== ③ 幂等: 多次 loadData 不翻倍 ===');
const countDeep = (u) => {
  let n = 0;
  (u.skills || []).forEach((s) => {
    n += (s.effects || []).filter((e) => e.params && e.params.status_id === 'deep_tear').length;
    (s.coins || []).forEach((c) => { n += (c.effects || []).filter((e) => e.params && e.params.status_id === 'deep_tear').length; });
  });
  return n;
};
const n1 = countDeep(r2);
window.loadData(); window.loadData();
const r3 = window.unitDatabase.find((u) => /罗佳/.test(u.name));
const n2 = countDeep(r3);
check('重复加载 2 次后 deep_tear 效果数不翻倍', n1 === n2 && n1 > 0, n1 + ' → ' + n2);

// ---------- 3) 半旧存档: 深泪接线已有、誓约接线缺失 ----------
console.log('\n=== ④ 半旧存档: 只缺誓约接线也要补齐（2026-09-29 缺口①回归） ===');
const halfUnits = JSON.parse(JSON.stringify(window.unitDatabase));
const halfRody = halfUnits.find((u) => /罗佳/.test(u.name));
(halfRody.skills || []).forEach((sk) => {
  sk.effects = (sk.effects || []).filter((e) => !(e.params && e.params.status_id === 'knight_oath'));
  (sk.coins || []).forEach((c) => {
    c.effects = (c.effects || []).filter((e) => !(e.params && e.params.status_id === 'knight_oath'));
  });
});
check('半旧存档构造: 誓约接线已剥离、深泪接线保留',
  !((halfRody.skills || []).some((s) => (s.effects || []).some((e) => e.params && e.params.status_id === 'knight_oath')))
  && hasTearGain(halfRody, '以正义之力'));
store['lc_sim_units_v40'] = JSON.stringify(halfUnits);
window.loadData();
const r4 = window.unitDatabase.find((u) => /罗佳/.test(u.name));
const oathBack = (() => {
  const s = (r4.skills || []).find((x) => (x.name || '').startsWith('骑士的信条'));
  return !!(s && (s.effects || []).some((e) => e.params && e.params.status_id === 'knight_oath'));
})();
check('半旧存档 → 誓约接线补齐（旧探针会误跳过）', oathBack);
// 端到端: 开守备(on_use 挂誓约) → 回合末应连扣 -15(誓约) -15(泪锋×1) = -30
{
  const u5 = mkOf(r4, '半旧罗佳');
  const sk5 = (u5.skills || []).find((x) => (x.name || '').startsWith('骑士的信条'));
  window.processSkillEffects(sk5, 'on_use', u5, null);
  window.processTurnEnd(u5, null);
  check('半旧存档端到端: 开守备 → 回合末 SP 0 → -30', u5.currentSp === -30, 'sp=' + u5.currentSp);
}
function mkOf(src, name) {
  const c = JSON.parse(JSON.stringify({ ...src, name }));
  c.statuses = {}; c.flags = c.flags || {}; c.isStaggered = false;
  window.calculateStats(c); c.currentHp = c.hp; c.currentSp = 0;
  if (window.initUnitState) window.initUnitState(c);
  return c;
}

console.log(`\n${results.every(Boolean) ? '✅ ALL CHECKS PASSED' : '❌ FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exit(results.every(Boolean) ? 0 : 1);
