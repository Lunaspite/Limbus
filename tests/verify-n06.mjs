/**
 * N06 隐患的反例/定性测试（SUPERVISOR_NOTICES N06 + 任务#11 复查）。
 *
 *   ① P3 · 硬币级伤害修正循环 与 processCoinEffects **同受 `_coinAmmoShort` 门控**
 *        —— 2026-10-15 复查：原断言是**假断言**（只判 typeof number + grep 源码字符串），
 *        本版改为**真实战斗行为** A/B/C 三态对比（弹药不足 / 充足 / 插翅虎豁免）。
 *   ② P3 · `_oneSidedAction`（恐慌·暗算的"单方面攻击 +10%"判据）
 *        —— 2026-10-15 复查：**抓到真缺陷并已修**。原实现在行动循环置位、在 `rollSkill` 清除，
 *        而 `rollSkill` 同时服务于"闪避应对"（resolveAttackVsEvade，**仍是单方面攻击**）⇒
 *        单方面攻击打闪避时 +10% 静默丢失。现改为按结算路径推导（resolveOneSided / resolveAttackVsEvade）。
 *   ③ P2 · 罗佳 spHoldAt(-44)：确认 -44 之后没有别的钳制 —— 再受理智伤害会到 -45 并恐慌
 *
 * 运行: node tests/verify-n06.mjs
 */
import fs from 'node:fs'; import vm from 'node:vm';
const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement: el, addEventListener(){}, body: el(), head: el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve(); window.log = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };
const db = window.unitDatabase;
const mk = (tpl, name) => {
  const u = JSON.parse(JSON.stringify(tpl));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {}; u.flags = {};
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};
const origRandom = Math.random;
const heads = () => { Math.random = () => 0.1; };   // 硬币必正面, 无暴击

console.log('=== ① 硬币级伤害修正的门控口径（与 processCoinEffects 一致）· 真实战斗 A/B/C ===');
{
  // 攻击者带一枚 [投掷时 伤害+30%] 的特殊弹硬币; 通过弹药状态控制 _coinAmmoShort 三态
  const buildAtk = (name, ammo, noCancel) => {
    const u = mk(db[5], name);
    u.tempModifiers = {};
    if (noCancel) u.flags = { ammoNoCancel: 1 };
    if (ammo > 0) u.statuses.tiger_bullet = { potency: ammo, count: ammo };
    return u;
  };
  const SKILL = {
    name: '测试斩', type: 'attack', dmgType: 'slash', affinity: 'wrath',
    basePower: 10, coinPower: 5, coinCount: 1, ammoType: 'tiger_bullet',
    coins: [{ coinType: 'plus', coinPower: 5, ammoCost: 1,
              effects: [{ trigger: 'on_coin_toss', action: 'mod_coin_dmg',
                          params: { value_base: 30, value_mode: 'fixed' }, condition: { type: 'none' } }] }]
  };
  const runCase = async (label, ammo, noCancel) => {
    const atk = buildAtk(label, ammo, noCancel);
    const def = mk(db[5], '靶·' + label);
    const hp0 = def.currentHp;
    heads();
    await resolveOneSided(SKILL, atk, def, 1, 0);
    Math.random = origRandom;
    return hp0 - def.currentHp;
  };
  const dmgShort = await runCase('弹不足无豁免', 0, false);       // _coinAmmoShort=true  → 效果整体跳过
  const dmgFull  = await runCase('弹充足', 5, false);            // _coinAmmoShort=false → 含 +30%
  const dmgNoCan = await runCase('弹不足+插翅虎', 0, true);      // 只作废[烧伤], 伤害修正照常

  check('弹药不足(无豁免) → 硬币效果整体跳过 ⇒ 伤害**不含** +30%', dmgShort < dmgFull,
        `不足=${dmgShort} 充足=${dmgFull}`);
  check('弹药充足 ⇒ 伤害**含** +30%（充足/不足 ≈ 1.3）',
        Math.abs(dmgFull / Math.max(1, dmgShort) - 1.3) < 0.08,
        `比值=${(dmgFull / Math.max(1, dmgShort)).toFixed(3)}`);
  check('插翅虎豁免 ⇒ 只作废[烧伤], **伤害修正照常**（≈ 充足态）', dmgNoCan === dmgFull,
        `豁免=${dmgNoCan} 充足=${dmgFull}`);
  check('两处门控使用**同一变量**（源码级哨兵）',
        fs.readFileSync('js/battle_system.js', 'utf8').includes('coinData.effects && !attacker._coinAmmoShort')
        && fs.readFileSync('js/battle_system.js', 'utf8').includes('coinData && !attacker._coinAmmoShort) processCoinEffects'),
        'grep 两处 !attacker._coinAmmoShort');
}

