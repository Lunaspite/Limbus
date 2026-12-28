// 一次性补丁: 给 奥提斯 1111201 / 浮士德 1021202 各加一个 R17 式端到端 A/B。
// 依据(逐字原文, 见 wiki-cache/44770-liangxiu.md 末尾):
//   1111201 奥提斯「若自身带有脚力【卯】且目标带有咒杀【迅捷】，则自身每带有1层[脚力【卯】]，使自身造成的伤害+5%(最多+15%)」
//   1021202 浮士德「若自身的速度值高于目标，则每高于目标1点，使自身造成的伤害+2%(最多+10%)」
import fs from 'node:fs';

const OUTIS = `
console.log('\\n=== ⑧ 持有型增伤被动端到端 A/B (R17 回归, Wiki 1111201) ===');
{
  // ★ 期望值来源: Wiki「自身每带有1层[脚力【卯】]，使自身造成的伤害+5%(最多+15%)」
  //   3 层脚力 = +15% ⇒ 增伤 delta 必须落在 base×15% 的取整区间 [11,16]。
  //   R17: 原挂 on_hit → 实战从未生效 (delta=0); 只直接 executeAction 是自证, 必须真实战斗 A/B。
  const P = window.unitDatabase.find((u) => /^奥提斯/.test(u.name || ''));
  const pas = (P.passives || []).find((p) => /黑兽化/.test(p.name || ''));
  check('「黑兽化[卯]」挂在 on_before_hit (伤害时点)',
        !!pas && (pas.effects || []).length === 1 && pas.effects[0].trigger === 'on_before_hit',
        pas ? pas.effects[0].trigger : '(无)');

  const SAVED_RANDOM = Math.random;
  Math.random = () => 0.1;
  const LOGS2 = [];
  const realLog = window.log;
  window.log = (m) => LOGS2.push(String(m).replace(/<[^>]+>/g, ''));
  const runBattle = async (withCond) => {
    const atk = mk('奥提斯E2E'); const foe2 = mk('靶E2E');
    const one = { name: '单硬币测试技', type: 'attack', dmgType: 'slash', affinity: 'wrath',
                  basePower: 40, coinPower: 40, coinCount: 1, attackWeight: 1, effects: [],
                  coins: [{ coinType: 'plus', coinPower: 40, effects: [] }] };
    atk.skills.push(one); atk._selectedSkill = atk.skills.length - 1;
    const weak = { name: '弱攻', type: 'attack', dmgType: 'slash', affinity: 'wrath',
                   basePower: 1, coinPower: 0, coinCount: 1, attackWeight: 1, effects: [],
                   coins: [{ coinType: 'plus', coinPower: 0, effects: [] }] };
    foe2.skills.push(weak); foe2._selectedSkill = foe2.skills.length - 1;
    foe2.resistances = { slash: 1.0, pierce: 1.0, blunt: 1.0 };
    atk.statuses = {}; foe2.statuses = {};
    if (withCond) {
      window.addStatus(atk, 'foot_power_u', 3, 3);   // 自身 3 层[脚力【卯】]
      window.addStatus(foe2, 'curse_haste', 0, 3);   // 目标带[咒杀【迅捷】]
    }
    window.allyTeam = [atk]; window.enemyTeam = [foe2];
    window.battleGlobals = { totalAmmoConsumed: 0 };
    LOGS2.length = 0;
    await window.startCombat();
    return Number((LOGS2.find((l) => /伤害 \\(拼点增伤/.test(l)) || '').match(/正面 (\\d+) 伤害/)?.[1] || 0);
  };
  (async () => {
    const base = await runBattle(false);
    const withC = await runBattle(true);
    window.log = realLog; Math.random = SAVED_RANDOM;
    check('无条件 基线伤害 = ' + base, base > 0, String(base));
    const delta = withC - base;
    check(\`3层脚力+咒杀 → 增伤 delta = \${delta} (期望落在 +11 ~ +16, 即 base×15% 的取整区间)\`,
          delta >= 11 && delta <= 16, \`实际 \${withC} - \${base} = \${delta}\`);
    finish();
  })();
  function finish() {
    console.log(\`\\n\${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (\${results.filter(Boolean).length}/\${results.length})\`);
    process.exitCode = results.every(Boolean) ? 0 : 1;
  }
}
`;

