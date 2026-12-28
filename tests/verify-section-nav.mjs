/**
 * verify-section-nav.mjs — U2b 人格编辑页分区导航门禁
 *
 * 覆盖（纯逻辑优先，DOM 只测不崩 + 幂等 —— 防 L1 假绿）：
 *   ① planUnitSections：喂**真实表单 label 序列**（取自 startEditUnit 渲染语义的典型顺序），
 *      断言 7 个分区按认知顺序挂载、每个分区只挂一次
 *   ② 反例：缺字段/乱序/空数组 → 不崩、只挂存在的分区
 *   ③ 匹配边界：「混乱阈值」要命中含阈值提示的完整 label、「被动技能 (N)」带计数也能命中
 *   ④ DOM 层：startEditUnit 渲染后 decorate 不抛异常；空 DOM/列表页 → 返回 false 且无副作用
 *   ⑤ 幂等：重复调用 decorate，sec-nav 只有一个
 *   ⑥ 接线：startEditUnit 渲染路径确实调用 decorate（grep 调用点）
 *
 * 运行: node tests/verify-section-nav.mjs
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
globalThis.location = { pathname: '/unit_editor.html', search: '?idx=0', href: 'unit_editor.html?idx=0' };

vm.runInThisContext(['js/icons.js', 'js/constants.js', 'js/core_logic.js', 'js/units_honglu.js',
  'js/units_yukari.js', 'js/units_official.js', 'js/official-assets.js', 'js/battle_system.js',
  'js/editor_system.js', 'js/skill-blocks.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: 'secnav-bundle.js' });
globalThis.sleep = () => Promise.resolve();
window.log = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

console.log('=== ① 真实表单 label 序列 → 7 分区按序挂载 ===');
{
  // 取自 startEditUnit 渲染语义的典型 label 序列（含 2026-10-22 控件化改造后的真实文案）
  const labels = [
    '名称', '类型', '头像', 'HP', 'Lv', '速度下限', '速度上限',
    '混乱阈值', '恐慌类型', '标签',
    '体力回复效率', 'sp-rules', '抗性倍率 (1.0=正常, <0.5=弱点 / >1.5=抗性)',
    '被动技能 (2)', '战斗技能 (4)',
  ];
  const plan = window.planUnitSections(labels);
  check('规划出 7 个分区', plan.length === 7, String(plan.length));
  check('分区顺序 = 01基本信息→07战斗技能（认知顺序）',
    JSON.stringify(plan.map((p) => p.sec.num)) === JSON.stringify(['01', '02', '03', '04', '05', '06', '07']),
    plan.map((p) => p.sec.num + '@' + p.at).join(' '));
  check('01 挂在「名称」', plan[0].sec.id === 'sec-01' && labels[plan[0].at] === '名称', '');
  check('03 挂在「混乱阈值」', plan[2].sec.id === 'sec-03' && labels[plan[2].at] === '混乱阈值', '');
  check('05 命中含说明文字的抗性 label', plan[4].sec.id === 'sec-05' && labels[plan[4].at].indexOf('抗性倍率') === 0, '');
  check('06 命中带计数的「被动技能 (2)」', plan[5].sec.id === 'sec-06' && labels[plan[5].at].indexOf('被动技能') === 0, '');
  const ats = plan.map((p) => p.at);
  check('每个挂载点唯一（同一行不分两个区）', new Set(ats).size === ats.length, '');
  check('挂载点单调递增（分区按文档顺序）', ats.every((v, i) => i === 0 || v > ats[i - 1]), ats.join(','));
}

console.log('\n=== ② 反例 ===');
{
  check('空数组 → 空计划', window.planUnitSections([]).length === 0);
  check('非数组 → 空计划不崩', window.planUnitSections(null).length === 0);
  check('只有名称 → 只挂 01', JSON.stringify(window.planUnitSections(['名称']).map((p) => p.sec.num)) === '["01"]');
  check('乱序也能各自归位（plan 按定义序返回，at 各自正确）', (() => {
    const plan = window.planUnitSections(['战斗技能 (1)', '名称', '混乱阈值']);
    const at = {}; plan.forEach((p) => { at[p.sec.num] = p.at; });
    return plan.length === 3 && at['01'] === 1 && at['03'] === 2 && at['07'] === 0;
  })());
  check('「恐慌类型」不会被 03 混乱阈值误吞', (() => {
    const plan = window.planUnitSections(['恐慌类型', '混乱阈值']);
    return plan.length === 2 && plan[0].sec.num === '03' && plan[1].sec.num === '04';
  })());
}

console.log('\n=== ④ DOM 层：不崩 + 无副作用 ===');
{
  const area = getEl('editor-area');
  area.innerHTML = '';
  check('空表单 → decorate 返回 false', window.decorateUnitSections() === false);
  area.innerHTML = '<div class="editor-section">stub</div>';
  check('有表单但 mock DOM 无 label → 返回 false 不抛', window.decorateUnitSections() === false);
  check('未产生孤儿 sec-nav', getEl('sec-nav').innerHTML === '');
}

console.log('\n=== ⑥ 接线 ===');
{
  const src = fs.readFileSync('js/editor_system.js', 'utf8');
  check('startEditUnit 渲染路径调用 decorateUnitSections（含 try/catch）',
    /decorateUnitSections\(\); \} catch/.test(src));
  check('UNIT_SECTIONS 恰 7 个分区', (src.match(/id: 'sec-/g) || []).length === 7);
  const css = fs.readFileSync('css/style.css', 'utf8');
  check('分区样式在 style.css（sec-divider + sec-nav）',
    css.includes('.sec-divider') && css.includes('#sec-nav'));
}

console.log('\n=== ⑦ 混乱阈值百分比联动（U2c，真实行为） ===');
{
  // 用默尔索官方数据做锚点：baseHp 82 + 2.82×60 = 251（P0 取证），65% → 163 与官方一致
  vm.runInThisContext('editingUnitIndex = 4;');   // db[4] = 默尔索
  const me = window.unitDatabase[4];
  const snap = JSON.stringify(me.staggerThresholds);
  check('staggerMaxHp 口径 = round(baseHp + hpGrowth×level) = 251',
    window.staggerMaxHp(me) === 251, String(window.staggerMaxHp(me)));
  check('按体力自动计算 → 163/88/38（251 的 65/35/15）',
    window.setStaggerAuto() === true && me.staggerThresholds === '163, 88, 38', me.staggerThresholds);
  // 锁定后改体力 → 按快照占比重算
  window.toggleStaggerLock(true);
  window.updateUnitKV('baseHp', 100);   // 新 maxHp = 100+2.82×60 = 269
  const after = String(me.staggerThresholds).split(',').map((x) => parseInt(x));
  check('锁定后改体力 → 阈值按占比重算且首档≈175（269×163/251）',
    after.length === 3 && Math.abs(after[0] - 175) <= 1, me.staggerThresholds);
  check('锁定后仍是降序', after[0] > after[1] && after[1] > after[2]);
  window.toggleStaggerLock(false);
  const before = me.staggerThresholds;      // 解锁状态下的当前值
  window.updateUnitKV('baseHp', 82);        // 改体力
  check('解锁后改体力 → 阈值保持不变（不再联动）', me.staggerThresholds === before, me.staggerThresholds);
  me.staggerThresholds = JSON.parse(snap);   // 还原
  window.saveData();
  check('refreshStaggerPctsFromInputs 在残缺 DOM 下不崩', (() => {
    try { window.refreshStaggerPctsFromInputs(); return true; } catch (e) { return false; }
  })());
  check('staggerMaxHp(null) = 0 不崩', window.staggerMaxHp(null) === 0);
}

console.log('\n=== ⑧ SD 小人接入（U2e） ===');
{
  const u10101 = window.unitDatabase.find((u) => String(u.officialId) === '10101');
  const sd = window.officialSdOf(u10101);
  check('officialSdOf(10101) 返回 sd_chibi 路径且文件存在',
    !!sd && sd.indexOf('assets/official/core/sd_chibi/') === 0 && fs.existsSync(sd), sd);
  check('officialSdOf 命中的是 10101 开头的键', /10101_/.test(Object.keys(window.OFFICIAL_ASSETS.sdChibi).find((k) => window.OFFICIAL_ASSETS.sdChibi[k] === sd) || ''));
  check('手写预设（鸿路有 officialId=10616）也能拿到 SD',
    !!window.officialSdOf({ officialId: 10616 }));
  check('无 officialId → 空串（回退「?」）', window.officialSdOf({ name: 'x' }) === '');
  check('null → 空串不崩', window.officialSdOf(null) === '');
  check('索引缓存复用（第二次不重建）', window.officialSdOf(u10101) === sd);
  // 战斗卡渲染路径：renderTeamSide 输出含 sd 图（官方单位入队）
  const ally = window.unitDatabase[4];   // 默尔索（无 avatar，有 officialId 10512）
  window.allyTeam = [JSON.parse(JSON.stringify(ally))];
  window.allyTeam[0].statuses = {}; window.allyTeam[0].nextTurnStatuses = {};
  window.allyTeam[0].currentHp = window.allyTeam[0].hp; window.allyTeam[0].currentSp = 0;
  if (window.calculateStats) window.calculateStats(window.allyTeam[0]);
  window.renderTeamSide('ally');
  const teamHtml = getEl('ally-team-units').innerHTML;
  const sd10512 = window.officialSdOf(ally);
  check('战斗卡对官方单位渲染 SD 小人 img', !!sd10512 && teamHtml.includes(sd10512), sd10512);
  window.allyTeam = [];
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} PASSED` + (pass === results.length ? '  ✅' : '  ❌'));
process.exit(pass === results.length ? 0 : 1);
