// 列出所有状态的四轴配置（衰减/结算/主数值）
import fs from 'node:fs';
const s = fs.readFileSync('js/constants.js', 'utf8');
const i = s.indexOf('const STATUS_TYPES');
const seg = s.slice(i, s.indexOf('\n};', i));
const re = /"([a-z_0-9]+)":\s*\{([\s\S]*?)\n\s*\}/g;
let m;
const rows = [];
while ((m = re.exec(seg)) !== null) {
  const id = m[1], body = m[2];
  const dec = (body.match(/decay:\s*\{[^}]*\}/) || [''])[0].replace(/\s+/g, ' ');
  const set = (body.match(/settle:\s*\{[^}]*\}/) || [''])[0].replace(/\s+/g, ' ');
  const name = (body.match(/name:\s*"([^"]*)"/) || [, id])[1];
  if (dec) rows.push({ id, name, dec, set });
}
console.log('带衰减配置的状态: ' + rows.length);
for (const r of rows) {
  const mode = (r.dec.match(/mode:\s*'([^']*)'/) || [, '?'])[1];
  const amt = (r.dec.match(/amount:\s*(\d+)/) || [, '-'])[1];
  const trig = (r.set.match(/trigger:\s*'([^']*)'/) || [, '-'])[1];
  console.log('  ' + r.name.padEnd(10) + r.id.padEnd(20) + 'mode=' + mode.padEnd(16) + 'amount=' + amt.padEnd(3) + 'settle=' + trig);
}
