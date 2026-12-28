import fs from 'node:fs'; import vm from 'node:vm';
const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement: el, addEventListener(){}, body: el(), head: el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve(); window.log = () => {};
window.loadData();

const which = process.argv[2] === undefined ? 3 : Number(process.argv[2]);
const u = window.unitDatabase[which];
console.log('### 预设 ' + which + ': ' + u.name);
const fmt = (e) => {
  const c = JSON.stringify(e.condition || {});
  const p = JSON.stringify(e.params || {});
  return '      [' + e.trigger + '] ' + e.action + ' ' + p + '  若 ' + c;
};
u.skills.forEach((s) => {
  console.log('  技能 ' + s.name + ' type=' + s.type + (s.subtype ? '/' + s.subtype : '')
    + ' 威力' + s.basePower + ' 硬币' + s.coinPower + '×' + s.coinCount + ' 修' + (s.offset || s.offenseOffset || 0)
    + (s.ammoType ? ' 弹药=' + s.ammoType + ' 消耗' + (s.ammoCost || 0) : '')
    + ' 容量=' + (s.attackWeight === undefined ? '(未设)' : s.attackWeight)
    + (s._spMode ? ' [模式:' + s._spMode + '/' + s._spModeGroup + ']' : ''));
  (s.effects || []).forEach((e) => console.log(fmt(e)));
  (s.coins || []).forEach((c, i) => {
    console.log('      币' + (i + 1) + ' type=' + (c.coinType || 'plus') + ' 威力' + c.coinPower
      + (c.isIndestructible ? ' 不可摧毁' : '') + (c.ammoCost ? ' 耗弹' + c.ammoCost : ''));
    (c.effects || []).forEach((e) => console.log(fmt(e)));
  });
});
console.log('  被动:');
(u.passives || []).forEach((p) => {
  console.log('    「' + p.name + '」');
  (p.effects || []).forEach((e) => console.log(fmt(e)));
});
