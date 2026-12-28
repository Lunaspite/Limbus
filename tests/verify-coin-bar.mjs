/**
 * verify-coin-bar.mjs — 硬币条可视化（任务#13）回归门禁
 *
 * 覆盖两层：
 *   ① 渲染层（js/coin-bar.js）：正/反面、赤红(不可摧毁)、截除、碎裂、被摧毁即消失、空记录清空
 *   ② 接线层（engine → coin-bar）：真实 resolveOneSided 结算后确实写入 window.coinVisualLog，
 *      且 side 与引擎实测硬币朝向一致（不是"接了根线但从不触发"）
 *
 * 运行: node tests/verify-coin-bar.mjs
 */
import fs from 'node:fs'; import vm from 'node:vm';

const nodes = new Map();
let coinBarExists = false;
const mkEl = (id) => ({
  id, style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', className: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {},
  insertBefore() {}, querySelector: () => null, querySelectorAll: () => [], children: [],
  getContext: () => null, parentNode: null, remove() {},
});
const getEl = (id) => {
  // ★ P5: 模拟真实 DOM —— #coin-bar 首次并不存在，触发 ensureContainer 的创建分支
  if (id === 'coin-bar' && !coinBarExists) return null;
  if (!nodes.has(id)) nodes.set(id, mkEl(id));
  return nodes.get(id);
};
// #combat-log 的父节点 —— 记录 insertBefore(node, before)，用来验证硬币条的锚点
const anchorParent = {
  inserted: [],
  insertBefore(node, before) {
    this.inserted.push({ node, before });
    nodes.set(node.id, node);
    if (node.id === 'coin-bar') coinBarExists = true;
  },
};

globalThis.window = globalThis;
globalThis.document = {
  readyState: 'complete',
  getElementById: getEl, querySelector: () => null, querySelectorAll: () => [],
  createElement: (t) => mkEl('new_' + t), addEventListener() {}, body: mkEl('body'), head: mkEl('head'),
};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });

