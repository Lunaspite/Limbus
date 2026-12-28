/** All loaded skills: independent one-round simulation against a neutral validation target. */
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const logs=[], errors=[];
const ctx={console:{log(){},warn(){},error(e){errors.push(String(e));}},document:{getElementById(){return null;}},localStorage:{getItem(){return null;},setItem(){},removeItem(){}}};
ctx.window=ctx;vm.createContext(ctx);
for(const f of ['constants','core_logic','units_honglu','units_yukari','units_donquixote','units_official','battle_system'])vm.runInContext(fs.readFileSync('js/'+f+'.js','utf8'),ctx,{filename:f});
ctx.loadData();const units=ctx.unitDatabase.slice(), issues=[];
const target={name:'校验目标（仅测试）',type:'ABNO',level:60,baseHp:10000,hpGrowth:0,speedMin:1,speedMax:1,resistances:{slash:1,pierce:1,blunt:1},staggerThresholds:[],skills:[],passives:[]};
ctx.setBattlePlaybackSpeed(0);ctx.log=(m)=>logs.push(String(m));ctx.clearLog=()=>{};ctx.icon=()=>'';
for(const name of ['clashPanelStart','clashPanelRound','clashPanelCoinLoss','clashPanelEnd','updateBattleUI','saveTeamsState'])ctx[name]=()=>{};
const original=JSON.stringify(units);
let count=0;
for(let i=0;i<units.length;i++){
 const unit=units[i];
 for(let j=0;j<(unit.skills||[]).length;j++){
  ctx.unitDatabase=[unit,target];ctx.allyTeam=[];ctx.enemyTeam=[];
  const a=ctx.addToTeam('ally',0),b=ctx.addToTeam('enemy',1);
  a._selectedSkill=j;b._selectedSkill=-1;a._selectedTarget=0;b._selectedTarget=0;
  logs.length=errors.length=0;
  vm.runInContext('Math.random=()=>0.22',ctx);
  await ctx.startCombat();count++;
  const bad=errors.length||logs.some(l=>/回合流程异常|NaN|Infinity/.test(l))||[a,b].some(u=>!Number.isFinite(u.currentHp)||u.currentHp<0);
  if(bad)issues.push({unitIndex:i,skillIndex:j,error:errors[0]||logs.find(l=>/回合流程异常|NaN|Infinity/.test(l))||'invalid HP'});
 }
}
console.log(JSON.stringify({unitCount:units.length,skillCount:count,issues},null,2));
assert.equal(JSON.stringify(units),original,'模拟不得改写单位定义');
assert.equal(issues.length,0);
