/**
 * ③ 状态覆盖度差异：把 Wiki《通用增益/减益状态效果》(pageid 56103 / 56104) 的条目
 * 与引擎现有状态表（STATUS_TYPES + createDefaultStatusDB）做比对，输出缺失清单。
 * 运行: node tests\diff-status.mjs
 */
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

const wiki = JSON.parse(fs.readFileSync('tests/wiki-status-index.json', 'utf8'));

// 引擎侧：id → 名称（含 description 用于语义匹配）
const engine = new Map();
for (const id of Object.keys(STATUS_TYPES)) engine.set(id, STATUS_TYPES[id]);
for (const s of window.createDefaultStatusDB()) if (!engine.has(s.id)) engine.set(s.id, s);

// 名称归一化：去掉括号补充说明、空白
const norm = (s) => String(s || '').replace(/[（(].*?[)）]/g, '').replace(/\s+/g, '').trim();

// Wiki 上「强壮」「虚弱」是独立页面, 引擎统一记作「威力提升(强壮)」「威力降低(虚弱)」。
// 去掉括号后是「威力提升」「威力降低」, 故显式登记别名, 避免误报缺失。
const ALIAS = {
  '强壮': 'power_up',      // 威力提升(强壮)
  '虚弱': 'power_down',    // 威力降低(虚弱)
};

const engineNames = new Map();   // 归一化名 → id
const engineIds = new Set(engine.keys());
for (const [id, def] of engine) {
  const n = norm(def.name);
  if (n && !engineNames.has(n)) engineNames.set(n, id);
  engineNames.set(id, id);       // 也允许直接按 id 命中
}

const report = (label, list) => {
  const missing = [];
  for (const w of list) {
    const n = norm(w);
    if (ALIAS[w] && engineIds.has(ALIAS[w])) continue;
    if (engineNames.has(n)) continue;
    // 宽松匹配：引擎名包含 wiki 名，或反之
    let hit = null;
    for (const [en, id] of engineNames) { if (en.includes(n) || n.includes(en)) { hit = id; break; } }
    if (!hit) missing.push(w);
  }
  console.log(`\n=== ${label}：${list.length} 项，缺失 ${missing.length} 项 ===`);
  missing.forEach((m) => console.log('  ✗ ' + m));
  return missing;
};

const missBuff = report('通用增益', wiki.buff);
const missDebuff = report('通用减益', wiki.debuff);

console.log(`\n引擎状态总数: ${engine.size}`);
console.log(`Wiki 通用增益+减益唯一项: ${new Set(wiki.buff.concat(wiki.debuff)).size}`);
console.log(`合计缺失: ${new Set(missBuff.concat(missDebuff)).size}`);
