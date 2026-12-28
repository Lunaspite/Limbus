import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// 全流程测试，使用自主编写的中立技能数据，避免依赖任何特定角色。
const errors=[], logs=[], events=[];
const ctx={console:{log(){},warn(){},error(e){errors.push(String(e));}},document:{getElementById(){return null;}},localStorage:{getItem(){return null;},setItem(){},removeItem(){}}};
ctx.window=ctx;vm.createContext(ctx);
for(const f of ['js/constants.js','js/core_logic.js','js/battle_system.js']) vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f});
ctx.sleep=()=>Promise.resolve();ctx.icon=()=>'';ctx.clearLog=()=>{};ctx.log=(m)=>logs.push(m);
for(const k of ['clashPanelStart','clashPanelRound','clashPanelCoinLoss','clashPanelEnd','updateBattleUI','saveTeamsState'])ctx[k]=()=>{};
const baseTrigger=ctx.triggerEvents;
ctx.triggerEvents=(trigger,...args)=>{events.push(trigger);return baseTrigger(trigger,...args);};
vm.runInContext('Math.random=()=>0.01',ctx);
const make=(name,power,speed,damageType='blunt')=>({
 name,type:'ABNO',level:1,baseHp:200,hpGrowth:1,speedMin:speed,speedMax:speed,
 offenseOffset:0,defenseVar:0,resistances:{blunt:1,pierce:1,slash:1},
 sinResistances:{wrath:1},staggerThresholds:[],passives:[],
 skills:[{name:'试验攻击',type:'attack',subtype:'normal',dmgType:damageType,affinity:'wrath',basePower:power,coinPower:3,coinCount:3,effects:[],
 coins:[{coinType:'plus',effects:[]},{coinType:'plus',effects:[]},{coinType:'plus',effects:[]}]}]
});
const state=()=>JSON.parse(JSON.stringify(ctx.getBattleRules()));
const full=state();
function setup(a=make('A',10,5),b=make('B',7,3)){
 logs.length=events.length=errors.length=0;
 ctx.unitDatabase=[a,b];ctx.allyTeam=[];ctx.enemyTeam=[];
 const x=ctx.addToTeam('ally',0),y=ctx.addToTeam('enemy',1);
 x._selectedSkill=y._selectedSkill=0;
 x._selectedTarget=y._selectedTarget=0;
 return [x,y];
}
async function round(){await ctx.startCombat();assert.deepEqual(errors,[]);assert.ok(!logs.some(x=>/NaN|异常/.test(x)));assert.equal(ctx.isBattleRoundRunning(),false);}
assert.equal(full.clash,true);assert.equal(full.hitMode,'coins');
let [a,b]=setup();let hp=b.currentHp;await round();
assert.ok(events.includes('on_clash_win'));assert.ok(b.currentHp<hp);assert.equal(a.currentHp,a.hp);
const original=JSON.stringify(ctx.unitDatabase);
ctx.setBattleRules({...full,clash:false});[a,b]=setup();await round();
assert.ok(!events.includes('on_clash_start'));assert.ok(events.includes('on_coin_toss'));assert.ok(a.currentHp<a.hp && b.currentHp<b.hp);
ctx.setBattleRules(ctx.getBattleRulePresets().classic);[a,b]=setup();await round();
assert.ok(!events.includes('on_clash_start') && !events.includes('on_coin_toss') && !events.includes('on_heads_hit') && !events.includes('on_tails_hit') && !events.includes('on_last_coin'));
assert.equal(events.filter(x=>x==='on_hit').length,2);assert.equal(a.hp-a.currentHp,7);assert.equal(b.hp-b.currentHp,10);
assert.equal(a.skills[0].coinCount,3);assert.equal(JSON.stringify(ctx.unitDatabase),original);
ctx.setBattleRules({...ctx.getBattleRulePresets().classic,order:'enemyFirst'});[a,b]=setup();await round();assert.ok(logs.find(x=>x.includes('◆')).includes('B'));
ctx.setBattleRules({...ctx.getBattleRulePresets().classic,order:'allyFirst'});[a,b]=setup(make('A',10,1),make('B',7,6));await round();assert.ok(logs.find(x=>x.includes('◆')).includes('A'));
ctx.setBattleRules({...ctx.getBattleRulePresets().classic,physicalResistance:true});const resistant=make('B',7,3);resistant.resistances.blunt=2;[a,b]=setup(make('A',10,5),resistant);await round();assert.equal(b.hp-b.currentHp,20);
ctx.setBattleRules({...ctx.getBattleRulePresets().classic,physicalResistance:false});[a,b]=setup(make('A',10,5),resistant);await round();assert.equal(b.hp-b.currentHp,10);
ctx.setBattleRules({...full,hitMode:'fixed',clash:false});vm.runInContext('Math.random=()=>0.99',ctx);[a,b]=setup();await round();assert.equal(b.hp-b.currentHp,48);
ctx.setBattleRules({...full,hitMode:'single',clash:true});assert.equal(state().clash,false);
ctx.setBattleRules({hitMode:'bad',order:'bad',clash:'bad'});assert.deepEqual(state(),full);
ctx.setBattleRules(full);vm.runInContext('Math.random=()=>0.01',ctx);[a,b]=setup();await round();assert.ok(events.includes('on_clash_win'));assert.ok(events.includes('on_coin_toss'));
// 单段模式主动调用硬币动作仍被拦截；不得因为单段的兼容上下文而误触首/末枚条件。
ctx.setBattleRules(ctx.getBattleRulePresets().classic);[a,b]=setup();
assert.equal(ctx.checkCondition({type:'coin_is_first',op:'==',value:1},0,0,a,b,{coin_index:0,first_coin_index:0}),false);
ctx.executeAction({trigger:'on_use',action:'make_all_coins_indestructible',params:{}},a,b,{});
assert.ok(a.skills[0].coins.every(c=>!c.isIndestructible));
a.type='SINNER'; a.currentSp=0; ctx.adjustSP(a,10);assert.equal(a.currentSp,0);
ctx.setBattleRules({...full,clash:false});ctx.adjustSP(a,10);assert.equal(a.currentSp,10);
ctx.setBattleRules(ctx.getBattleRulePresets().classic);[a,b]=setup();await round();
assert.equal(ctx.battleGlobals.allySinResources.wrath,0);assert.equal(ctx.battleGlobals.enemySinResources.wrath,0);
ctx.setBattleRules({...full,clash:false});[a,b]=setup();await round();assert.equal(ctx.battleGlobals.allySinResources.wrath,1);
ctx.setBattleRules({...ctx.getBattleRulePresets().classic,criticalHits:false});[a,b]=setup();a.statuses.poise={potency:20,count:3};await round();assert.equal(b.hp-b.currentHp,10);
ctx.setBattleRules({...ctx.getBattleRulePresets().classic,criticalHits:true});[a,b]=setup();a.statuses.poise={potency:20,count:3};await round();assert.equal(b.hp-b.currentHp,12);
console.log('PASS: 完整默认、禁用拼点、单击及触发器、规则恢复、阵营先手、抗性、固定多段、输入验证、原数据不变');
ctx.setBattleRules({...full,hitMode:'fixed',moraleCoinBias:true});assert.equal(state().moraleCoinBias,false);
ctx.setBattleRules({...full,hitMode:'single',moraleCoinBias:true});assert.equal(state().moraleCoinBias,false);
ctx.setBattleRules({...full,manualSpeed:true,clash:false});[a,b]=setup();a._manualSpeed=1;b._manualSpeed=20;await round();assert.equal(a.currentSpeed,1);assert.equal(b.currentSpeed,20);assert.ok(logs.find(x=>x.includes('◆')).includes('B'));
ctx.setBattleRules({...full,manualSpeed:false,clash:false});[a,b]=setup();a._manualSpeed=1;b._manualSpeed=20;await round();assert.equal(a.currentSpeed,5);assert.equal(b.currentSpeed,3);
console.log('PASS: 手动速度覆盖、关闭手动速度恢复自动、固定/单次命中停用理智偏置');
// A skipped/staggered side remains a legal target but cannot declare a clash.
ctx.setBattleRules(full);[a,b]=setup();b.isStaggered=true;b._selectedTarget=0;a._selectedTarget=undefined;await round();
assert.ok(b.currentHp<b.hp,'混乱者依然会受攻击');assert.equal(a.currentHp,a.hp);assert.ok(!events.includes('on_clash_start'));
// A non-clashing special attack still deals damage in the complete rule set.
ctx.setBattleRules(full);const special=make('特殊攻击',10,5);special.skills[0].type='ego';[a,b]=setup(special);b._selectedSkill=-1;await round();
assert.ok(b.currentHp<b.hp,'特殊攻击不能因启用拼点而被静默丢弃');
// Resource state spans rounds, not fresh roster instances.
ctx.setBattleRules({...full,clash:false});[a,b]=setup();await round();const firstResource=ctx.battleGlobals.allySinResources.wrath;await round();
assert.equal(ctx.battleGlobals.allySinResources.wrath,firstResource+1);[a,b]=setup();await round();assert.equal(ctx.battleGlobals.allySinResources.wrath,1);
// 3-on-5 formation: explicit target selection remains stable across larger teams.
ctx.setBattleRules({...full,clash:false});[a,b]=setup();for(let i=0;i<2;i++)ctx.addToTeam('ally',0);for(let i=0;i<4;i++)ctx.addToTeam('enemy',1);
ctx.allyTeam.forEach((u,i)=>{u._selectedTarget=i+2;});ctx.enemyTeam.forEach(u=>u._selectedSkill=-1);await round();
assert.ok(ctx.enemyTeam.slice(2).every(u=>u.currentHp<u.hp));assert.ok(ctx.enemyTeam.slice(0,2).every(u=>u.currentHp===u.hp));
console.log('PASS: 混乱目标、特殊攻击、跨回合资源、3 对 5 指定目标');
