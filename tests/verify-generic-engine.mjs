import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const sandbox=vm.createContext({});
for(const f of ['engine/core.js','engine/packs.js'])vm.runInContext(fs.readFileSync(f,'utf8'),sandbox);
const {RuleEngine:E,RulePacks:P}=sandbox;
const clone=x=>JSON.parse(JSON.stringify(x));
const fixture=()=>({version:1,name:'test',maxRounds:3,statuses:[{id:'mark',name:'标记',maxPotency:4,maxCount:2,decay:'roundEnd',hooks:{roundEnd:[{action:'damage',target:'self',amount:2}]}}],skills:[
{id:'attack',name:'攻击',cost:1,effects:[{action:'damage',target:'enemy',amount:10},{action:'status',target:'enemy',status:'mark',potency:3,count:2}]},
{id:'defend',name:'防御',cost:0,effects:[{action:'guard',target:'self',amount:8},{action:'heal',target:'self',amount:2}]},
{id:'burst',name:'爆发',cost:0,effects:[{action:'damage',target:'allEnemies',amount:5,when:{kind:'all',items:[{kind:'compare',subject:'target',metric:'count',status:'mark',op:'>=',value:2},{kind:'compare',subject:'target',metric:'potency',status:'mark',op:'>=',value:3}]}}]},
{id:'clear',name:'净化',cost:0,effects:[{action:'removeStatus',target:'self',status:'mark'},{action:'resource',target:'self',amount:4}]}
],units:[{id:'a',name:'A',team:'A',hp:40,speed:9,resource:1,maxResource:5,regen:0,skills:['attack','burst','defend']},{id:'b',name:'B',team:'B',hp:40,speed:5,resource:0,maxResource:5,regen:0,skills:['defend','clear']},{id:'c',name:'C',team:'B',hp:40,speed:1,resource:0,maxResource:5,regen:0,skills:['defend','clear']}]});
let b=E.create(fixture(),99),s=b.snapshot();assert.equal(s.current,'a');assert.equal(s.round,1);
assert.throws(()=>b.step('clear'),/技能/);assert.throws(()=>b.step('attack','a'),/阵营/);assert.equal(JSON.stringify(b.snapshot()),JSON.stringify(s));
s=b.step('attack','b');assert.equal(s.units[1].hp,30);assert.equal(s.units[1].statuses.mark.count,2);assert.equal(s.units[0].resource,0);assert.equal(s.current,'b');
s=b.step('defend');assert.equal(s.units[1].guard,8);assert.equal(s.units[1].hp,32);
s=b.step(null);assert.equal(s.round,2);assert.equal(s.units[1].statuses.mark.count,1);assert.equal(s.units[1].guard,0);assert.equal(s.units[1].hp,32);
s=b.step('burst');assert.equal(s.units[1].hp,32); // count < 2, despite potency 3
s=b.step('clear');assert.equal(s.units[1].resource,4);assert.equal(s.units[1].statuses.mark,undefined);
s=b.step('clear');assert.equal(s.round,3);
for(let i=0;i<4&&b.snapshot().phase==='active';i++)b.auto();assert.equal(b.snapshot().phase,'ended');
const p=fixture();p.skills[0].effects[0].target='allEnemies';b=E.create(p);s=b.step('attack');assert.equal(s.units[1].hp,30);assert.equal(s.units[2].hp,30);
const wrong=fixture();wrong.skills[0].effects[0].action='arbitrary';assert.throws(()=>E.validate(wrong),/不支持/);
const ref=fixture();ref.units[0].skills=['missing'];assert.throws(()=>E.validate(ref),/引用/);
const typo=fixture();typo.skills[0].effects[1].status='missing';assert.throws(()=>E.validate(typo),/未知状态/);
const dup=fixture();dup.units[1].id='a';assert.throws(()=>E.validate(dup),/重复/);
const loose=fixture();loose.units[0].hp=Infinity;assert.throws(()=>E.validate(loose),/整数/);
const result=p=>{const a=E.create(p,42);for(let i=0;i<2000&&a.snapshot().phase==='active';i++)a.auto();return a.snapshot();};
for(const p of Object.values(P)){const a=result(p),b=result(p);assert.equal(JSON.stringify(a),JSON.stringify(b));assert.equal(a.phase,'ended');assert.ok(a.log.length>0);}
const copy=E.create(fixture());const external=copy.snapshot();external.units[0].hp=0;assert.equal(copy.snapshot().units[0].hp,40);
const original=fixture();E.create(original).step('attack','b');assert.equal(original.units[1].hp,40);
assert.ok(!/\b(document|window|localStorage|fetch)\b/.test(fs.readFileSync('engine/core.js','utf8').split('\n').slice(1).join('\n')));
console.log('PASS generic engine: validation, isolated state, deterministic simulation, conditions, targets, hooks, resources, guards, victory/limits and all original packs');
