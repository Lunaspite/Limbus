/**
 * verify-block-mode.mjs — 「积木编辑可开关模式」回归门禁
 *
 * 用户要求：积木编辑改为可开关模式（开=积木式 / 关=普通模式）。
 * 本仓的落法（保守默认，已记入 HANDOFF）：
 *   · 记忆键 `limbus_ui_block_mode_v1`，**默认关**（普通模式 = 既有表单编辑）
 *   · 关掉时只是不暴露「积木式编辑」入口；skill_editor.html 与 js/skill-blocks.js 不受影响
 *     —— 属于**纯入口层**开关，不触碰任何编辑数据
 *   · 技能编辑页头部常驻一个「积木模式：开/关」按钮，点击即切换并立刻重绘
 */
import fs from 'node:fs';
import vm from 'node:vm';

const nodes = new Map();
const mkEl = (id) => ({
  id, style: {}, dataset: {}, innerHTML: '', textContent: '', value: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {},
  insertBefore() {}, querySelector: () => null, querySelectorAll: () => [], focus() {}, getContext: () => null,
  scrollIntoView() {}, remove() {}, closest: () => null, contains: () => false,
  getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 0 }),
  parentNode: null, matches: () => false,
});
const getEl = (id) => { if (!nodes.has(id)) nodes.set(id, mkEl(id)); return nodes.get(id); };

const store = new Map();
globalThis.window = globalThis;
globalThis.document = {
  readyState: 'complete',
  getElementById: getEl, querySelector: () => mkEl('qs'), querySelectorAll: () => [],
  createElement: (t) => mkEl('new_' + t), addEventListener() {}, body: mkEl('body'), head: mkEl('head'),
};
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
globalThis.confirm = () => true;
globalThis.location = { pathname: '/editor.html', href: 'editor.html' };

