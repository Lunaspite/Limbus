import fs from 'node:fs'; import vm from 'node:vm';
const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement: el, addEventListener(){}, body: el(), head: el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve(); window.log = () => {};
window.loadData();
const rodya = window.unitDatabase[3];
const mk = (n) => { const u = JSON.parse(JSON.stringify(rodya)); u.name = n; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {}; window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0; if (window.initUnitState) window.initUnitState(u); return u; };
const foe = mk('靶'); window.allyTeam = [mk('我')]; window.enemyTeam = [foe];
const sk = (p) => rodya.skills.find(s => (s.name || '').startsWith(p));
for (const n of [10, 12, 20, 25]) {
  const u = mk('罗佳'); u.statuses = {}; u.tempModifiers = {}; u._perSkillCounters = {};
  window.addStatus(u, 'deep_tear', 0, n);
  window.processSkillEffects(sk('阿卡纳穿刺'), 'on_use', u, foe);
  console.log('深泪' + n + '层 → 消耗后剩 ' + window.getStatusVal(u, 'deep_tear') + ' , tempModifiers=' + JSON.stringify(u.tempModifiers));
}
