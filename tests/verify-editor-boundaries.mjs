import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('js/editor_system.js','utf8');
const skill={name:'fixed',coinCount:1,coinPower:4,coins:[{effects:['keep']}]};
let saves=0;
const c={unitDatabase:[{skills:[skill]}],saveData(){saves++;},editingUnitIndex:0,editingSkillIndex:0,editSkillDetail(){}};
c.window=c;
vm.createContext(c);
vm.runInContext(source.slice(source.indexOf('window.updateSkillCoins ='),source.indexOf('window.editSinCost =')),c);
for(let round=0;round<10;round++){
 for(const n of [-1,0,0.1,1.5,101,1e12,Infinity,NaN,'','1e999','abc']){
    const before=JSON.stringify(skill),writes=saves;
    vm.runInContext('updateSkillCoins(value)',Object.assign(c,{value:n}),{timeout:300});
    assert.equal(JSON.stringify(skill),before);
    assert.equal(writes,saves);
 }
 for(const n of [100,6,1]){
    c.updateSkillCoins(String(n));
    assert.equal(skill.coins.length,n);
    assert.equal(skill.coinCount,n);
    assert.deepEqual(skill.coins[0].effects,['keep']);
 }
}
assert.equal(saves,30);
vm.runInContext(source.slice(source.indexOf('function cleanLabel('),source.indexOf('window.setDisplayName =')),c);
assert.equal(c.cleanLabel({value:'<>&"名字'.repeat(100)}),'名字'.repeat(30));
assert.equal(c.cleanLabel({value:'   ',defaultValue:'原名'}),'原名');
console.log('PASS: 110 rejected edits, 30 valid resizes, long and blank labels');
vm.runInContext(source.slice(source.indexOf('function outfitLabel('),source.indexOf('window.fillOutfits =')),c);
c.unitDatabase[0].officialId=10101;
c.unitDatabase[0].displayName='自定义外观';
c.SD_LIBRARY=[{id:'10101',name:'Base',src:'test.png'}];
assert.match(c.outfitControl({_outfit:'test.png'},'ally',0),/selected value="0">自定义外观/);
assert.equal(c.outfitLabel({name:'补充'}),'补充');
assert.equal((source.match(/min="1" max="9999" step="1" value="\$\{sM(in|ax)\}"/g)||[]).length,2);
const stage=fs.readFileSync('js/stage_view.js','utf8');
vm.runInContext(stage.slice(stage.indexOf('var CHIBI_INDEX'),stage.indexOf('function buildPips'))+
    stage.slice(stage.indexOf('function stageFigureHtml'),stage.indexOf('function renderStageSide')),c);
for (const u of [{name:'罗佳 泪锋之剑 EGO',displayName:'新名字'}, ...[10212,10411,11112,10512,10616].map(officialId=>({name:'test',officialId}))]){
    const before=JSON.stringify(u);
    const file=c.stageFigureHtml(u).match(/src="([^"]+)"/)?.[1];
    assert.ok(file && fs.existsSync(file),String(file));
    assert.equal(JSON.stringify(u),before);
    assert.match(c.stageFigureHtml({...u,avatar:'mine.png'}),/src="mine.png"/);
}
assert.equal(c.officialSdOf({name:'custom',displayName:'罗佳 泪锋之剑 EGO'}),'');
