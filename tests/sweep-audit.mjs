/**
 * sweep-audit.mjs —— 全库「空壳 / 未注册 / 无实际意义变量」审计（用户指派·持续性任务 ③）
 *
 * 检查项：
 *   A. 技能/硬币/被动/自定义状态事件里引用的 status_id 是否**已注册**（STATUS_TYPES ∪ customStatusDatabase）
 *   B. condition 的 status_id 是否为空（渲染成 [未选择状态]）或未注册（[未知状态]）
 *   C. action 是否在 EFFECTS 注册表内；trigger 是否在 TRIGGERS 表内
 *   D. 效果是否"有实际动作"：params 全空且 action 无 inputs → 疑似空壳
 *   E. 状态定义的 events 引用是否自洽；自定义状态是否缺 dims/decay/settle
 *   F. 描述渲染是否出现 [?] / 未知状态 / 原始公式
 * 运行: node tests\sweep-audit.mjs
 * 退出码: 0 = 无问题, 1 = 有问题（打印清单）
 */
import fs from 'node:fs';
import vm from 'node:vm';

const caps = new Map(), els = new Map();
function mkEl(id) {
  const el = { id, style: {}, dataset: {}, value: '', checked: false, textContent: '', innerText: '',
    appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {},
    insertAdjacentHTML(p, h) { if (p === 'afterbegin') caps.set('el_' + id, h + (caps.get('el_' + id) || '')); },
    querySelector: () => null, querySelectorAll: () => [], focus() {}, scrollIntoView() {}, click() {} };
  Object.defineProperty(el, 'innerHTML', { get() { return caps.get('el_' + id) || ''; }, set(v) { caps.set('el_' + id, String(v)); } });
  return el;
}
globalThis.window = globalThis;
globalThis.document = { readyState: 'complete',
  getElementById: (id) => { if (!els.has(id)) els.set(id, mkEl(id)); return els.get(id); },
  querySelector: () => null, querySelectorAll: () => [], createElement: (t) => mkEl('cr_' + t),
  addEventListener() {}, head: mkEl('head'), body: mkEl('body') };
globalThis.localStorage = { _d: { editingTarget: JSON.stringify({ unitIndex: 0, skillIndex: 0 }) },
  getItem(k) { return k in this._d ? this._d[k] : null; }, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {}; globalThis.confirm = () => false;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);

