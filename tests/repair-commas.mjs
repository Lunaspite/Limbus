// P2-④b 修复回填缺前置逗号: 规则 = 「dims:/decay:/settle:/primary: 开头的行, 若上一行不以 , { ( 结尾 → 行首补 ,」
import fs from 'node:fs';
const p = 'js/constants.js';
const lines = fs.readFileSync(p, 'utf8').split('\n');
let fixed = 0;
for (let i = 1; i < lines.length; i++) {
  const t = lines[i].trim();
  if (!/^(dims|decay|settle|primary):/.test(t)) continue;
  const prev = lines[i - 1].trimEnd();
  if (!prev) continue;
  if (/[,{(]$/.test(prev) || prev.endsWith(',')) continue;   // 已有逗号/对象开头, 不动
  lines[i] = ',' + lines[i];
  fixed++;
}
fs.writeFileSync(p, lines.join('\n'));
console.log('补前置逗号:', fixed, '处');
