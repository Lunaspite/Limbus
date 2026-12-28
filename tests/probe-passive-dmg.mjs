import fs from 'node:fs'; import vm from 'node:vm';
const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement: el, addEventListener(){}, body: el(), head: el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve();
const LOGS = []; window.log = (m) => LOGS.push(String(m).replace(/<[^>]+>/g, ''));
for (const k of ['clashPanelStart','clashPanelRound','clashPanelCoinLoss','clashPanelEnd','updateBattleUI','renderAll','renderBattle','renderTeam','showClashPanel','hideClashPanel','playMusic','sfx']) window[k] = () => {};
window.icon = () => '';
window.loadData();

const db = window.unitDatabase;
const mk = (tpl, name) => {
  const u = JSON.parse(JSON.stringify(tpl));
  u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {};
  window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0;
  if (window.initUnitState) window.initUnitState(u);
  return u;
};

// 良秀(带[脚力【卯】]) 用「瞬步」单方面攻击一个无抗性差异的靶子, 对比带/不带被动的伤害
// ⚠ 靶子必须用一个"必输的弱攻击技能": 镜像同技会拼到 99 回合无胜负 → 双方都 0 伤害。
async function probe(withFoot) {
  Math.random = () => 0.1;                        // 确定性: 全正面
  const atk = mk(db[1], '良秀'); const foe = mk(db[1], '靶');
  atk._selectedSkill = 0;
  const weak = { name: '弱攻', type: 'attack', dmgType: 'slash', affinity: 'wrath',
                 basePower: 1, coinPower: 0, coinCount: 1, attackWeight: 1, effects: [],
                 coins: [{ coinType: 'plus', coinPower: 0, effects: [] }] };
  foe.skills.push(weak); foe._selectedSkill = foe.skills.length - 1;
  if (withFoot) window.addStatus(atk, 'foot_power_u', 3, 3); else atk.statuses = {};
  window.allyTeam = [atk]; window.enemyTeam = [foe];
  window.battleGlobals = { totalAmmoConsumed: 0 };
  LOGS.length = 0;
  await window.startCombat();
  const dealt = LOGS.filter((l) => /伤害/.test(l));
  return { foeHp: foe.hp - foe.currentHp, logs: dealt.slice(0, 6) };
}
const a = await probe(false);
const b = await probe(true);
console.log('无[脚力] 伤害合计 =', a.foeHp);
console.log('有[脚力] 伤害合计 =', b.foeHp, ' (Wiki: 应 +5%)');
console.log('日志样本(有脚力):', b.logs.join(' | ').slice(0, 200));
console.log('结论: 被动增伤', b.foeHp > a.foeHp ? '生效' : '【未生效 → R16】');
