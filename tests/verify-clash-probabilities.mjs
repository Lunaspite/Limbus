import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const c={console,localStorage:{getItem:()=>null,setItem(){}},document:{getElementById:()=>null}};
c.window=c;
vm.createContext(c);
for (const file of ['constants','core_logic','units_yukari','units_donquixote','units_official','battle_system','sd-library'])
    vm.runInContext(fs.readFileSync('js/'+file+'.js','utf8'),c);
c.loadData();
assert.equal(c.unitDatabase.length,163);   // 7 预设 + 157 官方基线 - 1 个被预设占锚（10305）
const stage=fs.readFileSync('js/stage_view.js','utf8');
vm.runInContext(stage.slice(stage.indexOf('var CHIBI_INDEX'),stage.indexOf('function buildPips')),c);
for (const unit of c.unitDatabase) assert.ok(fs.existsSync(unit.avatar||unit.chibi||c.officialSdOf(unit)),unit.name);
for (const item of c.SD_LIBRARY) assert.ok(fs.existsSync(item.src),item.src);
for(const name of ['alley','shelter','broadcast','office']) assert.ok(fs.existsSync('assets/official/core/battle/bg_'+name+'.webp'));
const unit=(currentSp=0)=>({currentSp,currentHp:100,statuses:{},skills:[],offenseLevel:50,defenseLevel:50});
const skill=(basePower,...powers)=>({type:'attack',basePower,coinCount:powers.length,coins:powers.map(x=>({coinType:x<0?'minus':'plus',coinPower:Math.abs(x)}))});
const odds=c.estimateClashOdds;
const near=(v,p)=>assert.ok(Math.abs(v-p)<1e-10,v+' vs '+p);
const u=unit(),s=skill(2,2),fixed=skill(3,0);
near(odds(s,u,s,u).win,.5);
near(odds(s,unit(45),fixed,u).win,.95);
near(odds(skill(4,-2),unit(45),fixed,u).win,.05);
near(odds(skill(2,2,2),u,fixed,u).win,.75+.25*.5);
near(odds(fixed,u,fixed,u).draw,1);
near(odds(skill(2,1),u,fixed,u).draw,Math.pow(.5,99));
near(odds(s,{...u,offenseLevel:56},fixed,u).win,1);
const a=unit();a.statuses.paralyze={potency:1,count:3};
const snapshot=JSON.stringify(a);
near(odds(s,a,fixed,u).win,0);
assert.equal(snapshot,JSON.stringify(a));
const b=unit();b.statuses.bleed={potency:100,count:2};
near(odds(s,b,fixed,u).draw,1);
c.setBattleRules({hitMode:'fixed'});
near(odds(s,u,fixed,u).win,1);
near(odds(s,u,s,u).draw,1);
c.setBattleRules({hitMode:'single'});
assert.equal(odds(s,u,s,u),null);
c.setBattleRules({moraleCoinBias:false});
near(odds(s,unit(45),fixed,u).win,.5);
c.setBattleRules({});
// Independent exhaustive sign enumeration via the real roller.
for(const n of [1,2,3,4,5,6]){
 const sk=skill(12,...[1,-4,3,-2,2,1].slice(0,n));
 const mass=new Map();
 for(let mask=0;mask<2**n;mask++){
    let bit=0;
    c.random=()=>mask&(1<<bit++) ? 0 : .999;
    vm.runInContext('Math.random=random',c);
    const {val}=c.rollSkill(sk,u,u,n,false);
    mass.set(val,(mass.get(val)||0)+2**-n);
 }
 const dist=c.rollSkill(sk,u,u,n,false,0,{left:10000});
 assert.equal(dist.length,mass.size);
 for(const [v,p] of dist) near(p,mass.get(v));
}
console.log('PASS: roster, art, 99-roll cap, full clash DP and 126 real roll sequences');
// Winning the first exchange grants enough power to force a second win.
const boost=skill(2,2);
boost.effects=[{trigger:'on_clash_win',action:'gain_status',params:{status_id:'power_up',potency_base:2}}];
const wall=skill(3,0,0);
near(odds(s,u,wall,u).win,.25);
near(odds(boost,u,wall,u).win,.5);
assert.deepEqual(u.statuses,{});
assert.equal(odds(s,u,fixed,u).label,'50.00%');
assert.equal(odds(s,unit(-45),fixed,u).cls,'chance-risk-1');
const extreme=skill(1,...Array(100).fill(1));
assert.equal(odds(extreme,u,extreme,u)?.win??0,0);
const ui=fs.readFileSync('js/editor_system.js','utf8');
vm.runInContext(ui.slice(ui.indexOf('function previewSlot'),ui.indexOf('function renderActionSlotExtras')),c);
const one={...unit(),skills:[s,fixed],_selectedSkill:0},two={...unit(),skills:[fixed]};
assert.match(c.slotChance(one,0,[one],[two],c.getBattleRules()),/50.00%/);
one._selectedSkill=-1;
assert.equal(c.slotChance(one,0,[one],[two],c.getBattleRules()),'');
c.setBattleRules({...c.getBattleRules(),multipleActions:true});one._actionSlotCount=2;
one._actionSlots=[{skill:0,target:0,targetSlot:0}];two._selectedTargetSlot=1;
assert.match(c.slotChance(one,1,[one],[two],{...c.getBattleRules(),multipleActions:true}),/50.00%/);
