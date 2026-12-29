/* Read-only access to the simulator's existing built-in templates, never writes saves. */
(function(root){
  'use strict';
  const clone=x=>JSON.parse(JSON.stringify(x));
  const isEnemy=u=>root.isEnemyRosterUnit(u);
  function create(){
    const units=root.createDefaultDB();
    for(const u of root.EXTRA_DEFAULT_UNITS||[])if(!units.some(x=>x.name===u.name))units.push(clone(u));
    root.stampPresetOfficialIds(units);
    const taken=new Set(units.map(u=>root.officialUnitId(u)).filter(Boolean));
    for(const u of root.officialBaselineList()){
      const id=root.officialUnitId(u);
      if(!id||taken.has(id))continue;
      units.push(clone(u));taken.add(id);
    }
    const previous=root.unitDatabase;
    try{
      root.unitDatabase=units;
      root.applyExtraUnitWikiFixes();
      units.forEach(u=>{root.seedSpBaseRules(u);root.calculateStats(u);});
    }finally{root.unitDatabase=previous;}
    const ally=units.findIndex(u=>!isEnemy(u));
    const enemy=units.findIndex(isEnemy);
    const opponent=enemy>=0?enemy:units.findIndex((u,i)=>i!==ally&&!isEnemy(u));
    if(ally<0||opponent<0)throw Error('内置单位不足，无法建立双方编队');
    return {profile:'legacy-round',version:1,name:'模拟器内置编队',maxRounds:30,units,statuses:[],panicTypes:[],roster:{ally:[{unit:ally}],enemy:[{unit:opponent}]}};
  }
  root.WorkbenchRoster=Object.freeze({create,isEnemy});
})(globalThis);
