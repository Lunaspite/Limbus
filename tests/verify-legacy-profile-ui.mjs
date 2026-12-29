import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
class Element {
  constructor(tag='div') { this.tagName=tag;this.children=[];this.dataset={};this.style={};this.attributes={};this.classList={toggle(){}};this.listeners={};this.hidden=false;this._value='';this.textContent=''; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children=[...nodes];this._value=''; }
  setAttribute(k,v) {this.attributes[k]=v;}
  removeAttribute(k) {delete this.attributes[k];}
  addEventListener(k,f) {this.listeners[k]=f;}
  get value(){return this._value|| (this.tagName==='select'&&this.children[0]?.value)||'';}
  set value(v){this._value=String(v);}
  get options(){return this.children;}
  click(){if(!this.disabled){return this.onclick?.();}}
  find(fn){if(fn(this))return this;for(const c of this.children){const r=c?.find?.(fn);if(r)return r;}}
}
const html=fs.readFileSync('engine/compat.html','utf8');
const nodes=new Map([...html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"/g)].map(m=>[m[2],new Element(m[1])]));
const nav=['battle','editor','vocab'].map(view=>Object.assign(new Element('button'),{dataset:{view}}));
const $=id=>nodes.get(id)||null;
$('compat-seed').value='42';const ctx={document:{getElementById:$,querySelectorAll:()=>nav,createElement:t=>new Element(t),createTextNode:t=>Object.assign(new Element('text'),{textContent:t})},localStorage:{getItem:()=>null,setItem:()=>{throw Error('unexpected write');}},console,URL,Blob,setTimeout};
ctx.window=ctx;vm.createContext(ctx);
for(const f of ['js/constants.js','js/core_logic.js','js/units_yukari.js','js/units_donquixote.js','js/units_official.js','js/battle_system.js','engine/core.js','engine/formula-guard.js','engine/legacy-profile.js','engine/builtin-roster.js','engine/compat-ui.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f});
assert.equal($('compat-teams').children.length,2);
assert.equal($('compat-commands').children.length,2);
const builtin=ctx.WorkbenchRoster.create();
assert.ok(builtin.units.length>100);
assert.ok($('compat-teams').find(x=>x.textContent===builtin.units[builtin.roster.enemy[0].unit].name));
assert.equal(ctx.unitDatabase.length,0,'must not overwrite simulator runtime');
await $('compat-step').click();assert.match($('compat-round').textContent,/1/);
assert.ok($('compat-log').children.length);
nav[1].click();assert.equal($('compat-editor').hidden,false);
assert.equal($('compat-json'),null);
assert.match($('compat-roster-source').textContent,/暂无专用敌人|专用敌人优先列出/);
$('compat-example').click();assert.ok($('compat-roster').find(x=>x.textContent==='巡航机械'));
$('compat-builtin').click();assert.ok($('compat-roster').find(x=>x.textContent===builtin.units[0].name));
const p={units:['自定义测试单位','测试目标'].map(name=>({name,type:'HUMAN',level:10,baseHp:100,speedMinBase:1,speedMaxBase:2,skills:[{name:'测试',type:'attack',basePower:4,coinPower:2,coinCount:1,coins:[{coinType:'plus',coinPower:2,effects:[]}],effects:[]}],passives:[]}))};
await $('compat-file').onchange({target:{files:[{size:1,text:async()=>JSON.stringify({version:'39.1',units:p.units,statuses:[],panicTypes:[]})}],value:'file'}});
assert.match($('compat-notice').textContent,/导入成功/);
$('compat-apply').click();assert.equal($('compat-battle').hidden,false);
assert.ok($('compat-teams').find(x=>x.textContent==='自定义测试单位'));
nav[2].click();assert.equal($('compat-vocab').hidden,false);
$('compat-search').value='动作';$('compat-search').oninput();
assert.ok($('compat-catalog').find(x=>x.textContent===ctx.RuleEngine.profileVocabulary('legacy-round').actions.gain_shield.name));
console.log('PASS compatibility UI DOM: initial load, full round, raw library import, apply, searchable catalog');