vm.runInThisContext(['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js',
  'js/battle_system.js', 'js/skill-blocks.js'].map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'),
  { filename: 'sweep-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = () => {}; window.clearLog = () => {};
window.clashPanelStart = () => {}; window.clashPanelRound = () => {}; window.clashPanelCoinLoss = () => {};
window.clashPanelEnd = () => {}; window.updateBattleUI = () => {}; window.icon = () => '';
window.loadData();

const SB = window.SkillBlocks;
const defined = (id) => !!(id && (window.getStatusDef(id) || (window.STATUS_TYPES && window.STATUS_TYPES[id])));
const problems = [];
const push = (kind, where, detail) => problems.push({ kind, where, detail });

// ★★★ 监工新增(09-14·目标轮 53): **效果对象上的非 params 键**必须被引擎读取 ——
//   否则就是"条件写了、引擎不读"的空壳。踩过三次同类坑:
//     · per_battle_max/per_battle_key (14 处写在效果对象上) 曾整体失效
//     · per_turn_max (6 处) / per_skill_max (1 处) 同样失效
//   ENGINE_READ_EFFECT_KEYS = executeAction / triggerEvents 真正会读的效果对象级键。
const ENGINE_READ_EFFECT_KEYS = new Set([
  'trigger', 'action', 'params', 'condition',
  'per_turn_max', 'per_skill_max', 'per_battle_max', 'per_battle_key',
]);
const effectKeyStats = new Map();   // 键 → { 次数, 样例 }
// ★★★ 监工新增(09-14·目标轮 59): **限制类参数的合法位置**递归 lint ★★★
//   合法位置只有两个: ① `params` 内  ② 效果对象本身(引擎已双读)。
//   出现在**其它任何层级**(如 condition 里、技能对象上、状态对象上) = 引擎不读 → 空壳。
const LIMIT_KEY = /^(per_turn_max|per_skill_max|per_battle_max|per_battle_key)$/;
const limitKeyBad = [];
const isEffectObj = (o) => !!(o && typeof o === 'object' && !Array.isArray(o) && (o.action || o.trigger));
const walkLimits = (node, pathStr, ownKeysLegal) => {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach((v, i) => walkLimits(v, `${pathStr}[${i}]`, isEffectObj(v) || ownKeysLegal)); return; }
  Object.entries(node).forEach(([k, v]) => {
    if (LIMIT_KEY.test(k) && !ownKeysLegal) limitKeyBad.push(`${pathStr}.${k} = ${JSON.stringify(v)}`);
    // 子对象自身的键合法 ⟺ 它是效果对象, 或它的父键是 params
    walkLimits(v, `${pathStr}.${k}`, isEffectObj(v) || k === 'params');
  });
};
const lintEffectKeys = (where, e) => {
  if (!e || typeof e !== 'object') return;
  Object.keys(e).forEach((k) => {
    if (ENGINE_READ_EFFECT_KEYS.has(k)) return;
    const rec = effectKeyStats.get(k) || { n: 0, sample: '' };
    rec.n++; if (!rec.sample) rec.sample = where;
    effectKeyStats.set(k, rec);
  });
};

// 已知豁免（有据可查的空被动，改动需同步 verify-curse / wiki-queue）：
//   · 浮士德「天究星」—— Wiki 数据页无此项，臆造效果已被清空（verify-curse 断言其 effects 为空）
//   · 鸿路「东5协会的呼吸法」—— 数据页 1061601/1061602/1061621 未取到（wiki-queue.json 已登记 NOT FOUND）
const KNOWN_EMPTY_PASSIVES = ['天究星', '东5协会的呼吸法'];

const checkEffect = (where, e) => {
  if (!e || typeof e !== 'object') { push('空效果对象', where, JSON.stringify(e)); return; }
  if (!e.action) push('缺 action', where, JSON.stringify(e));
  else if (typeof EFFECTS !== 'undefined' && !EFFECTS[e.action]) push('action 未注册', where, e.action);
  if (e.trigger && typeof TRIGGERS !== 'undefined' && !TRIGGERS[e.trigger]) push('trigger 未注册', where, e.trigger);
  const p = e.params || {};
  // 引用类参数
  ['status_id', 'status_id_b', 'to_id', 'from', 'normal_id', 'witch_id', 'value_status_id', 'value_status_id_b'].forEach((k) => {
    if (k in p && !defined(p[k])) push('未注册状态', where, `${k}=${JSON.stringify(p[k])}`);
  });
  // 条件（含 all/any 子条件递归）
  const checkCond = (w, c) => {
    if (!c || typeof c !== 'object' || !c.type || c.type === 'none') return;
    if (['status_count', 'status_potency', 'status_sum', 'status_count_sum', 'status_diff', 'status_count_diff', 'gained_status'].includes(c.type)) {
      if (!c.status_id) push('条件缺 status_id', w, JSON.stringify(c));
      else if (!defined(c.status_id)) push('条件未注册状态', w, `${c.status_id}`);
      if (c.status_id_b && !defined(c.status_id_b)) push('条件未注册状态B', w, c.status_id_b);
    }
    (c.conds || []).forEach((sub, i) => checkCond(`${w}·子条件#${i}`, sub));
  };
  checkCond(where, e.condition);
  // D: 空壳嫌疑 —— 无参数且注册表声明无 inputs
  const inputs = (typeof EFFECTS !== 'undefined' && EFFECTS[e.action] && EFFECTS[e.action].inputs) || [];
  const paramKeys = Object.keys(p).filter((k) => !/_mode$/.test(k));
  if (inputs.length > 0 && paramKeys.length === 0) push('疑似空壳(有inputs却无参数)', where, e.action);
  lintEffectKeys(where, e);
  // 描述渲染
  const line = SB.effectFullSentence(e);
  if (/\[\?\]|未知状态|未选择状态/.test(line)) push('描述含未解析状态', where, line);
  if (/self\.|max\(|floor\(/.test(line)) push('描述含原始公式', where, line);
};

const checkSkill = (where, sk) => {
  if (!sk) return;
  if (!sk.name) push('技能无名', where, '');
  (sk.effects || []).forEach((e, i) => checkEffect(`${where}·技能级#${i}`, e));
  (sk.coins || []).forEach((c, ci) => (c.effects || []).forEach((e, i) => checkEffect(`${where}·硬币${ci + 1}#${i}`, e)));
  ['replaceCondition', 'cancelCondition', 'indiscriminateCondition'].forEach((k) => {
    const c = sk[k];
    if (c && typeof c === 'object' && c.type && c.type !== 'none' && !c.status_id
        && ['status_count', 'status_potency', 'status_sum', 'status_count_sum', 'status_diff', 'status_count_diff'].includes(c.type)) {
      push('技能级条件缺 status_id', `${where}·${k}`, JSON.stringify(c));
    }
  });
};

let nSkill = 0, nEff = 0, nStatus = 0;
window.unitDatabase.forEach((u) => {
  (u.skills || []).forEach((s) => { nSkill++; nEff += (s.effects || []).length + (s.coins || []).reduce((n, c) => n + (c.effects || []).length, 0); checkSkill(`${u.name}/${s.name}`, s); });
  (u.passives || []).forEach((p) => {
    (p.effects || []).forEach((e, i) => checkEffect(`${u.name}/被动「${p.name}」#${i}`, e));
    if (!(p.effects || []).length && !KNOWN_EMPTY_PASSIVES.some((k) => (u.name + '/' + p.name).includes(k))) {
      push('空被动(无任何效果)', `${u.name}/被动「${p.name}」`, '');
    }
  });
});
(window.customStatusDatabase || []).forEach((st) => {
  nStatus++;
  if (!st.dims || !st.decay || !st.settle) push('状态缺四轴定义', `状态「${st.name}」`, `dims=${!!st.dims} decay=${!!st.decay} settle=${!!st.settle}`);
  (st.events || []).forEach((e, i) => checkEffect(`状态「${st.name}」事件#${i}`, e));
  const lines = SB.describeStatus(st);
  lines.forEach((l) => { if (/\[\?\]|未知状态|未选择状态/.test(l)) push('状态描述含未解析', `状态「${st.name}」`, l); });
});

console.log(`扫描: ${window.unitDatabase.length} 单位 / ${nSkill} 技能 / ${nEff} 效果 / ${nStatus} 状态`);
// 限制类参数的合法位置 lint（递归，覆盖 condition/技能对象/状态对象等所有层级）
{
  const all = [];
  window.unitDatabase.forEach((u) => { all.push(u); });
  (window.customStatusDatabase || []).forEach((s) => all.push(s));
  all.forEach((node, i) => walkLimits(node, `#${i}`, false));
  if (limitKeyBad.length) {
    console.log(`\n❌ 限制类参数出现在引擎不读的层级（${limitKeyBad.length} 处）:`);
    limitKeyBad.slice(0, 12).forEach((x) => console.log('  ' + x));
    limitKeyBad.forEach((x) => push('限制参数位置错误', x.split(' = ')[0], x));
  } else {
    console.log('✅ 限制类参数(per_*)位置全部合法（params 内 或 效果对象上）');
  }
}
// 效果对象级键的清点（引擎不读的键 = 潜在空壳）
if (effectKeyStats.size) {
  console.log('\n── 效果对象上的非 params 键（引擎读取白名单之外即为潜在空壳）──');
  [...effectKeyStats.entries()].sort((a, b) => b[1].n - a[1].n).forEach(([k, v]) => {
    console.log(`  ${k.padEnd(20)} × ${String(v.n).padStart(3)}   首次出现: ${v.sample}`);
  });
} else {
  console.log('✅ 效果对象上没有白名单外的键');
}
if (!problems.length) { console.log('\n✅ 无空壳 / 无未注册引用 / 无未解析状态'); process.exit(0); }
const byKind = {};
problems.forEach((p) => { (byKind[p.kind] = byKind[p.kind] || []).push(p); });
console.log(`\n❌ 发现 ${problems.length} 处问题：`);
Object.keys(byKind).forEach((k) => {
  console.log(`\n── ${k} (${byKind[k].length}) ──`);
  byKind[k].slice(0, 40).forEach((p) => console.log(`  ${p.where}\n      ${p.detail}`));
  if (byKind[k].length > 40) console.log(`  … 其余 ${byKind[k].length - 40} 处省略`);
});
process.exit(1);
