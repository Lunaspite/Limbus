/* global RuleEngine */
(function(){
  'use strict';
  const $=id=>document.getElementById(id),clone=x=>JSON.parse(JSON.stringify(x));
  const profile='legacy-round', vocab=RuleEngine.profileVocabulary(profile);
  const e=(tag,cl,text)=>{const n=document.createElement(tag);if(cl)n.className=cl;if(text!==undefined)n.textContent=String(text);return n;};
  const btn=(text,fn,cl)=>{const b=e('button',cl,text);b.type='button';b.onclick=fn;return b;};
  const option=(key,text)=>{const o=e('option','',text);o.value=key;return o;};
  const unit=(name,hp,speed,skillName,power,defName)=>({name,type:'HUMAN',level:10,baseHp:hp,hpGrowth:1,speedMinBase:speed,speedMaxBase:speed+2,resistances:{slash:1,pierce:1,blunt:1},staggerThresholds:[Math.floor(hp/2)],passives:[],skills:[
    {name:skillName,type:'attack',dmgType:'slash',basePower:power,coinPower:3,coinCount:2,attackWeight:1,effects:[],coins:[{coinType:'plus',coinPower:3,effects:[]},{coinType:'plus',coinPower:3,effects:[]}]},
    {name:defName,type:'guard',subtype:'standard',basePower:9,coinPower:2,coinCount:1,effects:[],coins:[{coinType:'plus',coinPower:2,effects:[]}]}
  ]});
  const example=()=>({profile,version:1,name:'海岸哨站 · 完整规则实验',maxRounds:30,units:[unit('守夜人',90,5,'警戒斩',6,'架盾'),unit('巡航机械',100,4,'冲击',7,'护甲')],statuses:[],panicTypes:[],roster:{ally:[{unit:0}],enemy:[{unit:1}]}});
  let pack=RuleEngine.validate(example()),draft=clone(pack),instance,plans={},busy=false;
  const titles={battle:['完整回合','声明双方行动后结算整回合，沿用原有规则与数据字段。'],editor:['规则库','导入、配置编队、编辑完整规则数据。'],vocab:['规则字典','查看运行内核支持的参数与注册表。']};
  function notice(txt,error=false){const n=$('compat-notice');n.hidden=!txt;n.textContent=txt;n.classList.toggle('error',error);}
  function viewTo(v){if(busy)return;Object.keys(titles).forEach(k=>{$('compat-'+k).hidden=k!==v;});document.querySelectorAll('[data-view]').forEach(b=>{if(b.dataset.view===v)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});$('compat-title').textContent=titles[v][0];$('compat-description').textContent=titles[v][1];if(v==='editor')renderDraft();if(v==='vocab')catalog();}
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>viewTo(b.dataset.view));
  function restart(){instance=RuleEngine.create(pack,Number($('compat-seed').value));plans={};renderBattle();}
  function renderBattle(){
    const s=instance.snapshot();$('compat-pack-name').textContent=pack.name;$('compat-round').textContent=s.round?'已结算 '+s.round+' 回合':'准备回合';$('compat-phase').textContent=s.phase==='error'?'结算失败':s.phase==='ended'?s.winner?(s.winner==='ally'?'甲方':'乙方')+'胜利':'平局':'等待声明';
    const teams=$('compat-teams');teams.replaceChildren();
    for(const side of ['ally','enemy']){
      const group=e('section','team'+(side==='enemy'?' enemy':'')),units=s.units.filter(u=>u.team===side);group.append(e('h3','',side==='ally'?'甲方编队':'乙方编队'));
      for(const u of units){
        const card=e('article','unit'+(u.hp<=0?' dead':'')),top=e('div','unit-top');top.append(e('strong','unit-name',u.name),e('small','',u.staggered?'混乱':'速度 '+u.speed));
        const row=e('div','meter-label');row.append(e('span','','生命'),e('span','',u.hp+' / '+u.maxHp));const meter=e('div','meter'),fill=e('span');fill.style.width=Math.min(100,Math.max(0,100*u.hp/u.maxHp))+'%';meter.append(fill);meter.setAttribute('role','progressbar');meter.setAttribute('aria-label',u.name+' 生命');meter.setAttribute('aria-valuemin','0');meter.setAttribute('aria-valuemax',u.maxHp);meter.setAttribute('aria-valuenow',u.hp);
        const meta=e('div','unit-meta');meta.append(e('span','tag','理智 '+u.sp),e('span','tag','护盾 '+u.guard));for(const st of Object.values(u.statuses))meta.append(e('span','tag status',st.name+' '+st.potency+'/'+st.count));for(const [id,st] of Object.entries(u.nextTurnStatuses))meta.append(e('span','tag','下回合 '+id+' '+st.potency+'/'+st.count));
        card.append(top,row,meter,meta);group.append(card);
      }
      teams.append(group);
    }
    const cmd=$('compat-commands');cmd.replaceChildren();
    for(const u of s.units.filter(u=>u.hp>0)){
      const row=e('div','compat-command'),label=e('strong','',u.name+' · '+(u.team==='ally'?'甲方':'乙方'));
      const sl=e('label','field','技能'),skill=e('select');skill.append(option('auto','自动（沿用旧选择策略）'),option('-1','不行动'));u.skills.forEach(k=>skill.append(option(k.id,k.name+' · '+(vocab.skillTypes[k.type]||k.type)+' '+(k.basePower??0)+' / '+(k.coinCount??0)+' 枚')));
      const tl=e('label','field','目标'),target=e('select');target.append(option('auto','自动目标'));s.units.filter(v=>v.team!==u.team&&v.hp>0).forEach(v=>target.append(option(v.id,v.name)));const prior=plans[u.id]||{};skill.value=prior.skill??'auto';target.value=prior.target??'auto';if(!Array.from(target.options).some(o=>o.value===target.value))target.value='auto';
      const change=()=>{plans[u.id]={skill:skill.value==='auto'?null:skill.value==='-1'?-1:skill.value,target:target.value==='auto'?null:target.value};};skill.onchange=change;target.onchange=change;skill.disabled=target.disabled=busy||s.phase!=='active';sl.append(skill);tl.append(target);row.append(label,sl,tl);cmd.append(row);
    }
    const resources=$('compat-resources');resources.replaceChildren();for(const side of ['ally','enemy'])resources.append(e('div','',(side==='ally'?'甲方':'乙方')+' · '+(Object.entries(s.resources[side]).map(([k,v])=>k+': '+v).join(' · ')||'尚未生成资源')));resources.append(e('div','','场地资源 '+s.resources.bloodfeast+' · 本轮弹药消耗 '+s.resources.totalAmmoConsumed));
    const log=$('compat-log');log.replaceChildren();s.log.slice(-300).forEach(r=>{const row=e('div','event '+(r.type==='turn'?'round':r.type==='warn'?'damage':''));row.append(e('small','','R'+r.round),document.createTextNode(r.text));log.append(row);});log.scrollTop=log.scrollHeight;
    $('compat-step').disabled=$('compat-finish').disabled=busy||s.phase!=='active';$('compat-reset').disabled=$('compat-auto-plan').disabled=busy;
  }
  async function run(finish){if(busy)return;busy=true;renderBattle();notice('');try{do{const s=instance.snapshot(),available=new Set(s.units.filter(u=>u.hp>0).map(u=>u.id));const commands=Object.fromEntries(Object.entries(plans).filter(([id])=>available.has(id)).map(([id,c])=>[id,{...c,target:available.has(c.target)?c.target:null}]));await instance.round(commands);if(finish)await new Promise(r=>setTimeout(r,0));}while(finish&&instance.snapshot().phase==='active');}catch(err){notice(err.message,true);}finally{busy=false;renderBattle();}}
  $('compat-step').onclick=()=>run(false);$('compat-finish').onclick=()=>run(true);$('compat-reset').onclick=()=>{try{restart();notice('');}catch(e){notice(e.message,true);}};$('compat-auto-plan').onclick=()=>{plans={};renderBattle();};
  function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=e('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  $('compat-log-export').onclick=()=>download('round-result.json',instance.snapshot());
  function renderDraft(){
    $('compat-name').value=draft.name;$('compat-max').value=draft.maxRounds;$('compat-json').value=JSON.stringify(draft,null,2);
    const host=$('compat-roster');host.replaceChildren();
    for(const side of ['ally','enemy']){
      const group=e('section','team'+(side==='enemy'?' enemy':''));group.append(e('h3','',side==='ally'?'甲方':'乙方'));
      draft.roster[side].forEach((entry,i)=>{const row=e('div','roster-row'),select=e('select');select.setAttribute('aria-label',side+'-'+i);draft.units.forEach((u,j)=>select.append(option(j,u.name+' · #'+j)));select.value=entry.unit;select.onchange=()=>{entry.unit=Number(select.value);$('compat-json').value=JSON.stringify(draft,null,2);};row.append(select,btn('移除',()=>{if(draft.roster[side].length>1){draft.roster[side].splice(i,1);renderDraft();}},'danger small'));group.append(row);});
      group.append(btn('+ 添加出战单位',()=>{if(draft.roster[side].length<20){draft.roster[side].push({unit:0});renderDraft();}}));host.append(group);
    }
  }
  function applyDraft(p){const checked=RuleEngine.validate(p);if(checked.profile!==profile)throw Error('此页面仅接收完整规则配置档');draft=checked;renderDraft();}
  $('compat-name').onchange=()=>{draft.name=$('compat-name').value;$('compat-json').value=JSON.stringify(draft,null,2);};$('compat-max').onchange=()=>{draft.maxRounds=Number($('compat-max').value);$('compat-json').value=JSON.stringify(draft,null,2);};
  $('compat-json-apply').onclick=()=>{try{applyDraft(JSON.parse($('compat-json').value));notice('JSON 已载入草稿，点击校验并应用开始战斗。');}catch(err){notice(err.message,true);}};
  $('compat-apply').onclick=()=>{if(busy)return;try{const p=RuleEngine.validate(draft);const next=RuleEngine.create(p,Number($('compat-seed').value));instance=next;pack=p;draft=clone(p);plans={};renderBattle();viewTo('battle');notice('规则已应用。旧存档未修改。');}catch(err){notice(err.message,true);}};
  $('compat-import').onclick=()=>$('compat-file').click();$('compat-file').onchange=async ev=>{const file=ev.target.files[0];if(!file)return;try{if(file.size>25*1024*1024)throw Error('文件超过 25 MB');applyDraft(JSON.parse(await file.text()));notice('导入成功，检查编队后应用。');}catch(err){notice(err.message,true);}finally{ev.target.value='';}};
  $('compat-example').onclick=()=>{applyDraft(example());notice('已恢复原创示例草稿。');};
  $('compat-export').onclick=()=>{try{download('complete-rule-pack.json',RuleEngine.validate(draft));}catch(err){notice(err.message,true);}};
  $('compat-export-old').onclick=()=>{try{const p=RuleEngine.validate(draft);download('legacy-rule-library.json',{version:p.sourceVersion||'39.1',units:p.units,statuses:p.statuses,panicTypes:p.panicTypes});}catch(err){notice(err.message,true);}};
  function catalog(){
    const host=$('compat-catalog'),q=$('compat-search').value.trim().toLowerCase();host.replaceChildren();
    for(const [title,entries] of [['动作',Object.entries(vocab.actions).map(([id,v])=>[id,v.name,(v.inputs||[]).map(x=>x.k+': '+x.type).join(' · ')])],['触发时点',Object.entries(vocab.triggers).map(([id,name])=>[id,name,''])],['条件',vocab.conditions.map(id=>[id,id,''])],['数值模式',Object.entries(vocab.valueModes).map(([id,v])=>[id,v.name,v.params.join(' · ')])],['状态 ID',vocab.statusIds.map(id=>[id,id,''])],['恐慌类型 ID',vocab.panicTypes.map(id=>[id,id,''])]]){
      const matches=entries.filter(v=>v.join(' ').toLowerCase().includes(q));if(!matches.length)continue;const detail=e('details');detail.open=!!q||title==='动作';const summary=e('summary','',title+' · '+matches.length);const grid=e('div','catalog-grid');for(const [id,name,params] of matches){const box=e('article','catalog-item');box.append(e('strong','',name),e('small','',id));if(params)box.append(e('small','',params));grid.append(box);}detail.append(summary,grid);host.append(detail);
    }
  }
  $('compat-search').oninput=catalog;
  restart();renderDraft();
})();
