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

console.log('typeof STATUS_TYPES        :', typeof STATUS_TYPES);
console.log('STATUS_TYPES keys          :', typeof STATUS_TYPES === 'object' && STATUS_TYPES ? Object.keys(STATUS_TYPES).length : 'n/a');
console.log('typeof customStatusDatabase:', typeof window.customStatusDatabase);
console.log('customStatusDatabase length:', window.customStatusDatabase && window.customStatusDatabase.length);
const db = window.createDefaultStatusDB();
console.log('createDefaultStatusDB len  :', db.length);
console.log('  has curse_haste          :', !!db.find(s => s.id === 'curse_haste'));
console.log('  curse_haste.noExtraGain  :', (db.find(s => s.id === 'curse_haste') || {}).noExtraGain);
console.log('getStatusDef(curse_haste)  :', window.getStatusDef('curse_haste') && window.getStatusDef('curse_haste').name);
console.log('getStatusDef(burn)         :', window.getStatusDef('burn') && window.getStatusDef('burn').name);
console.log('getStatusDef(tremor)       :', window.getStatusDef('tremor') && window.getStatusDef('tremor').name);
const b = window.getStatusDef('burn');
if (b) console.log('burn dims                  :', JSON.stringify(b.dims));
const t = window.getStatusDef('tremor');
if (t) console.log('tremor dims                :', JSON.stringify(t.dims));
