// 引擎 STATUS_TYPES 全量 dump ↔ 库表双向匹配
// 用法: node tests/dump-engine-status.mjs
import fs from 'fs';
import vm from 'vm';

const el = () => ({ style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [], scrollTop: 0, scrollHeight: 0, children: [], focus() {}, getContext: () => null });
globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, addEventListener() {}, body: el(), head: el() };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
for (const k of ['renderAll', 'updateBattleUI', 'renderBattle', 'playMusic']) window[k] = () => {};
window.icon = () => '';

vm.runInThisContext(['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js', 'js/battle_system.js'].map(f => fs.readFileSync(f, 'utf8')).join('\n;\n'));
window.loadData();

// 1) 引擎全部状态（含 loadData 合并）
const T = STATUS_TYPES;
const eng = Object.entries(T).map(([id, d]) => ({
  id, name: d.name, category: d.category,
  decay: d.decay?.mode, primary: d.primary,
  desc: d.desc || d.descText || ''
}));

// 2) 库表行
const rows = JSON.parse(fs.readFileSync('wiki-cache/Data-Buff.tabx.full.json', 'utf8')).data;
const norm = s => (s || '').replace(/（我方）|\s|Ⅰ|Ⅱ/g, '');
const tblByName = new Map();
rows.forEach(r => { const n = (r[0] || '').trim(); if (n && !tblByName.has(norm(n))) tblByName.set(norm(n), r); });

let matched = 0;
const unmatched = [];
console.log('===== 引擎状态 ↔ 库表 匹配结果 =====');
eng.forEach(s => {
  const hit = tblByName.get(norm(s.name));
  if (hit) { matched++; }
  else unmatched.push(s);
});
console.log(`引擎状态总数 ${eng.length} · 名称直配 ${matched} · 未直配 ${unmatched.length}\n`);

console.log('===== 未直配清单（id | name | decay | desc截取） =====');
unmatched.forEach(s => {
  console.log(`  ${s.id} | ${s.name} | decay=${s.decay} | ${(s.desc || '(无desc)').slice(0, 60)}`);
});

console.log('\n===== 震颤族引擎定义 =====');
eng.filter(s => /震颤/.test(s.name)).forEach(s => {
  console.log(`  ${s.id} | ${s.name} | decay=${s.decay} | settle=${(T[s.id].settle||{}).trigger} | primary=${s.primary}`);
});

console.log('\n===== 抗性弱化 / 体力上限 / 9名候选 的引擎定义 =====');
eng.filter(s => /抗性|体力上限|硬币威力|拼点威力|速度下限|速度上限|攻击欲望|转化|士气|基础威力/.test(s.name)).forEach(s => {
  const d = T[s.id];
  console.log(`  ${s.id} | ${s.name} | decay=${s.decay} | primary=${s.primary} | maxCount=${d.maxCount} maxPotency=${d.maxPotency}`);
  if (s.desc) console.log(`      desc: ${s.desc.slice(0, 80)}`);
});
