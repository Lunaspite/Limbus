/**
 * 整场战斗批量实测：真实预设人格「浮士德 黑兽-卯魁首」镜像对战。
 * 直接驱动引擎的 window.startCombat()，不修改任何游戏逻辑。
 * 运行: node .dsh-battle-test\battle-run.mjs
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

const LOGS = [];
let CAPTURE = false;
for (const k of ['clashPanelStart', 'clashPanelRound', 'clashPanelCoinLoss', 'clashPanelEnd',
                 'updateBattleUI', 'renderAll', 'renderBattle', 'renderTeam', 'showClashPanel',
                 'hideClashPanel', 'playMusic', 'sfx'])
  window[k] = () => {};
window.icon = () => '';
window.prompt = () => null;

const src = ['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-bundle.js' });

globalThis.sleep = () => Promise.resolve();          // 去掉每轮 50ms 的真实等待
window.log = (m, t) => { if (CAPTURE) LOGS.push(String(m).replace(/<[^>]+>/g, '')); if (t === 'turn') LOGS.turn = (LOGS.turn || 0) + 1; };
window.clearLog = () => {};

// ★★★ 走真实的载入路径 ★★★
//   原先这里是 `createDefaultDB().concat(EXTRA_DEFAULT_UNITS)` —— 那样会**绕过**
//   loadData() 里对追加人格的 Wiki 校正 (如「鸿璐Cinq协会东部3科」的 status_sum 条件修正),
//   测到的就不是线上真正跑的那份数据。
window.loadData();
const db = window.unitDatabase;
const PRESET = Number(process.argv.slice(3).find((a) => /^\d+$/.test(a)) ?? 0);
const faust = db[PRESET];
if (!faust) { console.error('预设索引无效, 可选: ' + db.map((u, i) => i + '=' + u.name).join(' | ')); process.exit(2); }
console.log(`使用预设 #${PRESET}: ${faust.name}（技能 ${faust.skills.length} 个，被动 ${(faust.passives || []).length} 个）`);
console.log('  技能: ' + faust.skills.map((s) => `${s.name}[${s.basePower}+${s.coinPower}×${s.coinCount}${s.offenseOffset ? ' 修' + s.offenseOffset : ''}${s.coinTypeDefault === 'minus' ? ' 减算' : ''}]`).join(' '));
const clone = (u, name) => JSON.parse(JSON.stringify({ ...u, name }));

function freshUnit(name) {
  const u = clone(faust, name);
  u.isStaggered = false; u.statuses = {}; u.nextTurnStatuses = {};
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
}

async function oneBattle(maxMs = 8000, maxTurns = 100) {
  const a = freshUnit('浮士德A'), b = freshUnit('浮士德B');
  window.allyTeam = [a]; window.enemyTeam = [b];
  window.battleGlobals = { totalAmmoConsumed: 0 };
  LOGS.length = 0; CAPTURE = true;
  let timedOut = false, turns = 0;
  let timer;
  const guard = new Promise((res) => { timer = setTimeout(() => { timedOut = true; res('TIMEOUT'); }, maxMs); });
  const fight = (async () => {
    // startCombat() 实为"一回合"执行器：循环推进直到一方阵亡或达回合上限
    for (turns = 1; turns <= maxTurns; turns++) {
      if (a.currentHp <= 0 || b.currentHp <= 0) break;
      await window.startCombat();
      if (VERBOSE) console.log(`    T${String(turns).padStart(2)} A HP=${String(a.currentHp).padStart(4)} SP=${String(a.currentSp).padStart(4)} spd=${a.currentSpeed} ${a.isStaggered ? '[混乱]' : ''}${a.statuses.panic_full ? '[恐慌]' : ''}  |  B HP=${String(b.currentHp).padStart(4)} SP=${String(b.currentSp).padStart(4)} spd=${b.currentSpeed} ${b.isStaggered ? '[混乱]' : ''}${b.statuses.panic_full ? '[恐慌]' : ''}  队伍=${window.allyTeam.length}/${window.enemyTeam.length}`);
    }
    return 'DONE';
  })();
  let how;
  try { how = await Promise.race([fight, guard]); } finally { clearTimeout(timer); }
  CAPTURE = false;
  return { how, timedOut, turns, a, b, logs: [...LOGS] };
}

const stat = { A胜: 0, B胜: 0, 双亡: 0, 未结束: 0, 异常: 0 };
const anomalies = [];
const N = Number(process.argv[2] || 12);
const VERBOSE = process.argv.includes('verbose');
const seedArg = process.argv.find(a=>a.startsWith('--seed='));
const seed = seedArg ? Number(seedArg.slice(7)) : 20261226;
let rng=(seed>>>0)||1;
Math.random=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296;};
console.log('  测试种子: '+seed);
for (let i = 1; i <= N; i++) {
  let r;
  try { r = await oneBattle(); }
  catch (e) { stat.异常++; anomalies.push(`#${i} 抛异常: ${e && e.message}`); continue; }
  const aAlive = r.a.currentHp > 0, bAlive = r.b.currentHp > 0;
  if (r.timedOut) { stat.未结束++; anomalies.push(`#${i} 未在 8s 内结束（可能死循环）`); }
  else if (!aAlive && !bAlive) stat.双亡++;
  else if (aAlive && bAlive) { stat.未结束++; anomalies.push(`#${i} 达到 100 回合仍存活（HP ${r.a.currentHp}/${r.b.currentHp}）`); }
  else if (aAlive) stat.A胜++; else stat.B胜++;

  const bad = r.logs.filter((l) => /NaN|undefined|null|Infinity/.test(l));
  if (bad.length) anomalies.push(`#${i} 日志出现 NaN/undefined (${bad.length} 条): ${bad[0].slice(0, 80)}`);
  const last = r.logs.slice(-3).join(' | ');
  console.log(`#${String(i).padStart(2)} ${r.timedOut ? 'TIMEOUT' : (aAlive && bAlive ? '未结束' : aAlive ? 'A胜' : bAlive ? 'B胜' : '双亡')}  turns=${r.turns}  A_HP=${r.a.currentHp} B_HP=${r.b.currentHp}  末尾: ${last.slice(0, 80)}`);
}

console.log('\n=== 汇总 (' + N + ' 场镜像战) ===');
for (const k in stat) console.log(`  ${k}: ${stat[k]}`);
if (anomalies.length) { console.log('\n=== 异常 ==='); anomalies.slice(0, 12).forEach((x) => console.log('  ' + x)); }
