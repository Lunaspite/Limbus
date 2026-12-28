/**
 * 导出引擎侧 6 个预设人格的完整定义（技能 / 被动 / 效果 / 硬币），供与 Wiki 人格页逐条比对。
 * 用法: node tests\dump-units.mjs [预设序号]
 */
import fs from 'node:fs';
import vm from 'node:vm';

const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'',
  classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){},
  setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null,
  querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[],
  createElement: el, addEventListener(){}, body: el(), head: el() };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent:'node' }, configurable:true });
globalThis.alert = () => {};
vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js']
  .map(f => fs.readFileSync(f,'utf8')).join('\n;\n'));

// ★★★ 走真实载入路径: 追加人格的 Wiki 校正 (applyExtraUnitWikiFixes) 只在 loadData() 里跑 ★★★
window.loadData();
const db = window.unitDatabase;
const only = process.argv[2] !== undefined ? Number(process.argv[2]) : null;

const fmt = (e) => {
  const p = e.params || {};
  const keys = Object.keys(p).filter((k) => !/_mode$/.test(k)).map((k) => `${k}=${p[k]}`).join(' ');
  const c = e.condition && e.condition.type && e.condition.type !== 'none'
    ? ` 若{${e.condition.type}${e.condition.target ? ' ' + e.condition.target : ''}${e.condition.status_id ? ' ' + e.condition.status_id : ''}${e.condition.trait ? ' ' + e.condition.trait : ''}${e.condition.op || ''}${e.condition.value !== undefined ? e.condition.value : ''}}` : '';
  return `[${e.trigger}] ${e.action}${keys ? ' ' + keys : ''}${c}`;
};

db.forEach((u, i) => {
  if (only !== null && i !== only) return;
  console.log(`\n${'='.repeat(78)}`);
  console.log(`#${i} ${u.name}  [${u.type}] Lv${u.level} HP ${u.baseHp}+${u.hpGrowth}  `
    + `修${u.offenseOffset} 守${u.defenseVar} 速${u.speedMinBase ?? u.speedMin}-${u.speedMaxBase ?? u.speedMax}`);
  console.log(`  抗性 斩${u.resistances?.slash} 突${u.resistances?.pierce} 打${u.resistances?.blunt}  混乱阈值 ${u.staggerThresholds}`);
  if (u.traits && u.traits.length) console.log(`  标签: ${u.traits.join(', ')}`);
  if (u.panicType) console.log(`  恐慌类型: ${u.panicType}`);
  console.log('  --- 技能 ---');
  (u.skills || []).forEach((s, si) => {
    const extra = [s.subtype && 'sub=' + s.subtype, s.ammoType && 'ammo=' + s.ammoType,
                   s.ammoCost && 'cost=' + s.ammoCost, s.replaceSkill && '→' + s.replaceSkill,
                   s.sinCost && 'EGO消耗=' + JSON.stringify(s.sinCost)].filter(Boolean).join(' ');
    console.log(`  ${si + 1}. ${s.name} [${s.type}] ${s.dmgType}/${s.affinity} 基础${s.basePower} 硬币${s.coinPower}×${s.coinCount} 权重${s.attackWeight || 1} ${extra}`);
    (s.effects || []).forEach((e) => console.log(`       技: ${fmt(e)}`));
    (s.coins || []).forEach((c, ci) => {
      const ce = (c.effects || []).map(fmt).join(' | ');
      const meta = [c.coinType, c.coinPower !== undefined && '力' + c.coinPower, c.isIndestructible && '不可摧毁',
                    c.severed && '切断', c.ammoCost && '弹' + c.ammoCost].filter(Boolean).join(' ');
      console.log(`       币${ci + 1}(${meta})${ce ? ': ' + ce : ''}`);
    });
  });
  console.log('  --- 被动 ---');
  (u.passives || []).forEach((p) => {
    console.log(`  · ${p.name}`);
    (p.effects || []).forEach((e) => console.log(`       ${fmt(e)}`));
  });
});
