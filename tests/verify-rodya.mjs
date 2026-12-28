/**
 * 罗佳 脑叶公司E.G.O::泪锋之剑 —— 按 Wiki 人格页(4阶)校正后的行为验证。
 * 覆盖本轮补齐的: 深泪获取循环 / 守护之剑→拼点威力 / 深泪伤害系数 / 消耗至多20层。
 * Wiki 取数: api.php?action=parse&pageid=53757&prop=wikitext&format=xml
 * 运行: node tests\verify-rodya.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'',
  classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){},
  setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null,
  querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[],
  createElement: el, addEventListener(){}, body: el(), head: el() };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent:'node' }, configurable:true });
globalThis.alert = () => {};
globalThis.fetch = async () => { throw new Error('no network in test'); };

const src = ['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js', 'js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-rodya-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = () => {};
window.clearLog = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

const db = window.unitDatabase;   // 走真实载入路径(loadData 已在上方调用)
const rodya = db[3];
const mk = (name) => {
  const u = JSON.parse(JSON.stringify(rodya));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {};
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};
const foe = mk('靶子');
window.allyTeam = [mk('我方')];
window.enemyTeam = [foe];
const R = mk('罗佳');
const sk = (pre) => R.skills.find((s) => (s.name || '').startsWith(pre));

console.log('=== ① 深泪获取循环 (Wiki: 命中时使自身获得深泪) ===');
const tearGain = (pre, guardBlade) => {
  const u = mk('测试者'); u.statuses = {};
  if (guardBlade) u.statuses.guard_blade = { potency: 0, count: guardBlade };
  u.tempModifiers = {};
  const s = sk(pre);
  window.processSkillEffects(s, 'on_hit', u, foe);
  return window.getStatusVal(u, 'deep_tear');
};
check('骑士的护佑 无守护之剑 → 命中获得 2 层深泪', tearGain('骑士的护佑', 0) === 2, String(tearGain('骑士的护佑', 0)));
check('骑士的护佑 守护之剑2层 → 2 + floor(2/2)*1 = 3 层', tearGain('骑士的护佑', 2) === 3, String(tearGain('骑士的护佑', 2)));
check('骑士的护佑 守护之剑5层 → 额外封顶 +2 = 4 层', tearGain('骑士的护佑', 5) === 4, String(tearGain('骑士的护佑', 5)));
check('以正义之力 无守护之剑 → 命中获得 3 层深泪', tearGain('以正义之力', 0) === 3, String(tearGain('以正义之力', 0)));
check('以正义之力 守护之剑3层 → 3 + 3 = 6 层 (每1层+1)', tearGain('以正义之力', 3) === 6, String(tearGain('以正义之力', 3)));
check('以正义之力 守护之剑5层 → 额外封顶 +5 = 8 层', tearGain('以正义之力', 5) === 8, String(tearGain('以正义之力', 5)));
check('褪色的信条 命中获得 2 层深泪', tearGain('褪色的信条', 0) === 2, String(tearGain('褪色的信条', 0)));
check('以泪锋之剑 命中获得 3 层深泪', tearGain('以泪锋之剑', 0) === 3, String(tearGain('以泪锋之剑', 0)));

console.log('\n=== ② 守护之剑 → 拼点威力 (Wiki) ===');
const clash = (pre, guardBlade) => {
  const u = mk('测试者'); u.statuses = {};
  if (guardBlade) u.statuses.guard_blade = { potency: 0, count: guardBlade };
  u.tempModifiers = {};
  window.processSkillEffects(sk(pre), 'on_use', u, foe);
  return u.tempModifiers.mod_clash_power || 0;
};
check('骑士的护佑 守护之剑2层 → 不加 (需≥3)', clash('骑士的护佑', 2) === 0, '+' + clash('骑士的护佑', 2));
check('骑士的护佑 守护之剑3层 → +1', clash('骑士的护佑', 3) === 1, '+' + clash('骑士的护佑', 3));
check('以正义之力 守护之剑1层 → +0 (每2层才+1)', clash('以正义之力', 1) === 0, '+' + clash('以正义之力', 1));
check('以正义之力 守护之剑3层 → +1', clash('以正义之力', 3) === 1, '+' + clash('以正义之力', 3));
check('以正义之力 守护之剑5层 → +2 (封顶)', clash('以正义之力', 5) === 2, '+' + clash('以正义之力', 5));
check('阿卡纳穿刺 守护之剑3层 → +3', clash('阿卡纳穿刺', 3) === 3, '+' + clash('阿卡纳穿刺', 3));
check('阿卡纳穿刺 守护之剑5层 → +5 (封顶)', clash('阿卡纳穿刺', 5) === 5, '+' + clash('阿卡纳穿刺', 5));

console.log('\n=== ③ 深泪伤害系数与消耗量 (Wiki 4阶) ===');
const dmgMult = (pre, consumed) => {
  const u = mk('测试者');
  // ★ mod_damage_mult 的条件是"消耗**前**深泪层数≥10", 所以单位必须先持有深泪
  u.statuses = { deep_tear: { potency: 0, count: Math.max(consumed, 10) } };
  u.tempModifiers = {};
  const ctx = { consumedStatusId: 'deep_tear', consumedTotal: consumed, skillConsumedBy: { deep_tear: consumed } };
  window.processSkillEffects(sk(pre), 'on_use', u, foe, ctx);
  return u.tempModifiers.mod_damage_mult || 0;
};
check('阿卡纳穿刺 消耗20层 → +30% (20×1.5)', dmgMult('阿卡纳穿刺', 20) === 30, '+' + dmgMult('阿卡纳穿刺', 20));
check('阿卡纳穿刺 消耗10层 → +15%', dmgMult('阿卡纳穿刺', 10) === 15, '+' + dmgMult('阿卡纳穿刺', 10));
check('阿卡纳裂泪穿刺 消耗20层 → +60% (20×3)', dmgMult('阿卡纳裂泪穿刺', 20) === 60, '+' + dmgMult('阿卡纳裂泪穿刺', 20));
check('阿卡纳裂泪穿刺 消耗10层 → +30%', dmgMult('阿卡纳裂泪穿刺', 10) === 30, '+' + dmgMult('阿卡纳裂泪穿刺', 10));
const consumeAmt = (pre) => {
  const s = sk(pre);
  const e = (s.effects || []).find((x) => x.action === 'consume_status');
  return e ? Number(e.params.count_base) : -1;
};
check('阿卡纳穿刺 「消耗至多20层」', consumeAmt('阿卡纳穿刺') === 20, String(consumeAmt('阿卡纳穿刺')));
check('阿卡纳裂泪穿刺 「消耗至多20层」', consumeAmt('阿卡纳裂泪穿刺') === 20, String(consumeAmt('阿卡纳裂泪穿刺')));

console.log('\n=== ④ 深泪真的会被消耗掉 (端到端) ===');
{
  const u = mk('测试者'); u.statuses = { deep_tear: { potency: 0, count: 18 } };
  u.tempModifiers = {};
  const ctx = {};
  window.processSkillEffects(sk('阿卡纳穿刺'), 'on_use', u, foe, ctx);
  check('深泪18层 → 发动后剩余 0 (不足20则全消耗)', window.getStatusVal(u, 'deep_tear') === 0,
        'count=' + window.getStatusVal(u, 'deep_tear'));
}
{
  const u = mk('测试者'); u.statuses = { deep_tear: { potency: 0, count: 9 } };
  u.tempModifiers = {};
  window.processSkillEffects(sk('阿卡纳穿刺'), 'on_use', u, foe, {});
  check('深泪9层 (<10) → 不触发消耗, 保持 9', window.getStatusVal(u, 'deep_tear') === 9,
        'count=' + window.getStatusVal(u, 'deep_tear'));
}

console.log('\n=== ⑤ 战斗开始时/攻击后: 深泪的第二次成长 (Wiki 4阶) ===');
const useGain = (pre, pierceBlade) => {
  const u = mk('测试者'); u.statuses = {};
  if (pierceBlade) u.statuses.pierce_blade = { potency: 0, count: pierceBlade };
  u.tempModifiers = {};
  window.processSkillEffects(sk(pre), 'on_use', u, foe);
  // on_use 上可能同时有其它效果, 只取深泪增量
  return window.getStatusVal(u, 'deep_tear');
};
check('褪色的信条 穿刺之剑1层 → 不足2层, +0', useGain('褪色的信条', 1) === 0, String(useGain('褪色的信条', 1)));
check('褪色的信条 穿刺之剑4层 → floor(4/2)=2 层', useGain('褪色的信条', 4) === 2, String(useGain('褪色的信条', 4)));
check('褪色的信条 穿刺之剑5层 → 封顶 +2 层', useGain('褪色的信条', 5) === 2, String(useGain('褪色的信条', 5)));
check('以泪锋之剑 穿刺之剑3层 → +3 层 (每1层+1)', useGain('以泪锋之剑', 3) === 3, String(useGain('以泪锋之剑', 3)));
check('以泪锋之剑 穿刺之剑5层 → 封顶 +5 层', useGain('以泪锋之剑', 5) === 5, String(useGain('以泪锋之剑', 5)));

const afterAttack = (pre, consumed, targetDead) => {
  const u = mk('测试者'); u.statuses = {};
  u._perSkillCounters = {};
  if (consumed) u._perSkillCounters['consumed_deep_tear'] = consumed;
  const t = mk('靶子');
  t.currentHp = targetDead ? 0 : 100;
  const r = JSON.parse(JSON.stringify(u));
  window.processSkillEffects(sk(pre), 'after_attack', u, t);   // 注意: 这里传的是空 ctx, 走 _perSkillCounters 回退
  return window.getStatusVal(u, 'deep_tear');
};
check('阿卡纳穿刺 消耗10层+目标阵亡 → 返还 5 层', afterAttack('阿卡纳穿刺', 10, true) === 5, String(afterAttack('阿卡纳穿刺', 10, true)));
check('阿卡纳穿刺 目标存活 → 不返还', afterAttack('阿卡纳穿刺', 10, false) === 0, String(afterAttack('阿卡纳穿刺', 10, false)));
check('阿卡纳穿刺 未消耗 → 不返还', afterAttack('阿卡纳穿刺', 0, true) === 0, String(afterAttack('阿卡纳穿刺', 0, true)));
check('阿卡纳裂泪穿刺 消耗20层+目标阵亡 → 返还 10 层', afterAttack('阿卡纳裂泪穿刺', 20, true) === 10, String(afterAttack('阿卡纳裂泪穿刺', 20, true)));

console.log('\n=== ⑥ 三技能第3枚硬币的两条附加词条 ===');
const c3 = sk('阿卡纳穿刺').coins[2].effects;
const tearDmg = c3.find((e) => e.action === 'mod_coin_dmg');
check('币3 存在「带泪锋时本硬币伤害+20%」', !!tearDmg && Number(tearDmg.params.value_base) === 20,
      tearDmg ? JSON.stringify(tearDmg.params) : '(无)');
check('该条以[泪锋]层数为条件', !!tearDmg && tearDmg.condition.status_id === 'tear_blade', '');
const sinkFromGuard = c3.find((e) => e.action === 'apply_status' && e.params && e.params.potency_mode === 'status_count');
check('币3 存在「按守护之剑层数增加沉沦强度」', !!sinkFromGuard, '');
{
  const fx = (guard) => {
    const u = mk('测试者'); u.statuses = guard ? { guard_blade: { potency: 0, count: guard } } : {};
    const t = mk('靶子'); t.statuses = {};
    window.executeAction(sinkFromGuard, u, t, { coin_index: 2 });
    return window.getStatusPotency(t, 'sinking');
  };
  check('守护之剑3层 → 目标沉沦强度 +3', fx(3) === 3, '+' + fx(3));
  check('守护之剑5层 → +5 (封顶)', fx(5) === 5, '+' + fx(5));
}

console.log('\n=== ⑦ 4技能 / 强化4技能 的「使用时」三条 ===');
const kotUse = (guardBlade, sp) => {
  const u = mk('测试者'); u.statuses = {}; u.tempModifiers = {}; u.shield = 0;
  if (guardBlade) u.statuses.guard_blade = { potency: 0, count: guardBlade };
  u.currentSp = sp || 0;
  window.processSkillEffects(sk('骑士的信条'), 'on_use', u, foe);
  return u;
};
check('骑士的信条 守护之剑1层 → 硬币威力不加 (需≥2)', (kotUse(1).tempModifiers.mod_coin_power || 0) === 0, '');
check('骑士的信条 守护之剑2层 → 硬币威力 +1', (kotUse(2).tempModifiers.mod_coin_power || 0) === 1, '');
check('骑士的信条 守护之剑5层 → +2 (封顶)', (kotUse(5).tempModifiers.mod_coin_power || 0) === 2, '');
check('骑士的信条 使用时获得 5 层深泪', (kotUse(0).statuses.deep_tear || {}).count === 5, '');
{
  const u = kotUse(0, 30);
  const expect = Math.max(0, Math.floor(u.hp * (30 / 3) / 100));
  check('骑士的信条 护盾 = 体力上限×(理智/3)%', u.shield === expect, `shield=${u.shield} 期望=${expect} (hp=${u.hp})`);
}
check('骑士的信条 理智为负时护盾为 0', kotUse(0, -10).shield === 0, '');
{
  const u = mk('测试者'); u.statuses = {}; u.tempModifiers = {}; u.shield = 0; u.currentSp = 30;
  window.processSkillEffects(sk('骑士的信条'), 'on_use', u, foe);
  const first = u.shield;
  window.processSkillEffects(sk('骑士的信条'), 'on_use', u, foe);   // 计数器不清零, 应被「每回合1次」挡住
  check('护盾「每回合最多1次」→ 第二次不再叠加', first > 0 && u.shield === first,
        `第一次=${first} 第二次=${u.shield}`);
}
const motUse = (pierceBlade) => {
  const u = mk('测试者'); u.statuses = {}; u.tempModifiers = {};
  if (pierceBlade) u.statuses.pierce_blade = { potency: 0, count: pierceBlade };
  window.processSkillEffects(sk('磨灭的自尊'), 'on_use', u, foe);
  return u;
};
check('磨灭的自尊 穿刺之剑1层 → 最终威力不加 (需≥2)', (motUse(1).tempModifiers.mod_final_power || 0) === 0, '');
check('磨灭的自尊 穿刺之剑4层 → 最终威力 +2 (封顶)', (motUse(4).tempModifiers.mod_final_power || 0) === 2, '');
check('磨灭的自尊 使用时获得 5 层深泪', (motUse(0).statuses.deep_tear || {}).count === 5, '');

console.log('\n=== ⑧ 技能级回合结束: 泪锋誓约 (内部标记状态) ===');
const oathTurn = (tearCount, sp0) => {
  const u = mk('测试者'); u.statuses = {}; u.currentSp = (sp0 === undefined ? 0 : sp0); u.shield = 0;
  if (tearCount > 0) u.statuses.tear_blade = { potency: 0, count: tearCount };
  window.processSkillEffects(sk('骑士的信条'), 'on_use', u, foe);   // 使用技能 → 挂标记
  const granted = window.getStatusVal(u, 'knight_oath');
  window.processTurnEnd(u, foe);
  return { granted, sp: u.currentSp, tear: window.getStatusVal(u, 'tear_blade'), left: window.getStatusVal(u, 'knight_oath') };
};
{
  const r = oathTurn(0);
  check('使用骑士的信条 → 挂上内部标记', r.granted === 1, 'count=' + r.granted);
  check('回合结束 泪锋0层 → 获得1层泪锋', r.tear === 1, 'tear=' + r.tear);
  // ★★★ 监工更正(09-14·用户提供 Wiki 原文): 期望值原为 -15, 那是**引擎事件链断裂**下的错误结果 ★★★
  //   Wiki《罗佳 泪锋之剑》(pageid 53757) +《泪锋》(pageid 54176) 原文:
  //     · 回合结束时，若自身的[泪锋]层数低于3层，则使自身失去15点理智值并使自身获得1层[泪锋](每回合最多1次)
  //     · [泪锋]: 回合结束时，使自身失去(本效果层数×15)点理智值
  //   ⇒ 回合结束应当**连着结算两条**: 誓约 −15(并给1层泪锋) 之后, 泪锋自身再 −1×15
  //     ⇒ 0 → **−30**。
  //   原实现 triggerEvents 是单趟 for-in, 过程中新加的[泪锋]看不到自己的回合结束事件 → 少扣 15。
  check('回合结束 泪锋0层 → 失去15+15点理智 (0 → -30)', r.sp === -30, 'sp=' + r.sp);
  check('标记在回合结束后被清除 (clear_turn_end)', r.left === 0, 'left=' + r.left);
}
{
  // 起始理智 40 是为了远离恐慌阈值: 一旦掉到 -45 会触发[陷入恐慌],
  // 而恐慌解除时会把理智重置为 0 (引擎既有行为), 那样就断言不到"扣了多少"。
  const r = oathTurn(3, 40);
  check('泪锋已满3层 → 不再获得泪锋', r.tear === 3, 'tear=' + r.tear);
  check('泪锋已满3层 → 誓约不扣理智, 仅泪锋自身 3×15 (40 → -5)', r.sp === -5, 'sp=' + r.sp);
}
{
  const u = mk('测试者'); u.statuses = {}; u.currentSp = 0;
  window.processTurnEnd(u, foe);
  check('没用该技能 → 回合结束无誓约结算', u.currentSp === 0 && window.getStatusVal(u, 'tear_blade') === 0,
        `sp=${u.currentSp} tear=${window.getStatusVal(u, 'tear_blade')}`);
}

console.log('\n=== ⑨ 战斗被动「同步率警告」(Wiki id 1091302) ===');
{
  const P = window.unitDatabase.find((u) => /^罗佳/.test(u.name || ''));
  const sync = (P.passives || []).find((p) => /同步率/.test(p.name || ''));
  check('被动存在', !!sync, '');
  check('效果为 5 条 (加护 / 移除绝望 / 绝望 / 移除加护 / 充能→深泪)',
        !!sync && sync.effects.length === 5, sync ? String(sync.effects.length) : '');
  check('原臆造的「回合开始获得迅捷」已被替换',
        !!sync && !sync.effects.some((e) => e.params && e.params.status_id === 'haste'), '');

  const mkR = (sp) => { const u = mk('测试'); u.statuses = {}; u.currentSp = sp; return u; };
  let u = mkR(0);
  window.triggerEvents('turn_start', u, foe);
  check('理智 ≥0 → 获得[加护]', window.getStatusVal(u, 'blessing') === 1, 'count=' + window.getStatusVal(u, 'blessing'));
  check('此时不获得[绝望]', window.getStatusVal(u, 'despair') === 0, '');
  u = mkR(-5);
  window.triggerEvents('turn_start', u, foe);
  check('理智 <0 → 获得[绝望]', window.getStatusVal(u, 'despair') === 1, 'count=' + window.getStatusVal(u, 'despair'));
  check('此时不获得[加护]', window.getStatusVal(u, 'blessing') === 0, '');

  // ★★★ 互斥: Wiki 人格信息「若带有的是[加护]…若带有的是[绝望]」→ 同一时刻只能带一个 ★★★
  {
    const w = mk('翻转'); w.statuses = {}; w.currentSp = 0;
    window.triggerEvents('turn_start', w, foe);
    const t1 = window.getStatusVal(w, 'blessing') === 1 && window.getStatusVal(w, 'despair') === 0;
    w.currentSp = -20;                                  // 理智翻负
    window.triggerEvents('turn_start', w, foe);
    const t2 = window.getStatusVal(w, 'despair') === 1 && window.getStatusVal(w, 'blessing') === 0;
    w.currentSp = 10;                                   // 又翻回正
    window.triggerEvents('turn_start', w, foe);
    const t3 = window.getStatusVal(w, 'blessing') === 1 && window.getStatusVal(w, 'despair') === 0;
    check('[加护]/[绝望] 随理智翻转而互斥 (正→负→正 不残留)',
          t1 && t2 && t3,
          `t1=${t1} t2=${t2} t3=${t3} 末态 bless=${window.getStatusVal(w, 'blessing')} desp=${window.getStatusVal(w, 'despair')}`);
  }

  // 获得[充能]层数 → 改为获得[深泪]
  u = mkR(0);
  u.statuses.charge = { potency: 0, count: 5 };
  window.triggerEvents('on_status_gain', u, null, { status_id: 'charge', gain: 3 });
  check('获得3层[充能] → [充能]减3、[深泪]+3',
        window.getStatusVal(u, 'charge') === 2 && window.getStatusVal(u, 'deep_tear') === 3,
        `charge=${window.getStatusVal(u, 'charge')} deep_tear=${window.getStatusVal(u, 'deep_tear')}`);
}

console.log('\n=== ⑨b 加算/减算 技能组切换判据 (Wiki 人格相关信息第2条) ===');
{
  // 原文:「回合开始时，若该人格带有的是[加护]，则使用加算基础技能；若…[绝望]…使用减算基础技能」
  const pick = (sp, statuses) => {
    const u = mk('测试'); u.statuses = {}; u.currentSp = sp;
    Object.keys(statuses || {}).forEach((k) => { u.statuses[k] = { potency: 0, count: statuses[k] }; });
    const src = u.skills.find((s) => s._spModeGroup === 2 && s._spMode === 'blessing');   // 以正义之力
    const act = { unit: u, skill: JSON.parse(JSON.stringify(src)) };
    // 复刻 battle_system 的切换逻辑
    const _hasBless = window.getStatusVal(u, 'blessing') > 0;
    const _hasDespair = window.getStatusVal(u, 'despair') > 0;
    const spOK = (_hasBless || _hasDespair) ? _hasBless : (u.type !== 'ABNO' && u.currentSp >= 0);
    const t = u.skills.filter((s) => s._spModeGroup === 2).find((s) => s._spMode === (spOK ? 'blessing' : 'despair'));
    return t ? t.name : '(无)';
  };
  check('带[加护] + SP 已经是负数 → **仍然**用加算技能 (回合开始时决定, 不随中途理智变化)',
        pick(-5, { blessing: 1 }).indexOf('以正义之力') === 0, pick(-5, { blessing: 1 }));
  check('带[绝望] + SP 已经是正数 → **仍然**用减算技能',
        pick(20, { despair: 1 }).indexOf('以泪锋之剑') === 0, pick(20, { despair: 1 }));
  check('无[加护]/[绝望] → 回落到理智值判定 (向后兼容): SP≥0 用加算',
        pick(10, {}).indexOf('以正义之力') === 0, pick(10, {}));
  check('无[加护]/[绝望] → 回落到理智值判定: SP<0 用减算',
        pick(-10, {}).indexOf('以泪锋之剑') === 0, pick(-10, {}));
}

console.log('\n=== ⑩ 战斗被动「受叛骑士之私语」(Wiki id 1091303) ===');
{
  const P = window.unitDatabase.find((u) => /^罗佳/.test(u.name || ''));
  const whisper = (P.passives || []).find((p) => /受叛骑士/.test(p.name || ''));
  const flag = whisper && whisper.effects.find((e) => e.action === 'set_unit_flag');
  check('被动存在且设置了 spFloor 标记',
        !!flag && flag.params.flag === 'spFloor' && Number(flag.params.value_base) === -40,
        flag ? JSON.stringify(flag.params) : '(无)');
  check('原臆造的「回合开始获得守护」已被替换',
        !!whisper && !whisper.effects.some((e) => e.params && e.params.status_id === 'protection'), '');

  // 行为: 来源必须"显式标注"才吃 -40 下限
  const u = mk('测试'); u.statuses = {}; u.currentSp = 0;
  window.calculateStats(u);                       // passive 会把 spFloor/spHoldAt 写进 flags
  check('calculateStats 后 spFloor 已生效', u.flags && Number(u.flags.spFloor) === -40,
        JSON.stringify((u.flags || {}).spFloor));
  check('calculateStats 后 spHoldAt 已生效 (-44)', u.flags && Number(u.flags.spHoldAt) === -44,
        JSON.stringify((u.flags || {}).spHoldAt));
  // ★★★ 修正前的实现过宽: 未标注来源也吃 -40 下限 → 罗佳永远到不了 -45、**永远不能恐慌** ★★★
  const w1 = mk('测试'); w1.statuses = {}; w1.currentSp = 0; window.calculateStats(w1);
  window.adjustSP(w1, -60, { kind: 'skill' });
  check('kind=skill (自身基础技能的失去理智) → 拦在 -40', w1.currentSp === -40, 'sp=' + w1.currentSp);
  const w2 = mk('测试'); w2.statuses = {}; w2.currentSp = 0; window.calculateStats(w2);
  window.adjustSP(w2, -60, { kind: 'status' });
  check('kind=status ([泪锋]的失去理智) → 拦在 -40', w2.currentSp === -40, 'sp=' + w2.currentSp);
  const w3 = mk('测试'); w3.statuses = {}; w3.currentSp = 0; window.calculateStats(w3);
  window.adjustSP(w3, -60, { kind: 'ally' });
  check('kind=ally (友方阵亡失去理智) → 拦在 -40', w3.currentSp === -40, 'sp=' + w3.currentSp);

  // ★★★ 后半段:「受到使理智降至-45点的**理智伤害**时, 该回合维持 -44(每场1次)」★★★
  const d = mk('测试'); d.statuses = {}; d.currentSp = 0; window.calculateStats(d);
  window.adjustSP(d, -60, { kind: 'damage' });
  check('kind=damage (理智伤害) → 不受 -40 下限, 本次触发保命并停在 -44',
        d.currentSp === -44 && d._spHoldUsed === true, 'sp=' + d.currentSp + ' used=' + d._spHoldUsed);
  window.adjustSP(d, -10, { kind: 'damage' });
  check('同一回合内继续受理智伤害 → 仍压在 -44', d.currentSp === -44, 'sp=' + d.currentSp);
  check('保命期间不陷入恐慌', !(d.statuses && d.statuses.panic_full), JSON.stringify(Object.keys(d.statuses || {})));
  d._spHoldActive = false;                        // 等价于下一回合 processTurnStart 的重置
  window.adjustSP(d, -10, { kind: 'damage' });
  check('下一回合保命解除 → 可降到 -45 并陷入恐慌 (每场仅 1 次)',
        d.currentSp === -45 && !!(d.statuses && d.statuses.panic_full),
        'sp=' + d.currentSp);

  const d2 = mk('测试'); d2.statuses = {}; d2.currentSp = 0; window.calculateStats(d2);
  window.adjustSP(d2, -60, { kind: 'forced' });
  check('kind=forced (E.G.O 消耗/强制改值) → 不被保命锚点接管', d2.currentSp === -45,
        'sp=' + d2.currentSp);
  const d3 = mk('测试'); d3.statuses = {}; d3.currentSp = 0; window.calculateStats(d3);
  window.adjustSP(d3, -60);
  check('未标注来源 → 不吃 -40 下限 (修正后行为)', d3.currentSp === -45, 'sp=' + d3.currentSp);
}

console.log('\n=== ⑪ 战斗被动「正义之魔法少女/绝望骑士」(Wiki id 1091301) ===');
{
  const P = window.unitDatabase.find((u) => /^罗佳/.test(u.name || ''));
  const just = (P.passives || []).find((p) => /正义之魔法少女/.test(p.name || ''));
  check('被动存在', !!just);
  check('效果 8 条 (减伤/增伤 + 4阶 6 条战斗开始时)', !!just && just.effects.length === 8,
        just ? String(just.effects.length) : '(无)');
  const red = just && just.effects.find((e) => e.action === 'set_dmg_taken_reduction');
  check('减伤登记公式 = min(20, floor(self.sp/2))',
        !!red && red.params.value_formula === 'min(20, floor(self.sp / 2))' && Number(red.params.value_max_limit) === 20,
        red ? red.params.value_formula : '(无)');
  check('减伤运行期条件写在效果 condition 上 (要求[加护])',
        !!red && red.condition && red.condition.status_id === 'blessing'
             && red.condition.type === 'status_count',
        red ? JSON.stringify(red.condition) : '(无)');
  const up = just && just.effects.find((e) => e.action === 'mod_damage_mult');
  check('增伤公式 = min(20, floor((0-self.sp)/2)), 条件[绝望]',
        !!up && up.params.value_formula === 'min(20, floor((0 - self.sp) / 2))'
             && up.condition && up.condition.status_id === 'despair',
        up ? up.params.value_formula : '(无)');

  // ---- 行为: 实际走 applyDamage(挨打那一刻实时求值) ----
  const hit = (opts) => {
    const atk = mk('攻方'); atk.statuses = {}; atk.tempModifiers = {}; atk.currentSp = 0;
    window.calculateStats(atk); atk.currentHp = atk.hp;
    const def = mk('守方'); def.statuses = {}; def.tempModifiers = {};
    if (opts.blessing) def.statuses.blessing = { potency: 0, count: 1 };
    def.currentSp = opts.sp;
    window.calculateStats(def);                 // ← passive 在此登记 dmgTakenReduction
    def.currentHp = def.hp;
    const s = { name: '测试斩击', type: 'attack', dmgType: 'pierce', affinity: 'gloom',
                basePower: 20, coinPower: 0, coinCount: 1, attackWeight: 1, effects: [],
                coins: [{ coinType: 'plus', coinPower: 0, effects: [] }] };
    return window.applyDamage(s, atk, def, 0, true, 0, false, 0);
  };
  const base = hit({ blessing: false, sp: 40 });
  check('无[加护] → 减伤条件不成立 → 伤害不受影响',
        hit({ blessing: false, sp: 40 }) === base, `base=${base}`);
  // ⚠ 减伤在 applyDamage 内部乘算后四舍五入, 而 base 本身已是取整后的值,
  //   直接比 Math.round(base*0.8) 会被两次取整的偏差误导 → 用 ±1 容差。
  const sp40 = hit({ blessing: true, sp: 40 });      // min(20, 20) = 20% → ×0.8
  check('有[加护] SP=40 → 减伤 20% (伤害≈×0.8)', Math.abs(sp40 - base * 0.8) <= 1, `${base} → ${sp40}`);
  const sp10 = hit({ blessing: true, sp: 10 });      // min(20, 5) = 5% → ×0.95
  check('有[加护] SP=10 → 减伤 5% (SP 变则减伤跟着变)', Math.abs(sp10 - base * 0.95) <= 1, `${base} → ${sp10}`);
  const sp0 = hit({ blessing: true, sp: 0 });
  check('有[加护] SP=0 → 减伤 0% → 与基线相同', sp0 === base, `${base} → ${sp0}`);
  check('减伤随 SP 单调 (SP40 ≤ SP10 ≤ SP0)', sp40 <= sp10 && sp10 <= sp0, `${sp40} / ${sp10} / ${sp0}`);
  const spLow = hit({ blessing: true, sp: 45 });     // 上限 -20%
  check('SP 超过 40 也封顶在 -20%', Math.abs(spLow - base * 0.8) <= 1, `${base} → ${spLow}`);

  // ---- 行为: [绝望] 基础技能增伤 ----
  const despairMod = (sp, hasDespair) => {
    const u = mk('测试'); u.statuses = {}; u.tempModifiers = {}; u.currentSp = sp;
    if (hasDespair) u.statuses.despair = { potency: 0, count: 1 };
    window.calculateStats(u);
    window.triggerEvents('on_use', u, foe);
    return Number(u.tempModifiers.mod_damage_mult || 0);
  };
  check('[绝望] SP=-20 → +10% (floor(20/2))', despairMod(-20, true) === 10, String(despairMod(-20, true)));
  check('[绝望] SP=-45 → 封顶 +20%', despairMod(-45, true) === 20, String(despairMod(-45, true)));
  check('无[绝望] SP=-20 → +0%', despairMod(-20, false) === 0, String(despairMod(-20, false)));

  // ---- 4阶强化: 战斗开始时按双剑层数给状态 ----
  const startUp = (bladeId, n, markId) => {
    const u = mk('测试'); u.statuses = {}; u.tempModifiers = {};
    // ⚠ 1091302 现在会让[加护]/[绝望]互斥 (按回合开始时的 SP), 所以这里必须把 SP 摆到对应一侧;
    //   同时把 SP 控制在"不会自动生成双剑"的区间 (|sp|<8) —— Wiki《加护》/《绝望》第1条
    //   是按 每8点理智 给1层的, 否则手工摆的层数会被自动增量污染。
    u.currentSp = (markId === 'despair') ? -5 : 5;
    window.calculateStats(u);
    window.triggerEvents('turn_start', u, foe);       // 授予 [加护]/[绝望]
    u.statuses[bladeId] = { potency: 0, count: n };   // 再手工摆好双剑层数
    window.triggerEvents('turn_start', u, foe);       // 结算 4阶"战斗开始时"效果
    return { prot: window.getStatusPotency(u, 'protection'), clash: window.getStatusPotency(u, 'clash_power_up'),
             dmg: window.getStatusPotency(u, 'dmg_up'), pow: window.getStatusPotency(u, 'power_up') };
  };
  const g3 = startUp('guard_blade', 3, 'blessing');
  check('[加护] 守护之剑3层 → 1层[守护], 无拼点威力提升', g3.prot === 1 && g3.clash === 0, JSON.stringify(g3));
  const g5 = startUp('guard_blade', 5, 'blessing');
  check('[加护] 守护之剑5层 → 2层[守护] + 1层[拼点威力提升]', g5.prot === 2 && g5.clash === 1, JSON.stringify(g5));
  const p3 = startUp('pierce_blade', 3, 'despair');
  check('[绝望] 穿刺之剑3层 → 1层[伤害强化], 无威力提升', p3.dmg === 1 && p3.pow === 0, JSON.stringify(p3));
  const p5 = startUp('pierce_blade', 5, 'despair');
  check('[绝望] 穿刺之剑5层 → 2层[伤害强化] + 1层[威力提升]', p5.dmg === 2 && p5.pow === 1, JSON.stringify(p5));
  const g2 = startUp('guard_blade', 2, 'blessing');
  check('[加护] 守护之剑2层 → 不给[守护] (需≥3)', g2.prot === 0 && g2.dmg === 0, JSON.stringify(g2));

  // ---- 幂等: 第二次 turn_start 不重复叠加 ----
  {
    const u = mk('测试'); u.statuses = {}; u.tempModifiers = {};
    u.statuses.blessing = { potency: 0, count: 1 };
    u.statuses.guard_blade = { potency: 0, count: 5 };
    window.calculateStats(u);
    window.triggerEvents('turn_start', u, foe);
    window.triggerEvents('turn_start', u, foe);
    check('per_battle_max:1 → 第二回合不再重复给[守护]',
          window.getStatusPotency(u, 'protection') === 2, 'protection=' + window.getStatusPotency(u, 'protection'));
  }
}

console.log('\n=== ⑫ 战斗被动「摧毁、撕裂、刺穿」(Wiki id 1091304) ===');
{
  const P = window.unitDatabase.find((u) => /^罗佳/.test(u.name || ''));
  const brk = (P.passives || []).find((p) => /摧毁、撕裂、刺穿/.test(p.name || ''));
  check('被动存在', !!brk);
  check('效果 9 条 (段1×2 + 段2×2 + 段3×5)', !!brk && brk.effects.length === 9,
        brk ? String(brk.effects.length) : '(无)');
  check('全部挂在 on_before_hit (硬币级"命中前")',
        !!brk && brk.effects.every((e) => e.trigger === 'on_before_hit'), '');
  const hasAtk = (e) => (e.condition.conds || [e.condition]).some((c) => c.type === 'skill_type' && c.skill_type === 'attack' && c.op === '==');
  const hasLast = (e) => (e.condition.conds || [e.condition]).some((c) => c.type === 'coin_is_last');
  check('段1 的沉沦施加限定基础攻击技能',
        !!brk && hasAtk(brk.effects.find((e) => e.action === 'apply_status' && e.params.potency_base === 1)), '');
  check('段3 的 沉沦强度/沉沦层数/伤害+50%/标记 四项都限定基础攻击技能且要求最后一枚硬币',
        !!brk && [
          (e) => e.action === 'apply_status' && e.params.potency_base === 3,
          (e) => e.action === 'apply_status' && e.params.count_base === 3,
          (e) => e.action === 'mod_coin_dmg',
          (e) => e.action === 'gain_status' && e.params.status_id === 'tear_release'
        ].every((f) => { const e = brk.effects.find(f); return e && hasAtk(e) && hasLast(e); }), '');
  check('段2 不限技能类型 (Wiki 原文是"本回合使用的最后一个技能")',
        !!brk && !hasAtk(brk.effects.find((e) => e.action === 'apply_status' && e.params.potency_mode === 'consumed_amount')), '');
  check('段1 的"施加沉沦"排在"消耗穿刺之剑"之前 (层数耗尽那枚也要加)',
        !!brk && brk.effects.findIndex((e) => e.action === 'apply_status' && e.params.potency_base === 1)
                < brk.effects.findIndex((e) => e.action === 'consume_status' && e.params.count_base === 1), '');
  check('段2 的"消耗全部"排在段1之前 (最后一枚硬币由段2独吞层数)',
        !!brk && brk.effects.findIndex((e) => e.action === 'consume_status' && e.params.count_base === 99)
                < brk.effects.findIndex((e) => e.action === 'apply_status' && e.params.potency_base === 1), '');

  // ---- 硬币钩子驱动器 ----
  //   ctx 形状与 battle_system 里真实的 coinCtx 一致 (remaining_coins=1 即最后一枚)
  const coin = (u, foe2, skillType, isLast) => {
    const ctx = {
      coin_index: 0, coin_count: 3, remaining_coins: isLast ? 1 : 3,
      coin_result: 1, damage: 0, consumedAmount: 0,
      skill: { name: '测试基础攻击', type: skillType },
      skill_type: skillType
    };
    u._coinDmgMod = 0;
    window.triggerEvents('on_before_hit', u, foe2, ctx);
    return ctx;
  };
  const setup = (pierce, tear) => {
    const u = mk('罗佳测试'); u.statuses = {}; u.tempModifiers = {}; u.currentHp = u.hp;
    if (pierce) u.statuses.pierce_blade = { potency: 0, count: pierce };
    if (tear) u.statuses.tear_blade = { potency: 0, count: tear };
    return u;
  };
  const T = () => { const t = mk('靶子'); t.statuses = {}; t.currentHp = t.hp; return t; };

  // ---- 段1 ----
  {
    const u = setup(3, 0), t = T(); coin(u, t, 'attack', false);
    check('段1 穿刺之剑3层·普通硬币 → 穿刺-1、目标沉沦强度+1',
          window.getStatusVal(u, 'pierce_blade') === 2 && window.getStatusPotency(t, 'sinking') === 1,
          `pierce=${window.getStatusVal(u, 'pierce_blade')} sinkPot=${window.getStatusPotency(t, 'sinking')}`);
  }
  {
    // ⚠ 配对 bug 反例: 若先消耗再判条件, 只剩1层时沉沦会漏加
    const u = setup(1, 0), t = T(); coin(u, t, 'attack', true);
    check('段1 只剩1层 → 沉沦仍然+1且穿刺归0 (施加先于消耗)',
          window.getStatusVal(u, 'pierce_blade') === 0 && window.getStatusPotency(t, 'sinking') >= 1,
          `pierce=${window.getStatusVal(u, 'pierce_blade')} sinkPot=${window.getStatusPotency(t, 'sinking')}`);
  }
  {
    const u = setup(0, 0), t = T(); coin(u, t, 'attack', false);
    check('段1 无穿刺之剑 → 完全不触发',
          window.getStatusPotency(t, 'sinking') === 0 && !u.statuses.pierce_blade, '');
  }
  {
    const u = setup(3, 0), t = T(); coin(u, t, 'guard', false);
    check('段1 守备技能 → 不触发 (skill_type 收窄)',
          window.getStatusVal(u, 'pierce_blade') === 3 && window.getStatusPotency(t, 'sinking') === 0, '');
  }

  // ---- 段2 ----
  {
    const u = setup(4, 0), t = T(); coin(u, t, 'attack', true);
    // 最后一枚: 段1 先消耗1层(→3)并+1沉沦, 段2 再消耗全部3层 → 沉沦强度再+3
    check('段2 最后一枚硬币·穿刺4层 → 段2消耗全部4层, 沉沦强度+4 (合计恰等于消耗量)',
          window.getStatusVal(u, 'pierce_blade') === 0 && window.getStatusPotency(t, 'sinking') === 4,
          `pierce=${window.getStatusVal(u, 'pierce_blade')} sinkPot=${window.getStatusPotency(t, 'sinking')}`);
  }
  {
    const u = setup(5, 0), t = T(); coin(u, t, 'attack', false);
    check('段2 非最后一枚硬币 → 不消耗全部 (只剩段1的1层)',
          window.getStatusVal(u, 'pierce_blade') === 4 && window.getStatusPotency(t, 'sinking') === 1,
          `pierce=${window.getStatusVal(u, 'pierce_blade')}`);
  }
  {
    const u = setup(2, 0), t = T(); coin(u, t, 'attack', true);
    check('段2 最后一枚硬币·穿刺2层 → 段2独吞2层, 沉沦强度+2',
          window.getStatusVal(u, 'pierce_blade') === 0 && window.getStatusPotency(t, 'sinking') === 2,
          `pierce=${window.getStatusVal(u, 'pierce_blade')} sinkPot=${window.getStatusPotency(t, 'sinking')}`);
  }
  {
    const u = setup(0, 0), t = T(); coin(u, t, 'attack', true);
    check('段2 无穿刺之剑 → 不误加沉沦 (消耗失败时消耗量归0)',
          window.getStatusPotency(t, 'sinking') === 0, String(window.getStatusPotency(t, 'sinking')));
  }

  // ---- 段3 ----
  {
    const u = setup(0, 3), t = T(); coin(u, t, 'attack', true);
    check('段3 泪锋3层·最后一枚硬币 → 沉沦强度+3',
          window.getStatusPotency(t, 'sinking') === 3, String(window.getStatusPotency(t, 'sinking')));
    check('段3 → 沉沦层数+3', window.getStatusVal(t, 'sinking') === 3, String(window.getStatusVal(t, 'sinking')));
    check('段3 → 泪锋被消耗殆尽', window.getStatusVal(u, 'tear_blade') === 0, String(window.getStatusVal(u, 'tear_blade')));
    check('段3 → 本硬币伤害+50%', Number(u._coinDmgMod) === 50, String(u._coinDmgMod));
    check('段3 → 挂上 tear_release 标记 (供回合末抬理智)',
          window.getStatusVal(u, 'tear_release') === 1, String(window.getStatusVal(u, 'tear_release')));
  }
  {
    const u = setup(0, 2), t = T(); coin(u, t, 'attack', true);
    check('段3 泪锋2层 → 不触发 (需恰好3层)',
          window.getStatusVal(u, 'tear_blade') === 2 && window.getStatusPotency(t, 'sinking') === 0
          && Number(u._coinDmgMod) === 0, 'tear=' + window.getStatusVal(u, 'tear_blade'));
  }
  {
    const u = setup(0, 3), t = T(); coin(u, t, 'guard', true);
    check('段3 守备技能 → 不触发', window.getStatusVal(u, 'tear_blade') === 3 && Number(u._coinDmgMod) === 0, '');
  }
  {
    const u = setup(0, 3), t = T(); coin(u, t, 'attack', false);
    check('段3 非最后一枚硬币 → 不触发', window.getStatusVal(u, 'tear_blade') === 3, '');
  }

  // ---- 段3 的回合末抬理智 (tear_release 状态) ----
  {
    const u = setup(0, 0); u.statuses.tear_release = { potency: 0, count: 1 };
    u.currentSp = -30; window.calculateStats(u);
    window.triggerEvents('turn_end', u, T());
    check('tear_release 回合末: SP<0 → 补到 30', u.currentSp === 30, 'sp=' + u.currentSp);
    check('tear_release 回合末: 恐慌状态被解除', !(u.statuses && u.statuses.panic_full), '');
  }
  {
    const u = setup(0, 0); u.statuses.tear_release = { potency: 0, count: 1 };
    u.currentSp = 12; window.calculateStats(u);
    window.triggerEvents('turn_end', u, T());
    check('tear_release 回合末: SP≥0 → 理智不变', u.currentSp === 12, 'sp=' + u.currentSp);
  }
  {
    const u = setup(0, 0); u.statuses.tear_release = { potency: 0, count: 1 };
    u.currentSp = -30; window.calculateStats(u);
    // 走真实的回合结束流程 (事件触发在 decayStatus 之前, 之后才清理标记)
    window.processTurnEnd(u, T());
    check('tear_release 为内部标记, 回合结束即清除 (clear_turn_end)',
          window.getStatusVal(u, 'tear_release') === 0, String(window.getStatusVal(u, 'tear_release')));
  }
}

console.log('\n=== ⑬ 支援被动「为所有绝望之人…」(Wiki id 1091321) ===');
{
  const P = window.unitDatabase.find((u) => /^罗佳/.test(u.name || ''));
  const oath = (P.passives || []).find((p) => /为所有绝望之人/.test(p.name || ''));
  check('支援被动已实现', !!oath);
  check('战斗开始时挂给"最先编入的友方"(不是速度最高)',
        !!oath && oath.effects[0].trigger === 'combat_start'
             && oath.effects[0].action === 'gain_status_first_ally'
             && oath.effects[0].params.status_id === 'despair_oath', '');
  const mark = window.getStatusDef('despair_oath');
  check('载体状态 despair_oath 存在且不过期', !!mark && mark.decay && mark.decay.mode === 'none',
        mark ? JSON.stringify(mark.decay) : '(无)');
  check('载体结算: SP≤-15 → 减算硬币技能最终威力+1',
        !!mark && mark.events[0].action === 'mod_final_power'
             && mark.events[0].condition.conds.some((c) => c.type === 'skill_uses_minus_coin')
             && mark.events[0].condition.conds.some((c) => c.type === 'stat' && c.stat === 'sp' && c.value === -15), '');
  check('4阶强化: SP≤-30 → 再 +15% 伤害',
        !!mark && mark.events[1].action === 'mod_damage_mult'
             && Number(mark.events[1].params.value_base) === 15
             && mark.events[1].condition.conds.some((c) => c.type === 'stat' && c.stat === 'sp' && c.value === -30), '');

  // ---- 行为 ----
  const minusSkill = { name: '模拟减算技能', type: 'attack', dmgType: 'pierce', affinity: 'envy',
                       coins: [{ coinType: 'minus', coinPower: 4, effects: [] }] };
  const plusSkill  = { name: '模拟加算技能', type: 'attack', dmgType: 'pierce', affinity: 'gloom',
                       coins: [{ coinType: 'plus', coinPower: 4, effects: [] }] };
  const run = (sp, useMinus) => {
    const holder = mk('队友'); holder.statuses = {}; holder.tempModifiers = {}; holder.currentSp = sp;
    window.addStatus(holder, 'despair_oath', 0, 1);
    holder._currentSkill = useMinus ? minusSkill : plusSkill;
    window.triggerEvents('on_use', holder, foe, {});
    return { pow: Number(holder.tempModifiers.mod_final_power || 0),
             dmg: Number(holder.tempModifiers.mod_damage_mult || 0) };
  };
  const a = run(-20, true);
  check('SP=-20 + 减算硬币技能 → 最终威力+1, 无增伤', a.pow === 1 && a.dmg === 0, JSON.stringify(a));
  const b = run(-35, true);
  check('SP=-35 + 减算硬币技能 → 最终威力+1 且 伤害+15%', b.pow === 1 && b.dmg === 15, JSON.stringify(b));
  const c = run(-15, true);
  check('SP=-15 边界 → 成立 (-15 ≤ -15)', c.pow === 1, JSON.stringify(c));
  const d = run(-14, true);
  check('SP=-14 → 不触发', d.pow === 0 && d.dmg === 0, JSON.stringify(d));
  const e = run(-35, false);
  check('SP=-35 但是加算硬币技能 → 不触发', e.pow === 0 && e.dmg === 0, JSON.stringify(e));

  // ---- "最先编入的友方"选取 —— ★ 2026-09-29 支援被动搁置: combat_start 挂载体暂不生效 ----
  {
    const first = mk('一号位'), second = mk('二号位');
    second.currentSpeed = 99; first.currentSpeed = 1;   // 特意让"最先编入"不是速度最高
    window.allyTeam = [first, second];
    const sup = (second.passives || []).find((p) => p.name === '为所有绝望之人…');
    check('支援被动(搁置): 「为所有绝望之人…」已标记 support', !!(sup && sup.support === true),
      `support=${JSON.stringify(sup ? sup.support : null)}`);
    window.triggerEvents('combat_start', second, null);
    check('支援被动(搁置): 战斗开始不挂载体 (first/second 均 0)',
          window.getStatusVal(first, 'despair_oath') === 0 && window.getStatusVal(second, 'despair_oath') === 0,
          `first=${window.getStatusVal(first, 'despair_oath')} second=${window.getStatusVal(second, 'despair_oath')}`);
    window.allyTeam = [mk('我方')];
  }

  // ---- 引擎侧判定口: skill_uses_minus_coin ----
  {
    const u = mk('测试');
    u._currentSkill = minusSkill;
    check('skill_uses_minus_coin: 全减算硬币 → 成立',
          window.checkCondition({ type: 'skill_uses_minus_coin', op: '==', value: 1 }, 0, 0, u, foe, {}) === true, '');
    u._currentSkill = plusSkill;
    check('skill_uses_minus_coin: 加算硬币 → 不成立',
          window.checkCondition({ type: 'skill_uses_minus_coin', op: '==', value: 1 }, 0, 0, u, foe, {}) === false, '');
    u._currentSkill = { name: '混合', type: 'attack', coins: [{ coinType: 'minus', effects: [] }, { coinType: 'plus', effects: [] }] };
    check('skill_uses_minus_coin: 加减混合 → 不成立 (需整技能减算)',
          window.checkCondition({ type: 'skill_uses_minus_coin', op: '==', value: 1 }, 0, 0, u, foe, {}) === false, '');
    // 真实的罗佳绝望技能应当被判定为减算硬币技能
    const real = mk('罗佳'); real._currentSkill = sk('褪色的信条');
    check('真实技能「褪色的信条 [绝望]」被判定为减算硬币技能',
          window.checkCondition({ type: 'skill_uses_minus_coin', op: '==', value: 1 }, 0, 0, real, foe, {}) === true, '');
  }
}

console.log('\n=== ⑭ 逐条对齐 Wiki 4阶 (pageid 53757) ===');
{
  // ---- ① 数值表: 技能威力 / 硬币威力 / 修正值 (Wiki 4阶) ----
  const WIKI = [
    ['骑士的护佑', 4, 4, 1], ['以正义之力', 4, 4, 2], ['阿卡纳穿刺', 5, 4, 3],
    ['骑士的信条', 3, 10, 1], ['磨灭的自尊', 12, 4, 2],
    ['褪色的信条', 10, 4, 3], ['以泪锋之剑', 16, 4, 4], ['阿卡纳裂泪穿刺', 20, 5, 5]
  ];
  WIKI.forEach(([nm, pw, cp, off]) => {
    const s = sk(nm);
    const ok = s && Number(s.basePower) === pw
      && (s.coins || []).every((c) => Number(c.coinPower) === cp)
      && Number(s.offenseOffset || 0) === off;
    check(`数值 ${nm} = ${pw}+${cp}×${s ? s.coinCount : '?'} 修${off}`, !!ok,
          s ? `${s.basePower}+${(s.coins || []).map(c => c.coinPower).join('/')} 修${s.offenseOffset}` : '(无)');
  });
  // 减算组: 硬币类型必须是 minus
  ['磨灭的自尊', '褪色的信条', '以泪锋之剑', '阿卡纳裂泪穿刺'].forEach((nm) => {
    const s = sk(nm);
    check(`减算硬币 ${nm}`, !!s && (s.coins || []).every((c) => c.coinType === 'minus'), '');
  });

  // ---- ② 二技能系「深泪≥15 → 消耗5层 + 增伤」(本轮新补, 原先整条缺失) ----
  const tearHit = (nm, start, withMinus) => {
    const u = mk('罗佳'); u.statuses = {}; u.tempModifiers = {};
    u.statuses.blessing = { potency: 0, count: 1 };
    window.addStatus(u, 'deep_tear', 0, start);
    window.processSkillEffects(sk(nm), 'on_use', u, foe);
    return { left: window.getStatusVal(u, 'deep_tear'),
             dmg: Number(u.tempModifiers.mod_damage_mult || 0) };
  };
  const a15 = tearHit('以正义之力', 15);
  check('以正义之力 深泪15层 → 消耗5层(剩10) 且 伤害+15%', a15.left === 10 && a15.dmg === 15, JSON.stringify(a15));
  const a14 = tearHit('以正义之力', 14);
  check('以正义之力 深泪14层 → 不触发 (门槛15)', a14.left === 14 && a14.dmg === 0, JSON.stringify(a14));
  const a20 = tearHit('以正义之力', 20);
  check('以正义之力 深泪20层 → **只**消耗5层(剩15), 不是全部', a20.left === 15 && a20.dmg === 15, JSON.stringify(a20));
  const b15 = tearHit('以泪锋之剑', 15);
  check('以泪锋之剑 深泪15层 → 消耗5层(剩10) 且 伤害+20%', b15.left === 10 && b15.dmg === 20, JSON.stringify(b15));
  const b14 = tearHit('以泪锋之剑', 14);
  check('以泪锋之剑 深泪14层 → 不触发', b14.left === 14 && b14.dmg === 0, JSON.stringify(b14));

  // ---- ③ 骑士的护佑 4阶: 守护之剑≥3 → 拼点威力+1; 币1/币2 各 +1级沉沦强度 ----
  {
    const u = mk('罗佳'); u.statuses = {}; u.tempModifiers = {};
    window.addStatus(u, 'guard_blade', 0, 3);
    const t = mk('靶'); t.statuses = {}; t.currentHp = t.hp;
    window.processSkillEffects(sk('骑士的护佑'), 'on_use', u, foe);
    check('骑士的护佑 守护之剑3层 → 拼点威力+1',
          Number(u.tempModifiers.mod_clash_power || 0) === 1, String(u.tempModifiers.mod_clash_power));
    const s = sk('骑士的护佑');
    const both = (s.coins || []).every((c) => (c.effects || []).some(
      (e) => e.action === 'apply_status' && e.params.status_id === 'sinking' && Number(e.params.potency_base) === 1));
    check('骑士的护佑 4阶: 币1/币2 命中各使目标+1级[沉沦]强度', both, '');
  }

  // ---- ④ 阿卡纳穿刺 4阶: 每1层守护之剑→拼点威力+1(最多+5); 币2 施加3层沉沦 ----
  {
    const u = mk('罗佳'); u.statuses = {}; u.tempModifiers = {};
    window.addStatus(u, 'guard_blade', 0, 5);
    window.processSkillEffects(sk('阿卡纳穿刺'), 'on_use', u, foe);
    check('阿卡纳穿刺 守护之剑5层 → 拼点威力+5 (最多+5)',
          Number(u.tempModifiers.mod_clash_power || 0) === 5, String(u.tempModifiers.mod_clash_power));
    const c2 = sk('阿卡纳穿刺').coins[1];
    const sink3 = (c2.effects || []).some((e) => e.params && e.params.status_id === 'sinking'
      && Number(e.params.count_base) === 3);
    check('阿卡纳穿刺 4阶: 币2 对目标施加3层[沉沦]', sink3, JSON.stringify((c2.effects || []).map(e => e.params)));
  }

  // ---- ⑤ 骑士的信条 4阶: 每2层守护之剑→硬币威力+1(最多+2); 护盾 = 体力上限×(SP/3)%; 使用时5层深泪 ----
  {
    const u = mk('罗佳'); u.statuses = {}; u.tempModifiers = {}; u.currentSp = 30;
    window.addStatus(u, 'guard_blade', 0, 4);
    window.processSkillEffects(sk('骑士的信条'), 'on_use', u, foe);
    check('骑士的信条 守护之剑4层 → 硬币威力+2 (每2层+1, 最多+2)',
          Number(u.tempModifiers.mod_coin_power || 0) === 2, String(u.tempModifiers.mod_coin_power));
    check('骑士的信条 使用时 → 获得5层[深泪]', window.getStatusVal(u, 'deep_tear') === 5, String(window.getStatusVal(u, 'deep_tear')));
    const expectShield = Math.max(0, Math.floor(u.hp * (30 / 3) / 100));
    check(`骑士的信条 战斗开始 → 护盾 = 体力上限×(SP/3)% = ${expectShield}`,
          Number(u.shield || 0) === expectShield, 'shield=' + u.shield);
    check('骑士的信条 硬币为不可摧毁', (sk('骑士的信条').coins || []).every((c) => c.isIndestructible), '');
  }

  // ---- ⑥ 磨灭的自尊 4阶: 每2层穿刺之剑→最终威力+1(最多+2); 币1/币2 不可摧毁 + 沉沦1/2级 ----
  {
    const u = mk('罗佳'); u.statuses = {}; u.tempModifiers = {};
    window.addStatus(u, 'pierce_blade', 0, 4);
    window.processSkillEffects(sk('磨灭的自尊'), 'on_use', u, foe);
    check('磨灭的自尊 穿刺之剑4层 → 最终威力+2',
          Number(u.tempModifiers.mod_final_power || 0) === 2, String(u.tempModifiers.mod_final_power));
    check('磨灭的自尊 使用时不获得深泪? (Wiki 4阶有"使用时获得5层深泪")',
          window.getStatusVal(u, 'deep_tear') === 5, String(window.getStatusVal(u, 'deep_tear')));
    const cs = sk('磨灭的自尊').coins || [];
    check('磨灭的自尊 两枚硬币都不可摧毁', cs.length === 2 && cs.every((c) => c.isIndestructible), '');
    check('磨灭的自尊 币1命中+1级沉沦强度 / 币2命中+2级',
          Number(cs[0].effects[0].params.potency_base) === 1 && Number(cs[1].effects[0].params.potency_base) === 2, '');
  }

  // ---- ⑦ 褪色的信条 4阶: 目标每3级沉沦→最终威力+1(最多+3); 使用时失去7理智 ----
  {
    const u = mk('罗佳'); u.statuses = {}; u.tempModifiers = {}; u.currentSp = 20;
    window.processSkillEffects(sk('褪色的信条'), 'on_use', u, foe);
    check('褪色的信条 使用时 → 失去7点理智', u.currentSp === 13, 'sp=' + u.currentSp);
    const s = sk('褪色的信条');
    const e = (s.effects || []).find((x) => x.action === 'mod_final_power');
    check('褪色的信条 目标每3级沉沦→最终威力+1, 上限+3',
          !!e && Number(e.params.value_per_stack) === 3 && Number(e.params.value_max_limit) === 3, JSON.stringify(e && e.params));
  }

  // ---- ⑧ 阿卡纳裂泪穿刺 4阶: 使用时失去15理智; 伤害每层×3% 上限+60%; 每5层→基础威力+1 ----
  {
    const u = mk('罗佳'); u.statuses = {}; u.tempModifiers = {}; u.currentSp = 20;
    window.processSkillEffects(sk('阿卡纳裂泪穿刺'), 'on_use', u, foe);
    check('阿卡纳裂泪穿刺 使用时 → 失去15点理智', u.currentSp === 5, 'sp=' + u.currentSp);
    const s = sk('阿卡纳裂泪穿刺');
    const dm = (s.effects || []).find((x) => x.action === 'mod_damage_mult');
    check('阿卡纳裂泪穿刺 深泪每层 → 伤害+3% (上限+60%)',
          !!dm && Number(dm.params.value_multiplier) === 3 && Number(dm.params.value_max_limit) === 60, JSON.stringify(dm && dm.params));
    const bp = (s.effects || []).find((x) => x.action === 'mod_base_power');
    check('阿卡纳裂泪穿刺 每消耗5层深泪 → 基础威力+1 (上限+4)',
          !!bp && Number(bp.params.value_per_stack) === 5 && Number(bp.params.value_max_limit) === 4, JSON.stringify(bp && bp.params));
  }

  // ---- ⑨ 以泪锋之剑 4阶: 币2 命中 +3级沉沦强度; 币3 命中 +2级沉沦强度 并施加2层沉沦 ----
  {
    const cs = sk('以泪锋之剑').coins || [];
    check('以泪锋之剑 币2 命中 +3级[沉沦]强度',
          Number(cs[1].effects[0].params.potency_base) === 3, JSON.stringify(cs[1].effects[0].params));
    const c3 = cs[2].effects[0].params;
    check('以泪锋之剑 币3 命中 +2级[沉沦]强度 并施加2层[沉沦]',
          Number(c3.potency_base) === 2 && Number(c3.count_base) === 2, JSON.stringify(c3));
  }
}

console.log('\n=== ⑮ [加护]/[绝望] 两个状态本体的机制 (Wiki pageid 54171 / 54173) ===');
{
  const bless = window.getStatusDef('blessing');
  const desp = window.getStatusDef('despair');
  check('[加护] 状态带 3 条事件 (守护之剑 / 拼点结束 / 受到攻击)',
        !!bless && bless.events && bless.events.length === 3, bless && bless.events ? String(bless.events.length) : '(无)');
  check('[绝望] 状态带 3 条事件 (穿刺之剑 / 拼点结束 / 首枚硬币命中)',
        !!desp && desp.events && desp.events.length === 3, desp && desp.events ? String(desp.events.length) : '(无)');
  check('[加护]/[绝望] 均为"无法解除" (decay 为 none)',
        bless && bless.decay.mode === 'none' && desp && desp.decay.mode === 'none', '');

  const H = (statusId, sp, st) => {
    const u = mk('测试'); u.statuses = {}; u.tempModifiers = {}; u.currentSp = sp;
    window.addStatus(u, statusId, 0, 1);
    Object.keys(st || {}).forEach((k) => { u.statuses[k] = { potency: 0, count: st[k] }; });
    return u;
  };

  // ---- [加护] 第1条: 回合开始时每8点理智 → 1层守护之剑(最多5) ----
  {
    const a = H('blessing', 24); window.triggerEvents('turn_start', a, null);
    check('[加护] SP=24 → 回合开始获得 3 层[守护之剑]',
          window.getStatusVal(a, 'guard_blade') === 3, String(window.getStatusVal(a, 'guard_blade')));
    const b = H('blessing', 48); window.triggerEvents('turn_start', b, null);
    check('[加护] SP=48 → 封顶 5 层', window.getStatusVal(b, 'guard_blade') === 5, String(window.getStatusVal(b, 'guard_blade')));
    const c = H('blessing', 7); window.triggerEvents('turn_start', c, null);
    check('[加护] SP=7 → 不足8点, 不给[守护之剑]', window.getStatusVal(c, 'guard_blade') === 0, String(window.getStatusVal(c, 'guard_blade')));
  }

  // ---- [加护] 第2条: 拼点结束时使目标+2级沉沦强度(每回合1次) + 第4条每20SP额外+1级(最多+2) ----
  {
    const u = H('blessing', 0); const t = mk('靶'); t.statuses = {};
    window.triggerEvents('on_clash_end', u, t, {});
    check('[加护] 拼点结束 → 目标 +2级[沉沦]强度', window.getStatusPotency(t, 'sinking') === 2, String(window.getStatusPotency(t, 'sinking')));
    window.triggerEvents('on_clash_end', u, t, {});
    check('[加护] 拼点结束效果每回合最多 1 次', window.getStatusPotency(t, 'sinking') === 2, String(window.getStatusPotency(t, 'sinking')));

    const u2 = H('blessing', 40); const t2 = mk('靶'); t2.statuses = {};
    window.triggerEvents('on_clash_end', u2, t2, {});
    check('[加护] SP=40 → 2 + min(2, floor(40/20)) = +4级[沉沦]强度',
          window.getStatusPotency(t2, 'sinking') === 4, String(window.getStatusPotency(t2, 'sinking')));

    const u3 = H('blessing', 200); const t3 = mk('靶'); t3.statuses = {};
    window.triggerEvents('on_clash_end', u3, t3, {});
    check('[加护] SP=200 → 额外加成封顶 +2 → 合计 +4级',
          window.getStatusPotency(t3, 'sinking') === 4, String(window.getStatusPotency(t3, 'sinking')));
  }

  // ---- [加护] 第3条: 受到攻击时使**攻击者**增加2级沉沦强度 ----
  {
    const u = H('blessing', 0); const atk = mk('攻击者'); atk.statuses = {};
    window.triggerEvents('on_hit_taken', u, atk, {});
    check('[加护] 受到攻击 → 使**攻击者** +2级[沉沦]强度',
          window.getStatusPotency(atk, 'sinking') === 2, String(window.getStatusPotency(atk, 'sinking')));
    check('[加护] 受到攻击 → 自身**不**获得沉沦', window.getStatusPotency(u, 'sinking') === 0, String(window.getStatusPotency(u, 'sinking')));
  }

  // ---- [加护] 与 [绝望] 的每回合计数器互不干扰 (键里带触发点) ----
  {
    const u = H('blessing', 0); const t = mk('靶'); t.statuses = {};
    window.triggerEvents('on_clash_end', u, t, {});
    const afterClash = window.getStatusPotency(t, 'sinking');
    window.triggerEvents('on_hit_taken', u, t, {});          // 换成"受到攻击"时点
    check('[加护] "拼点结束"用掉次数后, "受到攻击"仍可触发 (两条各自计数)',
          afterClash === 2 && window.getStatusPotency(t, 'sinking') === 4, `clash=${afterClash} 之后=${window.getStatusPotency(t, 'sinking')}`);
  }

  // ---- [绝望] 第1条: 回合开始时每-8点理智 → 1层穿刺之剑(最多5) ----
  {
    const a = H('despair', -24); window.triggerEvents('turn_start', a, null);
    check('[绝望] SP=-24 → 回合开始获得 3 层[穿刺之剑]',
          window.getStatusVal(a, 'pierce_blade') === 3, String(window.getStatusVal(a, 'pierce_blade')));
    const b = H('despair', -8); window.triggerEvents('turn_start', b, null);
    check('[绝望] SP=-8 → 获得 1 层', window.getStatusVal(b, 'pierce_blade') === 1, String(window.getStatusVal(b, 'pierce_blade')));
    const c = H('despair', -7); window.triggerEvents('turn_start', c, null);
    check('[绝望] SP=-7 → 不足-8点, 不给[穿刺之剑]', window.getStatusVal(c, 'pierce_blade') === 0, String(window.getStatusVal(c, 'pierce_blade')));
  }

  // ---- [绝望] 第2条: 拼点结束时对目标施加1层沉沦(每回合1次) + 第4条每-20SP额外+1层(最多+2) ----
  {
    const u = H('despair', -1); const t = mk('靶'); t.statuses = {};
    window.triggerEvents('on_clash_end', u, t, {});
    check("[绝望] 拼点结束 → 目标获得 1层[沉沦]", (t.statuses.sinking && t.statuses.sinking.count) === 1,
          `t=${JSON.stringify(t.statuses)} u=${JSON.stringify(u.statuses)} cnt=${JSON.stringify(u._perTurnCounters)}`);
    window.triggerEvents('on_clash_end', u, t, {});
    check('[绝望] 拼点结束效果每回合最多 1 次', (t.statuses.sinking && t.statuses.sinking.count) === 1,
          JSON.stringify(t.statuses));

    const u2 = H('despair', -60); const t2 = mk('靶'); t2.statuses = {};
    window.triggerEvents('on_clash_end', u2, t2, {});
    check('[绝望] SP=-60 → 1 + min(2, floor(60/20)) = 3层[沉沦]',
          (t2.statuses.sinking && t2.statuses.sinking.count) === 3, JSON.stringify(t2.statuses));
  }

  // ---- [绝望] 第3条: 自身基础攻击技能的**首枚硬币**命中时对目标施加1层沉沦 ----
  {
    // ⚠ 沉沦/破裂 在本引擎里 `primary='potency'` (getStatusVal 返回的是**强度**),
    //   所以判断"施加了几层"必须读原始字段 statuses.sinking.count —— 与破裂同款坑。
    const run = (coinIdx, skillType) => {
      const u = H('despair', -1); const t = mk('靶'); t.statuses = {};
      const sk2 = { name: '测试攻击', type: skillType, coins: [{ coinType: 'minus', effects: [] }] };
      window.triggerEvents('on_hit', u, t, { coin_index: coinIdx, first_coin_index: 0, skill: sk2, skill_type: skillType });
      return (t.statuses.sinking && t.statuses.sinking.count) || 0;
    };
    check('[绝望] 基础攻击技能的首枚硬币命中 → 目标获得 1层[沉沦]', run(0, 'attack') === 1, String(run(0, 'attack')));
    check('[绝望] 非首枚硬币命中 → 不触发', run(1, 'attack') === 0, String(run(1, 'attack')));
    check('[绝望] 守备/反击技能的首枚硬币 → 不触发 (限"基础攻击技能")', run(0, 'counter') === 0, String(run(0, 'counter')));
  }

  // ---- 联动: 一次真实的"回合开始 + 挨打 + 拼点结束"流程 ----
  {
    const u = mk('罗佳'); u.statuses = {}; u.currentSp = -24;
    window.calculateStats(u);
    window.triggerEvents('turn_start', u, null);          // 被动授予[绝望] → 状态第1条给3层穿刺之剑
    check('联动: SP=-24 回合开始 → [绝望] + 3层[穿刺之剑]',
          window.getStatusVal(u, 'despair') === 1 && window.getStatusVal(u, 'pierce_blade') === 3,
          `despair=${window.getStatusVal(u, 'despair')} pierce=${window.getStatusVal(u, 'pierce_blade')}`);
  }
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