console.log('\n=== ② _oneSidedAction：恐慌·暗算"单方面攻击 +10%"的标记生命周期 ===');
{
  const mkSkill = () => ({ name: '砍', type: 'attack', dmgType: 'slash', affinity: 'wrath', basePower: 10, coinPower: 5, coinCount: 1,
                           coins: [{ coinType: 'plus', coinPower: 5, effects: [] }] });

  // ②-A 标记由**结算路径**推导（本次复查修复）
  const a1 = mk(db[5], '路径推导'); const d1 = mk(db[5], 'x');
  heads(); await resolveOneSided(mkSkill(), a1, d1, 1, 0); Math.random = origRandom;
  check('resolveOneSided(单方面攻击) → 标记 = true', a1._oneSidedAction === true, String(a1._oneSidedAction));

  const a2 = mk(db[5], '拼点追击'); const d2 = mk(db[5], 'y');
  heads(); await resolveOneSided(mkSkill(), a2, d2, 1, 3); Math.random = origRandom;
  check('resolveOneSided(拼点追击 clashCount>0) → 标记 = false', a2._oneSidedAction === false, String(a2._oneSidedAction));

  const a3 = mk(db[5], '反击'); const d3 = mk(db[5], 'z');
  heads(); await resolveOneSided(mkSkill(), a3, d3, 1, 0, true); Math.random = origRandom;
  check('resolveOneSided(反击 isCounter) → 标记 = false', a3._oneSidedAction === false, String(a3._oneSidedAction));

  // ②-B 缺陷回归守卫: 单方面攻击打"闪避" —— 标记必须保留, 且 +10% 必须生效
  //     隔离速度条件: 攻守同速(=5) ⇒ 只剩"单方面攻击"这一半起作用。
  //     resolveAttackVsEvade 恒以 isHeads=false 结算 ⇒ 伤害 = 基础 10 (硬币反面不计) ⇒ 有 +10% 时 = 11。
  const mkEvadeCase = (withPanic, name) => {
    const a = mk(db[5], name);
    if (withPanic) { a.panicType = 'ambush'; a.statuses.panic_low = { potency: 1, count: 1 }; }
    window.calculateStats(a); a.currentSp = 0; a.currentSpeed = 5;
    const d = mk(db[5], '闪避靶-' + name); d.currentSpeed = 5;
    const ev = { name: '闪避', type: 'evade', subtype: 'enhanced', basePower: 1, coinCount: 1, coinPower: 0,
                 coins: [{ coinType: 'plus', coinPower: 0, effects: [] }], dmgType: 'slash', affinity: 'wrath' };
    heads();
    const h = d.currentHp;
    resolveAttackVsEvade(mkSkill(), a, ev, d);
    Math.random = origRandom;
    return { dmg: h - d.currentHp, flag: a._oneSidedAction, fx: window.panicFxOf(a) };
  };
  const withP = mkEvadeCase(true, '暗算者');
  const noP   = mkEvadeCase(false, '普通人');
  check('前置: 暗算 panicFxOf = {dmgVsSlower:10}', (withP.fx || {}).dmgVsSlower === 10 && (noP.fx === null || noP.fx.dmgVsSlower === undefined),
        `有=${JSON.stringify(withP.fx)} 无=${JSON.stringify(noP.fx)}`);
  check('打闪避后标记仍为 true（修复点，原先被 rollSkill 误清）', withP.flag === true, String(withP.flag));
  check('端到端: 同速 · 单方面攻击打闪避 → 暗算 +10% 生效（11 vs 10）',
        withP.dmg === 11 && noP.dmg === 10, `有暗算=${withP.dmg} 无暗算=${noP.dmg}`);

  // ②-C 纯函数口径: 同速下 有标记 - 无标记 = 0.10
  const pa = mk(db[5], '纯函数');
  pa.panicType = 'ambush'; pa.statuses.panic_low = { potency: 1, count: 1 };
  window.calculateStats(pa); pa.currentSpeed = 5;
  const pdef = mk(db[5], '纯函数靶'); pdef.currentSpeed = 5;
  const s = { dmgType: 'slash', affinity: 'wrath' };
  pa._oneSidedAction = true;  const vOn = secondMultBonus(pa, pdef, s, false);
  pa._oneSidedAction = false; const vOff = secondMultBonus(pa, pdef, s, false);
  check('纯函数: 同速下 有标记 - 无标记 = 0.10', Math.abs(vOn - vOff - 0.10) < 1e-9, `${vOn.toFixed(4)} - ${vOff.toFixed(4)}`);
}

console.log('\n=== ③ 罗佳 spHoldAt(-44): 之后再受理智伤害 → -45 并恐慌（无其它钳制） ===');
{
  const rodya = db[3];
  const u = mk(rodya, '罗佳N06');
  u.currentSp = -44; u._spHoldUsed = true; u._spHoldActive = false;
  window.calculateStats(u);
  check('前置: spFloor=-40 已登记, spHoldAt=-44 已登记',
        Number(u.flags.spFloor) === -40 && Number(u.flags.spHoldAt) === -44,
        `floor=${u.flags.spFloor} hold=${u.flags.spHoldAt}`);
  window.adjustSP(u, -10, { kind: 'damage' });
  check('保命已用过 → 再受 -10 理智伤害 → SP 到 -45（不受 -40/-44 钳制）', u.currentSp === -45, 'sp=' + u.currentSp);
  check('并触发全面恐慌', !!(u.statuses && u.statuses.panic_full), JSON.stringify(Object.keys(u.statuses || {})));
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
