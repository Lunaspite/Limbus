/* Original content packs; interchangeable data only. */
(function(root){
  const e=(action,target,amount,extra={})=>({action,target,amount,...extra});
  const status=(id,name,hooks,maxPotency=5,maxCount=3)=>({id,name,maxPotency,maxCount,decay:'roundEnd',hooks});
  const skill=(id,name,cost,effects)=>({id,name,cost,effects});
  const unit=(id,name,team,hp,speed,skills)=>({id,name,team,hp,speed,resource:3,maxResource:6,regen:1,skills});
  const common={version:1,maxRounds:25};
  const expedition={...common,name:'雾港远征',statuses:[
    status('fracture','裂伤',{roundEnd:[e('damage','self',4)]}),
    status('renew','回生',{roundEnd:[e('heal','self',5)]})
  ],skills:[
    skill('strike','探路斩',0,[e('damage','enemy',9,{roll:5})]),
    skill('signal','裂隙标记',2,[e('damage','enemy',5),{action:'status',target:'enemy',status:'fracture',potency:1,count:2}]),
    skill('shelter','架盾',1,[e('guard','self',12),e('heal','self',3)]),
    skill('pulse','潮汐脉冲',3,[e('damage','allEnemies',11,{roll:4})]),
    skill('aid','紧急救治',2,[e('heal','ally',13),{action:'status',target:'ally',status:'renew',potency:1,count:2}]),
    skill('crush','重压',0,[e('damage','enemy',10,{roll:6}),e('damage','enemy',5,{when:{kind:'compare',subject:'target',metric:'hpPercent',op:'<',value:40}})])
  ],units:[
    unit('scout','伊芙 · 斥候','远征队',68,8,['strike','signal','shelter']),
    unit('medic','诺亚 · 医师','远征队',58,5,['strike','aid','pulse']),
    unit('sentinel','潮汐哨兵','守卫',86,6,['crush','shelter']),
    unit('drone','浮游构造体','守卫',48,3,['strike','signal'])
  ]};
  const story={...common,name:'灯塔下的回声',story:{title:'灯塔下的回声',intro:'旧灯塔的求救信号再次响起。守灯人携带最后的能源深入机房，试图释放被封锁的航道。',win:'信标穿透浓雾。失踪的航船终于找到了回家的方向。',lose:'信号中断，海面恢复寂静。下一次潮汐或许还有机会。',playerTeam:'调查员'},statuses:[
    status('static','静电干扰',{beforeAction:[e('damage','self',3)]}),
    status('light','余光',{roundEnd:[e('resource','self',1)]})
  ],skills:[
    skill('flash','照明弹',0,[e('damage','enemy',8,{roll:6})]),
    skill('ground','接地排险',1,[{action:'removeStatus',target:'self',status:'static'},e('guard','self',10)]),
    skill('beam','汇聚光束',3,[e('damage','enemy',19,{roll:4}),{action:'status',target:'self',status:'light',potency:1,count:2}]),
    skill('shock','干扰放电',1,[e('damage','enemy',7),{action:'status',target:'enemy',status:'static',potency:1,count:2}]),
    skill('swipe','机械横扫',0,[e('damage','enemy',10,{roll:4})])
  ],units:[
    unit('keeper','守灯人','调查员',95,7,['flash','ground','beam']),
    unit('machine','故障中继器','失控机械',90,4,['shock','swipe'])
  ]};
  // A short deterministic example for teaching: ordinary data, no new engine branch.
  const defense={version:1,name:'哨站检修 · 答辩案例',maxRounds:5,statuses:[
    status('signalMark','信标标记',{roundEnd:[e('damage','self',4)]},3,3)
  ],skills:[
    skill('mark','信标投射',1,[e('damage','enemy',10),{action:'status',target:'enemy',status:'signalMark',potency:1,count:2}]),
    skill('strike','校准打击',0,[e('damage','enemy',6),e('damage','enemy',8,{when:{kind:'compare',subject:'target',metric:'count',status:'signalMark',op:'>=',value:1}})]),
    skill('guard','临时护盾',0,[e('guard','self',5)]),
    skill('counter','反制',0,[e('damage','enemy',6)])
  ],units:[
    {...unit('operator','巡检员','维护组',40,8,['mark','strike','guard']),resource:2,maxResource:4,regen:1},
    {...unit('target','故障哨站','故障组',40,4,['counter']),resource:0,maxResource:0,regen:0}
  ]};
  root.RulePacks=Object.freeze({expedition,story,defense});
})(globalThis);
