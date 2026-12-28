import fs from 'node:fs'; import vm from 'node:vm';
const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement: el, addEventListener(){}, body: el(), head: el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve(); window.log = () => {};
window.loadData();
let n = 0;
window.unitDatabase.forEach((u, i) => (u.skills || []).forEach((s) => {
  if (Number(s.attackWeight) > 1) { console.log('  预设' + i + ' ' + u.name + ' → ' + s.name + ' 容量=' + s.attackWeight); n++; }
}));
console.log('  合计 attackWeight>1 的技能数: ' + n);
const vals = new Set();
window.unitDatabase.forEach((u) => (u.skills || []).forEach((s) => vals.add(String(s.attackWeight))));
console.log('  所有取值: ' + [...vals].join(', '));