vm.runInThisContext(['js/icons.js', 'js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js',
                     'js/battle_system.js', 'js/editor_system.js', 'js/skill-blocks.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: 'limbussim-blockmode-bundle.js' });

globalThis.sleep = () => Promise.resolve();
window.log = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };

/** 渲染技能编辑页并取回 HTML */
function renderSkill(idx = 0) {
  vm.runInThisContext(`editingUnitIndex = 0; editingSkillIndex = ${idx};`);
  getEl('editor-area').innerHTML = '';
  window.editSkillDetail(idx);
  return getEl('editor-area').innerHTML;
}
const hasBlockBtn = (html) => html.includes('id="blocks-section" open');
const hasModeBtn = (html) => html.includes('toggleBlockMode()');

console.log('=== ① 默认积木模式（展开）===');
{
  store.clear();
  check('isBlockMode() 默认 true', window.isBlockMode() === true);
  const html = renderSkill(0);
  check('默认展开积木区', hasBlockBtn(html));
  check('默认渲染显示「表单模式」切换', html.includes('表单模式'));
  check('开关按钮常驻（toggleBlockMode 已接线）', hasModeBtn(html));
}

console.log('\n=== ② 打开后出现积木入口 ===');
{
  window.setBlockMode(true);
  check('isBlockMode() 变 true', window.isBlockMode() === true);
  check('已写入 localStorage', store.get('limbus_ui_block_mode_v1') === '1');
  const html = renderSkill(0);
  check('渲染含「积木式编辑」入口', hasBlockBtn(html));
  check('渲染显示「表单模式」切换', html.includes('表单模式'));
}

console.log('\n=== ③ 记忆跨会话生效（新建 localStorage 视图后仍为开）===');
{
  check('重读 localStorage 仍为 1', store.get('limbus_ui_block_mode_v1') === '1');
  check('isBlockMode() 仍为 true', window.isBlockMode() === true);
}

console.log('\n=== ④ toggle 可来回切 ===');
{
  window.toggleBlockMode();
  check('toggle 后变 false', window.isBlockMode() === false);
  check('localStorage 记 0', store.get('limbus_ui_block_mode_v1') === '0');
  const html = renderSkill(0);
  check('切回后入口消失', !hasBlockBtn(html));
  window.toggleBlockMode();
  check('再 toggle 变 true', window.isBlockMode() === true);
}

console.log('\n=== ⑤ 开关不触碰编辑数据（纯入口层）===');
{
  const before = JSON.stringify(window.unitDatabase[0].skills[0]);
  window.toggleBlockMode();
  window.toggleBlockMode();
  const after = JSON.stringify(window.unitDatabase[0].skills[0]);
  check('技能数据未被开关改写', before === after);
}

console.log('\n=== ⑥ 入口背后仍然照常工作（openBlockEditor 不再跳页，改本页内嵌）===');
{
  window.setBlockMode(true);
  store.delete('editingTarget');
  window.openBlockEditor(2, 3);
  const t = store.get('editingTarget');
  check('openBlockEditor 写入 editingTarget', !!t, t || '');
  check('editingTarget 内容正确', t === JSON.stringify({ unitIndex: 2, skillIndex: 3 }), t || '');
  // ★ 2026-10-18: 合并后 openBlockEditor 应在本页渲染，而不是跳 skill_editor.html
  check('openBlockEditor 不再写 location.href（不跳独立页）',
        !/location\.href\s*=\s*['"]skill_editor\.html/.test(fs.readFileSync('js/editor_system.js', 'utf8')), '');
  check('技能详情里生成了积木容器 #blocks-host',
        !!getEl('blocks-host') && getEl('blocks-host').innerHTML.includes('sb-block'),
        String(getEl('blocks-host').innerHTML.length) + ' 字符');
  check('#blocks-section 被展开', getEl('blocks-section').open === true, String(getEl('blocks-section').open));
}

console.log('\n=== ⑦ 积木编辑器条件/参数覆盖（任务#12：与引擎条件表对齐）===');
{
  // ★ 2026-10-15: 此前本 harness **没有加载 skill-blocks.js** —— 新积木编辑器的
  //   条件下拉与参数渲染从未被验证过（只有 audit-editor-coverage 查旧编辑器）。
  //   此处合成一个技能，逐条覆盖本轮补齐的 3 个条件 + 5 个 input type。
  const synth = {
    name: '覆盖测试', level: 1, baseHp: 100, hp: 100, currentHp: 100, currentSp: 0, traits: ['W公司'],
    skills: [{
      name: '覆盖技能', type: 'attack', basePower: 10, coinPower: 5, coinCount: 1, dmgType: 'slash', affinity: 'wrath',
      coins: [{ coinType: 'plus', coinPower: 5, effects: [] }],
      effects: [
        { trigger: 'on_hit', action: 'set_unit_flag', params: { flag: 'ammoNoCancel' }, condition: { type: 'has_tag', target: 'target', tag: '鸿璐', op: '==', value: 1 } },
        { trigger: 'on_hit', action: 'consume_sin_resource', params: { resource_id: 'envy' }, condition: { type: 'sin_resource', resource_id: 'envy', op: '>=', value: 2 } },
        { trigger: 'on_hit', action: 'convert_tremor', params: { variant: 'tremor_sear', factor: 1 }, condition: { type: 'coin_ammo_used', op: '==', value: 1 } },
        { trigger: 'on_hit', action: 'potency_per_consumed', params: { threshold: 5, status_ids: 'burn,tremor', potency: 1 }, condition: { type: 'none' } },
        { trigger: 'on_hit', action: 'set_unit_trait', params: { trait: 'W公司' }, condition: { type: 'none' } },
      ],
    }],
    passives: [],
  };
  window.unitDatabase.push(synth);
  const ui = window.unitDatabase.length - 1;
  store.set('editingTarget', JSON.stringify({ unitIndex: ui, skillIndex: 0 }));
  window.SkillBlocks.renderAll();
  const html = getEl('blocks-host').innerHTML;

  const condOpts = ['has_tag', 'sin_resource', 'coin_ammo_used'];
  const missOpt = condOpts.filter((c) => !html.includes('value="' + c + '"'));
  check('COND_TYPES 下拉含 3 个新条件 (has_tag/sin_resource/coin_ammo_used)',
        missOpt.length === 0, missOpt.length ? '缺: ' + missOpt.join(',') : '');
  check('has_tag 条件渲染出标签下拉 (含单位库标签 鸿璐)',
        html.includes('value="鸿璐"'), '');
  check('sin_resource 条件渲染出罪孽下拉 (含 嫉妒=envy)',
        /value="envy"[^>]*>嫉妒/.test(html), '');
  check('coin_ammo_used 条件走"是/否"通道 (含 = 与数字框)',
        html.includes('(是/否判定)'), '');
  check('set_unit_flag 渲染出单位标记下拉 (含 ammoNoCancel, 原为死文字)',
        html.includes('value="ammoNoCancel"'), '');
  check('consume_sin_resource 渲染出罪孽资源下拉 (select_resource)',
        /value="envy"[^>]*>嫉妒/.test(html), '');
  check('set_unit_trait 渲染出标签下拉 (select_trait)',
        html.includes('value="W公司"'), '');
  check('convert_tremor 渲染出震颤变体下拉 (select_tremor_variant)',
        /value="tremor_sear"/.test(html), '');
  check('potency_per_consumed 渲染出多选状态下拉 (select_status_multi, 回填已选项)',
        html.includes('multiple') && html.includes('value="burn" selected'), '');
}

// Raw count must remain separate from a status's primary axis.
{
  const condition={type:'status_raw_count',target:'target',status_id:'fixture',op:'>=',value:4};
  const unit={statuses:{fixture:{potency:9,count:2}}};
  const old=window.getStatusRuntime;
  window.getStatusRuntime=()=>({primary:'potency'});
  check('主轴值 9 满足阈值',window.checkCondition({...condition,type:'status_count'},0,0,unit,unit));
  check('实际层数 2 不满足阈值',!window.checkCondition(condition,0,0,unit,unit));
  unit.statuses.fixture.count=4;
  check('实际层数 4 满足阈值',window.checkCondition(condition,0,0,unit,unit));
  window.getStatusRuntime=old;
  const html=vm.runInThisContext('renderConditionBuilder({type:"status_raw_count",target:"target",status_id:"burn",op:">=",value:4},0,0)');
  check('普通表单回填实际层数及状态、目标', html.includes('value="status_raw_count" selected')&&html.includes('value="burn" selected')&&html.includes('value="target" selected'));
  check('积木描述区分实际层数',window.SkillBlocks.conditionSentence(condition).includes('实际层数'));
  check('积木下拉列出实际层数',getEl('blocks-host').innerHTML.includes('value="status_raw_count"'));
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} 通过` + (passed === results.length ? '  ✅' : '  ❌'));
process.exit(passed === results.length ? 0 : 1);
