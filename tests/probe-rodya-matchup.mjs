/**
 * probe-rodya-matchup.mjs — 罗佳「开守备启动」对局实测
 * 用户预期: 罗佳(守备启动) 几乎 100% 打过 浮士德; 很大概率打过 默尔索
 * 流程: T1 用守备技能[3]骑士的信条 → turn_end 触发泪锋 → SP 跌到 -30 → 进入[绝望] → 之后自动选组
 * 运行: node tests/probe-rodya-matchup.mjs [N]
 */
import fs from 'node:fs';
import vm from 'node:vm';

const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement:el, addEventListener(){}, body:el(), head:el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
globalThis.alert = () => {};
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
for (const k of ['clashPanelStart','clashPanelRound','clashPanelCoinLoss','clashPanelEnd','updateBattleUI','renderAll','renderBattle','renderTeam','showClashPanel','hideClashPanel','playMusic','sfx']) window[k] = () => {};
window.icon = () => ''; window.prompt = () => null;
vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve();
window.log = () => {}; window.clearLog = () => {};
window.loadData();

const db = window.unitDatabase;
const RODYA = db.findIndex(u => /罗佳/.test(u.name));
const FAUST = db.findIndex(u => /浮士德/.test(u.name));
const MEUR  = db.findIndex(u => /默尔索/.test(u.name));

const mk = (tpl, name) => {
  const u = JSON.parse(JSON.stringify(tpl));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {};
  u.isStaggered = false; u.flags = {};
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};

const GUARD_IDX = 3;   // 骑士的信条 [可拼点防御]

async function oneBattle(oppIdx, maxTurns = 30) {
  const ro = mk(db[RODYA], '罗佳');
  const op = mk(db[oppIdx], '对手');
  window.allyTeam = [ro]; window.enemyTeam = [op];
  window.battleGlobals = { totalAmmoConsumed: 0 };
  let turns = 0;
  for (turns = 1; turns <= maxTurns; turns++) {
    if (ro.currentHp <= 0 || op.currentHp <= 0) break;
    // T1 用守备启动; 之后交给引擎按 [加护]/[绝望] 自动选组
    ro._selectedSkill = (turns === 1) ? GUARD_IDX : null;
    op._selectedSkill = null;
    await window.startCombat();
  }
  return { ro, op, turns, win: ro.currentHp > 0 && op.currentHp <= 0, lose: ro.currentHp <= 0 && op.currentHp > 0, both: ro.currentHp <= 0 && op.currentHp <= 0, timeout: ro.currentHp > 0 && op.currentHp > 0 };
}

const N = Number(process.argv[2] || 30);
for (const [nm, idx] of [['浮士德', FAUST], ['默尔索', MEUR]]) {
  const st = { 胜: 0, 负: 0, 双亡: 0, 未结束: 0, 异常: 0 };
  const sps = [], turnsArr = [];
  for (let i = 0; i < N; i++) {
    try {
      const r = await oneBattle(idx);
      if (r.win) st.胜++; else if (r.lose) st.负++; else if (r.both) st.双亡++; else st.未结束++;
      sps.push(r.ro.currentSp); turnsArr.push(r.turns);
    } catch (e) { st.异常++; if (st.异常 === 1) console.log('   异常:', e.message.slice(0, 90)); }
  }
  const avgSp = (sps.reduce((a, b) => a + b, 0) / Math.max(1, sps.length)).toFixed(1);
  const avgT = (turnsArr.reduce((a, b) => a + b, 0) / Math.max(1, turnsArr.length)).toFixed(1);
  console.log(`\n=== 罗佳(守备启动) vs ${nm}  N=${N} ===`);
  console.log(`  胜 ${st.胜} (${(st.胜 / N * 100).toFixed(0)}%) | 负 ${st.负} | 双亡 ${st.双亡} | 未结束 ${st.未结束} | 异常 ${st.异常}`);
  console.log(`  罗佳 终局SP均值 ${avgSp} | 平均回合数 ${avgT}`);
}

// 单场逐回合明细（诊断用）
console.log('\n=== 单场明细: vs 浮士德 ===');
{
  const ro = mk(db[RODYA], '罗佳'), op = mk(db[FAUST], '浮士德');
  window.allyTeam = [ro]; window.enemyTeam = [op];
  window.battleGlobals = { totalAmmoConsumed: 0 };
  for (let t = 1; t <= 8; t++) {
    if (ro.currentHp <= 0 || op.currentHp <= 0) break;
    ro._selectedSkill = (t === 1) ? GUARD_IDX : null; op._selectedSkill = null;
    await window.startCombat();
    const sts = Object.keys(ro.statuses || {}).filter(k => (ro.statuses[k].count || 0) > 0 || (ro.statuses[k].potency || 0) > 0);
    console.log(`  T${t}: 罗佳HP=${ro.currentHp} SP=${ro.currentSp} 泪锋=${window.getStatusVal(ro,'tear_blade')} 深泪=${window.getStatusVal(ro,'deep_tear')} | 浮士德HP=${op.currentHp} | 罗佳状态[${sts.join(',')}]`);
  }
}
