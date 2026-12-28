/**
 * 审计探针: 量化「绕过 loadData()」的代价。
 *
 * 背景: tests/HANDOFF.md 三次记录同一个坑 ——
 *   用 `createDefaultDB().concat(EXTRA_DEFAULT_UNITS)` 自己拼单位库, 会**跳过**
 *   loadData() 里的 applyExtraUnitWikiFixes() + refreshStatusTypes() + migrateStatusAxes()
 *   + calculateStats(), 于是所有 Wiki 校正都丢了, 测试却在"绿的"。
 *   本探针把两份库逐字段 diff, 用数字说明漏了什么。
 *
 * 只读: 不修改任何项目文件。运行: node tests\_audit-db-divergence.mjs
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
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
globalThis.alert = () => {};
globalThis.sleep = () => Promise.resolve();

vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'));

// ── 正确路径: loadData() ─────────────────────────────────────────────
window.log = () => {};
window.loadData();
const FIXED = JSON.parse(JSON.stringify(window.unitDatabase));

// ── 错误路径: 手拼 (3 个 verifier 仍在用) ─────────────────────────────
const UNFIXED = JSON.parse(JSON.stringify(
  window.createDefaultDB().concat(window.EXTRA_DEFAULT_UNITS || [])));

console.log(`库大小: loadData()=${FIXED.length}  手拼=${UNFIXED.length}`);
console.log(`状态库: loadData()=${(window.customStatusDatabase||[]).length}  手拼=(不填充)\n`);

// ── 逐单位比较(忽略运行期字段) ────────────────────────────────────────
const IGNORE = new Set(['hp','currentHp','maxHp','currentSp','sp','speed','currentSpeed',
  'currentThresholds','staggerLevel','isStaggered','shield','tempModifiers','statuses',
  'nextTurnStatuses','_perSkillCounters','_perTurnCounters','flags','traits','thresholdShift']);

function diff(a, b, path, out) {
  if (a === b) return;
  const ta = a === null ? 'null' : typeof a, tb = b === null ? 'null' : typeof b;
  if (ta !== tb || ta !== 'object') {
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push(`${path}: 手拼=${JSON.stringify(b)}  loadData=${JSON.stringify(a)}`);
    return;
  }
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  keys.forEach((k) => {
    if (IGNORE.has(k)) return;
    diff(a ? a[k] : undefined, b ? b[k] : undefined, path ? `${path}.${k}` : k, out);
  });
}

let total = 0;
const rows = [];
const skillOnly = {}, passiveOnly = {};
const byName = (list, n) => list.find((u) => u.name === n);
FIXED.forEach((fu) => {
  const uu = byName(UNFIXED, fu.name);
  if (!uu) { rows.push([fu.name, '**手拼库里没有这个单位**']); total += 1; return; }
  const out = [];
  diff(fu, uu, '', out);
  // 只保留有意义的路径(技能/被动/数值), 过滤纯运行期噪声
  const meaningful = out.filter((l) => /skills|passives|offenseOffset|defenseOffset|attackWeight|basePower|coinPower|coinCount/.test(l));
  skillOnly[fu.name] = out.filter((l) => /^skills\./.test(l)).length;
  passiveOnly[fu.name] = out.filter((l) => /^passives\./.test(l)).length;
  if (meaningful.length) { rows.push([fu.name, `${meaningful.length} 处差异`]); total += meaningful.length; }
  else rows.push([fu.name, '无差异']);
});

console.log('\n=== 差异落在「技能」还是「被动」 ===');
FIXED.forEach((fu) => {
  console.log(`  ${fu.name.padEnd(30)} 技能=${skillOnly[fu.name] || 0}  被动=${passiveOnly[fu.name] || 0}`);
});

console.log('=== 逐单位差异 (忽略 hp/sp/speed/statuses 等运行期字段) ===');
rows.forEach(([n, s]) => console.log(`  ${n.padEnd(30)} ${s}`));
console.log(`\n合计有意义差异: ${total} 处`);

// ── 明细: 前 40 条 ────────────────────────────────────────────────────
console.log('\n=== 差异明细 (最多 40 条) ===');
let shown = 0;
for (const fu of FIXED) {
  const uu = byName(UNFIXED, fu.name);
  if (!uu) continue;
  const out = [];
  diff(fu, uu, '', out);
  const meaningful = out.filter((l) => /skills|passives|offenseOffset|defenseOffset|attackWeight|basePower|coinPower|coinCount/.test(l));
  if (!meaningful.length) continue;
  console.log(`\n[${fu.name}]`);
  meaningful.slice(0, 12).forEach((l) => { console.log('   ' + l.slice(0, 200)); shown++; });
  if (shown > 40) { console.log('\n...(截断)'); break; }
}

console.log(`\n结论: 手拼库与 loadData() 库相差 ${total} 处。`);
process.exitCode = 0;
