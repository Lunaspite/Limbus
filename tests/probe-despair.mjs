import fs from 'node:fs'; import vm from 'node:vm';
const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement: el, addEventListener(){}, body: el(), head: el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve(); window.log = (m) => console.log('   log: ' + String(m).replace(/<[^>]+>/g,''));
window.loadData();

const def = window.getStatusDef('despair');
console.log('despair.events =', JSON.stringify(def.events, null, 1));
const e = def.events.find((x) => x.trigger === 'on_clash_end');
console.log('---');
console.log('count_mode =', e.params.count_mode, ' count_formula =', e.params.count_formula);
const u = { name:'u', currentSp:-1, statuses:{}, hp:100, currentHp:100 };
console.log('calculateDynamicValue(count) =', window.calculateDynamicValue('count', e.params, u, {name:'t'}, {}));
console.log('evaluateFormula =', window.evaluateFormula(e.params.count_formula, u, {name:'t'}, {}));

console.log('=== 完整复现 ===');
const rodya = window.unitDatabase[3];
const mk = (n) => { const x = JSON.parse(JSON.stringify(rodya)); x.name = n; x.statuses = {}; x.nextTurnStatuses = {}; x.tempModifiers = {}; window.calculateStats(x); x.currentHp = x.hp; x.currentSp = 0; if (window.initUnitState) window.initUnitState(x); return x; };
const u2 = mk('测试者'); u2.statuses = {}; u2.tempModifiers = {}; u2.currentSp = -1;
window.addStatus(u2, 'despair', 0, 1);
const t2 = mk('靶'); t2.statuses = {};
console.log('  u2.statuses =', JSON.stringify(u2.statuses));
const ev = window.getStatusDef('despair').events[1];
console.log('  直接 executeAction:');
window.executeAction(ev, u2, t2, {});
console.log('    t2.statuses =', JSON.stringify(t2.statuses));
console.log('  triggerEvents(on_clash_end):');
const t3 = mk('靶2'); t3.statuses = {};
window.triggerEvents('on_clash_end', u2, t3, {});
console.log('    t3.statuses =', JSON.stringify(t3.statuses));
console.log('    u2._perTurnCounters =', JSON.stringify(u2._perTurnCounters));

console.log('=== 插桩 triggerEvents 路径 ===');
const _orig = window.executeAction;
window.executeAction = function (evt, u, t, ctx) {
  if (evt && evt.action === 'apply_status') console.log('    → executeAction apply_status  target=' + (t && t.name) + ' params=' + JSON.stringify(evt.params));
  return _orig.apply(this, arguments);
};
const t4 = mk('靶4'); t4.statuses = {};
const u3 = mk('测试者3'); u3.statuses = {}; u3.tempModifiers = {}; u3.currentSp = -1;
window.addStatus(u3, 'despair', 0, 1);
window.triggerEvents('on_clash_end', u3, t4, {});
console.log('    t4.statuses =', JSON.stringify(t4.statuses));
