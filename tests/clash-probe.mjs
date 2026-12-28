/**
 * 拼点对撞实测：黑兽-卯 浮士德「云解显现」 vs 自己的「超速护卫」
 * 直接加载真实 constants.js + core_logic.js + battle_system.js（最小 DOM 桩），
 * 调用引擎内的 resolveClash 批量跑，统计胜负分布 + 打印样例逐轮日志。
 * 运行: node tests\clash-probe.mjs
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
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);

const panelMsgs = [];
for (const k of ['clashPanelStart', 'clashPanelRound', 'clashPanelCoinLoss', 'updateBattleUI',
                 'renderAll', 'renderBattle', 'renderTeam', 'showClashPanel', 'hideClashPanel'])
  window[k] = () => {};
window.clashPanelEnd = (msg) => panelMsgs.push(msg);
window.icon = () => '';
window.prompt = () => null;

const src = ['js/constants.js', 'js/core_logic.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-bundle.js' });

// ★ 引擎在加载时会自己定义 clashPanelEnd，桩必须在加载之后再覆盖一次
window.clashPanelEnd = (msg) => panelMsgs.push(String(msg));

// ★ 关键：把引擎里的 sleep 打桩掉，否则每轮拼点真实等 50ms，800 场要跑十几分钟
globalThis.sleep = () => Promise.resolve();

let LOG_SINK = null;
const realLog = window.log;
window.log = (m, t) => { if (LOG_SINK) LOG_SINK.push(String(m).replace(/<[^>]+>/g, '')); };

const mkUnit = (name) => {
  const u = { name, type: 'HUMAN', level: 60, baseHp: 76, hpGrowth: 3.19, offenseOffset: 0,
              defenseVar: 3, speedMin: 3, speedMax: 7, currentSp: 0, isStaggered: false,
              statuses: {}, skills: [], resistances: { slash: 0.5, pierce: 1.0, blunt: 2.0 },
              staggerThresholds: '134' };
  window.calculateStats(u); u.currentHp = u.hp;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};
const mkSkill = (name, type, subtype, base, coin, count, indestructible = false) => ({
  name, type, subtype, basePower: base, coinPower: coin, coinCount: count,
  dmgType: 'slash', affinity: 'gluttony', attackWeight: 1, effects: [], tempModifiers: null,
  coins: Array.from({ length: count }, () => ({ coinType: 'plus', coinPower: coin,
    isIndestructible: indestructible, effects: [] })),
});

const ATK = () => mkSkill('黑兽-卯 奥义-云解显现', 'attack', undefined, 5, 4, 3, false);
const DEF = () => mkSkill('超速护卫', 'guard', 'enhanced', 4, 2, 1, true);

async function runOnce(sp1, sp2, capture = false) {
  const a = mkUnit('浮士德A'), b = mkUnit('浮士德B');
  a.currentSp = sp1; b.currentSp = sp2;
  window.allyTeam = [a]; window.enemyTeam = [b];
  panelMsgs.length = 0;
  const sink = capture ? [] : null;
  LOG_SINK = sink;
  await resolveClash(ATK(), a, DEF(), b);
  LOG_SINK = null;
  const msg = panelMsgs.join(' ');
  let tag = '其它';
  if (/浮士德A 拼点胜利/.test(msg)) tag = '攻方云解显现胜';
  else if (/浮士德B 拼点胜利/.test(msg)) tag = '守方超速护卫胜';
  else if (/无胜负/.test(msg)) tag = '无胜负(99次上限)';
  else tag = '其它:' + msg.slice(0, 36);
  return { tag, detail: sink, aHp: a.currentHp, bHp: b.currentHp };
}

const CASES = [[0, 0], [-20, -20], [-45, -45], [30, 30]];
const N = 300;
for (const [s1, s2] of CASES) {
  const tally = {};
  for (let i = 0; i < N; i++) {
    const { tag } = await runOnce(s1, s2);
    tally[tag] = (tally[tag] || 0) + 1;
  }
  console.log(`\n=== 双方理智 ${s1} / ${s2}   (N=${N}) ===`);
  for (const k of Object.keys(tally).sort((x, y) => tally[y] - tally[x]))
    console.log(`  ${k}: ${tally[k]}  (${(tally[k] / N * 100).toFixed(1)}%)`);
}

console.log('\n=== 样例逐轮日志 (双方 SP 0) ===');
const sample = await runOnce(0, 0, true);
console.log('结果: ' + sample.tag);
for (const line of (sample.detail || []).slice(0, 22)) console.log('  ' + line);
