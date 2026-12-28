// ============================================================================
// verify-effect-vocab.mjs —— 效果"词表"哨兵（目标③：清掉无实际意义的空壳/死效果）
//
// 权威来源: js/constants.js 的 `TRIGGERS` / `VALUE_MODES` / `EFFECTS`（UI 下拉框同源）
//   命中即 FAIL：
//   V1 `trigger` 不在 TRIGGERS          → 事件永远不会派发（死效果）
//   V2 `action`  不在 EFFECTS           → executeAction 无法识别（死效果）
//   V3 `value_mode`/`potency_mode`/`count_mode` 的值不在 VALUE_MODES → 静默退化为默认
//   V4 某模式下的 `value_*`/`potency_*`/`count_*` 键不在该模式的 params 列表 → 拼错/该模式不读
//   V5 params 里存在**引擎源码从不读取**的参数键 → 写了也不生效（"空壳变量"）
// 数据来源: window.loadData() 合并库（单位技能/硬币/被动 + 状态事件），与实战同源。
// ============================================================================
import fs from 'node:fs'; import vm from 'node:vm';
import { fileURLToPath } from 'node:url'; import path from 'node:path';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

// ---- 1) 权威表：单独求值 constants.js，取 TRIGGERS / VALUE_MODES / EFFECTS ----
const REG = vm.runInNewContext(read('js/constants.js') + '\n;({ TRIGGERS, VALUE_MODES, EFFECTS, STATUS_TEMPLATES, CONDITION_TARGETS, CONDITION_OPS, STAT_OPTIONS, SKILL_TYPES, SP_KIND_OPTIONS, SIN_TYPES })',
  { window: {}, console, Math, JSON, Object, Array, Number, String, Boolean });
const TRIGGERS = REG.TRIGGERS, VALUE_MODES = REG.VALUE_MODES, EFFECTS = REG.EFFECTS;
const STATUS_TEMPLATES = REG.STATUS_TEMPLATES || {}, CONDITION_TARGETS = REG.CONDITION_TARGETS || {}, CONDITION_OPS = REG.CONDITION_OPS || {};
const STAT_OPTIONS = REG.STAT_OPTIONS || {}, SKILL_TYPES = REG.SKILL_TYPES || {}, SP_KIND_OPTIONS = REG.SP_KIND_OPTIONS || {}, SIN_TYPES = REG.SIN_TYPES || {};
if (!TRIGGERS || !VALUE_MODES || !EFFECTS) { console.error('✗ 无法从 constants.js 取到注册表'); process.exit(2); }

// ---- 2) 引擎源码"会读的参数键"词表（含 .value_x 之类的动态族） ----
const coreSrc = read('js/core_logic.js');
const SRC = coreSrc + '\n' + read('js/battle_system.js');
const READ_KEYS = new Set();
const reDot = /\.\s*((?:value|potency|count|per|max|min|allow|chance|repeat|times|status|skill|coin|flag|target|kind|affinity|src|from)\w*)/g;
let m; while ((m = reDot.exec(SRC))) READ_KEYS.add(m[1]);
const reP = /\b(?:p|params|opt|opts|ep)\.\s*([A-Za-z_]\w*)/g;
while ((m = reP.exec(SRC))) READ_KEYS.add(m[1]);
// 引擎里通过**字符串字面量**读取的键（如 _limit('per_battle_max')、状态键、动作分支名）
const reLit = /['"]((?:per|value|potency|count|status|skill|coin|flag|target|kind|affinity|allow|chance|repeat|times|from|normal|witch)[a-z_0-9]*)['"]/g;
while ((m = reLit.exec(SRC))) READ_KEYS.add(m[1]);
// 模式族的键（前缀 × VALUE_MODES 参数）：动态拼接，源码里不会出现字面量
const PREFIXES = ['value', 'potency', 'count'];
const EXTRA = ['base', 'mode', 'formula', 'condition', 'min', 'max'];
Object.values(VALUE_MODES).forEach((v) => (v.params || []).concat(EXTRA).forEach((k) => {
  PREFIXES.forEach((pre) => READ_KEYS.add(`${pre}_${k}`));
}));

// V8 词表：条件类型 —— 从 checkCondition 的 switch 分支与前置 any/all 判断抽取（权威）
//   'none'/'always' 是"无条件"标记（数据里大量 `condition:{type:'none'}`），非 case 分支但引擎支持。
const COND_TYPES = new Set(['any', 'all', 'none', 'always']);
{
  const s0 = coreSrc.indexOf('window.checkCondition = function');
  const body = s0 >= 0 ? coreSrc.slice(s0, s0 + 12000) : '';
  let mm; const reCase = /case\s+'([a-z_0-9]+)'\s*:/g;
  while ((mm = reCase.exec(body))) COND_TYPES.add(mm[1]);
  const reIf = /type\s*===\s*'([a-z_0-9]+)'/g;
  while ((mm = reIf.exec(body))) COND_TYPES.add(mm[1]);
}

// ---- 3) 引擎初始化（与实战同源） ----
const el = () => ({ style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [], focus() {}, getContext: () => null });
globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, addEventListener() {}, body: el(), head: el() };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
vm.runInThisContext(['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js', 'js/battle_system.js'].map(read).join('\n;\n'), { filename: 'engine-bundle.js' });
window.log = () => {}; window.loadData();

