/**
 * 鸿璐 Cinq协会东部3科 —— 按 Wiki 人格页(4阶)校正后的行为验证。
 * Wiki 取数: api.php?action=parse&pageid=76458&prop=wikitext&format=xml
 * 运行: node tests\verify-honglu.mjs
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
vm.runInThisContext(src, { filename: 'limbussim-honglu-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = () => {};
window.clearLog = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

// 鸿璐来自 EXTRA_DEFAULT_UNITS, 位置不固定 —— 按名字找 (预设写的是「鸿路」, Wiki 是「鸿璐」, 两者都匹配)
// ★★★ R01: 数据只走 loadData() → window.unitDatabase (原第 35 行手拼的库是死代码, 已删)。
const honglu = window.unitDatabase.find((u) => /鸿[璐路]/.test(u.name || ''));
check('单位库里能找到鸿璐人格', !!honglu, honglu ? honglu.name : '(未找到)');
const mk = (name) => {
  const u = JSON.parse(JSON.stringify(honglu));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {};
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};
const foe = mk('靶子');
window.allyTeam = [mk('我方')];
window.enemyTeam = [foe];
const H = mk('鸿璐');
const sk = (pre) => H.skills.find((s) => (s.name || '').startsWith(pre));

console.log('\n=== ① 数值层: Wiki 4阶 技能威力/硬币威力/修正值 ===');
// ⚠ 「身轻如云」是**守备技能**: Wiki 的"修正值"对守备技能是**防御等级修正** → 读 defenseOffset。
//   (2026-09-13 修正: 原先把它同时写进了 offenseOffset, 等于同一条修正值被攻防两侧各算一次)
[['发劲', 6, 7, 2, 'offenseOffset'], ['翠炎掌', 6, 5, 2, 'offenseOffset'],
 ['到最后一招为止', 5, 4, 3, 'offenseOffset'], ['身轻如云', 4, 10, 2, 'defenseOffset']]
  .forEach(([nm, bp, cp, off, field]) => {
    const s = sk(nm);
    const got = s ? Number(s[field] || 0) : 0;
    check(`${nm}: ${bp}+(${cp})×${s ? s.coinCount : '?'} 修${off} → ${field}`,
          !!s && s.basePower === bp && s.coinPower === cp && got === off,
          s ? `实际 ${s.basePower}+(${s.coinPower}) ${field}=${got}` : '(未找到)');
  });

console.log('\n=== ② 「自身呼吸法强度 + 目标燃烧强度 ≥ 6」条件必须读对状态 ===');
const sumCond = (pre) => {
  const s = sk(pre);
  const e = (s.effects || []).find((x) => x.condition && x.condition.type === 'status_sum');
  return e ? e.condition : null;
};
[['翠炎掌', 'mod_final_power'], ['到最后一招为止', 'mod_coin_power']].forEach(([nm, act]) => {
  const c = sumCond(nm);
  check(`${nm}: status_sum 条件存在`, !!c, c ? JSON.stringify(c) : '(无)');
  check(`${nm}: A 侧 = 自身[呼吸法] (status_id=poise)`, !!c && c.status_id === 'poise', c ? c.status_id : '');
  check(`${nm}: B 侧 = 目标[燃烧] (status_id_b=burn)`, !!c && c.status_id_b === 'burn', c ? String(c.status_id_b) : '');
  const e = (sk(nm).effects || []).find((x) => x.action === act);
  check(`${nm}: ${act} 的 value_base = 1`, !!e && Number(e.params.value_base) === 1, e ? String(e.params.value_base) : '');
});

console.log('\n=== ③ 条件行为: 用真实单位验证 ===');
const condSum = (u, t, cond) => window.checkCondition(cond, 0, 0, u, t, {});
{
  const c = sumCond('翠炎掌');
  const mkPair = (poisePot, burnPot) => {
    const u = mk('测试'); u.statuses = {};
    if (poisePot) u.statuses.poise = { potency: poisePot, count: 3 };
    const t = mk('靶'); t.statuses = {};
    if (burnPot) t.statuses.burn = { potency: burnPot, count: 3 };
    return [u, t];
  };
  let [u, t] = mkPair(3, 3);
  check('自身呼吸法3 + 目标燃烧3 = 6 → 成立', condSum(u, t, c) === true, '');
  [u, t] = mkPair(6, 0);
  check('自身呼吸法6 + 目标燃烧0 = 6 → 成立 (只看自身也够)', condSum(u, t, c) === true, '');
  [u, t] = mkPair(2, 2);
  check('自身呼吸法2 + 目标燃烧2 = 4 → 不成立', condSum(u, t, c) === false, '');
  // 关键反例: 目标身上有呼吸法但没燃烧, 旧实现会因为退化成"目标呼吸法"而误判成立
  [u, t] = mkPair(2, 0);
  t.statuses.poise = { potency: 8, count: 3 };
  check('自身呼吸法2 + 目标燃烧0 (目标有呼吸法8) → 不成立 (旧实现会误判)', condSum(u, t, c) === false, '');
}

console.log('\n=== ④ 回归: 原本就正确的部分不动 ===');
{
  const s1 = sk('发劲');
  check('发劲 速度差≥2→硬币威力+1',
        (s1.effects || []).some((e) => e.action === 'mod_coin_power' && e.params.value_mode !== 'status_count'), '');
  const clashSum = (s1.effects || []).find((e) => e.action === 'mod_clash_power' && e.params.value_status_id === 'poise');
  check('发劲 呼吸法+燃烧 每6级→拼点威力+1(最多2)',
        !!clashSum && clashSum.params.value_status_id_b === 'burn' && clashSum.params.value_per_stack === 6 && clashSum.params.value_max_limit === 2,
        clashSum ? JSON.stringify(clashSum.params) : '(无)');
  check('发劲 目标无点穴→拼点威力+1',
        (s1.effects || []).some((e) => e.action === 'mod_clash_power' && e.condition && e.condition.status_id === 'point_hl'), '');
  const s4 = sk('身轻如云');
  check('四技能 战斗开始获得3层呼吸法(每回合1次)',
        (s4.effects || []).some((e) => e.action === 'gain_status' && e.params.status_id === 'poise'
                                && e.params.count_base === 3 && e.params.per_turn_max === 1), '');
  const s3 = sk('到最后一招为止');
  check('三技能 重投命中→按燃烧强度造成暴怒追加伤害(最多40%)',
        (s3.coins[2].effects || []).some((e) => e.action === 'extra_damage' && e.params.dmg_type === 'wrath'
                                          && Number(e.params.value_max_limit) === 40), '');
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
