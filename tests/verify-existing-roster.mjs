import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const store = new Map();
const ctx = {console:{log(){},warn(){},error(){}},document:{getElementById(){return null;}},localStorage:{
    getItem(k){return store.get(k) ?? null;},setItem(k,v){store.set(k,String(v));},removeItem(k){store.delete(k);}
}};
ctx.window=ctx;vm.createContext(ctx);
for(const f of ['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/units_official.js']) {
    vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f});
}
ctx.loadData();
const original = ctx.unitDatabase.map(u=>u.name);
assert.ok(original.length > 100);
assert.ok(!original.some(name=>name.startsWith('演示 ·')));
ctx.clearTeams();ctx.populateExistingTeams();
assert.equal(ctx.allyTeam.length,1);assert.equal(ctx.enemyTeam.length,1);
assert.notEqual(ctx.allyTeam[0].name,ctx.enemyTeam[0].name);
assert.ok(original.includes(ctx.allyTeam[0].name));
assert.ok(original.includes(ctx.enemyTeam[0].name));
assert.equal(ctx.unitDatabase.length,original.length);
// 模拟旧存档中的两条演示数据和用户自己的名称相似但不属于演示的单位。
ctx.saveData();
const key='lc_sim_units_v40';
const raw=JSON.parse(store.get(key));
const custom={...raw[0], name:'演示 · 用户自建单位', officialId:null, _src:undefined};
const oldA={...custom,name:'演示 · 哨站守卫'}, oldB={...custom,name:'演示 · 巡逻机关',demoUnit:true};
store.set(key,JSON.stringify([...raw,custom,oldA,oldB]));
store.set(ctx.TEAMS_STORAGE_KEY,JSON.stringify({ally:[{name:oldA.name}],enemy:[{name:oldB.name}]}));
ctx.loadData();assert.ok(ctx.unitDatabase.some(u=>u.name===custom.name));
assert.ok(!ctx.unitDatabase.some(u=>ctx.isRetiredDemoUnit(u)));
assert.equal(JSON.parse(store.get(key)).length,raw.length+1);
assert.ok(ctx.loadTeamsState());assert.equal(ctx.allyTeam.length,1);assert.equal(ctx.enemyTeam.length,1);
assert.ok(original.includes(ctx.allyTeam[0].name));assert.ok(original.includes(ctx.enemyTeam[0].name));
assert.ok(!ctx.isRetiredDemoUnit(ctx.allyTeam[0]));assert.ok(!ctx.isRetiredDemoUnit(ctx.enemyTeam[0]));
// 主动清空编队后不应重新填充。
store.set(ctx.TEAMS_STORAGE_KEY,JSON.stringify({ally:[],enemy:[]}));
assert.ok(ctx.loadTeamsState());assert.equal(ctx.allyTeam.length,0);assert.equal(ctx.enemyTeam.length,0);
// 已标记敌人优先，但不改写数据库。
ctx.unitDatabase.find(u=>u.name===custom.name).isEnemy=true;
ctx.populateExistingTeams();assert.equal(ctx.enemyTeam[0].name,custom.name);
console.log('PASS: 现有单位总数 '+original.length+'、无新建演示单位、旧演示存档定向迁移、用户自建单位保留、敌人优先、空队保留。');