// ---- 4) 扫描 ----
const findings = [];
const MODE_KEYS = [['value_mode', 'value'], ['potency_mode', 'potency'], ['count_mode', 'count']];
const GENERIC_OK = new Set(['mode', 'base', 'condition', 'formula']); // 允许的通用尾巴（由 mode 机制消费）
// 引擎里**所有**非 fixed 模式都会通用消费的折算键（VALUE_MODES.params 只是 UI 构建器列表）：
//   见 core_logic.js calculateDynamicValue: perStack/multiplier/maxLimit 在分支前后统一读取
//   （expression 分支 2369 行亦钳制 maxLimit）⇒ 这两个键对任何模式都合法。
const GENERIC_MODE_OK = new Set(['multiplier', 'max_limit']);
const checkEffect = (e, where) => {
  if (!e || typeof e !== 'object') return;
  if (!TRIGGERS[e.trigger]) findings.push(`V1 未注册 trigger "${e.trigger}" @ ${where}`);
  if (!EFFECTS[e.action]) findings.push(`V2 未注册 action "${e.action}" @ ${where}`);
  const p = e.params || {};
  MODE_KEYS.forEach(([mk, pre]) => {
    const mode = p[mk];
    if (mode === undefined) return;
    const def = VALUE_MODES[mode];
    if (!def) { findings.push(`V3 非法模式 ${mk}="${mode}" @ ${where} ${e.action}`); return; }
    Object.keys(p).forEach((k) => {
      if (!k.startsWith(pre + '_')) return;
      const sub = k.slice(pre.length + 1);
      if (GENERIC_OK.has(sub) || GENERIC_MODE_OK.has(sub)) return;
      if (!(def.params || []).includes(sub)) findings.push(`V4 模式 "${mode}" 不读参数 ${k} @ ${where} ${e.action}`);
    });
  });
  Object.keys(p).forEach((k) => {
    if (!READ_KEYS.has(k)) findings.push(`V5 引擎从不读取的参数键 "${k}" @ ${where} ${e.action}`);
  });
  // V11/V12/V13 params 里的枚举值词表（理智来源 / 目标 / 罪孽）
  if (p.kind !== undefined && !SP_KIND_OPTIONS[p.kind]) findings.push(`V11 未注册理智来源 kind="${p.kind}" @ ${where}`);
  if (p.target !== undefined && !CONDITION_TARGETS[p.target]) findings.push(`V12 未注册 params.target="${p.target}" @ ${where}`);
  if (p.affinity !== undefined && !SIN_TYPES[p.affinity]) findings.push(`V13 未注册罪孽 affinity="${p.affinity}" @ ${where}`);
  checkCond(e.condition, where);
};

// V6/V7/V8/V9/V10 条件词表（递归含 all/any 子条件）
const checkCond = (c, where) => {
  if (!c || typeof c !== 'object') return;
  if (c.type !== undefined && !COND_TYPES.has(c.type)) findings.push(`V8 未注册条件类型 type="${c.type}" @ ${where}`);
  if (c.target !== undefined && !CONDITION_TARGETS[c.target]) findings.push(`V6 未注册条件 target="${c.target}" @ ${where}`);
  if (c.op !== undefined && !CONDITION_OPS[c.op]) findings.push(`V7 未注册运算符 op="${c.op}" @ ${where}`);
  if (c.stat !== undefined && !STAT_OPTIONS[c.stat]) findings.push(`V9 未注册 stat="${c.stat}" @ ${where}`);
  if (c.skill_type !== undefined && !SKILL_TYPES[c.skill_type]) findings.push(`V10 未注册 skill_type="${c.skill_type}" @ ${where}`);
  (c.conds || []).forEach((x) => checkCond(x, where));
};

let nEff = 0;
const scan = (list, kind, owner) => (list || []).forEach((item, i) => {
  const where = `[${owner}] ${kind}${i + 1} "${item.name}"`;
  (item.effects || []).forEach((e) => { nEff++; checkEffect(e, where); });
  (item.coins || []).forEach((c, ci) => (c.effects || []).forEach((e) => { nEff++; checkEffect(e, `${where} 硬币${ci + 1}`); }));
  (item.events || []).forEach((e) => { nEff++; checkEffect(e, `${where} 事件`); });
});
const units = window.unitDatabase || [];
units.forEach((u) => { scan(u.skills, '技能', u.name); scan(u.passives, '被动', u.name); });
// 状态事件：core_logic 里的状态定义是**函数内局部数组**（不挂 window），
//   故从源码抽 `id: "xxx"` 得到 id 列表，再用引擎自带的 getStatusDef(id) 取**运行时活定义**。
const stIds = new Set();
const reId = /\bid:\s*"([A-Za-z_0-9]+)"/g;
while ((m = reId.exec(coreSrc))) stIds.add(m[1]);
let nSt = 0;
stIds.forEach((id) => {
  let def = null;
  try { def = window.getStatusDef ? window.getStatusDef(id) : null; } catch (e) { def = null; }
  if (!def || !(def.events || []).length) return;
  nSt++;
  (def.events || []).forEach((e, j) => { nEff++; checkEffect(e, `[状态] "${def.name || id}" ev${j + 1}`); });
});
// 另: constants.js 的状态模板表（部分状态在此定义）
Object.keys(STATUS_TEMPLATES).forEach((id) => {
  const s = STATUS_TEMPLATES[id] || {};
  (s.events || []).forEach((e, j) => { nEff++; checkEffect(e, `[状态表] "${s.name || id}" ev${j + 1}`); });
});

console.log(`词表: trigger ${Object.keys(TRIGGERS).length} · action ${Object.keys(EFFECTS).length} · mode ${Object.keys(VALUE_MODES).length} · 条件类型 ${COND_TYPES.size} · 已读参数键 ${READ_KEYS.size}`);
console.log(`扫描: 单位 ${units.length} · 带事件的状态 ${nSt} · 效果 ${nEff}`);
if (!findings.length) { console.log('✅ 未注册 trigger/action、未知参数键、非法模式 均 0 命中'); process.exit(0); }
console.log(`❌ 命中 ${findings.length} 处：`);
findings.forEach((f) => console.log('   ' + f));
process.exit(1);
