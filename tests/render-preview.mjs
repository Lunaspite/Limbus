/**
 * 把编辑器"真实渲染函数"产出的 HTML 导成一个可直接在浏览器打开的预览页。
 * 目的: 在真浏览器里肉眼确认下拉框 / 多选 / 数字框的排版与外观，而不是只看断言。
 * 运行: node tests\render-preview.mjs
 * 预览: http://127.0.0.1:8788/tests/preview.html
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
    querySelectorAll: () => [], focus() {}, scrollIntoView() {}, getContext: () => null,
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
  getElementById: (id) => (captured.has('__el_' + id) ? captured.get('__el_' + id)
                            : (() => { const e = makeEl(id); captured.set('__el_' + id, e); return e; })()),
  querySelector: () => makeEl('qs'), querySelectorAll: () => [],
  createElement: (t) => makeEl('created_' + t), addEventListener() {}, body: makeEl('body'), head: makeEl('head'),
};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
globalThis.confirm = () => false;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);

const src = ['js/icons.js', 'js/constants.js', 'js/core_logic.js', 'js/units_honglu.js',
             'js/units_yukari.js', 'js/battle_system.js', 'js/editor_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(src, { filename: 'limbussim-preview-bundle.js' });
window.loadData();

const evalIn = (code) => vm.runInThisContext(code);
const renderParam = (action, params) =>
  evalIn(`renderEffectParams({action:${JSON.stringify(action)}, params:${JSON.stringify(params)}}, -1, 0)`);

// 给单位打上标签, 让"标签"下拉框有候选
window.unitDatabase[0].traits = ['鸿璐', 'H公司', 'W公司'];

const rows = [
  ['罪孽伤害 · 罪孽',           renderParam('sin_damage', {})],
  ['设定理智值 · 来源',         renderParam('set_sp', {})],
  ['追加伤害 · 伤害类型',       renderParam('extra_damage', {})],
  ['设定单位标记 · 标记',       renderParam('set_unit_flag', {})],
  ['设定单位标签 · 标签',       renderParam('set_unit_trait', { trait: '鸿璐' })],
  ['振幅转换 · 变体',           renderParam('convert_tremor', {})],
  ['改为使用指定技能反击',      renderParam('use_skill_as_counter', {})],
  ['增加全局资源 · 资源',       renderParam('add_global_resource', {})],
  ['消耗罪孽资源 · 资源',       renderParam('consume_sin_resource', {})],
  ['累计消耗→强度 · 状态(多选)', renderParam('potency_per_consumed', { status_ids: 'burn,tremor' })],
];

const condTrait = evalIn(`renderConditionBuilder({type:'trait', target:'target', trait:'鸿璐', op:'==', value:1}, -1, 0)`);
const condGained = evalIn(`renderConditionBuilder({type:'gained_status', status_id:'burn', op:'==', value:1}, -1, 0)`);
const condStat = evalIn(`renderConditionBuilder({type:'stat', target:'self', stat:'sp', op:'>=', value:0}, -1, 0)`);

// 自定义恐慌编辑器 (15 个效果字段 + 勾选框已改下拉)
window.customPanicDatabase = [{ id: '__preview', name: '预览用恐慌', low: { turnStart: [['fragile', 1, 0]] }, panic: {} }];
window.startEditPanic(0);
const panicEditorHtml = captured.get('panic-edit-area') || '';

const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8">
<title>编辑器下拉框渲染预览</title>
<link rel="stylesheet" href="/css/style.css">
<link rel="stylesheet" href="/css/preview.css">
<link rel="stylesheet" href="/css/js-utils.css">
</head><body>
<h1 class="pv-title">编辑器下拉框渲染预览</h1>
<div class="note">本页由 render-preview.mjs 调用<b>真实的 renderEffectParams / renderConditionBuilder / startEditPanic</b> 生成，非手工仿写。</div>

<h2>一、效果参数（非数字一律下拉；技能名用 datalist 可手打）</h2>
<table>${rows.map(([k, v]) => `<tr><td class="k">${k}</td><td>${v}</td></tr>`).join('')}</table>

<h2 id="cond">二、条件构建器</h2>
<table>
  <tr><td class="k">单位标签 (下拉候选)</td><td>${condTrait}</td></tr>
  <tr><td class="k">本次获得的状态</td><td>${condGained}</td></tr>
  <tr><td class="k">属性/资源</td><td>${condStat}</td></tr>
</table>

<h2 id="panic">三、自定义恐慌编辑器（15 个效果字段）</h2>
<div>${panicEditorHtml}</div>
</body></html>`;

fs.writeFileSync('tests/preview.html', html, 'utf8');
console.log('wrote tests/preview.html  (' + html.length + ' bytes)');

// 单独一页: 只放恐慌编辑器 (避免长页滚动/锚点问题)
const panicPage = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8">
<title>自定义恐慌编辑器预览</title>
<link rel="stylesheet" href="/css/style.css">
<link rel="stylesheet" href="/css/preview-panic.css">
<link rel="stylesheet" href="/css/js-utils.css"></head><body>
<h2 class="pv-subtitle">自定义恐慌编辑器 —— 15 个效果字段全部可编辑</h2>
<div class="pv-note">由真实的 startEditPanic() 渲染。勾选框已按要求改为下拉框。</div>
${panicEditorHtml}
</body></html>`;
fs.writeFileSync('tests/preview-panic.html', panicPage, 'utf8');
console.log('wrote tests/preview-panic.html  (' + panicPage.length + ' bytes)');
console.log('open http://127.0.0.1:8788/tests/preview-panic.html');
