// 一次性补丁: verify-faust 加 §⑫ —— N04 (counter 修正值参与攻击等级差补点) 的断言。
// 依据: wiki-cache/技能与拼点-counter修正值.md
//   「反击和强化反击类型守备技能的最终点数则使用双方攻击等级差值进行修正补点」
import fs from 'node:fs';
const p = 'tests/verify-faust.mjs';
let s = fs.readFileSync(p, 'utf8');

const block = [
  '',
  "console.log('\\n=== ⑫ counter 技能的「修正值」参与**攻击等级差**补点 (N04, Wiki《技能与拼点》) ===');",
  '{',
  '  // ★ 原文(逐字, wiki-cache/技能与拼点-counter修正值.md):',
  '  //   「反击和强化反击类型守备技能的最终点数则使用双方攻击等级差值进行修正补点」',
  '  //   → counter 作为**防御方**拼点时, 它的修正值(offenseOffset)必须计入等级差;',
  '  //     N04 修正前走 skillDefense(防御等级+defenseOffset) → 修正值被丢掉。',
  '  const SAVED_RANDOM = Math.random; Math.random = () => 0.1;',
  "  const atk = mk('浮士德N04'); atk.offenseLevel = 60;",
  "  const ko = sk('遵命');                       // counter, 修+2",
  "  check('遵命是 counter 且修正值在 offenseOffset',",
  "        ko.type === 'counter' && Number(ko.offenseOffset || 0) === 2,",
  "        'type=' + ko.type + ' 修=' + ko.offenseOffset);",
  '  const rollAsDefender = (foeOffense, withOffset) => {',
  "    const foeX = mk('靶N04'); foeX.offenseLevel = foeOffense;",
  '    foeX._currentSkill = foeX.skills[0];',
  '    const skSnapshot = JSON.parse(JSON.stringify(ko));',
  '    if (!withOffset) skSnapshot.offenseOffset = 0;',
  '    return window.rollSkill(skSnapshot, atk, foeX, skSnapshot.coins, true);',
  '  };',
  '  // 对手攻击等级 59: 计入 +2 → 差值 3 → 补点 1; 不计入 → 差值 1 → 补点 0',
  '  const withOff = rollAsDefender(59, true);',
  '  const withoutOff = rollAsDefender(59, false);',
  "  check('counter 拼点(防御方)计入修正值: 差值正好多 1 点补点', withOff - withoutOff === 1,",
  "        '计入=' + withOff + ' 不计入=' + withoutOff);",
  '  Math.random = SAVED_RANDOM;',
  '}',
  ''
].join('\n');

const TAIL = "console.log(`\\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);\nprocess.exitCode = results.every(Boolean) ? 0 : 1;";
if (!s.includes(TAIL)) { console.error('TAIL MISS'); process.exit(1); }
s = s.replace(TAIL, block + '\n' + TAIL);
fs.writeFileSync(p, s);
console.log('appended verify-faust §⑫');
