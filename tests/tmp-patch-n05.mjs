// 一次性补丁: verify-meursault 加 §⑩ —— N05 (超绝猛虎杀击乱斩 弹药不双扣) 的断言。
// 依据: wiki-cache/53414-meursault.md
//   「{{硬币|3}}消耗1发猛虎标弹」「{{硬币|4}}…」「{{硬币|5}}…」→ 技能级无消耗, 合计 3 发。
import fs from 'node:fs';
const p = 'tests/verify-meursault.mjs';
let s = fs.readFileSync(p, 'utf8');
const block = [
  '',
  "console.log('\\n=== ⑫ 弹药总需求 = 硬币级之和, 技能级不双扣 (N05, Wiki pageid 53414) ===');",
  '{',
  "  ['快刀乱麻', 3], ['超绝猛虎杀击乱斩', 3].forEach",
  "  ;",
  "  [['快刀乱麻', 3], ['超绝猛虎杀击乱斩', 3]].forEach(([nm, want]) => {",
  '    const sk2 = (P.skills || []).find((x) => (x.name || \'\').startsWith(nm));',
  '    const skillCost = Number(sk2.ammoCost) || 0;',
  '    let coinCost = 0;',
  '    (sk2.coins || []).forEach((c) => { coinCost += Number(c.ammoCost) || 0; });',
  '    check(`「${nm}」技能级 ammoCost=0 且 硬币级合计=${want} 发`,',
  '          skillCost === 0 && coinCost === want,',
  '          `技能级=${skillCost} 硬币级=${coinCost} 合计=${skillCost + coinCost}`);',
  '  });',
  '}',
  ''
].join('\n');
const TAIL = "console.log(`\\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);\nprocess.exitCode = results.every(Boolean) ? 0 : 1;";
if (!s.includes(TAIL)) { console.error('TAIL MISS'); process.exit(1); }
s = s.replace(TAIL, block + '\n' + TAIL);
fs.writeFileSync(p, s);
console.log('appended verify-meursault §⑫');
