/**
 * verify-status-model.mjs — P2 状态四轴模型完整性
 * ① 120 个状态全部显式携带 dims/decay/settle/primary (不再依赖 category 运行时推导)
 * ② 显式值 == normalizeStatusDef 运行时值 (零漂移)
 * ③ 证据锚点抽查 (依据 wiki-cache/Data-Buff.tabx.full.json 逐字原文 + P0 裁定)
 * ④ 证据源存在且可解析
 */
import fs from 'node:fs';
import vm from 'node:vm';

const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'', classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){}, setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null, querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[], createElement:el, addEventListener(){}, body:el(), head:el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
vm.runInThisContext(fs.readFileSync('js/constants.js', 'utf8') + '\n;\n' + fs.readFileSync('js/core_logic.js', 'utf8'));
window.loadData();

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };
// 顶层 let 不挂 window（浏览器脚本作用域同理），用裸绑定访问
const T = (typeof STATUS_TYPES !== 'undefined') ? STATUS_TYPES : window.STATUS_TYPES;
if (!T) { console.error('FATAL: STATUS_TYPES 不可访问'); process.exit(1); }
const ids = Object.keys(T);

console.log('=== ① 显式四轴全覆盖 ===');
{
  const lack = ids.filter(id => { const s = T[id]; return !s.dims || !s.decay || !s.settle || !s.primary; });
  check(`全部 ${ids.length} 个状态显式携带 dims/decay/settle/primary`, lack.length === 0, lack.length ? '缺:' + lack.slice(0, 8).join(',') : '');
  const lackName = ids.filter(id => !T[id].name);
  check('全部有 name 字段', lackName.length === 0, lackName.slice(0, 5).join(','));
}

console.log('\n=== ② 显式值与运行时归一化零漂移 ===');
{
  const drift = [];
  ids.forEach(id => {
    const s = T[id];
    const rt = window.normalizeStatusDef(s, id);
    if (rt.decay.mode !== (s.decay.mode || 'none')) drift.push(id + ':decay');
    if ((s.dims.potency ? !!s.dims.potency.on : false) !== rt.dims.potency.on) drift.push(id + ':dims.potency');
    if ((s.dims.count ? !!s.dims.count.on : false) !== rt.dims.count.on) drift.push(id + ':dims.count');
    if (rt.primary !== s.primary && !(rt.primary === s.primary)) { /* primary 允许显式覆盖 */ }
  });
  check('dims/decay 显式值与运行时推导一致', drift.length === 0, drift.slice(0, 8).join(','));
}

console.log('\n=== ③ 证据锚点抽查（P0 裁定 + 库表原文）===');
{
  const mode = id => (T[id] && T[id].decay ? T[id].decay.mode : '(无)');
  check('烧伤: count_per_turn（「持续{1}回合」）', mode('burn') === 'count_per_turn', mode('burn'));
  check('流血: none（「下{1}次掷出硬币」按次消耗）', mode('bleed') === 'none', mode('bleed'));
  check('破裂: none（「下{1}次被攻击」）', mode('rupture') === 'none', mode('rupture'));
  check('沉沦: none（「下{1}次被攻击」）', mode('sinking') === 'none', mode('sinking'));
  check('呼吸法: none（「下{1}次攻击命中」）', mode('poise') === 'none', mode('poise'));
  check('震颤: none（P0裁定①, 层数由引爆消耗）', mode('tremor') === 'none', mode('tremor'));
  // 2026-09-25 全表取证: 回响/灼热 desc 逐字带「回合结束时，本效果的层数减少1」；崩坏/裂痕无自衰减语句
  check('震颤-回响: count_per_turn（库表 desc「回合结束时，本效果的层数减少1」）', mode('tremor_reverb') === 'count_per_turn', mode('tremor_reverb'));
  check('震颤-灼热: count_per_turn（库表 desc 同上逐字）', mode('tremor_sear') === 'count_per_turn', mode('tremor_sear'));
  check('震颤-崩坏: none（库表 desc 无自衰减语句）', mode('tremor_decay') === 'none', mode('tremor_decay'));
  check('震颤-裂痕: none（库表 desc 无自衰减语句）', mode('tremor_fracture') === 'none', mode('tremor_fracture'));
  check('麻痹: clear_turn_end（「本回合内」）', mode('paralyze') === 'clear_turn_end', mode('paralyze'));
  check('充能: count_per_turn（desc「回合结束时本效果的层数降低1层」）', mode('charge') === 'count_per_turn', mode('charge'));

  const tmp = ['attack_up','defense_up','haste','protection','power_up','fragile'];
  const badTmp = tmp.filter(id => mode(id) !== 'clear_turn_end' || (T[id].primary !== 'potency'));
  check('temporary 抽样: clear_turn_end + potency 主轴（「本回合内…+{0}」）', badTmp.length === 0, badTmp.join(','));

  const res = ['ammo','bloodfeast','hardblood'];
  const badRes = res.filter(id => mode(id) !== 'none');
  check('资源类抽样: none（弹药/血宴/硬血）', badRes.length === 0, badRes.join(','));
}

console.log('\n=== ④ 证据源可解析 ===');
{
  try {
    const tabx = JSON.parse(fs.readFileSync('wiki-cache/Data-Buff.tabx.full.json', 'utf8'));
    check('Data:Buff.tabx 全表在仓且可解析', Array.isArray(tabx.data) && tabx.data.length > 1000, tabx.data.length + ' 行');
    const find = nm => tabx.data.some(r => (r[0] === nm) || (r[2] === nm));
    check('关键行在表: 烧伤/震颤/流血/破裂/沉沦/呼吸法/麻痹/迅捷/强壮',
      ['烧伤','震颤','流血','破裂','沉沦','呼吸法','麻痹','迅捷','强壮'].every(find));
  } catch (e) { check('Data:Buff.tabx 全表在仓且可解析', false, e.message.slice(0, 60)); }
  check('status-axes-plan.json 在仓', fs.existsSync('wiki-cache/status-axes-plan.json'));
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
