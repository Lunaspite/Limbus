/** Read-only inventory of the actual loaded database; counts definitions, not source accuracy. */
import fs from 'node:fs';
import vm from 'node:vm';
const c={console:{log(){},warn(){},error(){}},localStorage:{getItem:()=>null,setItem(){}},document:{getElementById:()=>null}};
c.window=c;
vm.createContext(c);
for(const file of ['constants','core_logic','units_yukari','units_donquixote','units_official']){
    vm.runInContext(fs.readFileSync('js/'+file+'.js','utf8'),c);
}
c.loadData();
const rows=c.unitDatabase.map(u=>{
    const skills=u.skills||[], passives=u.passives||[];
    const effects=s=> (s.effects||[]).length+(s.coins||[]).reduce((sum,coin)=>sum+(coin.effects||[]).length,0);
    return {
        name:u.name, id:u.officialId??null, group:u._src==='official'?'imported':'preset',
        source:u.sourceUrl||null, review:u.sourceStatus||'unreviewed',
        skills:skills.length, skillEffects:skills.reduce((sum,s)=>sum+effects(s),0),
        withEffects:skills.filter(s=>effects(s)>0).length,
        passives:passives.length, passiveEffects:passives.reduce((sum,p)=>sum+(p.effects||[]).length,0),
        missingCoins:skills.filter(s=>s.coinCount>0 && (s.coins||[]).length!==s.coinCount).length
    };
});
const summary=Object.fromEntries(['preset','imported'].map(g=>{
    const us=rows.filter(u=>u.group===g);
    return [g,{units:us.length,skills:us.reduce((n,u)=>n+u.skills,0),skillEffects:us.reduce((n,u)=>n+u.skillEffects,0),withEffects:us.reduce((n,u)=>n+u.withEffects,0),missingCoins:us.reduce((n,u)=>n+u.missingCoins,0),withSource:us.filter(u=>u.source).length}];
}));
console.log(JSON.stringify({summary,rows},null,2));
