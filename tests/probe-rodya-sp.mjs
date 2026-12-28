import fs from 'node:fs'; import vm from 'node:vm';
const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement: el, addEventListener(){}, body: el(), head: el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve();
const LOGS = []; window.log = (m) => LOGS.push(String(m).replace(/<[^>]+>/g, ''));
window.loadData();
const db = window.unitDatabase;
const rodya = db[3];
const mk = (n) => { const u = JSON.parse(JSON.stringify(rodya)); u.name = n; u.statuses = {}; u.nextTurnStatuses = {}; u.tempModifiers = {}; window.calculateStats(u); u.currentHp = u.hp; u.currentSp = 0; if (window.initUnitState) window.initUnitState(u); return u; };
const p = (s) => console.log(s);

p('=== ① 用一次守备技能「骑士的信条」后, 回合结束的理智变化 ===');
{
  const u = mk('罗佳A'); u.currentSp = 0;
  const foe = mk('靶'); window.allyTeam = [u]; window.enemyTeam = [foe];
  const kot = u.skills.find(s => (s.name || '').startsWith('骑士的信条'));
  LOGS.length = 0;
  window.processSkillEffects(kot, 'on_use', u, foe);
  p('  on_use 后: SP=' + u.currentSp + ' 泪锋=' + window.getStatusVal(u, 'tear_blade') + ' knight_oath=' + window.getStatusVal(u, 'knight_oath') + ' 深泪=' + window.getStatusVal(u, 'deep_tear'));
  window.processTurnEnd(u, foe);
  p('  turn_end 后: SP=' + u.currentSp + ' 泪锋=' + window.getStatusVal(u, 'tear_blade'));
  p('  SP 是否变负: ' + (u.currentSp < 0));
}

p('');
p('=== ② 技能模式切换依据: [加护]/[绝望] 状态 vs 实时理智 ===');
{
  const u = mk('罗佳B');
  const modeOf = (name) => u.skills.find(s => s._spMode === name);
  // 场景: 回合开始 SP>=0 → 应获得[加护]; 随后本回合内 SP 掉到 -5
  u.currentSp = 0;
  window.triggerEvents('turn_start', u, null);
  p('  回合开始 SP=0 → statuses: ' + JSON.stringify(Object.keys(u.statuses).filter(k => ['blessing','despair'].includes(k))));
  u.currentSp = -5;
  p('  中途把 SP 改成 -5 后, 引擎按实时 SP 会选: ' + (u.currentSp >= 0 ? '加算组' : '减算组'));
  p('  实际 statuses: blessing=' + window.getStatusVal(u,'blessing') + ' despair=' + window.getStatusVal(u,'despair'));
  // 第二轮: SP<0 回合开始
  const u2 = mk('罗佳C'); u2.currentSp = -30;
  window.triggerEvents('turn_start', u2, null);
  p('  回合开始 SP=-30 → statuses: ' + JSON.stringify(Object.keys(u2.statuses).filter(k => ['blessing','despair'].includes(k)))
    + ' blessing=' + window.getStatusVal(u2,'blessing') + ' despair=' + window.getStatusVal(u2,'despair'));
  p('  → 两种状态同时存在? ' + (window.getStatusVal(u2,'blessing') > 0 && window.getStatusVal(u2,'despair') > 0));
}

p('');
p('=== ③ 引擎选技能的真实判据 (battle_system 源码) ===');
{
  const src = fs.readFileSync('js/battle_system.js', 'utf8');
  const i = src.indexOf("_spMode && action.skill._spModeGroup");
  p(src.slice(i - 60, i + 420));
}
