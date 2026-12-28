// P2-② 引擎状态 ↔ Data_Buff 全表匹配 + desc 语义分类
import fs from 'node:fs';

const TABX = JSON.parse(fs.readFileSync('wiki-cache/Data-Buff.tabx.full.json', 'utf8'));
const schema = TABX.schema.fields.map(f => f.name);
const IDX = Object.fromEntries(schema.map((n, i) => [n, i]));
const ROWS = TABX.data;
console.log('库表行数:', ROWS.length, '| 字段:', schema.join(','));

// 引擎状态清单（名↔id）
const cs = fs.readFileSync('js/constants.js', 'utf8');
const seg = cs.slice(cs.indexOf('let STATUS_TYPES = {'), cs.indexOf('\n};', cs.indexOf('let STATUS_TYPES = {')) + 3);
const entries = [];
const re = /"([a-z_0-9]+)":\s*\{/g;
let m;
while ((m = re.exec(seg)) !== null) {
  let depth = 1, j = m.index + m[0].length;
  while (j < seg.length && depth > 0) { if (seg[j] === '{') depth++; else if (seg[j] === '}') depth--; j++; }
  const body = seg.slice(m.index, j);
  const name = (body.match(/name:\s*"([^"]*)"/) || [, ''])[1];
  const cat = (body.match(/category:\s*'([^']*)'/) || [, ''])[1];
  entries.push({ id: m[1], name, cat });
}
console.log('引擎状态数:', entries.length);

// desc 语义分类器
function classify(desc, anno) {
  const d = desc || '';
  const has1 = d.includes('{1}');
  const has0 = d.includes('{0}');
  if (has1 && d.includes('持续{1}回合')) return { cls: 'duration_turns', decay: 'count_per_turn', why: '「持续{1}回合」' };
  if (d.includes('本回合内') && !has1) return { cls: 'this_turn', decay: 'clear_turn_end', why: '「本回合内」+仅{0}' };
  if (d.includes('在{1}回合内')) return { cls: 'window_turns', decay: 'count_per_turn', why: '「在{1}回合内」' };
  if (d.includes('下{1}次')) {
    if (/被攻击|攻击命中|掷出硬币|拽出硬币/.test(d)) return { cls: 'per_instance', decay: 'none', why: '「下{1}次」按次消耗' };
    return { cls: 'per_instance', decay: 'none', why: '「下{1}次」' };
  }
  if (has1 && d.includes('回合')) return { cls: 'likely_duration', decay: 'count_per_turn', why: '含{1}+回合(泛)' };
  if (!has0 && !has1) return { cls: 'no_number', decay: 'none', why: '无数字占位' };
  return { cls: 'unclassified', decay: 'none', why: '未归类' };
}

const out = [];
let matched = 0, unmatched = [];
for (const e of entries) {
  if (!e.name) { unmatched.push(e.id + '(无名)'); continue; }
  const row = ROWS.find(r => r[IDX.show] === e.name || r[IDX.name] === e.name);
  if (!row) { unmatched.push(e.name); continue; }
  matched++;
  const desc = row[IDX.desc] || '';
  const anno = row[IDX.annotation] || '';
  const c = classify(desc, anno);
  out.push({ id: e.id, name: e.name, cat: e.cat, desc, anno: anno.replace(/<br\s*\/?>/g, ' | '), ...c, buffid: row[IDX.buffid] });
}
console.log('匹配成功:', matched, '| 未匹配:', unmatched.length);
console.log('未匹配清单:', unmatched.slice(0, 30).join('、') + (unmatched.length > 30 ? ' …' : ''));

// 分类分布
const dist = {};
out.forEach(o => { dist[o.cls] = (dist[o.cls] || 0) + 1; });
console.log('desc 语义分布:', JSON.stringify(dist, null, 0));

fs.writeFileSync('wiki-cache/status-axes-plan.json', JSON.stringify(out, null, 1));
console.log('→ wiki-cache/status-axes-plan.json 已写出');

console.log('\n--- 分类样例 ---');
for (const cls of Object.keys(dist)) {
  const sample = out.find(o => o.cls === cls);
  console.log(`[${cls}] (${dist[cls]}) ${sample.name}: ${sample.desc.slice(0, 60)}`);
}
