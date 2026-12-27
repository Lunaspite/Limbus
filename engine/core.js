/* Portable rule engine. No DOM, storage, assets, network, or game-specific IDs. */
(function (root) {
  'use strict';
  const clone = x => JSON.parse(JSON.stringify(x));
  const operators = { '==': (a,b)=>a===b, '!=':(a,b)=>a!==b, '>':(a,b)=>a>b, '>=':(a,b)=>a>=b, '<':(a,b)=>a<b, '<=':(a,b)=>a<=b };
  const vocabulary = Object.freeze({
    targets: ['self','enemy','ally','allEnemies','allAllies'],
    actions: ['damage','heal','guard','resource','status','removeStatus'],
    metrics: ['hp','hpPercent','resource','guard','round','potency','count'],
    hooks: ['roundStart','beforeAction','afterAction','roundEnd'],
    operators: Object.keys(operators)
  });
  const fail = (path, msg) => { throw new Error(path + '：' + msg); };
  function validate(input) {
    const p = clone(input);
    const obj = (x,k) => { if (!x || typeof x !== 'object' || Array.isArray(x)) fail(k,'需要对象'); };
    const str = (x,k) => { if (typeof x !== 'string' || !x.trim() || x.length > 100) fail(k,'需要 1–100 字符的文本'); };
    const id = (x,k) => { if (typeof x !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(x) || ['constructor','prototype','__proto__'].includes(x)) fail(k,'非法标识符'); };
    const int = (x,k,min=0,max=10000) => { if (!Number.isInteger(x)||x<min||x>max) fail(k,'需要 '+min+'–'+max+' 的整数'); };
    const arr = (x,k,min=0,max=100) => { if (!Array.isArray(x)||x.length<min||x.length>max) fail(k,'需要 '+min+'–'+max+' 项'); };
    const choice = (x,k,opts) => { if (!opts.includes(x)) fail(k,'不支持 '+x); };
    obj(p,'规则包'); if (p.version !== 1) fail('version','仅支持版本 1'); str(p.name,'name');
    function list(key,min,max) {
      arr(p[key],key,min,max); const seen=new Set();
      p[key].forEach((v,i)=>{ const k=key+'['+i+']'; obj(v,k); id(v.id,k+'.id'); str(v.name,k+'.name'); if(seen.has(v.id)) fail(k,'ID 重复'); seen.add(v.id); });
      return seen;
    }
    const statusIds=list('statuses',0,60), skillIds=list('skills',1,100), unitIds=list('units',2,40);
    function condition(c,k,depth=0) {
      if(c==null) return;
      if(depth>5) fail(k,'条件嵌套过深'); obj(c,k);
      if(c.kind==='all'||c.kind==='any') { arr(c.items,k+'.items',1,12); c.items.forEach((x,i)=>{if(x==null)fail(k,'子条件不能为空');condition(x,k+'.'+i,depth+1);}); return; }
      choice(c.kind,k+'.kind',['compare']); choice(c.subject,k+'.subject',['self','target']);
      choice(c.metric,k+'.metric',vocabulary.metrics); choice(c.op,k+'.op',vocabulary.operators); int(c.value,k+'.value',-10000,100000);
      if(['potency','count'].includes(c.metric)&&!statusIds.has(c.status)) fail(k,'未知状态');
    }
    function effects(es,k,hook=false) {
      arr(es,k,0,30);
      es.forEach((e,i)=>{
        const q=k+'['+i+']'; obj(e,q); choice(e.action,q+'.action',vocabulary.actions);
        choice(e.target,q+'.target',hook?['self','allEnemies','allAllies']:vocabulary.targets);
        condition(e.when,q+'.when');
        if(e.action==='status'||e.action==='removeStatus') {
          if(!statusIds.has(e.status))fail(q,'未知状态');
          if(e.action==='status') { int(e.potency,q+'.potency'); int(e.count,q+'.count',1,100); }
        } else { int(e.amount,q+'.amount',e.action==='resource'?-10000:0); if(e.roll!==undefined) int(e.roll,q+'.roll',0,1000); }
      });
    }
    p.statuses.forEach(s=>{int(s.maxPotency,s.id+'.maxPotency');int(s.maxCount,s.id+'.maxCount',1,100); choice(s.decay,s.id+'.decay',['none','roundEnd']); obj(s.hooks,s.id+'.hooks'); Object.keys(s.hooks).forEach(h=>{choice(h,s.id,vocabulary.hooks);effects(s.hooks[h],s.id+'.'+h,true);});});
    p.skills.forEach(s=>{int(s.cost,s.id+'.cost');effects(s.effects,s.id+'.effects'); if(!s.effects.length)fail(s.id,'至少一个效果');});
    p.units.forEach(u=>{str(u.team,u.id+'.team');int(u.hp,u.id+'.hp',1,10000);int(u.speed,u.id+'.speed',0,1000);int(u.resource,u.id+'.resource');int(u.maxResource,u.id+'.maxResource',0);int(u.regen,u.id+'.regen');if(u.resource>u.maxResource)fail(u.id,'资源超过上限');arr(u.skills,u.id+'.skills',1,30);if(new Set(u.skills).size!==u.skills.length||u.skills.some(s=>!skillIds.has(s)))fail(u.id,'技能引用无效或重复');});
    if(new Set(p.units.map(u=>u.team)).size!==2)fail('units','当前支持恰好两个阵营');
    if(p.story!==undefined) { obj(p.story,'story'); str(p.story.title,'story.title');str(p.story.intro,'story.intro');str(p.story.win,'story.win');str(p.story.lose,'story.lose');if(!p.units.some(u=>u.team===p.story.playerTeam))fail('story.playerTeam','未知阵营'); }
    int(p.maxRounds,'maxRounds',1,500);
    return p;
  }
  function create(input, seed=1) {
    const pack=validate(input), initialSeed=Number(seed);
    if(!Number.isSafeInteger(initialSeed))fail('seed','需要整数');
    let rng=(initialSeed>>>0)||1;
    const random = n => {rng ^= rng<<13;rng ^= rng>>>17;rng ^= rng<<5;return (rng>>>0)%n;};
    const skills=new Map(pack.skills.map(x=>[x.id,x])), defs=new Map(pack.statuses.map(x=>[x.id,x]));
    const state={round:1,index:0,phase:'active',winner:null,units:pack.units.map(u=>({...clone(u),maxHp:u.hp,guard:0,statuses:{}})),order:[],log:[]};
    const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
    const get=id=>state.units.find(u=>u.id===id);
    const living=()=>state.units.filter(u=>u.hp>0);
    function record(type,text,details={}) {state.log.push({round:state.round,type,text,...details});}
    function outcome() {const teams=[...new Set(living().map(u=>u.team))];if(teams.length<=1){state.phase='ended';state.winner=teams[0]||null;record('end',state.winner?state.winner+' 获胜':'双方均失去行动能力');return true;}return false;}
    function metric(c,self,target) {const u=c.subject==='target'?target:self;if(!u)return 0;if(c.metric==='round')return state.round;if(c.metric==='hpPercent')return u.hp/u.maxHp*100;if(c.metric==='potency'||c.metric==='count')return u.statuses[c.status]?.[c.metric]||0;return u[c.metric];}
    function condition(c,self,target) {if(!c)return true;if(c.kind==='all')return c.items.every(x=>condition(x,self,target));if(c.kind==='any')return c.items.some(x=>condition(x,self,target));return operators[c.op](metric(c,self,target),c.value);}
    function targets(kind,self,target) {
      if(kind==='self')return self.hp>0?[self]:[];
      if(kind==='allEnemies')return living().filter(u=>u.team!==self.team);
      if(kind==='allAllies')return living().filter(u=>u.team===self.team);
      const pool=living().filter(u=>kind==='enemy'?u.team!==self.team:u.team===self.team);
      return target&&pool.includes(target)?[target]:pool.slice(0,1);
    }
    function apply(e,self,target) {
      for(const u of targets(e.target,self,target)) {
        if(!condition(e.when,self,u))continue;
        let a=e.amount===undefined?0:e.amount+(e.roll?random(e.roll+1):0), changed=0;
        switch(e.action) {
          case 'damage': {const block=Math.min(u.guard,a);u.guard-=block;changed=Math.min(u.hp,a-block);u.hp-=changed;record('damage',self.name+' → '+u.name+'：伤害 '+changed+(block?'（护盾抵消 '+block+'）':''),{actor:self.id,target:u.id,amount:changed});break;}
          case 'heal': changed=Math.min(u.maxHp-u.hp,a);u.hp+=changed;record('heal',u.name+' 恢复 '+changed+' 生命');break;
          case 'guard': changed=clamp(u.guard+a,0,10000)-u.guard;u.guard+=changed;record('guard',u.name+' 获得 '+changed+' 护盾');break;
          case 'resource': changed=clamp(u.resource+a,0,u.maxResource)-u.resource;u.resource+=changed;record('resource',u.name+' 资源 '+(changed>=0?'+':'')+changed);break;
          case 'status': {const d=defs.get(e.status),old=u.statuses[e.status]||{potency:0,count:0};u.statuses[e.status]={potency:clamp(old.potency+e.potency,0,d.maxPotency),count:clamp(old.count+e.count,0,d.maxCount)};record('status',u.name+' 获得 '+d.name);break;}
          case 'removeStatus': if(u.statuses[e.status]){delete u.statuses[e.status];record('status',u.name+' 移除 '+defs.get(e.status).name);}break;
        }
      }
    }
    function hooks(u,h) {for(const id of Object.keys(u.statuses)){if(!u.hp)break;if(!u.statuses[id])continue;for(const e of defs.get(id).hooks[h]||[])apply(e,u,null);}}
    function begin() {record('round','第 '+state.round+' 回合');for(const u of living()){u.guard=0;u.resource=Math.min(u.maxResource,u.resource+u.regen);hooks(u,'roundStart');}if(outcome())return;state.order=living().sort((a,b)=>b.speed-a.speed||a.id.localeCompare(b.id)).map(u=>u.id);state.index=0;}
    function advance() {
      if(outcome())return;
      do {state.index++;} while(state.index<state.order.length&&!get(state.order[state.index]).hp);
      if(state.index<state.order.length)return;
      for(const u of living()){hooks(u,'roundEnd');for(const id of Object.keys(u.statuses)){if(defs.get(id).decay==='roundEnd'&&--u.statuses[id].count<=0){delete u.statuses[id];record('status',u.name+' 的 '+defs.get(id).name+' 到期');}}}
      if(outcome())return;
      if(state.round>=pack.maxRounds){state.phase='ended';record('end','达到回合上限，平局');return;}state.round++;begin();
    }
    function current(){return state.phase==='active'?get(state.order[state.index]):null;}
    function legal(){const u=current();return u?u.skills.filter(s=>skills.get(s).cost<=u.resource):[];}
    function atomic(run) {
      const checkpoint=clone(state), previousRng=rng;
      try{return run();}
      catch(error){Object.assign(state,checkpoint);rng=previousRng;throw error;}
    }
    function step(skillId,targetId) {return atomic(()=>executeStep(skillId,targetId));}
    function executeStep(skillId,targetId) {
      const u=current();if(!u)fail('行动','战斗已结束');
      const target=targetId==null?null:get(targetId);
      if(targetId!=null&&(!target||!target.hp))fail('行动','目标不可用');
      if(skillId!=null&&!legal().includes(skillId))fail('行动','技能未装备或资源不足');
      const skill=skillId==null?null:skills.get(skillId);
      if(skill&&target&&skill.effects.some(e=>e.target==='enemy'||e.target==='ally')&&!skill.effects.some(e=>e.target==='enemy'&&target.team!==u.team||e.target==='ally'&&target.team===u.team))fail('行动','目标阵营不符');
      hooks(u,'beforeAction');
      if(u.hp>0){if(skill&&u.resource>=skill.cost){u.resource-=skill.cost;record('action',u.name+' 使用 '+skill.name);for(const e of skill.effects)apply(e,u,target);}else record('action',u.name+' 等待');hooks(u,'afterAction');}
      advance();return snapshot();
    }
    function auto(){return atomic(()=>{const u=current();if(!u)return snapshot();const ids=legal();const pick=ids.length?ids[random(ids.length)]:null;return executeStep(pick);});}
    function snapshot(){return clone({...state,current:current()?.id||null,legal:legal(),seed:initialSeed});}
    begin();
    return Object.freeze({snapshot,step,auto});
  }
  // A profile is a ruleset implementation, not a second UI. Native v1 stays unchanged.
  const profiles = new Map();
  function registerProfile(id, implementation) {
    if (!id || id === 'native' || profiles.has(id) || typeof implementation?.validate !== 'function' || typeof implementation?.create !== 'function') throw new Error('规则配置档注册无效');
    profiles.set(id, Object.freeze(implementation));
  }
  function profileOf(input) {
    const id = input?.profile || (typeof input?.version === 'string' && Array.isArray(input?.units) ? 'legacy-round' : 'native');
    if (id === 'native') return null;
    if (!profiles.has(id)) fail('profile','未安装规则配置档 '+id);
    return profiles.get(id);
  }
  root.RuleEngine=Object.freeze({
    validate: input => (profileOf(input)?.validate || validate)(input),
    create: (input, seed) => (profileOf(input)?.create || create)(input, seed),
    vocabulary, registerProfile, profiles: () => ['native', ...profiles.keys()],
    profileVocabulary: id => profiles.get(id)?.vocabulary || (id === 'native' ? vocabulary : null)
  });
})(globalThis);
