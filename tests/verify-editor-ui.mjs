/**
 * 编辑器模板单元验证 —— 真实加载 editor_system.js, 调用渲染函数并截获其生成的 HTML,
 * 断言新增字段确实出现在界面里。
 * 运行: node tests\verify-editor-ui.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const captured = new Map();
const makeEl = (id) => {
  const el = {
    id, style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', checked: false,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {},
    insertAdjacentHTML() {}, insertBefore() {}, querySelector: () => null,
    querySelectorAll: () => [], focus() {}, scrollIntoView() {},
  };
  Object.defineProperty(el, 'innerHTML', {
    get() { return captured.get(id) || ''; },
    set(v) { captured.set(id, String(v)); },
  });
  return el;
};
globalThis.window = globalThis;
globalThis.document = {
  readyState: 'complete',
  // ★ 2026-10-22：列表页与人物编辑页已分页（editor.html / unit_editor.html）。
  //   本验证器断言的是**编辑页**里的表单字段 → 模拟编辑页环境：没有 #unit-list-container
  //   （有它 startEditUnit 会改成 location 跳转，不再原地渲染，后续断言会全部落空）。
  getElementById: (id) => (id === 'unit-list-container' ? null
    : (captured.has('__el_' + id) ? captured.get('__el_' + id)
      : (() => { const e = makeEl(id); captured.set('__el_' + id, e); return e; })())),
  querySelector: () => makeEl('qs'), querySelectorAll: () => [],
  createElement: (t) => makeEl('created_' + t), addEventListener() {}, body: makeEl('body'), head: makeEl('head'),
};
globalThis.location = { search: '', href: '' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
globalThis.confirm = () => false;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);

const src = ['js/icons.js', 'js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js', 'js/battle_system.js', 'js/editor_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-editor-bundle.js' });

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };

// 准备数据并渲染
// ★★★ R01: 数据必须走 loadData() —— createDefaultDB().concat() 丢掉 98 处被动校正,
//           且状态库不会被 createDefaultStatusDB() 填充 (自定义状态会从下拉里消失)。
window.loadData();
window.unitDatabase = window.unitDatabase;   // loadData 已就位, 此行仅为显式声明来源
check('默认单位库可加载', window.unitDatabase.length >= 5, window.unitDatabase.length + ' 个单位');
check('状态库已由 loadData() 填充', (window.customStatusDatabase || []).length > 0,
      (window.customStatusDatabase || []).length + ' 条状态定义');

const editorArea = document.getElementById('editor-area');
window.startEditUnit(0);
const unitHtml = captured.get('editor-area') || '';
check('单位详情渲染出「恐慌类型」', unitHtml.includes('恐慌类型'));
check('单位详情渲染出「标签」', unitHtml.includes('标签'));
check('恐慌类型下拉含自定义类型选项', unitHtml.includes('panicType'));

window.editSkillDetail(0);
const skillHtml = captured.get('editor-area') || '';
const need = {
  '技能细分(subtype)': 'updateSkillKV(\'subtype\'',
  '攻击等级修正(offenseOffset)': 'offenseOffset',
  '守备等级修正(defenseOffset)': 'defenseOffset',
  '弹药类型(ammoType)': 'ammoType',
  '硬币类型默认(coinTypeDefault)': 'updateSkillCoinDefault',
  '替换每回合上限': 'replacePerTurnMax',
  '取消使用条件(cancelCondition)': 'cancelCondition',
  '无差别攻击条件': 'indiscriminateCondition',
  '硬币不可摧毁标记': 'isIndestructible',
  '硬币加算/减算': "coinType",
};
for (const [label, needle] of Object.entries(need)) {
  check('技能编辑器含 ' + label, skillHtml.includes(needle));
}
check('技能编辑器仍含效果编辑入口', skillHtml.includes('renderEffectList') || skillHtml.includes('addEffect'));

// ★★★ 自定义恐慌编辑器: 17 个 PANIC_FX 效果字段是否都能在界面上编辑 ★★★
//   此前只暴露 6 个, 其余 11 个引擎已接线却无法编辑。
window.customPanicDatabase = [{ id: '__t', name: '测试恐慌', low: { turnStart: [['fragile', 1, 0]] }, panic: {} }];
window.startEditPanic(0);
const panicHtml = captured.get('panic-edit-area') || '';
const panicFields = ['allCoinsTails', 'clashHpCost', 'hpLoss', 'allySpLoss', 'poiseLoss',
                     'clashPowerFlat', 'clashPenaltyOnTails', 'clashVsBleed',
                     'onClashWinDmgUp', 'onClashWinUp', 'onClashLoseDefUp', 'onClashLoseTargetSpLoss',
                     'dmgVsSlower', 'dmgVsNonHonglu', 'healOnHitFromBleed'];
const missingPanic = panicFields.filter((f) => !panicHtml.includes(`'${f}'`));
check(`自定义恐慌编辑器暴露全部 ${panicFields.length} 个效果字段`, missingPanic.length === 0,
      missingPanic.length ? '缺: ' + missingPanic.join(', ') : '全部命中');
check('自定义恐慌编辑器含回合开始 / 结束状态行编辑',
      panicHtml.includes('turnStart') && panicHtml.includes('turnEnd'));
check('自定义恐慌编辑器可改显示名与内部ID',
      panicHtml.includes("updatePanicField('name'") && panicHtml.includes("updatePanicField('id'"));

// ★★★ 自定义状态编辑器: 扩展属性字段 (引擎已接线, 此前界面暴露不出) ★★★
const seHtml = fs.readFileSync('status_editor.html', 'utf8');
const extIds = ['st-no-extra-gain', 'st-pfp-per', 'st-pfp-mult', 'st-pfp-cap',
                'st-pfc-per', 'st-pfc-mult', 'st-pfc-cap',
                'st-res-slash', 'st-res-pierce', 'st-res-blunt',
                'st-shield-per-count', 'st-wcorp-shield-per-count', 'st-shield-loss-consume'];
const missingExt = extIds.filter((id) => !seHtml.includes(`id="${id}"`));
check(`状态编辑器 HTML 暴露全部 ${extIds.length} 个扩展属性字段`, missingExt.length === 0,
      missingExt.length ? '缺: ' + missingExt.join(', ') : '全部命中');

// 驱动 updateStatusExt, 验证写入的对象形状与引擎读取形状一致
window.customStatusDatabase = [{ id: '__ext', name: '测试扩展状态', category: 'status', maxPotency: 99, maxCount: 99, events: [] }];
window.startEditStatus(0);
const S = () => window.customStatusDatabase[0];
window.updateStatusExt('noExtraGain', true);
check('noExtraGain 勾选 → 写入布尔字段', S().noExtraGain === true);
window.updateStatusExt('noExtraGain', false);
check('noExtraGain 取消 → 字段被移除', S().noExtraGain === undefined);

window.updateStatusExt('powerFromCount.per', '1');
window.updateStatusExt('powerFromCount.mult', '10');
window.updateStatusExt('powerFromCount.cap', '30');
check('powerFromCount 三个子字段正确落位',
      JSON.stringify(S().powerFromCount) === JSON.stringify({ per: 1, mult: 10, cap: 30 }),
      JSON.stringify(S().powerFromCount));
window.updateStatusExt('powerFromCount.cap', '0');
check('子字段清空 (0) → 移除该子字段', S().powerFromCount.cap === undefined, JSON.stringify(S().powerFromCount));

window.updateStatusExt('resOverride.slash', '0.5');
window.updateStatusExt('resOverride.pierce', '0.5');
window.updateStatusExt('resOverride.blunt', '0.5');
check('resOverride 小数值正确落位 (0.5 不被当成空)',
      S().resOverride && S().resOverride.slash === 0.5 && S().resOverride.blunt === 0.5,
      JSON.stringify(S().resOverride));

window.updateStatusExt('shieldPerCount', '3');
window.updateStatusExt('wCorpShieldPerCount', '5');
window.updateStatusExt('onShieldLossConsume', '1');
check('护盾联动三个扁平字段正确落位',
      S().shieldPerCount === 3 && S().wCorpShieldPerCount === 5 && S().onShieldLossConsume === 1,
      `${S().shieldPerCount}/${S().wCorpShieldPerCount}/${S().onShieldLossConsume}`);

// 全组清空 → 整组移除, 不残留空对象
window.updateStatusExt('powerFromCount.per', '0');
window.updateStatusExt('powerFromCount.mult', '0');
check('powerFromCount 全部清空 → 整组被移除', S().powerFromCount === undefined, JSON.stringify(S().powerFromCount));

// 字段必须能透传进 STATUS_TYPES (refreshStatusTypes 的通用兜底)
check('新增字段透传进 STATUS_TYPES',
      typeof STATUS_TYPES !== 'undefined' && STATUS_TYPES['__ext'] && STATUS_TYPES['__ext'].shieldPerCount === 3,
      STATUS_TYPES['__ext'] ? 'shieldPerCount=' + STATUS_TYPES['__ext'].shieldPerCount : '未注册');

// ★★★ 效果参数渲染: 非数字参数必须渲染成下拉框, 且不能有参数被静默吞掉 ★★★
//   renderEffectParams 是脚本顶层 function 声明, 在 vm 上下文里可直接调用。
const evalIn = (code) => vm.runInThisContext(code);
const renderParam = (action, params) =>
  evalIn(`renderEffectParams({action:${JSON.stringify(action)}, params:${JSON.stringify(params)}}, -1, 0)`);

const selectCases = [
  ['sin_damage', 'affinity', 'select_sin'],
  ['set_sp', 'kind', 'select_sp_kind'],
  ['extra_damage', 'dmg_type', 'select_dmg_type'],
  ['set_unit_flag', 'flag', 'select_flag'],
  ['set_unit_trait', 'trait', 'select_trait'],
  ['convert_tremor', 'variant', 'select_tremor_variant'],
  ['add_global_resource', 'resource_id', 'select_resource'],
  ['consume_sin_resource', 'resource_id', 'select_resource'],
];
for (const [action, key, type] of selectCases) {
  const html = renderParam(action, {});
  const ok = html.includes('<select') && !html.includes('type="text"') && html.trim() !== '';
  check(`参数 ${action}.${key} (${type}) 渲染为下拉框`, ok, ok ? '' : '实际渲染: ' + html.slice(0, 90));
}
// 技能名是"引用已有对象但用户可能还没建好"的字段 —— 用 datalist: 有下拉候选也能手打
const skillNameHtml = renderParam('use_skill_as_counter', { skill_name: '自定义技能X' });
check('技能名参数用 datalist (可下拉选择, 也可手打)',
      skillNameHtml.includes('<datalist') && skillNameHtml.includes('list="dl_skill_') && skillNameHtml.includes('自定义技能X'),
      '');
check('技能名 datalist 里带出单位库现有技能',
      /<option value="[^"]+"><\/option>/.test(skillNameHtml), '');

// 多选下拉 (status_ids 逗号串 ↔ 多选)
const multiHtml = renderParam('potency_per_consumed', { status_ids: 'burn,tremor' });
check('potency_per_consumed.status_ids 渲染为多选下拉且回填已选项',
      multiHtml.includes('multiple') && multiHtml.includes('value="burn" selected') && multiHtml.includes('value="tremor" selected'),
      multiHtml.includes('multiple') ? '含 multiple' : '缺少 multiple');

// 下拉框的候选值必须来自实时数据, 而不是写死的空表
const flagHtml = renderParam('set_unit_flag', {});
// ★ 2026-09-30: fixedPanic 按 Wiki 无记载裁决删除 (不再出现在下拉); spHoldAt/ammoNoCancel 为现行词条
check('单位标记下拉框列出引擎已知的全部标记',
      ['dmgTakenMult', 'spLossMult', 'spFloor', 'spHoldAt', 'staggerShiftMult', 'ammoNoCancel'].every((f) => flagHtml.includes(`value="${f}"`))
      && !flagHtml.includes('value="fixedPanic"'),
      '');
const sinHtml = renderParam('add_global_resource', {});
check('罪孽资源下拉框列出七宗罪',
      ['wrath', 'lust', 'sloth', 'gluttony', 'gloom', 'pride', 'envy'].every((s) => sinHtml.includes(`value="${s}"`)),
      '');
const tremorHtml = renderParam('convert_tremor', {});
check('震颤变体下拉框列出 tremor_* 系列状态', tremorHtml.includes('value="tremor_reverb"'), '');

// 标签下拉框: 给单位打上标签后, 选项应立刻出现
window.unitDatabase[0].traits = ['鸿璐'];
const traitCond = evalIn(`renderConditionBuilder({type:'trait', target:'target', trait:'鸿璐', op:'==', value:1}, -1, 0)`);
check('单位标签条件渲染为下拉框 (非自由文本)',
      traitCond.includes('<select') && !traitCond.includes('placeholder="标签名'),
      '');
check('标签下拉框候选来自单位库现有标签', traitCond.includes('value="鸿璐"'), '');

// 条件下拉框必须含引擎支持的**全部用户面**条件类型 (2026-10-15 任务#6 补齐 5 个)
//   ⚠ `formula` 有意不暴露 (引擎内部/高级, 用户面由 `level_compare` 取代) —— 见 audit-editor-coverage 的 ENGINE_ONLY_CONDS
const condListHtml = evalIn(`renderConditionBuilder({}, -1, 0)`);
const needConds = ['none', 'stat', 'status_count', 'status_potency', 'status_sum', 'status_count_sum',
                   'status_diff', 'status_count_diff', 'gained_status', 'trait',
                   'consumed_amount', 'ammo_used', 'coin_is_last', 'coin_is_first', 'skill_type', 'skill_name',
                   'rupture_dealt', 'skill_uses_ammo', 'skill_uses_minus_coin', 'ammo_is_last',
                   // 2026-10-15 新增
                   'has_tag', 'sin_resource', 'level_compare', 'sp_change_kind', 'coin_ammo_used'];
const missConds = needConds.filter((c) => !condListHtml.includes(`value="${c}"`));
check('条件下拉框含全部用户面引擎条件类型', missConds.length === 0, missConds.length ? '缺: ' + missConds.join(',') : '');
check('「本次获得的状态」条件渲染出状态下拉框',
      evalIn(`renderConditionBuilder({type:'gained_status', status_id:'burn'}, -1, 0)`).includes('<select'), '');

// ★★★ 2026-10-15 (任务#6): 5 个"引擎有、编辑器没有"的条件补齐后, 各自的参数 UI 必须真的渲染出来 ★★★
const tagCondHtml = evalIn(`renderConditionBuilder({type:'has_tag', target:'target', tag:'鸿璐', op:'==', value:1}, -1, 0)`);
check('单位标签(包含匹配)条件渲染出标签下拉 (含单位库现标签)',
      tagCondHtml.includes('<select') && tagCondHtml.includes('value="鸿璐"'), '');
const sinCondHtml = evalIn(`renderConditionBuilder({type:'sin_resource', resource_id:'envy', op:'>=', value:2}, -1, 0)`);
check('罪孽资源条件渲染出罪孽下拉 (含 嫉妒=envy)',
      sinCondHtml.includes('value="envy"') && sinCondHtml.includes('嫉妒'), '');
const lvlCondHtml = evalIn(`renderConditionBuilder({type:'level_compare', side:'target', op:'>='}, -1, 0)`);
check('等级比较条件渲染出"自身/目标"比较方下拉',
      lvlCondHtml.includes('value="target" selected') && lvlCondHtml.includes('自身等级'), '');
const spKindCondHtml = evalIn(`renderConditionBuilder({type:'sp_change_kind', kind:'hit'}, -1, 0)`);
check('理智变动来源条件渲染出来源下拉 (含 攻击命中=hit)',
      spKindCondHtml.includes('value="hit" selected') && spKindCondHtml.includes('攻击命中'), '');
const ammoUsedCondHtml = evalIn(`renderConditionBuilder({type:'coin_ammo_used', op:'==', value:1}, -1, 0)`);
check('本硬币消耗过弹药条件渲染出说明 (无额外参数)',
      ammoUsedCondHtml.includes('本枚硬币实际消耗了弹药'), '');
// mod_sp_delta 的 select_sp_op 参数原先**完全不渲染** ⇒ 用户配不出拦截方式
const spDeltaHtml = renderParam('mod_sp_delta', { op: 'percent', value_base: 50, value_mode: 'fixed' });
check('mod_sp_delta 渲染出"变动方式"下拉 (select_sp_op 分支补齐)',
      spDeltaHtml.includes('value="percent" selected') && spDeltaHtml.includes('归零'), '');

// ★★★ 「乘法值 A×B÷因子」的 A/B 来源与状态选择 (原先落到"不渲染", 界面上根本配不出来) ★★★
//   注意: 本文件没有调 loadData(), customStatusDatabase 初始是空的 ——
//   要让"天究星刀"这类**自定义**状态出现在下拉里, 得手动灌一次默认状态库。
window.customStatusDatabase = window.createDefaultStatusDB();
window.refreshStatusTypes();
const multHtml = renderParam('mod_damage_mult', {
  value_mode: 'multiply', value_source_a: 'speed_diff', value_source_b: 'self_status_count',
  value_status_id_b: 'heaven_star_blade',
});
check('乘法值模式渲染出 A/B 来源下拉',
      multHtml.includes('value="speed_diff"') && multHtml.includes('value="self_status_count"'), '');
check('乘法值模式渲染出对应状态下拉 (含自定义状态)',
      multHtml.includes('value="heaven_star_blade" selected'), '');
check('乘法值模式的来源下拉含"自身状态层数"选项',
      multHtml.includes('自身状态层数') && multHtml.includes('目标状态强度'), '');

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
