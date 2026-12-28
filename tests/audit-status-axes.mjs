// P2-① STATUS_TYPES 四轴完整度审计
// 四轴: dims(强度/层数开关) / decay(衰减语义) / settle(结算语义) / consume(消耗语义, 可选)
// 输出: 按缺失组合分组统计 + 明细清单
import fs from 'node:fs';
const src = fs.readFileSync('js/constants.js', 'utf8');
const i = src.indexOf('let STATUS_TYPES = {');
const seg = src.slice(i, src.indexOf('\n};', i) + 3);

// 粗解析: 每个顶层 "id": { ... } 条目
const entries = [];
const re = /"([a-z_0-9]+)":\s*\{/g;
let m;
while ((m = re.exec(seg)) !== null) {
  const id = m[1];
  // 条目体 = 从 { 到配平的 }
  let depth = 1, j = m.index + m[0].length;
  while (j < seg.length && depth > 0) {
    if (seg[j] === '{') depth++;
    else if (seg[j] === '}') depth--;
    j++;
  }
  entries.push({ id, body: seg.slice(m.index, j) });
}
console.log('顶层条目总数: ' + entries.length);

const rows = entries.map(e => {
  const body = e.body;
  const name = (body.match(/name:\s*"([^"]*)"/) || [, ''])[1];
  const cat = (body.match(/category:\s*'([^']*)'/) || [, ''])[1];
  const hasDims = /dims:/.test(body);
  const hasDecay = /decay:/.test(body);
  const hasSettle = /settle:/.test(body);
  const hasConsume = /consume:/.test(body);
  const primary = (body.match(/primary:\s*'([^']*)'/) || [, ''])[1];
  const decayMode = (body.match(/decay:\s*\{[^}]*mode:\s*'([^']*)'/) || [, ''])[1];
  const settleTrig = (body.match(/settle:\s*\{[^}]*trigger:\s*'([^']*)'/) || [, ''])[1];
  const note = (body.match(/note:\s*'([^']*)'/) || [, ''])[1].slice(0, 40);
  return { id: e.id, name, cat, primary, hasDims, hasDecay, hasSettle, hasConsume, decayMode, settleTrig, note };
});

// 分类统计
const missing = rows.filter(r => !r.hasDims || !r.hasDecay || !r.hasSettle);
console.log('四轴不完整: ' + missing.length + ' / ' + rows.length);
const byCat = {};
missing.forEach(r => { const k = r.cat || '(无category)'; byCat[k] = (byCat[k] || 0) + 1; });
console.log('按 category 分布:', JSON.stringify(byCat, null, 0));

// decay mode 分布
const dm = {};
rows.forEach(r => { if (r.hasDecay) { const k = r.decayMode || '?'; dm[k] = (dm[k] || 0) + 1; } });
console.log('decay mode 分布(有decay的):', JSON.stringify(dm, null, 0));

console.log('\n--- 不完整条目明细（前 60）---');
missing.slice(0, 60).forEach(r => {
  const lack = [];
  if (!r.hasDims) lack.push('dims');
  if (!r.hasDecay) lack.push('decay');
  if (!r.hasSettle) lack.push('settle');
  console.log(`  ${r.name || r.id}`.padEnd(22) + r.id.padEnd(24) + '缺:' + lack.join(',') + (r.note ? '  note:' + r.note : ''));
});
if (missing.length > 60) console.log('  …还有 ' + (missing.length - 60) + ' 条');

console.log('\n--- 有四轴但 decay=settle 语义速览（前 40）---');
rows.filter(r => r.hasDecay && r.hasSettle).slice(0, 40).forEach(r => {
  console.log(`  ${(r.name || r.id).padEnd(14)}${r.id.padEnd(24)}decay=${r.decayMode.padEnd(16)}settle=${r.settleTrig}`);
});
