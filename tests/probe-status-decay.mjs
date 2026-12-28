// 探针: 观测烧伤/震颤逐回合的层数与伤害
import fs from 'node:fs';
import vm from 'node:vm';
const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement:el, addEventListener(){}, body:el(), head:el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
vm.runInThisContext(['js/icons.js','js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve();
const LOGS = [];
window.log = (m, t) => { if (m) LOGS.push(String(m)); };

window.loadData();
const db = window.unitDatabase;
const mk = (tpl, name) => {
  const u = JSON.parse(JSON.stringify(tpl));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {}; u.flags = {};
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};

const A = mk(db[0], '甲'), B = mk(db[1], '乙');
window.allyTeam = [A]; window.enemyTeam = [B];
window.battleGlobals = window.battleGlobals || {};

// 手动施加 烧伤5强度/3层 + 震颤3强度/5层
window.addStatus(A, 'burn', 5, 3);
window.addStatus(A, 'tremor', 3, 5);
const show = (tag) => {
  const b = A.statuses.burn, t = A.statuses.tremor;
  console.log(`${tag}: HP=${A.currentHp} | 烧伤 强度=${b?b.potency:0} 层=${b?b.count:0} | 震颤 强度=${t?t.potency:0} 层=${t?t.count:0}`);
};

console.log('=== 初始 ===');
show('T0');

for (let turn = 1; turn <= 3; turn++) {
  LOGS.length = 0;
  A._selectedSkill = 0; B._selectedSkill = 0;
  await window.startCombat();
  const burnLogs = LOGS.filter(l => /烧伤|震颤/.test(l));
  console.log(`\n--- 回合 ${turn} ---`);
  show('  结果');
  console.log('  全部日志:'); LOGS.forEach(l=>console.log('    '+l));
}
