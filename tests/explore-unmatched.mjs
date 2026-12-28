// P2-③ 未匹配项的库表候选 + 未归类完整原文
import fs from 'node:fs';
const TABX = JSON.parse(fs.readFileSync('wiki-cache/Data-Buff.tabx.full.json', 'utf8'));
const schema = TABX.schema.fields.map(f => f.name);
const IDX = Object.fromEntries(schema.map((n, i) => [n, i]));
const ROWS = TABX.data;

const UNMATCHED = ['威力提升(强壮)', '硬币威力提升', '忍耐(守备威力提升)', '速度下限提升', '速度上限提升', '攻击欲望提升', '威力降低(虚弱)', '硬币威力降低', '基础威力降低', '破绽(守备威力降低)', '攻击欲望降低', '震颤转化', '士气提升'];

console.log('=== 未匹配项的库表候选（名字互相包含）===');
for (const nm of UNMATCHED) {
  const cands = ROWS.filter(r => {
    const n = r[IDX.name] || '';
    return nm.includes(n) || n.includes(nm.split('(')[0]);
  }).slice(0, 4);
  console.log(`\n[引擎] ${nm}`);
  cands.forEach(r => console.log(`   候选: ${r[IDX.name]} | ${String(r[IDX.desc] || '').slice(0, 70)}`));
  if (!cands.length) console.log('   (无候选)');
}

console.log('\n=== 未归类行完整 desc ===');
const P = JSON.parse(fs.readFileSync('wiki-cache/status-axes-plan.json', 'utf8'));
P.filter(o => o.cls === 'unclassified').forEach(o => {
  console.log(`\n[${o.name}] 完整desc: ${o.desc}`);
});
console.log('\n=== 充能/关键资源完整 desc ===');
['充能', '弹药', '血宴', '硬血', '拼点威力提升', '暴击伤害强化'].forEach(nm => {
  const row = ROWS.find(r => r[IDX.name] === nm);
  if (row) console.log(`\n[${nm}] ${String(row[IDX.desc]).replace(/<br\s*\/?>/g, ' ⏎ ').slice(0, 240)}`);
});
