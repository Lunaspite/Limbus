/** 导出引擎当前状态表（id / 名称 / 分类 / 来源），供与 Wiki 差异比对。 */
import fs from 'node:fs';
import vm from 'node:vm';
const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'',
  classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){},
  setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null,
  querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[],
  createElement: el, addEventListener(){}, body: el(), head: el() };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent:'node' }, configurable:true });
globalThis.alert = () => {};
vm.runInThisContext(fs.readFileSync('js/constants.js','utf8') + '\n;\n' + fs.readFileSync('js/core_logic.js','utf8'));
window.loadData();

const legacy = Object.keys(STATUS_TYPES).map(id => ({ id, name: STATUS_TYPES[id].name, cat: STATUS_TYPES[id].category, src: STATUS_TYPES[id].isCustom ? 'custom' : 'legacy' }));
const custom = window.createDefaultStatusDB().map(s => ({ id: s.id, name: s.name, cat: s.category, src: 'defaultDB' }));
console.log('STATUS_TYPES 总数:', legacy.length, ' (其中 custom 合并进来的:', legacy.filter(x=>x.src==='custom').length, ')');
console.log('createDefaultStatusDB():', custom.length);
console.log('\n--- 全部条目 (id | 名称 | 分类 | 来源) ---');
const seen = new Set();
for (const x of legacy.concat(custom)) { if (seen.has(x.id)) continue; seen.add(x.id); console.log(`${x.id} | ${x.name} | ${x.cat} | ${x.src}`); }
console.log('\n合计唯一 id:', seen.size);
