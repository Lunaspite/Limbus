import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const clone=x=>JSON.parse(JSON.stringify(x));
const runtime=['js/constants.js','js/core_logic.js','js/battle_system.js'];
const content=['js/units_honglu.js','js/units_yukari.js','js/units_donquixote.js','js/units_official.js'];
function boot(files){
 const errors=[],writes=[];
 const s={console:{log(){},warn(){},error(e){errors.push(String(e));}},document:{getElementById(){return null;}},localStorage:{getItem(){return null;},setItem(k){writes.push(k);},removeItem(k){writes.push(k);}}};
 s.window=s;vm.createContext(s);
 files.forEach(f=>vm.runInContext(fs.readFileSync(f,'utf8'),s,{filename:f}));
 return {s,errors,writes};
}
const old=boot([...runtime,...content]);old.s.loadData();
const raw=clone({version:'39.1',units:old.s.unitDatabase,statuses:old.s.customStatusDatabase,panicTypes:[]});
const newHost=boot([...runtime,'engine/core.js','engine/formula-guard.js','engine/legacy-profile.js']);
const E=newHost.s.RuleEngine;
const vocab=E.profileVocabulary('legacy-round');
assert.deepEqual(Array.from(E.profiles()),['native','legacy-round']);
const normalized=E.validate(raw);
assert.equal(normalized.units.length,raw.units.length);
assert.equal(JSON.stringify(normalized.units),JSON.stringify(raw.units));
assert.equal(JSON.stringify(normalized.statuses),JSON.stringify(raw.statuses));
assert.equal(normalized.sourceVersion,'39.1');
const core=fs.readFileSync('js/core_logic.js','utf8'), battle=fs.readFileSync('js/battle_system.js','utf8');
const cases=(s)=>new Set([...s.matchAll(/^\s*case\s+'([a-z_]+)'/gm)].map(m=>m[1]));
const actionCases=cases(core.slice(core.indexOf('window.executeAction ='),core.indexOf('window.addToTeam =')));
const conditionCases=cases(core.slice(core.indexOf('window.checkCondition ='),core.indexOf('const SKILL_UNIT_TRIGGERS')));
const modes=new Set([...core.slice(core.indexOf('window.calculateDynamicValue ='),core.indexOf('window._currentSkillOf =')).matchAll(/mode\s*===\s*'([a-z_]+)'/g)].map(m=>m[1]));
assert.deepEqual([...Object.keys(vocab.actions)].sort(),[...actionCases].sort());
assert.deepEqual([...vocab.conditions].sort(),[...conditionCases,'none','all','any'].sort());
assert.deepEqual(Object.keys(vocab.valueModes).sort(),[...modes].sort());
const direct=boot(runtime);
const originalFns=['startCombat','executeAction','checkCondition','triggerEvents','calculateDynamicValue'];
const originalRefs=new Map(originalFns.map(k=>[k,newHost.s[k]]));
const touched={actions:new Set(),conditions:new Set(),triggers:new Set(),modes:new Set(),statuses:new Set()};
for(const [name,category,extract] of [
 ['executeAction','actions',a=>a[0]?.action],['checkCondition','conditions',a=>a[0]?.type],['triggerEvents','triggers',a=>a[0]],['calculateDynamicValue','modes',a=>a[1]?.[a[0]+'_mode']||'fixed'],['getStatusRuntime','statuses',a=>a[0]]
]){
 const prior=newHost.s[name];newHost.s[name]=function(...args){const x=extract(args);if(x)touched[category].add(x);return prior(...args);};
}
const seedMath=(s,seed)=>vm.runInContext(`Math.random=(()=>{let r=${seed>>>0}||1;return ()=>{r^=r<<13;r^=r>>>17;r^=r<<5;return (r>>>0)/4294967296;}})()`,s);
function graph(v,path='#',seen=new Map()){
 if(v===null||typeof v!=='object')return typeof v==='function'?undefined:v;
 if(seen.has(v))return {$ref:seen.get(v)};seen.set(v,path);
 if(Array.isArray(v))return v.map((x,i)=>graph(x,path+'/'+i,seen));
 return Object.fromEntries(Object.entries(v).filter(([,x])=>typeof x!=='function').map(([k,x])=>[k,graph(x,path+'/'+k.replace(/~/g,'~0').replace(/\//g,'~1'),seen)]));
}
function setupDirect(p,seed){
 const d=direct.s;seedMath(d,seed);d.log=()=>{};d.clearLog=()=>{};d.sleep=()=>Promise.resolve();d.icon=()=>'';d.saveTeamsState=()=>{};d.saveStatusData=()=>d.refreshStatusTypes();
 d.allyTeam=[];d.enemyTeam=[];d.unitDatabase=clone(p.units);d.customStatusDatabase=clone(p.statuses);d.customPanicDatabase=clone(p.panicTypes);d.battleGlobals={};
 // Re-initialize the constants map, then follow the ordinary old data and unit setup.
 vm.runInContext('for(const k of Object.keys(STATUS_TYPES)) if(!__base[k]) delete STATUS_TYPES[k];Object.assign(STATUS_TYPES,JSON.parse(JSON.stringify(__base)));',Object.assign(d,{__base:direct.base}));
 d.refreshStatusTypes();d.migrateStatusAxes();d.registerCustomPanicTypes();
 for(const side of ['ally','enemy'])p.roster[side].forEach((entry,i)=>{
  const u=d.addToTeam(side,entry.unit);u._compatId=side+'-'+i;
  for(const k of ['currentHp','currentSp','statuses','nextTurnStatuses'])if(entry.initial&&Object.hasOwn(entry.initial,k))u[k]=clone(entry.initial[k]);
 });
}
direct.base=vm.runInContext('JSON.parse(JSON.stringify(STATUS_TYPES))',direct.s);
let comparisons=0, selectedSkills=0, allRounds=0;
const fixtureStatuses=raw.statuses;
const compare=async(p,seed,plans)=>{
 const instance=E.create(p,seed);
 setupDirect(p,seed);
 const d=direct.s, logs=[];
 d.log=(m,t='info')=>logs.push({type:t,text:String(m).replace(/<[^>]*>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')});
 for(const commands of plans){
  if(instance.snapshot().phase!=='active')break;
  for(const u of [...d.allyTeam,...d.enemyTeam].filter(x=>x.currentHp>0)){
   const c=commands[u._compatId]||{};u._selectedSkill=c.skill??null;
   u._selectedTarget=c.target==null?null:(u.side==='ally'?d.enemyTeam:d.allyTeam).findIndex(t=>t._compatId===c.target);
  }
  const start=logs.length;await d.startCombat();
  const snap=await instance.round(commands);
  assert.equal(snap.error,null);
  const directRuntime=graph({ally:d.allyTeam,enemy:d.enemyTeam,globals:d.battleGlobals});
  assert.deepEqual(clone(snap.runtime),clone(directRuntime),'full runtime state mismatch');
  assert.deepEqual(clone(snap.log.filter(x=>x.round===snap.round).map(({type,text})=>({type,text}))),clone(logs.slice(start)),'round log mismatch');
  assert.ok(snap.units.every(u=>Number.isFinite(u.hp)&&Number.isFinite(u.maxHp)), 'nonfinite HP');
  allRounds++;
 }
 comparisons++;
 return instance;
};
// Every existing unit and every selectable skill, with a fresh selected action and an independent old execution.
// No synthesized legacy content: tests consume the repository's existing data only.
for(let i=0;i<raw.units.length;i++){
 const u=raw.units[i];
 for(let k=0;k<u.skills.length;k++){
  const p={profile:'legacy-round',version:1,name:'parity',units:[u,raw.units[(i+1)%raw.units.length]],statuses:fixtureStatuses,panicTypes:[],roster:{ally:[{unit:0}],enemy:[{unit:1}]},maxRounds:3};
  try{await compare(p,12345+i*101+k,[{'ally-0':{skill:k,target:'enemy-0'},'enemy-0':{skill:0,target:'ally-0'}}]);selectedSkills++;}catch(e){throw Error('Unit #'+i+' skill #'+k+': '+e.message,{cause:e});}
 }
}
// Multi-target, extended rounds, explicit wait and automatic selection.
for(const seed of [1,42,20261227]){
 const p={profile:'legacy-round',version:1,units:raw.units.slice(0,6),statuses:fixtureStatuses,panicTypes:[],roster:{ally:[{unit:0},{unit:1},{unit:2}],enemy:[{unit:3},{unit:4},{unit:5}]},maxRounds:8};
 await compare(p,seed,Array.from({length:8},(_,i)=>i===1?{'ally-0':{skill:-1}}:{}));
}
// Profiles do not leak game-state, panic definitions, or storage writes.
const p={profile:'legacy-round',version:1,units:raw.units.slice(0,2),statuses:fixtureStatuses,panicTypes:[{id:'custom_fixture',name:'测试',low:{turnStart:[['haste',1,1]]},panic:{allCoinsTails:true}}],maxRounds:2};
const a=E.create(p,18),b=E.create(p,18);
const prev=a.snapshot();await assert.rejects(a.round({'ally-0':{skill:999}}),/索引/);
assert.equal(JSON.stringify(a.snapshot()),JSON.stringify(prev));
const pa=await a.step('ally-0:0','enemy-0');assert.equal(pa.round,0);assert.equal(pa.current,'enemy-0');
await a.step(null);await b.round({'ally-0':{skill:0,target:'enemy-0'},'enemy-0':{skill:-1}});
assert.equal(JSON.stringify(a.snapshot()),JSON.stringify(b.snapshot()));
assert.equal(newHost.s.allyTeam.length,0);assert.equal(newHost.s.enemyTeam.length,0);
assert.equal(newHost.writes.length,0);assert.equal(direct.errors.length,0);assert.equal(newHost.errors.length,0);
assert.equal(newHost.s.startCombat,originalRefs.get('startCombat'));
const rejected=clone(p);rejected.units[0].skills[0].effects=[{trigger:'on_use',action:'heal_hp',params:{value_mode:'expression',value_formula:'self.constructor.constructor("return 1")()'}}];
assert.throws(()=>E.validate(rejected),/禁止|不安全/);
assert.throws(()=>E.validate({...p,units:[{...p.units[0],skills:[{name:'x',type:'unknown'}]}]}),/未知技能类型/);
assert.throws(()=>newHost.s.LegacyFormulaGuard.validate('context["constructor"]'),/禁止/);
assert.throws(()=>newHost.s.LegacyFormulaGuard.validate('random();alert(1)'),/不安全/);
const registryCounts={actions:Object.keys(vocab.actions).length,conditions:vocab.conditions.length,triggers:Object.keys(vocab.triggers).length,valueModes:Object.keys(vocab.valueModes).length,statuses:vocab.statusIds.length,panicTypes:vocab.panicTypes.length};
const fired=Object.fromEntries(Object.entries(touched).map(([k,v])=>[k,[...v].sort()]));
const unobserved={actions:Object.keys(vocab.actions).filter(x=>!touched.actions.has(x)),conditions:vocab.conditions.filter(x=>!touched.conditions.has(x)),triggers:Object.keys(vocab.triggers).filter(x=>!touched.triggers.has(x)),modes:Object.keys(vocab.valueModes).filter(x=>!touched.modes.has(x))};
console.log(JSON.stringify({registryCounts,units:raw.units.length,skills:selectedSkills,comparisons,rounds:allRounds,observed:Object.fromEntries(Object.entries(touched).map(([k,v])=>[k,v.size])),unobserved},null,2));
console.log('PASS legacy profile: full data fidelity, all skill selections, independent seeded full state/log parity, multi-unit rounds, isolation, input validation');
