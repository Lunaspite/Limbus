/**
 * verify-status-blocks.mjs — P7 积木通道泛化 + 自定义状态积木 回归门禁
 *
 * 覆盖：
 *   ① 通道模型：无通道时回落技能模式（renderAll 仍读 editingTarget 落 #blocks-host）
 *   ② 状态通道：renderStatus(idx) 切通道并把 status.events 渲染成积木（onclick 带引号 → 点了不炸）
 *   ③ 保存分流：状态通道写 lc_sim_status_v40、**不写** lc_sim_units_v40；sp 通道写单位库
 *   ④ 增删改：addEffect('status') 默认 turn_end+gain_status；setTrigger/setAction/setNum/setCond/delEffect
 *      改的都是 status.events，不串到技能效果
 *   ⑤ 页面隔离：没有 #status-blocks-host 时不切通道（防止跨页污染保存路径）
 *   ⑥ 接线：status_editor.html 有容器；editor_system 的 renderStatusEvents 调用了 renderStatus
 *
 * 运行: node tests/verify-status-blocks.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const nodes = new Map();
const mkEl = (id) => ({
  id, style: {}, dataset: {}, innerHTML: '', textContent: '', value: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {},
  insertBefore() {}, querySelector: () => null, querySelectorAll: () => [], focus() {},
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
globalThis.location = { pathname: '/status_editor.html', href: 'status_editor.html' };

vm.runInThisContext(['js/icons.js', 'js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js',
                     'js/battle_system.js', 'js/editor_system.js', 'js/skill-blocks.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: 'status-blocks-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};
const SK = () => window.SkillBlocks;

// 预建状态页容器
const statusHost = getEl('status-blocks-host');
getEl('event-list-container');
getEl('blocks-host');

// 合成一个状态（不改内置库，避免影响其它断言）
const st = { id: 'pb_test', name: '积木测试状态', category: 'marker', events: [], description: '' };
window.customStatusDatabase.push(st);
const stIdx = window.customStatusDatabase.length - 1;

console.log('=== ① 通道模型：无通道 = 技能模式 ===');
SK().clearChannel();
check('clearChannel 后 channelKind = skill', SK().channelKind() === 'skill', SK().channelKind());
check('channel() 返回 null', SK().channel() === null);
store.set('editingTarget', JSON.stringify({ unitIndex: 0, skillIndex: 0 }));
getEl('blocks-host').innerHTML = '';
SK().renderAll();
check('无通道时 renderAll 仍落 #blocks-host（读 editingTarget）',
  getEl('blocks-host').innerHTML.includes('sb-block'), String(getEl('blocks-host').innerHTML.length) + ' chars');

console.log('\n=== ② 状态通道：渲染 ===');
const sid = SK().renderStatus(stIdx);
check('renderStatus 返回状态 id', sid === 'pb_test', String(sid));
check('channel = {kind:"status"}', SK().channelKind() === 'status'
  && SK().channel() && SK().channel().kind === 'status', JSON.stringify(SK().channel()));
check('空事件时给出引导文案', statusHost.innerHTML.includes('当前无逻辑事件'));
check('渲染出「＋ 添加事件」按钮', statusHost.innerHTML.includes("addEffect('status')"));

// 通过 API 添加一条（模拟用户点击）
SK().addEffect('status');
check('addEffect 写入的是 status.events（不串技能）',
  st.events.length === 1 && window.unitDatabase[0].skills[0].effects.every((e) => e.action !== 'heal_sp'));
check('状态事件默认 turn_end + gain_status',
  st.events[0].trigger === 'turn_end' && st.events[0].action === 'gain_status',
  st.events[0].trigger + '/' + st.events[0].action);
check('渲染出积木块（含触发/动作下拉）',
  statusHost.innerHTML.includes('sb-block') && statusHost.innerHTML.includes('<select'));
check('onclick 的通道参数带引号（否则浏览器点一下就 ReferenceError）',
  statusHost.innerHTML.includes("setTrigger('status',"), statusHost.innerHTML.match(/setTrigger\([^)]*/) ? '含 ' + statusHost.innerHTML.match(/setTrigger\([^)]*/)[0] : '未找到');

