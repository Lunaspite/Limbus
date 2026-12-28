// 验证减算硬币显示修正
import fs from 'node:fs';
import vm from 'node:vm';
const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement:el, addEventListener(){}, body:el(), head:el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
globalThis.alert = () => {};
vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve(); window.log = () => {};
window.loadData();

const r = window.unitDatabase.find(u => /罗佳/.test(u.name));
console.log('=== 罗佳技能：修正后的拼点面板文案 ===');
r.skills.forEach((s, i) => {
  const sg = coinSignOf(s);
  const tail = (sg === '-') ? '  (减算)' : '';
  console.log('  [' + i + '] ' + s.name);
  console.log('       基础' + s.basePower + sg + '硬币' + s.coinPower + '×' + s.coinCount + tail);
});
const minusCnt = r.skills.filter(s => coinSignOf(s) === '-').length;
console.log('\n减算技能数: ' + minusCnt + ' / ' + r.skills.length + '（预期 4：磨灭的自尊 + 绝望三技能）');
