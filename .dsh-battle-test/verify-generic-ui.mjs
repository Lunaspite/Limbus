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
  click(){if(!this.disabled){this.onclick?.();this.listeners.click?.();}}
  find(fn){if(fn(this))return this;for(const c of this.children){const r=c?.find?.(fn);if(r)return r;}}
}
const html=fs.readFileSync('engine/index.html','utf8');
const nodes=new Map([...html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"/g)].map(m=>[m[2],new Element(m[1])]));
const nav=['battle','editor','story'].map(view=>Object.assign(new Element('button'),{dataset:{view}}));
const $=id=>{assert.ok(nodes.has(id),'Missing HTML id '+id);return nodes.get(id);};
$('seed').value='42';const store=new Map();
const ctx=vm.createContext({document:{getElementById:$,querySelectorAll:()=>nav,createElement:t=>new Element(t),createTextNode:t=>Object.assign(new Element('text'),{textContent:t})},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},console,URL,Blob,setTimeout});
for(const f of ['engine/core.js','engine/packs.js','engine/ui.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
assert.match($('actor-name').textContent,/伊芙/);
assert.equal($('teams').children.length,2);
$('step-btn').click();assert.match($('actor-name').textContent,/潮汐/);
nav[1].click();assert.equal($('editor-view').hidden,false);
const skillsNav=$('editor-nav').find(e=>e.textContent==='技能 · 6');assert.ok(skillsNav);skillsNav.click();
const amountLabel=$('editor-form').find(e=>e.tagName==='label'&&e.textContent==='固定数值');
assert.ok(amountLabel);
const input=amountLabel.children[0];input.value='23';input.listeners.change();
$('apply-btn').click();assert.match($('notice').textContent,/校验通过/);
assert.equal(JSON.parse(store.get('turn-rule-pack-v1')).skills[0].effects[0].amount,23);
nav[2].click();$('story-start').click();$('finish-btn').click();
assert.equal($('story-view').hidden,false);assert.ok($('story-result').textContent.length>0);
console.log('PASS generic UI DOM adapter: initial render, attack, editor change/apply, local storage, narrative routing and result');
