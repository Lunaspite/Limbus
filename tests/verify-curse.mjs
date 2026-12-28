/**
 * 咒杀【迅捷】/ 咒杀【破】「※带有本效果时，本效果层数不会额外获得」验证。
 * Wiki 依据：pageid 45064《咒杀【迅捷】》/ pageid 48807《咒杀【破】》描述段共同尾注。
 * 用最小 DOM 桩加载真实 js/constants.js + core_logic.js，不修改任何项目文件。
 * 运行: node tests\verify-curse.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const el = () => ({
  style: {}, dataset: {}, innerHTML: '', textContent: '', value: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {},
  insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [],
  scrollTop: 0, scrollHeight: 0, children: [], focus() {}, getContext: () => null,
});
globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, querySelector: () => null,
  querySelectorAll: () => [], createElement: el, addEventListener() {}, body: el(), head: el() };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
globalThis.fetch = async () => { throw new Error('no network in test'); };

// ★★★ 监工补(09-14): 追加 battle_system.js —— 崩坏印记的「受到暴食伤害+10%」是
//   由 battle_system.sinDamageValue 的 statusSinDmgUp 实现的, 不加载它就**验证不到**
//   (旧版本文件只加载 constants+core_logic, 于是只能断言数据长相, 断言了空壳也看不出来)。
const src = ['js/constants.js', 'js/core_logic.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-bundle.js' });
// ★★★ 必须调用 loadData(): 状态库初始值是空数组(core_logic.js:7), 只有 loadData()
//   才会用 createDefaultStatusDB() 填充并 refreshStatusTypes() 并入 STATUS_TYPES。
//   不调用的话 getStatusDef('curse_haste') 返回 undefined, 规则看起来"没生效"。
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
const foe = mkUnit('敌方目标');
window.allyTeam = [mkUnit('我方')];
window.enemyTeam = [foe];

const cnt = (id) => window.getStatusVal(foe, id);
const give = (id, n) => window.addStatus(foe, id, 0, n);   // 与 DB 一致: count_base 走 count 维度

console.log('=== ① 咒杀【迅捷】(pageid 45064) ===');
give('curse_haste', 3);
check('首次施加写入基础值 3', cnt('curse_haste') === 3, 'count=' + cnt('curse_haste'));
give('curse_haste', 3);
check('再次施加不额外获得（仍为 3）', cnt('curse_haste') === 3, 'count=' + cnt('curse_haste'));
give('curse_haste', 1);
check('第三次施加仍不额外获得', cnt('curse_haste') === 3, 'count=' + cnt('curse_haste'));
foe.statuses.curse_haste.count = 1;                        // 引擎"减为1层"路径（直接赋值）
check('引擎「层数减为1层」不受本规则阻挡', cnt('curse_haste') === 1, 'count=' + cnt('curse_haste'));
give('curse_haste', 3);
check('已持有(1层)时再施加 → 不涨回 3', cnt('curse_haste') === 1, 'count=' + cnt('curse_haste'));
delete foe.statuses.curse_haste;
give('curse_haste', 3);
check('效果解除后重新施加 → 恢复基础值 3', cnt('curse_haste') === 3, 'count=' + cnt('curse_haste'));

console.log('\n=== ② 咒杀【破】(pageid 48807) 同款规则 ===');
delete foe.statuses.curse_haste;
give('curse_break', 3);
check('首次施加写入基础值 3', cnt('curse_break') === 3, 'count=' + cnt('curse_break'));
give('curse_break', 3);
check('再次施加不额外获得', cnt('curse_break') === 3, 'count=' + cnt('curse_break'));
foe.statuses.curse_break.count = 2;                        // "改为层数减为2层"路径
give('curse_break', 3);
check('「减为2层」后再施加 → 仍为 2', cnt('curse_break') === 2, 'count=' + cnt('curse_break'));

console.log('\n=== ③ 回归：无标记状态照常累加，不被误伤 ===');
// 注: burn 在本引擎是"强度驱动"(层数维度有效但不作为主要计量), 故按强度断言。
window.addStatus(foe, 'burn', 2, 0); window.addStatus(foe, 'burn', 3, 0);
check('烧伤强度正常累加 2+3=5', window.getStatusPotency(foe, 'burn') === 5,
      'potency=' + window.getStatusPotency(foe, 'burn'));
window.addStatus(foe, 'tremor', 2, 1); window.addStatus(foe, 'tremor', 3, 1);
check('震颤强度/层数正常累加(2+3 / 1+1)',
      window.getStatusPotency(foe, 'tremor') === 5 && cnt('tremor') === 2,
      `${window.getStatusPotency(foe, 'tremor')}/${cnt('tremor')}`);
// foot_power_u: 同为自定义状态、层数维度开启, 但没有 noExtraGain —— 必须能累加
window.addStatus(foe, 'foot_power_u', 0, 1); window.addStatus(foe, 'foot_power_u', 0, 1);
check('脚力【卯】层数正常累加 1+1=2 (对照 noExtraGain 未误伤)',
      cnt('foot_power_u') === 2, 'count=' + cnt('foot_power_u'));

console.log('\n=== ④ 描述文本与 Wiki 对齐 ===');
const d1 = window.getStatusDef('curse_haste'), d2 = window.getStatusDef('curse_break');
check('咒杀【迅捷】描述含「※…不会额外获得」', /不会额外获得/.test(d1.description));
check('咒杀【破】描述含「※…不会额外获得」', /不会额外获得/.test(d2.description));
check('咒杀【迅捷】注明 pageid 45064', /45064/.test(d1.description));
check('咒杀【破】注明 pageid 48807', /48807/.test(d2.description));
check('两者均标记 noExtraGain', d1.noExtraGain === true && d2.noExtraGain === true);

console.log('\n=== ⑤ 《崩坏印记》链路 (Wiki pageid 48431 被动「天究星」) ===');
{
  const bm = window.getStatusDef('break_mark');
  check('崩坏印记 已定义', !!bm && bm.name === '崩坏印记', bm ? bm.name : '(未定义)');
  check('最大值为 1', !!bm && Number(bm.maxCount) === 1, bm ? String(bm.maxCount) : '');
  check('描述含「受到暴食技能的伤害+10%」', !!bm && /受到暴食技能的伤害\+10%/.test(bm.description || ''));
  check('描述含「受到咒杀效果的伤害+10%」', !!bm && /受到咒杀效果的伤害\+10%/.test(bm.description || ''));
  check('描述含「回合结束时解除」', !!bm && /回合结束时解除/.test(bm.description || ''));

  // 咒杀【破】层数归零 → 施加崩坏印记
  const cbDef = window.getStatusDef('curse_break');
  const exp = ((cbDef && cbDef.events) || []).filter((e) => e.trigger === 'onExpire');
  check('咒杀【破】的 onExpire 挂上了崩坏印记',
        exp.some((e) => e.action === 'gain_status' && e.params && e.params.status_id === 'break_mark'));
  // ★★★ 监工更正(09-14): 原断言要求"同时施加 10 级 gluttony_res_down" —— 那是**空壳**:
  //   该状态在整个工程里从未定义、也无读取方, 所以「受到暴食伤害+10%」实际从未生效
  //   (作者定义了 wrath/gloom/envy_res_down, 恰好漏掉要用的 gluttony)。
  //   现改由《崩坏印记》自身的 sinDmgTaken 字段承接, 断言改为"不得再出现该未定义状态"
  //   + 下方直接用 sinDamageValue 验证 +10% 真的生效。
  check('不再把未定义的 gluttony_res_down 当载体',
        !exp.some((e) => e.action === 'gain_status' && e.params && e.params.status_id === 'gluttony_res_down'));
  check('崩坏印记以 sinDmgTaken 声明暴食增伤',
        !!bm && !!bm.sinDmgTaken && Number(bm.sinDmgTaken.gluttony) === 0.10,
        bm ? JSON.stringify(bm.sinDmgTaken || null) : '');

  // 行为: 单位身上只有咒杀【破】时触发 onExpire
  const u = mkUnit('受测');
  window.addStatus(u, 'curse_break', 0, 1);
  window.triggerEvents('onExpire', u, null, {});
  check('触发后获得[崩坏印记] count=1', window.getStatusVal(u, 'break_mark') === 1,
        'count=' + window.getStatusVal(u, 'break_mark'));
  // ★ 数值断言: 有印记 → 暴食罪孽伤害 ×1.1; 其他罪孽不受影响
  const sinVal = (unit, aff) => vm.runInThisContext('sinDamageValue').call(null, unit, aff);
  check('崩坏印记使受到暴食罪孽伤害 +10%', Math.abs(sinVal(u, 'gluttony') - 1.1) < 1e-9,
        'gluttony=' + sinVal(u, 'gluttony'));
  check('崩坏印记不影响其他罪孽', Math.abs(sinVal(u, 'wrath') - 1.0) < 1e-9,
        'wrath=' + sinVal(u, 'wrath'));

  // 浮士德那条臆造被动已被清空 (wiki 数据页无此项 → 规则改由咒杀【破】承担)
  const FA = window.unitDatabase.find((x) => /^浮士德/.test(x.name || ''));
  const tian = FA && (FA.passives || []).find((p) => /天究星/.test(p.name || ''));
  check('浮士德「天究星」臆造效果已清空',
        !!tian && (tian.effects || []).length === 0,
        tian ? 'effects=' + (tian.effects || []).length : '(未找到)');
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