const FAUST = `
console.log('\\n=== ⑪ 持有型增伤被动端到端 A/B (R17 回归, Wiki 1021202) ===');
{
  // ★ 期望值来源: Wiki「若自身的速度值高于目标，则每高于目标1点，使自身造成的伤害+2%(最多+10%)」
  //   速度差 8 → 8×2%=16% → 封顶 +10% ⇒ 增伤 delta 必须落在 base×10% 的取整区间 [7,12]。
  //   R17: 原挂 turn_start 且 processTurnStart 的 target 为 null → speed_diff 恒 0 → 实战从未生效。
  const P = window.unitDatabase.find((u) => /^浮士德/.test(u.name || ''));
  const pas = (P.passives || []).find((p) => /黑兽化/.test(p.name || ''));
  check('「黑兽化【卯】/卯魁首」的速度加伤挂在 on_before_hit (伤害时点, 需真实 target)',
        !!pas && pas.effects.some((e) => e.action === 'mod_damage_mult' && e.trigger === 'on_before_hit'),
        pas ? pas.effects.map((e) => e.trigger + ':' + e.action).join(',') : '(无)');

  const SAVED_RANDOM = Math.random;
  Math.random = () => 0.1;
  const LOGS2 = [];
  const realLog = window.log;
  window.log = (m) => LOGS2.push(String(m).replace(/<[^>]+>/g, ''));
  const runBattle = async (withSpeed) => {
    const atk = mk('浮士德E2E'); const foe2 = mk('靶E2E');
    const one = { name: '单硬币测试技', type: 'attack', dmgType: 'slash', affinity: 'wrath',
                  basePower: 40, coinPower: 40, coinCount: 1, attackWeight: 1, effects: [],
                  coins: [{ coinType: 'plus', coinPower: 40, effects: [] }] };
    atk.skills.push(one); atk._selectedSkill = atk.skills.length - 1;
    const weak = { name: '弱攻', type: 'attack', dmgType: 'slash', affinity: 'wrath',
                   basePower: 1, coinPower: 0, coinCount: 1, attackWeight: 1, effects: [],
                   coins: [{ coinType: 'plus', coinPower: 0, effects: [] }] };
    foe2.skills.push(weak); foe2._selectedSkill = foe2.skills.length - 1;
    foe2.resistances = { slash: 1.0, pierce: 1.0, blunt: 1.0 };
    atk.statuses = {}; foe2.statuses = {};
    if (withSpeed) { atk.speedMin = 9; atk.speedMax = 10; foe2.speedMin = 1; foe2.speedMax = 2; }
    window.allyTeam = [atk]; window.enemyTeam = [foe2];
    window.battleGlobals = { totalAmmoConsumed: 0 };
    LOGS2.length = 0;
    await window.startCombat();
    return Number((LOGS2.find((l) => /伤害 \\(拼点增伤/.test(l)) || '').match(/正面 (\\d+) 伤害/)?.[1] || 0);
  };
  (async () => {
    const base = await runBattle(false);
    const withS = await runBattle(true);
    window.log = realLog; Math.random = SAVED_RANDOM;
    check('速度差0 基线伤害 = ' + base, base > 0, String(base));
    const delta = withS - base;
    check(\`速度差8 → 增伤 delta = \${delta} (期望落在 +7 ~ +12, 即 base×10% 封顶的取整区间)\`,
          delta >= 7 && delta <= 12, \`实际 \${withS} - \${base} = \${delta}\`);
    finish();
  })();
  function finish() {
    console.log(\`\\n\${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (\${results.filter(Boolean).length}/\${results.length})\`);
    process.exitCode = results.every(Boolean) ? 0 : 1;
  }
}
`;

const TAIL = 'console.log(`\\n${results.every(Boolean) ? \'ALL CHECKS PASSED\' : \'SOME CHECKS FAILED\'} (${results.filter(Boolean).length}/${results.length})`);\nprocess.exitCode = results.every(Boolean) ? 0 : 1;';

for (const [p, block] of [['tests/verify-outis.mjs', OUTIS], ['tests/verify-faust.mjs', FAUST]]) {
  let s = fs.readFileSync(p, 'utf8');
  if (!s.includes(TAIL)) { console.error('TAIL MISS ' + p); process.exit(1); }
  s = s.replace(TAIL, block.trimStart() + '\n' + TAIL);
  fs.writeFileSync(p, s);
  console.log('appended ' + p);
}
