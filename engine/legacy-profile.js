/* global RuleEngine, LegacyFormulaGuard, SKILL_SUBTYPES */
// Compatibility profile delegates to the existing battle implementation verbatim.
// No unit-specific rules are reimplemented, and imported fields are never projected into a lossy v1 schema.
(function(root){
  'use strict';
  const PROFILE='legacy-round', clone=x=>JSON.parse(JSON.stringify(x));
  const own=(o,k)=>Object.hasOwn(o,k), bad=(p,m)=>{throw Error(p+'：'+m);};
  const forbidden=new Set(['__proto__','constructor','prototype']);
  const conditions=['none','all','any','stat','status_count','status_raw_count','sin_resource','status_potency','has_tag','status_sum','status_count_sum','status_diff','status_count_diff','gained_status','trait','ammo_used','coin_is_last','coin_is_first','skill_type','rupture_dealt','skill_uses_ammo','skill_name','coin_ammo_used','skill_uses_minus_coin','ammo_is_last','consumed_amount','formula','sp_change_kind','level_compare'];
  const vocabulary=Object.freeze({
    actions:clone(EFFECTS), triggers:clone(TRIGGERS), valueModes:clone(VALUE_MODES), conditions:Object.freeze(conditions),
    skillTypes:clone(SKILL_TYPES),skillSubtypes:clone(SKILL_SUBTYPES),statusIds:[...new Set([...Object.keys(STATUS_TYPES),...root.createDefaultStatusDB().map(x=>x.id)])],panicTypes:Object.keys(PANIC_TYPES)
  });
  const baseStatus=clone(STATUS_TYPES),basePanic=clone(PANIC_TYPES),baseFx=clone(PANIC_FX);
  const defaultDefs=clone(root.createDefaultStatusDB());
  function walk(x,path,depth=0){
    if(depth>50)bad(path,'结构嵌套超过 50 层');
    if(!x||typeof x!=='object')return;
    for(const [k,v] of Object.entries(x)){
      const q=path+'.'+k;
      if(forbidden.has(k)||(typeof v==='string'&&forbidden.has(v)))bad(q,'禁止危险属性');
      if(typeof v==='number'&&!Number.isFinite(v))bad(q,'数值不是有限数');
      if((k==='formula'||k.endsWith('_formula'))&&typeof v==='string')try{LegacyFormulaGuard.validate(v);}catch(e){bad(q,e.message);}
      if(k.endsWith('_mode')&&typeof v==='string'&&!own(VALUE_MODES,v))bad(q,'未知数值模式 '+v);
      walk(v,q,depth+1);
    }
    if(typeof x.action==='string'&&(typeof x.trigger==='string'||path.endsWith('.onExpire'))){
      if(!own(EFFECTS,x.action))bad(path,'未知动作 '+x.action);
      if(x.trigger!==undefined&&!own(TRIGGERS,x.trigger))bad(path,'未知触发器 '+x.trigger);
    }
    if(x.condition&&typeof x.condition==='object')checkCondition(x.condition,path+'.condition');
    for(const k of ['replaceCondition','cancelCondition','indiscriminateCondition'])if(x[k]&&typeof x[k]==='object')checkCondition(x[k],path+'.'+k);
  }
  function checkCondition(c,path){
    if(!c.type)return; // legacy empty object is unconditional
    if(!conditions.includes(c.type))bad(path,'未知条件 '+c.type);
    if(c.type==='all'||c.type==='any'){
      if(!Array.isArray(c.conds))bad(path,'组合条件缺少 conds 数组');
      c.conds.forEach((v,i)=>checkCondition(v,path+'.conds.'+i));
    }
  }
  // Clone the whole mutable runtime graph, retaining cycles and callable host helpers.
  function checkpoint(value, seen=new Map()){
    if(value===null||typeof value!=='object')return value;
    if(seen.has(value))return seen.get(value);
    const copy=Array.isArray(value)?[]:value instanceof Map?new Map():Object.create(Object.getPrototypeOf(value));
    seen.set(value,copy);
    if(value instanceof Map){for(const [k,v] of value)copy.set(checkpoint(k,seen),checkpoint(v,seen));}
    else for(const [k,v] of Object.entries(value))Object.defineProperty(copy,k,{value:checkpoint(v,seen),writable:true,enumerable:true,configurable:true});
    return copy;
  }
  const finite=(value,path,min=-Infinity,max=Infinity)=>{
    if((typeof value!=='number'&&!(typeof value==='string'&&value.trim()!==''))||!Number.isFinite(Number(value))||Number(value)<min||Number(value)>max)bad(path,'需要有效数值');
  };
  function checkReferences(x,path,known){
    if(!x||typeof x!=='object')return;
    for(const [k,v] of Object.entries(x)){
      const q=path+'.'+k;
      if(/^(?:.*_)?status_id(?:_[ab])?$/.test(k)&&v!==undefined&&v!==null&&v!==''){
        if(typeof v!=='string'||!known.has(v))bad(q,'未知状态 '+v);
      }
      if(k==='to_id'&&typeof v==='string'&&v&&!known.has(v))bad(q,'未知状态 '+v);
      checkReferences(v,q,known);
    }
  }
  function validate(input){
    if(!input||typeof input!=='object'||Array.isArray(input))bad('规则包','需要对象');
    walk(input,'规则包');
    let p=clone(input);
    if(p.profile===undefined&&typeof p.version==='string')p={...p,sourceVersion:p.version,version:1,profile:PROFILE,name:p.name||'导入的旧版规则库'};
    if(p.profile!==PROFILE||p.version!==1)bad('profile/version','不支持的兼容配置档');
    if(!Array.isArray(p.units)||!p.units.length||p.units.length>1000)bad('units','需要 1–1000 个单位模板');
    p.units.forEach((u,i)=>{
      if(!u||typeof u.name!=='string'||!u.name.trim()||!Array.isArray(u.skills))bad('units.'+i,'单位须包含 name 与 skills');
      for(const k of ['baseHp','hpGrowth','speedMinBase','speedMaxBase','level','offenseOffset','defenseVar'])if(own(u,k))finite(u[k],'units.'+i+'.'+k,['baseHp','speedMinBase','speedMaxBase','level'].includes(k)?0:-Infinity);
      if(u.speedMinBase!=null&&u.speedMaxBase!=null&&Number(u.speedMinBase)>Number(u.speedMaxBase))bad('units.'+i,'最低速度大于最高速度');
      if(u.skills.length>200)bad('units.'+i,'技能过多');
      u.skills.forEach((s,j)=>{
        if(!s||typeof s.name!=='string')bad('units.'+i+'.skills.'+j,'技能须有名称');
        if(s.type!==undefined&&!own(SKILL_TYPES,s.type))bad('units.'+i+'.skills.'+j,'未知技能类型 '+s.type);
        for(const k of ['basePower','coinPower','attackWeight','ammoCost'])if(own(s,k))finite(s[k],'units.'+i+'.skills.'+j+'.'+k);
        if(s.coinCount!==undefined&&(!Number.isInteger(Number(s.coinCount))||Number(s.coinCount)<0||Number(s.coinCount)>100))bad('coinCount','硬币数必须为 0–100');
      });
    });
    for(const k of ['statuses','panicTypes']){
      p[k]=p[k]??[];
      if(!Array.isArray(p[k])||p[k].length>1000)bad(k,'需要长度不超过 1000 的数组');
      const seen=new Set();
      p[k].forEach((v,i)=>{if(!v||typeof v.id!=='string'||!v.id.trim()||forbidden.has(v.id)||seen.has(v.id))bad(k+'.'+i,'ID 无效或重复');seen.add(v.id);});
    }
    const known=new Set([...vocabulary.statusIds,...p.statuses.map(x=>x.id)]);
    checkReferences(p.units,'units',known);checkReferences(p.statuses,'statuses',known);
    p.name=p.name||'兼容规则实验';p.maxRounds=p.maxRounds??100;
    if(!Number.isInteger(p.maxRounds)||p.maxRounds<1||p.maxRounds>500)bad('maxRounds','需要 1–500 的整数');
    p.roster=p.roster??{ally:[{unit:0}],enemy:[{unit:Math.min(1,p.units.length-1)}]};
    for(const side of ['ally','enemy']){
      const entries=p.roster[side];
      if(!Array.isArray(entries)||!entries.length||entries.length>20)bad('roster.'+side,'需要 1–20 个出战单位');
      entries.forEach((e,i)=>{
        const at='roster.'+side+'.'+i;
        if(!e||!Number.isInteger(e.unit)||!p.units[e.unit])bad(at,'单位索引无效');
        if(e.initial){
          for(const k of ['currentHp','currentSp'])if(own(e.initial,k))finite(e.initial[k],at+'.initial.'+k,k==='currentHp'?0:-45,k==='currentSp'?45:Infinity);
          for(const k of ['statuses','nextTurnStatuses'])if(own(e.initial,k)){
            const states=e.initial[k];if(!states||typeof states!=='object'||Array.isArray(states))bad(at+'.'+k,'需要状态对象');
            for(const [id,st] of Object.entries(states)){if(!known.has(id))bad(at+'.'+k,'未知状态 '+id);if(!st||typeof st!=='object')bad(at+'.'+k+'.'+id,'需要状态数值');for(const axis of ['count','potency'])if(own(st,axis))finite(st[axis],at+'.'+k+'.'+id+'.'+axis,0);}
          }
        }
      });
    }
    return p;
  }
  const swapTable=(table,values)=>{Object.keys(table).forEach(k=>delete table[k]);Object.assign(table,values);};
  const hostKeys=['allyTeam','enemyTeam','unitDatabase','customStatusDatabase','customPanicDatabase','battleGlobals','log','clearLog','sleep','icon','updateBattleUI','saveTeamsState','saveStatusData','evaluateFormula','coinVisualRecord','clashPanelStart','clashPanelRound','clashPanelCoinLoss','clashPanelEnd','clashPanelHide','_builtinPanicKeys','_registeredCustomPanicKeys'];
  const oldFormula=root.evaluateFormula;
  let owner=null;
  function enter(s){
    if(owner)bad('兼容运行器','已有回合正在执行，请等待结算');
    owner=s;
    const previous=new Map(hostKeys.map(k=>[k,{exists:own(root,k),value:root[k]}]));
    const before={status:{...STATUS_TYPES},panic:{...PANIC_TYPES},fx:{...PANIC_FX},random:Math.random};
    swapTable(STATUS_TYPES,s.statusTable);swapTable(PANIC_TYPES,s.panicTable);swapTable(PANIC_FX,s.panicFx);
    Object.assign(root,{allyTeam:s.ally,enemyTeam:s.enemy,unitDatabase:s.units,customStatusDatabase:s.defs,customPanicDatabase:s.panics,
      battleGlobals:s.globals,_builtinPanicKeys:Object.keys(basePanic),_registeredCustomPanicKeys:s.panicKeys,
      log:(message,type='info')=>{const text=String(message).replace(/<[^>]*>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');s.logs.push({round:s.round,type,text});if(text.startsWith('回合流程异常：'))s.error=text;},
      clearLog:()=>{},sleep:()=>Promise.resolve(),icon:()=>'',updateBattleUI:()=>{},saveTeamsState:()=>{},saveStatusData:()=>root.refreshStatusTypes(),
      evaluateFormula:(f,u,t,c)=>{LegacyFormulaGuard.validate(f);return oldFormula(f,u,t,c);},
      coinVisualRecord:record=>s.coins.push({round:s.round,...clone(record)}),
      clashPanelStart:()=>{},clashPanelRound:()=>{},clashPanelCoinLoss:()=>{},clashPanelEnd:()=>{},clashPanelHide:()=>{}
    });
    Math.random=()=>{s.rng^=s.rng<<13;s.rng^=s.rng>>>17;s.rng^=s.rng<<5;return (s.rng>>>0)/4294967296;};
    return ()=>{
      s.ally=root.allyTeam;s.enemy=root.enemyTeam;s.globals=root.battleGlobals;s.statusTable={...STATUS_TYPES};s.panicTable={...PANIC_TYPES};s.panicFx={...PANIC_FX};s.panicKeys=root._registeredCustomPanicKeys||[];
      swapTable(STATUS_TYPES,before.status);swapTable(PANIC_TYPES,before.panic);swapTable(PANIC_FX,before.fx);Math.random=before.random;
      for(const [k,v] of previous){if(v.exists)root[k]=v.value;else delete root[k];}
      owner=null;
    };
  }
  function create(input,seed=1){
    const p=validate(input);if(!Number.isSafeInteger(Number(seed)))bad('seed','需要安全整数');
    const defs=clone(defaultDefs),overrides=new Map(p.statuses.map(x=>[x.id,clone(x)]));
    // Old load path backfills missing statuses; explicit user definitions are retained.
    const merged=defs.map(d=>overrides.has(d.id)?overrides.get(d.id):d);
    overrides.forEach((d,id)=>{if(!defs.some(x=>x.id===id))merged.push(d);});
    const runtimeUnits=clone(p.units);
    // Older minimal exports omit empty effects arrays; use the same empty-list default, not a reduced skill schema.
    runtimeUnits.forEach(u=>u.skills.forEach(sk=>{if(Array.isArray(sk.coins))sk.coins.forEach(c=>{if(c&&c.effects==null)c.effects=[];});}));
    const s={round:0,rng:Number(seed)>>>0||1,units:runtimeUnits,defs:merged,panics:clone(p.panicTypes),statusTable:clone(baseStatus),panicTable:clone(basePanic),panicFx:clone(baseFx),panicKeys:[],ally:[],enemy:[],globals:{},logs:[],coins:[],error:null,phase:'active',winner:null,busy:false,plans:new Map()};
    const leave=enter(s);
    try{
      root.refreshStatusTypes();root.migrateStatusAxes();root.registerCustomPanicTypes();
      for(const side of ['ally','enemy'])p.roster[side].forEach((entry,i)=>{
        const u=root.addToTeam(side,entry.unit);
        u._compatId=side+'-'+i;
        // The old editor's unit templates and addToTeam initialization are authoritative.
        if(entry.initial){
          const init=entry.initial;
          for(const k of ['currentHp','currentSp','statuses','nextTurnStatuses'])if(own(init,k))u[k]=clone(init[k]);
        }
      });
    }finally{leave();}
    const all=()=>[...s.ally,...s.enemy], alive=u=>u.currentHp>0;
    const byId=id=>all().find(u=>u._compatId===id);
    const skillId=(u,i)=>u._compatId+':'+i;
    function snapshot(){
      const current=s.phase==='active'?all().find(u=>alive(u)&&!s.plans.has(u._compatId)):null;
      const units=all().map(u=>({
        id:u._compatId,name:u.name,team:u.side,hp:Math.max(0,u.currentHp),maxHp:u.hp,speed:u.currentSpeed??u.speedMin??0,sp:u.currentSp,guard:u.shield||0,staggered:!!u.isStaggered,
        skills:(u.skills||[]).map((sk,i)=>({id:skillId(u,i),index:i,name:sk.name,type:sk.type,basePower:sk.basePower,coinPower:sk.coinPower,coinCount:sk.coinCount})),
        statuses:Object.fromEntries(Object.entries(u.statuses||{}).map(([id,st])=>[id,{name:s.statusTable[id]?.name||id,potency:st.potency||0,count:st.count||0}])),
        nextTurnStatuses:Object.fromEntries(Object.entries(u.nextTurnStatuses||{}).map(([id,st])=>[id,{potency:st.potency||0,count:st.count||0}])),
        selectedSkill:u._selectedSkill??null,selectedTarget:u._selectedTarget??null
      }));
      // JSON-safe graph: preserve all runtime fields, including cyclic unit references.
      const seen=new Map();
      function graph(v,path){if(v===null||typeof v!=='object')return typeof v==='function'?undefined:v;if(seen.has(v))return {$ref:seen.get(v)};seen.set(v,path);if(Array.isArray(v))return v.map((x,i)=>graph(x,path+'/'+i));return Object.fromEntries(Object.entries(v).filter(([,x])=>typeof x!=='function').map(([k,x])=>[k,graph(x,path+'/'+k.replace(/~/g,'~0').replace(/\//g,'~1'))]));}
      return clone({profile:PROFILE,round:s.round,phase:s.phase,winner:s.winner,units,current:current?current._compatId:null,
        legal:current?(current.skills||[]).map((_,i)=>skillId(current,i)):[],log:s.logs,coins:s.coins,error:s.error,
        resources:{ally:s.globals?.allySinResources||{},enemy:s.globals?.enemySinResources||{},bloodfeast:s.globals?.bloodfeast||0,totalAmmoConsumed:s.globals?.totalAmmoConsumed||0},
        runtime:graph({ally:s.ally,enemy:s.enemy,globals:s.globals},'#')});
    }
    function normalized(id,command={}){
      const u=byId(id);if(!u||!alive(u))bad('行动','单位不可用 '+id);
      let skill=command.skill;
      if(typeof skill==='string'){if(!skill.startsWith(id+':'))bad('行动','技能不属于单位');skill=Number(skill.slice(id.length+1));}
      if(skill!==undefined&&skill!==null&&(!Number.isInteger(skill)||skill< -1||skill>=u.skills.length))bad('行动','技能索引无效');
      let target=command.target;
      if(target!==undefined&&target!==null){
        const t=byId(target);if(!t||!alive(t)||t.side===u.side)bad('行动','目标必须是存活的对方单位');
        target=(u.side==='ally'?s.enemy:s.ally).indexOf(t);
      }
      return {skill:skill??null,target:target??null};
    }
    async function round(commands={}){
      if(s.phase!=='active')bad('行动','战斗已经结束');
      if(s.busy||owner)bad('行动','正在执行其他回合');
      if(!commands||typeof commands!=='object'||Array.isArray(commands))bad('行动','需要单位 ID 到指令的映射');
      const next=new Map();
      for(const [id,command] of Object.entries(commands))next.set(id,normalized(id,command));
      // Validate the entire plan before touching combat state, then checkpoint the complete graph.
      const saved=checkpoint(s);
      for(const u of all().filter(alive)){const command=next.get(u._compatId)||s.plans.get(u._compatId)||{skill:null,target:null};u._selectedSkill=command.skill;u._selectedTarget=command.target;}
      s.plans.clear();s.busy=true;s.round++;s.error=null;
      const exit=enter(s);
      try{await root.startCombat();if(s.error)throw Error(s.error);
        if(!all().every(u=>Number.isFinite(u.currentHp)&&Number.isFinite(u.hp)&&Number.isFinite(u.currentSp)))throw Error('结算产生无效生命值或理智值');
      }catch(e){
        exit();Object.assign(s,saved);throw Error('本回合已回滚：'+e.message,{cause:e});
      }
      exit();s.busy=false;
      const a=s.ally.some(alive),b=s.enemy.some(alive);
      if(!a||!b||s.round>=p.maxRounds){s.phase='ended';s.winner=a&&!b?'ally':b&&!a?'enemy':null;}
      return snapshot();
    }
    async function step(skillIdOrNull,targetId){
      if(s.busy||owner)bad('行动','正在执行其他回合');
      const state=snapshot();if(!state.current)bad('行动','没有待声明的单位');
      // null is explicit wait; undefined invokes the original default selection.
      const c=normalized(state.current,{skill:skillIdOrNull===null?-1:skillIdOrNull,target:targetId});
      s.plans.set(state.current,c);
      if(all().filter(alive).every(u=>s.plans.has(u._compatId))){try{return await round();}catch(e){s.plans.delete(state.current);throw e;}}
      return snapshot();
    }
    return Object.freeze({snapshot,step,round,auto:()=>round(),exportPack:()=>clone(p)});
  }
  RuleEngine.registerProfile(PROFILE,{validate,create,vocabulary});
})(globalThis);
