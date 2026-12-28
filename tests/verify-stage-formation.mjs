import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const stage = {style:{setProperty(k,v){this[k]=v}}};
const ally={innerHTML:''}, enemy={innerHTML:''};
const context={document:{readyState:'loading',addEventListener(){},getElementById(id){
    return {'battle-stage':stage,'stage-ally':ally,'stage-enemy':enemy}[id]||null;
}},unitDatabase:[]};
context.window=context;
vm.createContext(context);
vm.runInContext(fs.readFileSync('js/stage_view.js','utf8'),context);
const units=(n,side)=>Array.from({length:n},(_,i)=>({name:side+i}));
function verify(side,arr){
    const rows=side.innerHTML.split('<div class="stage-row">').slice(1);
    assert.equal(rows.length,Math.ceil(arr.length/4));
    for(let i=0;i<rows.length;i++){
        const names=[...rows[i].matchAll(/title="([^（]+)（/g)].map(m=>m[1]);
        assert.deepEqual(names,arr.slice(i*4,i*4+4).map(u=>u.name));
    }
}
for(const [a,b] of [[0,0],[1,4],[4,5],[9,6],[12,13]]){
    context.allyTeam=units(a,'a'); context.enemyTeam=units(b,'b');
    context.renderBattleStage();
    verify(ally,context.allyTeam);verify(enemy,context.enemyTeam);
    assert.equal(stage.style['--rank-count'],String(Math.max(1,Math.ceil(Math.max(a,b)/4))));
}
const css=fs.readFileSync('css/combat-layout.css','utf8');
assert.match(css,/clamp\(54px,7\.2vw,75\.6px\)/);
assert.match(css,/clamp\(32\.4px,10\.2vw,58\.8px\)/);
assert.match(css,/justify-content:flex-end;\s*padding:0 0 var\(--ground-padding\)/);
console.log('PASS: empty, single, four, five, multiple ranks; team order, rank count and compact CSS anchors');
