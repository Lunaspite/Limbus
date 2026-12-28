// 修减算硬币的显示：拼点面板/技能下拉把「减算」显示成了「+」
// 依据 Wiki《罗佳 泪锋之剑》绝望技能原文：基础值10 / **变动值-4** —— 减算硬币应显示负号
import fs from 'node:fs';
let n = 0;

// ===== ① battle_system.js: 加 减算判定助手 + 两处文案 =====
{
  const p = 'js/battle_system.js';
  let s = fs.readFileSync(p, 'utf8');

  const anchor = `    if (as) as.textContent = \`\${s1.name} · 基础\${s1.basePower}+硬币\${s1.coinPower}×\${s1.coinCount} · \${aLvlTxt}\`;
    if (ds) ds.textContent = \`\${s2.coinCount}×硬币\${s2.coinPower}+基础\${s2.basePower} · \${dLvlTxt} · \${s2.name}\`;`;
  if (!s.includes(anchor)) { console.error('MISS clash text'); process.exit(1); }
  const fixed = `    // ★★★ 修正(2026-09-15): 减算硬币原先一律显示 "+" —— 与 Wiki「变动值-4」不符, 玩家会误以为写成了加算 ★★★
    //   coinSignOf: 技能硬币是否为减算 (取首枚硬币的 coinType, 缺省为加算)
    const s1sign = coinSignOf(s1), s2sign = coinSignOf(s2);
    if (as) as.textContent = \`\${s1.name} · 基础\${s1.basePower}\${s1sign}硬币\${s1.coinPower}×\${s1.coinCount}\${s1sign === '-' ? ' (减算)' : ''} · \${aLvlTxt}\`;
    if (ds) ds.textContent = \`\${s2.coinCount}×硬币\${s2.coinPower}\${s2sign}基础\${s2.basePower}\${s2sign === '-' ? ' (减算)' : ''} · \${dLvlTxt} · \${s2.name}\`;`;
  s = s.replace(anchor, fixed);
  n++;

  // 插入 coinSignOf 助手 (放在 panel 函数之前, 找 rollSkill 定义前)
  const helperAnchor = `function rollSkill(skill, unit, target, coins, isDef, startCoinIdx = 0) {`;
  if (!s.includes(helperAnchor)) { console.error('MISS rollSkill anchor'); process.exit(1); }
  if (!s.includes('function coinSignOf(')) {
    s = s.replace(helperAnchor,
`// ★ 技能硬币的加算/减算符号 (Wiki: 变动值 +N / -N); 任一枚为 minus 即视为减算技能
function coinSignOf(skill) {
    if (!skill || !skill.coins || !skill.coins.length) return '+';
    return skill.coins.some(c => c && c.coinType === 'minus') ? '-' : '+';
}

` + helperAnchor);
    n++;
  }
  fs.writeFileSync(p, s);
  console.log('battle_system.js ✓');
}

// ===== ② editor_system.js: 技能下拉也标出减算 =====
{
  const p = 'js/editor_system.js';
  let s = fs.readFileSync(p, 'utf8');
  const oldOpt = "${s.name} (${s.basePower}+${s.coinPower}x${s.coinCount})${egoMark}${wMark}</option>";
  if (!s.includes(oldOpt)) { console.error('MISS editor skillOpts'); process.exit(1); }
  s = s.replace(oldOpt,
    "${s.name} (基础${s.basePower}${(s.coins||[]).some(c=>c&&c.coinType==='minus')?'-':'+'}硬币${s.coinPower}×${s.coinCount})${egoMark}${wMark}</option>");
  fs.writeFileSync(p, s);
  console.log('editor_system.js ✓');
  n++;
}

console.log('共 ' + n + ' 处');
