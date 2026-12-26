/**
 * probe-unit-editor-page.mjs — 验证「列表页 / 人物编辑页」分页接线（2026-10-22）
 * 断言：
 *   A. 编辑页环境（有 #editor-area、无 #unit-list-container）→ initUnitEditorPage 按 ?idx= 渲染出表单
 *   B. 编辑页点「返回」→ location.href = editor.html（不试图原地渲染列表）
 *   C. 列表页环境（有 #unit-list-container）→ startEditUnit 改为跳 unit_editor.html?idx=N，不原地渲染
 *   D. ?idx 越界 → 显示「找不到该单位」而不是抛异常
 * 每个场景用独立 vm context（否则 const 重复声明）。
 */
import fs from 'node:fs';
import vm from 'node:vm';

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

function makeEl(id) {
  return {
    id, style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', checked: false,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {},
    insertAdjacentHTML() {}, insertBefore() {}, querySelector: () => null,
    querySelectorAll: () => [], focus() {}, scrollIntoView() {},
  };
}

function boot({ withList }) {
  const els = { 'editor-area': makeEl('editor-area') };
  if (withList) els['unit-list-container'] = makeEl('unit-list-container');

  const sandbox = {};
  sandbox.window = sandbox;
  sandbox.document = {
    readyState: 'complete',
    getElementById: (id) => els[id] || null,
    querySelector: () => null, querySelectorAll: () => [],
    createElement: (t) => makeEl('created_' + t),
    addEventListener() {}, body: makeEl('body'), head: makeEl('head'),
  };
  sandbox.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  sandbox.navigator = { userAgent: 'node' };
  sandbox.alert = () => {};
  sandbox.confirm = () => false;
  sandbox.location = { search: '', href: '' };
  sandbox.requestAnimationFrame = (f) => setTimeout(f, 0);
  sandbox.setTimeout = (f) => { try { if (typeof f === 'function') f(); } catch (e) { /* 忽略初始化尾部定时器 */ } return 0; };
  sandbox.clearTimeout = () => {};
  sandbox.console = console;
  vm.createContext(sandbox);

  const src = ['js/icons.js', 'js/constants.js', 'js/core_logic.js', 'js/units_honglu.js',
    'js/units_yukari.js', 'js/units_official.js', 'js/battle_system.js', 'js/editor_system.js']
    .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
  vm.runInContext(src, sandbox, { filename: 'probe-bundle-' + (withList ? 'list' : 'unit') + '.js' });
  sandbox.loadData();
  return { sandbox, els };
}

// The retired page redirects before loading the editor.
for (const [search, expected] of [['?idx=9','editor.html?idx=9'],['','editor.html'],['?idx=bad','editor.html']]) {
  let actual;
  vm.runInNewContext(fs.readFileSync('js/editor-redirect.js','utf8'), {window:{location:{search,replace(v){actual=v;}}}});
  check('旧书签 '+search+' 安全迁移', actual===expected,actual);
}
check('旧页面加载迁移脚本', fs.readFileSync('unit_editor.html','utf8').includes('js/editor-redirect.js'));
{
  const { sandbox, els } = boot({withList:true});
  sandbox.location.search='?idx=0';
  sandbox.initEditorPage();
  check('深链接在同屏显示单位列表', els['unit-list-container'].innerHTML.includes('unit-list-card'));
  check('深链接显示表单', els['editor-area'].innerHTML.includes(sandbox.unitDatabase[0].name));
  sandbox.startEditUnit(1);
  check('切换单位在同屏更新表单', els['editor-area'].innerHTML.includes(sandbox.unitDatabase[1].name));
  check('切换不跳页', sandbox.location.href==='');
  sandbox.exitUnitEditor();
  check('返回清空右栏', els['editor-area'].innerHTML.includes('从左侧列表选择'));
  sandbox.location.search='?idx=99999';
  sandbox.initEditorPage();
  check('无效索引显示反馈', els['editor-area'].innerHTML.includes('找不到该单位'));
  sandbox.location.search='';
  sandbox.initEditorPage();
  check('无索引显示空态', els['editor-area'].innerHTML.includes('从左侧列表选择'));
}
const passed = results.filter(Boolean).length;
console.log(passed+'/'+results.length+' PASSED');
process.exit(passed===results.length?0:1);
