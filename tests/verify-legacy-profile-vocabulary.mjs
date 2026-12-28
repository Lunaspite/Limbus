import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const json=x=>JSON.stringify(x,(_k,v)=>typeof v==='function'?undefined:v);
const clone=x=>JSON.parse(json(x));
const s={console:{log(){},warn(){},error(e){throw e;}},document:{getElementById(){return null;}},localStorage:{getItem(){return null;},setItem(){throw Error('unexpected storage write');}}};s.window=s;vm.createContext(s);
for(const f of ['js/constants.js','js/core_logic.js','js/battle_system.js','engine/core.js','engine/formula-guard.js','engine/legacy-profile.js'])vm.runInContext(fs.readFileSync(f,'utf8'),s,{filename:f});
const E=s.RuleEngine,V=E.profileVocabulary('legacy-round');
const info=(id)=>({id,name:id,category:'resource',maxCount:100,maxPotency:100,dims:{potency:{on:true,max:100},count:{on:true,max:100}},decay:{mode:'none',timing:'turn_end'},settle:{trigger:'flag_only'},primary:'count',events:[]});
const unit=name=>({name,type:'HUMAN',level:20,baseHp:90,hpGrowth:1,speedMinBase:4,speedMaxBase:6,staggerThresholds:[90,40],passives:[],skills:[{type:'attack',name:'probe',basePower:4,coinPower:3,coinCount:2,ammoType:'ammo',ammoCost:1,coins:[{coinType:'minus',coinPower:3,effects:[]},{coinType:'minus',coinPower:3,effects:[]}],effects:[]}]});
const p={profile:'legacy-round',version:1,units:[unit('A'),unit('B'),unit('C'),unit('D')],statuses:[info('probe_status'),info('probe_other')],panicTypes:[{id:'probe_panic',name:'probe',low:{turnStart:[['probe_status',1,1]]},panic:{allCoinsTails:true}}],roster:{ally:[{unit:0},{unit:1}],enemy:[{unit:2},{unit:3}]},maxRounds:2};
const original=s.startCombat;
const noop={trigger:'on_use',action:'gain_shield',params:{value_base:1},condition:{type:'none'}};
const result={action:{},condition:{},mode:{},status:{},panic:{},trigger:{}};
let operation='';let callback;
s.startCombat=async()=>{
 await original();
 const a=s.allyTeam[0],b=s.enemyTeam[0];
 // Reusable generic diagnostic fixture, independent of any existing game character.
 a.currentHp=60;a.currentSp=7;a.currentSpeed=9;a._currentSkill=a.skills[0];a._coinAmmoUsed=true;a._consumedById={probe_status:20};a._perSkillCounters={};a._perTurnCounters={};a._perBattleCounters={};a.isStaggered=true;a.traits=['probe'];a.panicType='probe_panic';
 b.currentHp=65;b.currentSp=-5;b.currentSpeed=3;b.isStaggered=false;
 a.statuses={probe_status:{count:5,potency:6},ammo:{count:4,potency:0}};
 b.statuses={probe_status:{count:2,potency:3},tremor:{count:3,potency:5}};
 s.battleGlobals.allySinResources.wrath=12;s.battleGlobals.sinResources=s.battleGlobals.allySinResources;
 const ctx={_spDelta:10,damage:40,skill:a.skills[0],coin_index:1,remaining_coins:1,coin_count:2,coin_result:true,clash_count:3,consumedAmount:3,consumedTotal:6,skillConsumedBy:{probe_status:4},status_id:'probe_status',gain:2,kind:'hit',_lastAction:noop,coin_effects:[noop]};
 callback(a,b,ctx);
};
async function inProfile(fn){
 callback=fn;
 const battle=E.create(p,123);
 await battle.round({'ally-0':{skill:-1},'ally-1':{skill:-1},'enemy-0':{skill:-1},'enemy-1':{skill:-1}});
 return battle.snapshot();
}
const params={value_base:3,potency_base:2,count_base:3,times_base:2,times:2,max_limit:3,kind:'skill',op:'abs_add',status_id:'probe_status',from:'probe_status',normal_id:'probe_other',witch_id:'probe_other',to_id:'probe_other',target:'target',affinity:'wrath',dmg_type:'slash',use_resist:1,max_consume:3,allow_partial:1,factor:1,mode:1,slash:0.5,pierce:0.5,blunt:0.5,skill_name:'probe',per:2,w_per:2,threshold:10,status_ids:'probe_status',potency:1,flag:'probe_flag',trait:'probe_added',variant:'tremor_chain',chance:100,max_times:1,per_skill_max:2,per_turn_max:2,coin_index:0,apply_allies:1,apply_enemies:1,resource_id:'wrath'};
for(const action of Object.keys(V.actions)){
 operation=action;
 try{await inProfile((a,b,c)=>{
   const before=json([a,b,s.allyTeam[1],s.enemyTeam[1],s.battleGlobals,c]);
   // Strip limit bookkeeping and previous-action bookkeeping when checking visible effects.
   const observable=()=>json([a.currentHp,a.currentSp,a.shield,a.statuses,a.nextTurnStatuses,a.flags,a.traits,a.tempModifiers,a.thresholdShift,a.isStaggered,a.currentThresholds,a.resOverride,a._forcedCounterSkill,a.currentCoinState,a._coinDmgMod,a._finalAttackWeight,a.skills,b.currentHp,b.statuses,b.nextTurnStatuses,b.thresholdShift,s.allyTeam[1].statuses,s.allyTeam[1].nextTurnStatuses,s.enemyTeam[1].statuses,s.battleGlobals,c._spDelta,c.consumedAmount,c.consumedTotal]);
   const old=observable();
   s.executeAction({trigger:'on_use',action,params:clone(params),condition:{type:'none'}},a,b,c);
   result.action[action]={executed:true,changed:old!==observable()};
   assert.notEqual(json([a,b,s.allyTeam[1],s.enemyTeam[1],s.battleGlobals,c]),before);
 });}catch(err){throw Error('action '+operation+': '+err.message,{cause:err});}
}
await inProfile((a,b,c)=>{
 for(const type of V.conditions){
   const cond={type,target:'self',status_id:'probe_status',status_id_b:'probe_status',stat:'speed',op:'>=',value:0,skill_name:'probe',skill_type:'attack',trait:'probe',tag:'probe',resource_id:'wrath',kind:'hit',formula:'self.hp > 0',conds:[{type:'none'}]};
   const val=s.checkCondition(cond,0,0,a,b,c);assert.equal(typeof val,'boolean',type);result.condition[type]=val;
 }
 for(const mode of Object.keys(V.valueModes)){
   const val=s.calculateDynamicValue('value',{value_mode:mode,value_base:3,value_target:'self',value_status_id:'probe_status',value_status_id_b:'probe_status',value_stat:'hp',value_per_stack:1,value_multiplier:1,value_factor:1,value_percent:50,value_source_a:'speed_diff',value_source_b:'status_potency',value_status_id_a:'probe_status',value_formula:'min(self.hp, target.hp)+2'},a,b,c);
   assert.ok(Number.isFinite(val),mode);result.mode[mode]=val;
 }
 for(const id of V.statusIds){
   const rt=s.getStatusRuntime(id);assert.ok(rt,id);assert.ok(rt.dims&&rt.decay&&rt.settle,id);result.status[id]=true;
 }
 for(const id of [...V.panicTypes,'probe_panic']){a.panicType=id;const t=s.getPanicType(a);assert.equal(t.id,id);result.panic[id]=true;}
 // Directly dispatch each registered trigger using the shared event dispatcher; this verifies routing,
 // not that the historical battle loop has a natural emission point for each vocabulary entry.
 for(const trigger of Object.keys(V.triggers)){
   a.passives=[{effects:[{trigger,action:'gain_shield',params:{value_base:2},condition:{type:'none'}}]}];
   const before=a.shield||0;s.triggerEvents(trigger,a,b,c);
   assert.equal(a.shield,before+2,trigger);
   result.trigger[trigger]=true;
 }
});
const changed=Object.entries(result.action).filter(([,v])=>v.changed).map(([k])=>k);
const unchanged=Object.entries(result.action).filter(([,v])=>!v.changed).map(([k])=>k);
assert.equal(unchanged.length,0,unchanged.join(","));
console.log(JSON.stringify({actionsExecuted:Object.keys(result.action).length,actionsChanged:changed.length,unchanged,conditions:Object.keys(result.condition).length,modes:Object.keys(result.mode).length,statuses:Object.keys(result.status).length,panicTypes:Object.keys(result.panic).length,triggersDispatched:Object.keys(result.trigger).length},null,2));
console.log('PASS registered action/condition/value/status/panic and direct event dispatch through compatibility runtime');