// 预建 #combat-log（index.html:71 的真实容器），并把父节点接上
const combatLog = getEl('combat-log');
combatLog.parentNode = anchorParent;
vm.runInThisContext(['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js',
                     'js/battle_system.js', 'js/coin-bar.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: 'coinbar-bundle.js' });
globalThis.sleep = () => Promise.resolve(); window.log = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };
const bar = () => getEl('coin-bar');

console.log('=== ① 渲染层：七种硬币形态 ===');
{
  window.coinVisualRecord({
    unit: '罗佳', coins: [
      { side: 'heads', type: 'normal' },          // 正面·普通
      { side: 'tails', type: 'normal' },          // 反面·普通
      { side: 'heads', type: 'red' },             // 正面·赤红
      { side: 'tails', type: 'red' },             // 反面·赤红
      { side: 'tails', type: 'red', shatter: true }, // 反面·碎红
      { side: 'heads', type: 'severed' },         // 截除
      { side: 'heads', type: 'indestructible' },  // 不可摧毁
      { side: 'heads', type: 'normal', destroyed: true }, // 被摧毁 → 应消失
    ],
  });
  const html = bar().innerHTML;
  check('单位名渲染', html.includes('罗佳'), '');
  check('普通正面用官方金色正面 ui_coin_front', html.includes('assets/official/core/battle/ui_coin_front.png'), '');
  check('反面用官方背面 ui_coin_back（LIMBUS 字样）', html.includes('assets/official/core/battle/ui_coin_back.png'), '');
  check('赤红/不可摧毁用官方暗红 coin_head', html.includes('assets/official/core/battle/coin_head.png'), '');
  check('截除用官方暗态 coin_face', html.includes('assets/official/core/battle/coin_face.png'), '');
  check('碎裂用官方裂纹图 coin_break', html.includes('assets/official/core/battle/coin_break.png'), '');
  check('反面加 .tails 类（供 CSS 派生深褐/暗红）',
        /class="cb-coin tails"/.test(html) || /cb-coin[^"]*\btails\b/.test(html), '');
  check('赤红加 .red 类', /cb-coin[^"]*\bred\b/.test(html), '');
  check('碎裂加 .shatter 类（CSS 画裂纹）', /cb-coin[^"]*\bshatter\b/.test(html), '');
  check('不可摧毁加 .indestructible 类（✦ 角标）', /cb-coin[^"]*\bindestructible\b/.test(html), '');
  // 8 枚里 1 枚 destroyed → 只应渲染 7 个硬币节点
  const coinCount = (html.match(/class="cb-coin/g) || []).length;
  check('被摧毁的硬币**直接消失**（8 枚 → 渲染 7 枚）', coinCount === 7, `渲染 ${coinCount} 枚`);
  check('正/反下标标注 (正1 / 反2 …)', html.includes('正1') && html.includes('反2'), '');
}

console.log('\n=== ② 空记录应清空 ===');
{
  window.coinVisualLog.length = 0;
  window.renderCoinBar();
  check('无记录时硬币条清空', bar().innerHTML === '', JSON.stringify(bar().innerHTML.slice(0, 40)));
}

console.log('\n=== ③ 接线层：真实结算确实写入 coinVisualLog ===');
{
  const db = window.unitDatabase;
  const mk = (tpl, name) => {
    const u = JSON.parse(JSON.stringify(tpl));
    u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {}; u.flags = {};
    window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
    if (window.initUnitState) window.initUnitState(u);
    return u;
  };
  const atk = mk(db[5], '硬币攻击者');
  const def = mk(db[5], '硬币靶');
  const skill = { name: '双币斩', type: 'attack', dmgType: 'slash', affinity: 'wrath',
                  basePower: 10, coinPower: 5, coinCount: 2,
                  coins: [{ coinType: 'plus', coinPower: 5, effects: [] }, { coinType: 'minus', coinPower: 5, effects: [] }] };
  window.coinVisualLog.length = 0;
  const origRandom = Math.random;
  Math.random = () => 0.1;                    // 必正面
  await resolveOneSided(skill, atk, def, 2, 0);
  Math.random = origRandom;

  const last = window.coinVisualLog[window.coinVisualLog.length - 1];
  check('真实结算写入了记录', !!last && Array.isArray(last.coins), JSON.stringify(last && last.unit));
  check('记录条数与结算硬币数一致 (2)', !!last && last.coins.length === 2, last ? String(last.coins.length) : 'n/a');
  check('side 与引擎实测朝向一致 (正面=heads)', !!last && last.coins.every((c) => c.side === 'heads'),
        last ? JSON.stringify(last.coins.map((c) => c.side)) : 'n/a');
  check('减算硬币被标为 red (coinType==="minus")', !!last && last.coins.some((c) => c.type === 'red'),
        last ? JSON.stringify(last.coins.map((c) => c.type)) : 'n/a');
  check('渲染层消费该记录（金币条已刷新）', bar().innerHTML.includes('cb-coin'), '');
}

console.log('\n=== ④ 容器挂载（P5 修复）===');
{
  check('#coin-bar 被插到 #combat-log 之前（原先找 #battle-log，实际不存在 → append 到 body 末尾）',
        anchorParent.inserted.length > 0 && anchorParent.inserted[0].before === combatLog,
        anchorParent.inserted.length ? 'before=' + (anchorParent.inserted[0].before && anchorParent.inserted[0].before.id) : '未插入');
}

console.log('\n=== ⑤ 拼点双方 groups 渲染（P5）===');
{
  window.coinVisualRecord({
    mode: 'clash', round: 2,
    groups: [
      { unit: '甲', coins: [{ side: 'heads', type: 'normal' }, { side: 'tails', type: 'normal', destroyed: true }] },
      { unit: '乙', coins: [{ side: 'tails', type: 'red', shatter: true }] },
    ],
  });
  const html = bar().innerHTML;
  check('双方各渲染一个 .cb-group', (html.match(/class="cb-group"/g) || []).length === 2, '');
  check('两组单位名都在', html.includes('甲') && html.includes('乙'), '');
  check('destroyed 的那枚消失（2+1 枚 → 只渲染 2 枚）', (html.match(/class="cb-coin/g) || []).length === 2, '');
  check('shatter 标记保留', /cb-coin[^"]*\bshatter\b/.test(html), '');
}

console.log('\n=== ⑥ rollSkill 返回每枚硬币正反（P5）===');
{
  const db = window.unitDatabase;
  const mk = (tpl, name) => {
    const u = JSON.parse(JSON.stringify(tpl));
    u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {}; u.flags = {};
    window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
    if (window.initUnitState) window.initUnitState(u);
    return u;
  };
  const u = mk(db[5], '掷点者'), foe = mk(db[5], '掷点靶');
  const sk = { name: 'x', type: 'attack', dmgType: 'slash', affinity: 'wrath', basePower: 5, coinPower: 3, coinCount: 3,
               coins: [{ coinType: 'plus', coinPower: 3, effects: [] }, { coinType: 'plus', coinPower: 3, effects: [] }, { coinType: 'plus', coinPower: 3, effects: [] }] };
  const orig = Math.random;
  Math.random = () => 0.1;
  const r = rollSkill(sk, u, foe, 3, false, 0);
  Math.random = orig;
  check('rollSkill 返回 sides 数组', Array.isArray(r.sides) && r.sides.length === 3, JSON.stringify(r.sides));
  check('必定正面时 sides 全为 heads', r.sides.every((x) => x === 'heads'), JSON.stringify(r.sides));
  check('val 仍是数字（不破坏原调用方）', typeof r.val === 'number', String(r.val));
}

console.log('\n=== ⑦ 碎币（lostInClash）→ shatter（P5）===');
{
  const db = window.unitDatabase;
  const mk = (tpl, name) => {
    const u = JSON.parse(JSON.stringify(tpl));
    u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {}; u.flags = {};
    window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
    if (window.initUnitState) window.initUnitState(u);
    return u;
  };
  const atk = mk(db[5], '碎币攻击者'), def = mk(db[5], '碎币靶');
  const skill = { name: '碎', type: 'attack', dmgType: 'slash', affinity: 'wrath', basePower: 5, coinPower: 3, coinCount: 1,
                  coins: [{ coinType: 'plus', coinPower: 3, effects: [], lostInClash: true }] };
  window.coinVisualLog.length = 0;
  const orig = Math.random;
  Math.random = () => 0.1;
  await resolveOneSided(skill, atk, def, 1, 2);   // clashCount>0 = 拼点追击
  Math.random = orig;
  const last = window.coinVisualLog[window.coinVisualLog.length - 1];
  check('lostInClash 硬币被标 shatter（原先恒 false）', !!last && last.coins[0].shatter === true, last ? JSON.stringify(last.coins[0]) : 'n/a');
  check('碎币不标 destroyed（仍会打出）', !!last && last.coins[0].destroyed === false, '');
}

console.log('\n=== ⑧ 清空生命周期（P5）===');
{
  window.coinVisualRecord({ unit: 'x', coins: [{ side: 'heads', type: 'normal' }] });
  check('清空前有记录', window.coinVisualLog.length > 0 && bar().innerHTML.includes('cb-coin'), '');
  window.clearCombatLog();
  check('clearCombatLog 清空 coinVisualLog', window.coinVisualLog.length === 0, String(window.coinVisualLog.length));
  check('clearCombatLog 清空 #coin-bar', bar().innerHTML === '', JSON.stringify(bar().innerHTML.slice(0, 30)));
}

console.log('\n=== ⑨ 翻转/碎裂动画（P6）===');
{
  // 动画全部写在运行时注入的 CSS 模板串里 —— 直接读源码断言，DOM 侧只验"没有新增行内样式"。
  const src = fs.readFileSync('js/coin-bar.js', 'utf8');
  check('存在 @keyframes cb-flip（正面翻转）', /@keyframes\s+cb-flip\s*\{/.test(src));
  check('存在 @keyframes cb-flip-tails（反面反向翻转）', /@keyframes\s+cb-flip-tails\s*\{/.test(src));
  check('存在 @keyframes cb-shatter-in（碎裂淡入）', /@keyframes\s+cb-shatter-in\s*\{/.test(src));
  check('.cb-coin img 绑定翻转动画', /\.cb-coin img\s*\{[^}]*animation:\s*cb-flip/.test(src));
  check('.cb-coin.tails 用反向翻转', /\.cb-coin\.tails img\s*\{\s*animation-name:\s*cb-flip-tails/.test(src));
  check('.cb-coin.shatter::after 绑定碎裂动画', /\.cb-coin\.shatter::after\s*\{[^}]*animation:\s*cb-shatter-in/.test(src));
  const stagger = (src.match(/nth-child\([2-8]\) img\s*\{\s*animation-delay/g) || []).length;
  check('错峰延迟用 :nth-child(2..8) 写死（7 条，不占行内样式预算）', stagger === 7, String(stagger));
  check('尊重 prefers-reduced-motion（关掉动画）', /prefers-reduced-motion:\s*reduce/.test(src));
  check('coin-bar.js 无任何行内 style 属性', !/\sstyle\s*=\s*"/.test(src));
  // 渲染结果仍是单层 .cb-coin，且不带行内样式（P5 的 30 条依赖这个结构）
  window.coinVisualRecord({ unit: 'x', coins: [{ side: 'heads', type: 'red', shatter: true }] });
  const html = bar().innerHTML;
  check('渲染结果仍是单层 .cb-coin 且无 style=', html.includes('class="cb-coin') && !/\sstyle\s*=/.test(html),
    html.slice(0, 90));
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
