/**
 * verify-picker-search.mjs —— 编队选人搜索 + 内置战斗小人（SD）搜索与入口回归门禁
 *
 * 2026-12-29 用户反馈：战斗页面选角色只能翻长下拉，不能按名字检索；内置战斗小人入口不明显。
 * 本次改动：
 *   · index.html：双方编队各加一个按名字检索的搜索框（ally-unit-search / enemy-unit-search）
 *   · editor_system.js：refreshUnitPicker 按搜索词过滤候选（displayName / name / officialId）
 *   · sd_picker.js：外观面板「选择形象」由 841 项长下拉改为搜索框（按名字 / 编号模糊过滤），
 *     并新增战斗页「编队卡片头像」点击入口
 *
 * 运行：node tests/verify-picker-search.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

const html = fs.readFileSync('index.html', 'utf8');
const editorJs = fs.readFileSync('js/editor_system.js', 'utf8');
const pickerJs = fs.readFileSync('js/sd_picker.js', 'utf8');
const editorHtml = fs.readFileSync('editor.html', 'utf8');

console.log('\n=== ① 静态结构：编队选人搜索框 ===');
check('index.html 我方搜索框存在', html.includes('id="ally-unit-search"'));
check('index.html 敌方搜索框存在', html.includes('id="enemy-unit-search"'));
check('我方搜索框触发 refreshUnitPicker(\'ally\')', /id="ally-unit-search"[^>]*oninput="refreshUnitPicker\('ally'\)"/.test(html));
check('敌方搜索框触发 refreshUnitPicker(\'enemy\')', /id="enemy-unit-search"[^>]*oninput="refreshUnitPicker\('enemy'\)"/.test(html));
check('editor_system.js 读取 ${side}-unit-search', editorJs.includes('`${side}-unit-search`'));
check('editor_system.js 含空结果提示', editorJs.includes('没有匹配'));

console.log('\n=== ② 行为：refreshUnitPicker 按名字过滤（vm 实跑） ===');
// 从 editor_system.js 截取 window.refreshUnitPicker = function (side) {...};
const start = editorJs.indexOf('window.refreshUnitPicker = function(side) {');
let fnSrc = '';
if (start >= 0) {
  let i = editorJs.indexOf('{', start), depth = 0, end = -1;
  for (; i < editorJs.length; i++) {
    const c = editorJs[i];
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
  }
  fnSrc = editorJs.slice(start, end) + ';';
}
check('能截取 refreshUnitPicker 函数', fnSrc.length > 100, `len=${fnSrc.length}`);

const nodes = {
  'ally-unit-select': { value: '', innerHTML: '' },
  'ally-unit-search': { value: '浮士德' },
  'ally-sinner-filter': { value: '' },
  'ally-unit-sort': { value: 'default' },
  'enemy-unit-select': { value: '', innerHTML: '' },
  'enemy-unit-search': { value: '良秀' },
  'enemy-sinner-filter': { value: '' },
  'enemy-unit-sort': { value: 'default' },
  'enemy-only': { value: 'false' },
};
const ctx = {
  window: {
    unitDatabase: [
      { name: 'faust_a', displayName: '浮士德 黑兽-卯魁首', level: 60, officialId: 10212 },
      { name: 'ryoshu_b', displayName: '良秀 黑云会', level: 50, officialId: 10301 },
      { name: 'other_c', displayName: '自定义单位', level: 40 },
    ],
    isEnemyRosterUnit: () => true,
  },
  document: { getElementById: (id) => nodes[id] || null },
};
vm.createContext(ctx);
vm.runInContext(fnSrc, ctx);
ctx.window.refreshUnitPicker('ally');
check('搜索「浮士德」→ 只保留浮士德', nodes['ally-unit-select'].innerHTML.includes('浮士德 黑兽-卯魁首') && !nodes['ally-unit-select'].innerHTML.includes('良秀 黑云会'));
check('搜索「浮士德」→ 下拉含添加占位', nodes['ally-unit-select'].innerHTML.includes('-- 添加单位 --'));
ctx.window.refreshUnitPicker('enemy');
check('搜索「良秀」→ 只保留良秀', nodes['enemy-unit-select'].innerHTML.includes('良秀 黑云会') && !nodes['enemy-unit-select'].innerHTML.includes('浮士德 黑兽-卯魁首'));
nodes['ally-unit-search'].value = '不存在的角色zzz';
ctx.window.refreshUnitPicker('ally');
check('无匹配 → 显示空结果提示', nodes['ally-unit-select'].innerHTML.includes('没有匹配'));
nodes['ally-unit-search'].value = '';
ctx.window.refreshUnitPicker('ally');
check('清空搜索 → 恢复全部 3 个候选', (nodes['ally-unit-select'].innerHTML.match(/<option value="\d+"/g) || []).length === 3);
nodes['ally-unit-search'].value = '10212';
ctx.window.refreshUnitPicker('ally');
check('按编号 officialId 也能检索', nodes['ally-unit-select'].innerHTML.includes('浮士德 黑兽-卯魁首'));

console.log('\n=== ③ 内置战斗小人（SD 挑图）搜索与入口 ===');
check('sd_picker.js 有搜索框 #sd-search', pickerJs.includes('id="sd-search"'));
check('sd_picker.js 不再依赖长下拉 #sd-kw', !pickerJs.includes('sd-kw'));
check('sd_picker.js 按名字/编号模糊过滤', pickerJs.includes("String(x.name || '').toLowerCase().includes(kw)") && pickerJs.includes("String(x.id || '').includes(kw)"));
check('sd_picker.js 编队卡片头像入口', pickerJs.includes('#ally-team-units .unit-avatar, #enemy-team-units .unit-avatar'));
check('sd_picker.js 选图后刷新编辑器列表', pickerJs.includes('window.renderUnitList(window._unitListKeyword'));
check('index.html 引入 sd-library 与 sd_picker', html.includes('js/sd-library.js') && html.includes('js/sd_picker.js'));
check('editor.html 引入 sd-library 与 sd_picker', editorHtml.includes('js/sd-library.js') && editorHtml.includes('js/sd_picker.js'));
check('sd_picker.js 版本号已更新', html.includes('js/sd_picker.js?v=20261229search1') && editorHtml.includes('js/sd_picker.js?v=20261229search1'));

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} 通过` + (passed === results.length ? '  ✅' : '  ❌'));
process.exit(passed === results.length ? 0 : 1);
