/* global RuleEngine, RulePacks */
(function(){
  'use strict';
  const $=id=>document.getElementById(id), clone=x=>JSON.parse(JSON.stringify(x)), V=RuleEngine.vocabulary;
  const names={self:'自身',enemy:'单个敌方',ally:'单个友方',allEnemies:'全体敌方',allAllies:'全体友方',damage:'伤害',heal:'治疗',guard:'护盾',resource:'资源',status:'添加状态',removeStatus:'移除状态',hp:'生命值',hpPercent:'生命百分比',round:'回合数',potency:'状态强度',count:'状态层数',roundStart:'回合开始',beforeAction:'行动前',afterAction:'行动后',roundEnd:'回合结束',none:'不衰减',compare:'比较条件',all:'全部满足',any:'任一满足',target:'效果目标'};
  const label=x=>names[x]||x;
  const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=String(txt);return n;};
  const button=(text,fn,cls)=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;};
  function notice(text,error=false){$('notice').hidden=!text;$('notice').textContent=text;$('notice').classList.toggle('error',error);}
  let key='expedition', pack=clone(RulePacks.expedition), draft=clone(pack), battle, selected=null, section='pack', storyActive=false, storyOutcome=null;
  const titles={battle:['战斗实验','选择规则包，配置行动并观察每一次规则结算。'],editor:['规则编辑','通过可视化表单定义角色、技能、状态与触发条件。'],story:['叙事实例','选择出战，战斗结果将决定结局。']};
  function show(view){for(const k of Object.keys(titles)){$(k+'-view').hidden=k!==view;}document.querySelectorAll('[data-view]').forEach(b=>{if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});$('page-title').textContent=titles[view][0];$('page-description').textContent=titles[view][1];notice('');if(view==='editor')renderEditor();if(view==='story')renderStory();}
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.view)));
  function seed(){return Number($('seed').value);}
  function reset(){battle=RuleEngine.create(pack,seed());selected=null;renderBattle();}
  function changePack(next){let p;if(next==='custom'){try{p=JSON.parse(localStorage.getItem('turn-rule-pack-v1'));if(!p)throw Error('没有已保存的自定义规则包');p=RuleEngine.validate(p);}catch(e){notice(e.message,true);$('pack-select').value=key;return;}}else p=clone(RulePacks[next]);key=next;pack=p;draft=clone(p);$('pack-select').value=key;storyActive=false;storyOutcome=null;reset();renderEditor();renderStory();notice('');}
  $('pack-select').addEventListener('change',e=>changePack(e.target.value));
  function snapshot(){return battle.snapshot();}
  function renderBattle(){
    const s=snapshot(), current=s.units.find(u=>u.id===s.current);
    $('battle-name').textContent=pack.name;$('round-number').textContent=String(s.round).padStart(2,'0');$('battle-phase').textContent=s.phase==='active'?'进行中':s.winner?s.winner+' 获胜':'平局';$('teams').replaceChildren();
    [...new Set(s.units.map(u=>u.team))].forEach((team,i)=>{
      const group=el('section','team'+(i?' enemy':'')), us=s.units.filter(x=>x.team===team),h=el('h3','',team);h.append(el('span','',us.filter(u=>u.hp>0).length+'/'+us.length));group.append(h);
      us.forEach(u=>{const card=el('article','unit'+(u.id===s.current?' active':'')+(!u.hp?' dead':'')),top=el('div','unit-top');top.append(el('span','unit-name',u.name),el('small','',u.id===s.current?'行动中':'速度 '+u.speed));const ml=el('div','meter-label');ml.append(el('span','','生命'),el('span','',u.hp+' / '+u.maxHp));const meter=el('div','meter'),fill=el('span');fill.style.width=(100*u.hp/u.maxHp)+'%';meter.append(fill);meter.setAttribute('role','progressbar');meter.setAttribute('aria-label',u.name+' 生命');meter.setAttribute('aria-valuemin','0');meter.setAttribute('aria-valuemax',u.maxHp);meter.setAttribute('aria-valuenow',u.hp);const meta=el('div','unit-meta');meta.append(el('span','tag','资源 '+u.resource+'/'+u.maxResource),el('span','tag','护盾 '+u.guard));Object.entries(u.statuses).forEach(([id,st])=>meta.append(el('span','tag status',(pack.statuses.find(x=>x.id===id)?.name||id)+' '+st.potency+' / '+st.count)));card.append(top,ml,meter,meta);group.append(card);});$('teams').append(group);
    });
    $('actor-name').textContent=current?current.name:'战斗结束';$('actor-resource').textContent=current?'可用资源 '+current.resource:'';
    const controls=$('skills');controls.replaceChildren();
    if(current){if(!s.legal.includes(selected))selected=s.legal[0]||null;current.skills.forEach(id=>{const sk=pack.skills.find(x=>x.id===id),b=button(sk.name,()=>{selected=id;renderBattle();},'skill'+(selected===id?' selected':''));b.disabled=!s.legal.includes(id);b.setAttribute('aria-pressed',selected===id);b.append(el('span','','消耗 '+sk.cost+' · '+sk.effects.map(e=>label(e.action)).join(' / ')));controls.append(b);});}else selected=null;
    const select=$('target-select'),previous=select.value;select.replaceChildren();const sk=pack.skills.find(x=>x.id===selected);const single=sk?.effects.filter(e=>['enemy','ally'].includes(e.target)).map(e=>e.target)||[];
    const candidates=current?s.units.filter(u=>u.hp>0&&(single.includes(u.team===current.team?'ally':'enemy'))):[];
    if(!candidates.length){const opt=el('option','','自动选择');opt.value='';select.append(opt);}else candidates.forEach(u=>{const opt=el('option','',u.name);opt.value=u.id;select.append(opt);});if(candidates.some(u=>u.id===previous))select.value=previous;select.disabled=!candidates.length;
    $('step-btn').disabled=!current||!selected;$('wait-btn').disabled=!current;$('auto-btn').disabled=!current;$('finish-btn').disabled=!current;
    const log=$('log');log.replaceChildren();s.log.slice(-200).forEach(v=>{const n=el('div','event '+v.type);n.append(el('small','','R'+v.round),document.createTextNode(v.text));log.append(n);});log.scrollTop=log.scrollHeight;
    if(storyActive&&s.phase==='ended'){storyActive=false;storyOutcome=s;show('story');}
  }
  function attempt(fn){try{fn();notice('');}catch(e){notice(e.message,true);}}
  function advanceOpponent(){if(!storyActive)return;for(let i=0;i<pack.units.length*pack.maxRounds;i++){const s=snapshot(),u=s.units.find(x=>x.id===s.current);if(!u||u.team===pack.story.playerTeam)break;battle.auto();}}
  $('step-btn').onclick=()=>attempt(()=>{battle.step(selected,$('target-select').value||null);advanceOpponent();selected=null;renderBattle();});
  $('wait-btn').onclick=()=>attempt(()=>{battle.step(null);advanceOpponent();selected=null;renderBattle();});
  $('auto-btn').onclick=()=>attempt(()=>{battle.auto();advanceOpponent();selected=null;renderBattle();});
  $('finish-btn').onclick=()=>attempt(()=>{for(let i=0;i<pack.maxRounds*pack.units.length&&snapshot().phase==='active';i++)battle.auto();renderBattle();});
  $('reset-btn').onclick=()=>attempt(reset);
  function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  $('log-export').onclick=()=>download('battle-log.json',snapshot());
  function renderStory(result=storyOutcome){const narrative=pack.story||RulePacks.story.story;$('story-title').textContent=narrative.title;$('story-text').textContent=narrative.intro;$('story-result').textContent=result?(result.winner===narrative.playerTeam?narrative.win:narrative.lose):'';}
  $('story-start').onclick=()=>attempt(()=>{if(!pack.story)changePack('story');storyOutcome=null;storyActive=true;reset();advanceOpponent();renderBattle();if(storyActive)show('battle');});
  // Schema-backed editing. Every runtime configuration field is editable without code.
  const fields={pack:'规则包',units:'单位',skills:'技能',statuses:'状态',story:'叙事'};
  function field(obj,prop,caption,type='text',values=null,rerender=false){
    const wrap=el('label','field',caption);let control;
    if(!values && type!=='number' && !['name','title'].includes(prop)) {
      const templates={intro:['旅程开始了。','两支队伍在路口相遇。'],win:['你赢得了战斗。','道路重新开放。'],lose:['队伍暂时撤离。','旅程在此结束。']};
      values=[...new Set([obj[prop],...(templates[prop]||[])])];
    }
    if(values){control=el('select');values.forEach(v=>{const pair=Array.isArray(v)?v:[v,label(v)],o=el('option','',pair[1]);o.value=pair[0];control.append(o);});if(!values.some(v=>(Array.isArray(v)?v[0]:v)===obj[prop])&&obj[prop]!==undefined){const old=el('option','','未知引用：'+obj[prop]);old.value=obj[prop];control.append(old);}}
    else {control=el('input');control.type=type;if(type==='number'){control.step='any';control.min='-99999999';control.max='99999999';}else control.setAttribute('data-display-name','');}
    control.value=obj[prop]??'';control.addEventListener('change',()=>{
      if(type==='number' && (control.value==='' || !Number.isFinite(Number(control.value)) || Math.abs(Number(control.value))>99999999)){
        control.value=obj[prop]??'';return;
      }
      obj[prop]=type==='number'?Number(control.value):control.value;if(rerender)renderEditor();});wrap.append(control);return wrap;
  }
  function grid(...children){const g=el('div','field-grid');g.append(...children);return g;}
  function heading(txt){return el('h3','subheading',txt);}
  const options=key=>draft[key].map(x=>[x.id,x.name]);
  function defaultCondition(){return {kind:'compare',subject:'self',metric:'hpPercent',op:'>=',value:50};}
  function conditionEditor(parent,e,prop='when',depth=0){
    const box=el('div','nested');parent.append(box);const c=e[prop];
    if(!c){box.append(button('+ 添加条件',()=>{e[prop]=defaultCondition();renderEditor();}));return;}
    const row=el('div','row');row.append(el('strong','','触发条件'),button('移除条件',()=>{if(Array.isArray(e))e.splice(prop,1);else delete e[prop];renderEditor();},'danger small'));box.append(row);
    const kind=el('select');for(const v of ['compare','all','any']){const o=el('option','',label(v));o.value=v;kind.append(o);}kind.value=c.kind;
    kind.onchange=()=>{e[prop]=kind.value==='compare'?defaultCondition():{kind:kind.value,items:[defaultCondition()]};renderEditor();};const klabel=el('label','field','组合方式');klabel.append(kind);box.append(klabel);
    if(c.kind==='compare'){const g=grid(field(c,'subject','读取对象','text',['self','target']),field(c,'metric','数值类型','text',V.metrics,true),field(c,'op','比较符','text',V.operators),field(c,'value','比较值','number'));box.append(g);if(['potency','count'].includes(c.metric)){if(!c.status)c.status=draft.statuses[0]?.id||'';box.append(field(c,'status','状态','text',options('statuses')));}return;}
    c.items.forEach((child,i)=>conditionEditor(box,c.items,i,depth+1));
    if(depth<5)box.append(button('+ 子条件',()=>{c.items=c.items.filter(Boolean);c.items.push(defaultCondition());renderEditor();},'small'));

  }
  function addEffect(es){es.push({action:'damage',target:'self',amount:5});renderEditor();}
  function effectsEditor(parent,es,hook=false){
    es.forEach((e,i)=>{const box=el('div','nested'),r=el('div','row');r.append(el('strong','','效果 '+(i+1)),button('删除效果',()=>{es.splice(i,1);renderEditor();},'danger small'));box.append(r);
      const type=el('select');V.actions.forEach(v=>{const opt=el('option','',label(v));opt.value=v;type.append(opt);});type.value=e.action;type.onchange=()=>{e.action=type.value;if(['status','removeStatus'].includes(e.action)){e.status=draft.statuses[0]?.id||'';e.potency=1;e.count=1;}else{e.amount=5;e.roll=0;}renderEditor();};const tl=el('label','field','动作');tl.append(type);
      box.append(grid(tl,field(e,'target','作用范围','text',hook?['self','allEnemies','allAllies']:V.targets)));
      if(['status','removeStatus'].includes(e.action)){box.append(grid(field(e,'status','状态引用','text',options('statuses')),...(e.action==='status'?[field(e,'potency','增加强度','number'),field(e,'count','增加层数','number')]:[])));}
      else {if(e.roll===undefined)e.roll=0;box.append(grid(field(e,'amount','固定数值','number'),field(e,'roll','随机附加上限（0 = 无）','number')));}
      conditionEditor(box,e);parent.append(box);
    });parent.append(button('+ 添加效果',()=>addEffect(es),'small'));
  }
  const openItems=new Set();
  function itemCard(item,list,body){const d=el('details','item');d.open=openItems.has(item);d.addEventListener('toggle',()=>{if(d.open)openItems.add(item);else openItems.delete(item);});const sum=el('summary','',item.name);d.append(sum,body,button('删除此项',()=>{list.splice(list.indexOf(item),1);renderEditor();},'danger small'));return d;}
  function unique(prefix,list){let i=1;while(list.some(x=>x.id===prefix+i))i++;return prefix+i;}
  function renderEditor(){
    const nav=$('editor-nav');nav.replaceChildren();Object.keys(fields).forEach(k=>nav.append(button(fields[k]+(Array.isArray(draft[k])?' · '+draft[k].length:''),()=>{section=k;renderEditor();},section===k?'active':'')));$('edit-heading').textContent=fields[section];const f=$('editor-form');f.replaceChildren();
    if(section==='pack'){f.append(grid(field(draft,'name','规则包名称'),field(draft,'maxRounds','回合上限','number')));f.append(heading('速度高的单位先行动，每回合自动恢复资源。'));return;}
    if(section==='story'){if(!draft.story){f.append(button('+ 添加叙事',()=>{draft.story={title:'新故事',intro:'故事开端',win:'获胜结局',lose:'失败结局',playerTeam:draft.units[0]?.team||''};renderEditor();}));return;}f.append(grid(field(draft.story,'title','章节标题'),field(draft.story,'intro','开篇文字'),field(draft.story,'win','胜利结局'),field(draft.story,'lose','失败或平局结局'),field(draft.story,'playerTeam','玩家阵营','text',[...new Set(draft.units.map(u=>u.team))])));f.append(button('移除叙事',()=>{delete draft.story;renderEditor();},'danger'));return;}
    const list=draft[section];
    list.forEach(item=>{
      const body=el('div');body.append(grid(field(item,'name','显示名称')));
      if(section==='units'){body.append(grid(field(item,'team','阵营','text',[...new Set([...draft.units.map(u=>u.team),'阵营一','阵营二'])]),field(item,'hp','最大生命','number'),field(item,'speed','速度','number'),field(item,'resource','初始资源','number'),field(item,'maxResource','资源上限','number'),field(item,'regen','每回合恢复','number')));body.append(heading('装备技能'));const box=el('select');box.multiple=true;box.setAttribute('aria-label','装备技能');draft.skills.forEach(sk=>{const o=el('option','',sk.name);o.value=sk.id;o.selected=item.skills.includes(sk.id);box.append(o);});box.onchange=()=>{item.skills=Array.from(box.selectedOptions,o=>o.value);};body.append(box);}
      if(section==='skills'){body.append(grid(field(item,'cost','资源消耗','number')));effectsEditor(body,item.effects);}
      if(section==='statuses'){body.append(grid(field(item,'maxPotency','强度上限','number'),field(item,'maxCount','层数上限','number'),field(item,'decay','衰减策略','text',['none','roundEnd'])));V.hooks.forEach(h=>{const box=el('div','nested');box.append(heading(label(h)));if(item.hooks[h])effectsEditor(box,item.hooks[h],true);else box.append(button('+ 添加触发器',()=>{item.hooks[h]=[];renderEditor();},'small'));body.append(box);});}
      f.append(itemCard(item,list,body));
    });
    f.append(button('+ 新建'+fields[section],()=>{let x;if(section==='units')x={id:unique('unit',list),name:'新单位',team:draft.units[0]?.team||'A',hp:100,speed:5,resource:0,maxResource:6,regen:1,skills:draft.skills.slice(0,1).map(x=>x.id)};if(section==='skills')x={id:unique('skill',list),name:'新技能',cost:0,effects:[{action:'damage',target:'enemy',amount:10}]};if(section==='statuses')x={id:unique('status',list),name:'新状态',maxPotency:5,maxCount:3,decay:'roundEnd',hooks:{}};list.push(x);openItems.add(x);renderEditor();},'primary'));
  }
  $('apply-btn').onclick=()=>{try{const p=RuleEngine.validate(draft);const next=RuleEngine.create(p,seed());pack=p;draft=clone(p);key='custom';battle=next;storyActive=false;storyOutcome=null;$('pack-select').value=key;let note='校验通过，已应用并重置战斗。';try{localStorage.setItem('turn-rule-pack-v1',JSON.stringify(pack));note+='已保存到本地。';}catch(e){note+='本地存储不可用，请下载备份。';}renderBattle();renderEditor();renderStory();notice(note);}catch(e){notice(e.message,true);}};
  $('draft-reset').onclick=()=>{draft=clone(pack);renderEditor();notice('已恢复到当前生效规则。');};
  $('export-btn').onclick=()=>{try{download('rule-pack.json',RuleEngine.validate(draft));notice('已导出规则包。');}catch(e){notice(e.message,true);}};
  $('import-btn').onclick=()=>$('file-input').click();
  $('file-input').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>1024*1024)throw Error('规则包不得超过 1 MB');draft=RuleEngine.validate(JSON.parse(await file.text()));renderEditor();notice('已导入草稿，点击校验并应用即可运行。');}catch(err){notice(err.message,true);}finally{e.target.value='';}};
  reset();renderStory();renderEditor();
})();