console.log('\n=== ③ 保存分流 ===');
const unitsBefore = store.get('lc_sim_units_v40') || '';
SK().setTrigger('status', 0, 'turn_start');
check('setTrigger 改到 status.events[0].trigger', st.events[0].trigger === 'turn_start', st.events[0].trigger);
check('状态通道写 lc_sim_status_v40', (store.get('lc_sim_status_v40') || '').includes('pb_test'));
check('状态通道不写 lc_sim_units_v40（内容未变）', (store.get('lc_sim_units_v40') || '') === unitsBefore);
const statusRaw = JSON.parse(store.get('lc_sim_status_v40'));
check('落盘内容确实是 turn_start', (statusRaw.find((s) => s.id === 'pb_test') || {}).events[0].trigger === 'turn_start');

SK().setAction('status', 0, 'apply_status');
check('setAction 生效', st.events[0].action === 'apply_status', st.events[0].action);
SK().setNum('status', 0, 'count', 2);
check('setNum 写 count_base=2', st.events[0].params.count_base === 2, JSON.stringify(st.events[0].params));
SK().setStatusId('status', 0, 'burn');
check('setStatusId 写 status_id=burn', st.events[0].params.status_id === 'burn');
SK().startCond('status', 0);
check('startCond 建出默认条件', st.events[0].condition && st.events[0].condition.type === 'status_count',
  JSON.stringify(st.events[0].condition));
SK().setCond('status', 0, 'c', 'value', 4);
check('setCond 改条件数值', st.events[0].condition.value === 4, String(st.events[0].condition.value));
check('条件渲染进 #status-blocks-host', statusHost.innerHTML.includes('sb-cond'));

SK().addEffect('status');
check('第二条事件追加成功', st.events.length === 2, String(st.events.length));
SK().delEffect('status', 1);
check('delEffect 按索引删除', st.events.length === 1, String(st.events.length));

console.log('\n=== ④ 通道不串味：状态模式下技能元数据不动 ===');
const skBefore = JSON.stringify(window.unitDatabase[0].skills[0]);
SK().setMeta('name', '不该被改');
check('状态通道下 setMeta 不写技能（getSkill 为 null）',
  JSON.stringify(window.unitDatabase[0].skills[0]) === skBefore);

console.log('\n=== ⑤ 页面隔离：没有容器就不切通道 ===');
SK().clearChannel();
const realGet = globalThis.document.getElementById;
const savedHost = nodes.get('status-blocks-host');
nodes.delete('status-blocks-host');
globalThis.document.getElementById = (id) => (id === 'status-blocks-host' ? null : realGet(id));
const r = SK().renderStatus(stIdx);
check('renderStatus 在无容器页返回 null', r === null);
check('通道保持不变（不会被跨页污染成 status）', SK().channelKind() === 'skill', SK().channelKind());
globalThis.document.getElementById = realGet;
nodes.set('status-blocks-host', savedHost);

console.log('\n=== ⑥ sp 通道仍正常（保存走单位库） ===');
SK().clearChannel();
getEl('sp-rules-host');
const u0 = window.unitDatabase[0];
const spLenBefore = (u0.spRules || []).length;
SK().renderSpRules(0);
check('renderSpRules 切到 sp 通道', SK().channelKind() === 'sp', SK().channelKind());
check('SP 规则渲染出积木', getEl('sp-rules-host').innerHTML.includes('sb-block'));
check('SP 容器内的 onclick 也带引号', getEl('sp-rules-host').innerHTML.includes("setTrigger('sp',"));
SK().setNum('sp', 0, 'value', 7);
const unitsAfterSp = JSON.parse(store.get('lc_sim_units_v40'));
check('sp 通道写单位库（value_base 已落盘）',
  unitsAfterSp[0].spRules[0].params.value_base === 7, String(unitsAfterSp[0].spRules[0].params.value_base));
check('sp 通道没把规则写进状态库', !(store.get('lc_sim_status_v40') || '').includes('"spRules"'));

console.log('\n=== ⑦ 页面接线 ===');
{
  const html = fs.readFileSync('status_editor.html', 'utf8');
  check('status_editor.html 有 #status-blocks-host', html.includes('id="status-blocks-host"'));
  check('旧表单仍保留 fallback（#event-list-container 在 <details> 内）',
    /<details>[\s\S]{0,300}id="event-list-container"/.test(html));
  const ed = fs.readFileSync('js/editor_system.js', 'utf8');
  check('renderStatusEvents 调用 SkillBlocks.renderStatus',
    /renderStatus\(editingStatusIndex\)/.test(ed));
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} PASSED`);
process.exit(pass === results.length ? 0 : 1);
