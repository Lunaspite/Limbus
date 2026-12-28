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
const mk = (tpl, name) => { const u = JSON.parse(JSON.stringify(tpl)); u.name = name; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {}; window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0; if (window.initUnitState) window.initUnitState(u); return u; };

Math.random = () => 0.1;
const atk = mk(db[0], '浮士德E2E'); const foe2 = mk(db[0], '靶E2E');
const one = { name: '单硬币测试技', type: 'attack', dmgType: 'slash', affinity: 'wrath',
              basePower: 40, coinPower: 40, coinCount: 1, attackWeight: 1, effects: [],
              coins: [{ coinType: 'plus', coinPower: 40, effects: [] }] };
atk.skills.push(one); atk._selectedSkill = atk.skills.length - 1;
const weak = { name: '弱攻', type: 'attack', dmgType: 'slash', affinity: 'wrath',
               basePower: 1, coinPower: 0, coinCount: 1, attackWeight: 1, effects: [],
               coins: [{ coinType: 'plus', coinPower: 0, effects: [] }] };
foe2.skills.push(weak); foe2._selectedSkill = foe2.skills.length - 1;
foe2.resistances = { slash: 1.0, pierce: 1.0, blunt: 1.0 };
atk.speedMin = 9; atk.speedMax = 10; foe2.speedMin = 1; foe2.speedMax = 2;
window.allyTeam = [atk]; window.enemyTeam = [foe2];
window.battleGlobals = { totalAmmoConsumed: 0 };
LOGS.length = 0;
// 插桩: 看 on_before_hit 时点上双方的 currentSpeed 与条件求值
const origTE = window.triggerEvents;
window.triggerEvents = function (trigger, u, t, ctx) {
  if (trigger === 'on_before_hit' && u && u.name === '浮士德E2E') {
    console.log('  [on_before_hit] atk.speed=' + u.currentSpeed + ' foe.speed=' + (t && t.currentSpeed)
      + ' → cond=' + window.checkCondition({ type: 'stat', target: 'self', stat: 'speed_diff', op: '>=', value: 1 }, 0, 0, u, t, ctx)
      + ' → 值=' + window.calculateDynamicValue('value', { value_mode: 'stat_diff', value_stat: 'speed_diff', value_per_stack: 1, value_max_limit: 10, value_multiplier: 2 }, u, t, ctx));
  }
  return origTE.apply(this, arguments);
};
await window.startCombat();
console.log('  战后: atk.speed=' + atk.currentSpeed + ' foe.speed=' + foe2.currentSpeed);
console.log('  伤害日志:', LOGS.filter((l) => /伤害/.test(l)).slice(0, 3).join(' | '));
