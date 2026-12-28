/**
 * verify-official-storage.mjs — P2 存储分层 + 官方单位隔离 回归门禁
 *
 * 覆盖：
 *   ① 键位常量与判定谓词（isOfficialUnit / officialUnitId 双字段兼容）
 *   ② saveData 三分：主库只存非官方 / 覆盖层只存与基线不同的官方 / 墓碑键存在
 *   ③ migrateOfficialStorage：旧存档（主键混入官方单位）一次剥离，二次调用 no-op（幂等）
 *   ④ 墓碑：删除官方单位写 officialId，下次 loadData 不复活；非官方的照常物理删
 *   ⑤ 基线合并与预设优先：db[0..6] 不变；官方 10616 不重复导入；无 id 锚点单位只进一次
 *   ⑥ 隔离：applyExtraUnitWikiFixes / seedSpBaseRules 不碰 _src:'official'，但预设照常校正
 *   ⑦ 配额：SetItem 抛 QuotaExceededError 时安全返回 false + 记录告警，绝不静默、绝不抛
 *   ⑧ 往返：用户改过的官方单位经 覆盖层 存→取 保持
 *
 * 运行: node tests/verify-official-storage.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

// ---------- 内存 localStorage（可注入配额上限，模拟 QuotaExceededError） ----------
const store = new Map();
let quotaChars = Infinity;
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => {
    const s = String(v);
    if (s.length > quotaChars) {
      const e = new Error('The quota has been exceeded.');
      e.name = 'QuotaExceededError';
      e.code = 22;
      throw e;
    }
    store.set(k, s);
  },
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  key: (i) => Array.from(store.keys())[i] || null,
  get length() { return store.size; },
};
// ---------- 最小 DOM ----------
const mkEl = () => ({
  id: '', style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', className: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {},
  insertBefore() {}, querySelector: () => null, querySelectorAll: () => [], children: [], remove() {},
});
globalThis.window = globalThis;
globalThis.document = {
  readyState: 'complete', getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
  createElement: () => mkEl(), addEventListener() {}, body: mkEl(), head: mkEl(),
};

vm.runInThisContext(['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js', 'js/units_yukari.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: 'storage-bundle.js' });

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};
const K = window.OFFICIAL_STORAGE_KEYS;
const readKey = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };

// ---------- 官方基线夹具（P3 会由 units_official.js 提供同形结构） ----------
const mkOfficial = (id, name, extra = {}) => Object.assign({
  officialId: id, _src: 'official', name, type: 'HUMAN', level: 45,
  baseHp: 80, hpGrowth: 2, defenseVar: 0, speedMinBase: 3, speedMaxBase: 7,
  resistances: {}, skills: [], passives: [],
}, extra);
const BASE = [
  mkOfficial(9001, '官方·测试甲'),
  mkOfficial(9002, '官方·测试乙', { skills: [{ name: '技能甲', type: 'attack', basePower: 3, coins: [], effects: [] }] }),
  // ⚠ 预设锚点冲突：这个 id 已被「鸿路 东部5协会3科 科长」占用 → 必须跳过, 不能出现两个鸿璐
  mkOfficial(10616, '鸿璐 · Cinq协会/东部3科'),
  // 隔离探针①：官方罗佳 —— 若未过滤, applyRodyaTearWiring 会往「以正义之力」注入深泪接线
  mkOfficial(9101, '罗佳 · 官方测试泪锋', {
    skills: [{ name: '以正义之力', type: 'attack', basePower: 3, coins: [], effects: [] }],
  }),
  // 隔离探针②：官方鸿璐 —— 若未过滤, WikiFixes 会把「发劲」的 offenseOffset 改成 2
  mkOfficial(9102, '鸿璐 · 官方测试Cinq', {
    skills: [{ name: '发劲', type: 'attack', basePower: 3, coins: [], offenseOffset: 0, effects: [] }],
  }),
];
const EXISTING_OFFICIAL_IDS = BASE.filter((u) => u.officialId !== 10616).map((u) => String(u.officialId));

console.log('=== ① 键位常量与判定谓词 ===');
check('四个存储键齐备', ['main', 'overrides', 'hidden', 'migrated'].every((k) => typeof K[k] === 'string' && K[k]), JSON.stringify(K));
check('四个键名互不相同', new Set(Object.values(K)).size === 4);
check('isOfficialUnit 只认 _src==="official"', window.isOfficialUnit({ _src: 'official' }) === true
  && window.isOfficialUnit({ officialId: 10212 }) === false && window.isOfficialUnit(null) === false);
check('officialUnitId 兼容 officialId / _officialId / null',
  window.officialUnitId({ officialId: 10616 }) === '10616'
  && window.officialUnitId({ _officialId: 10212 }) === '10212'
  && window.officialUnitId({ name: 'x' }) === null);

console.log('\n=== ② saveData 三分（主库 / 覆盖层 / 墓碑） ===');
window.OFFICIAL_UNIT_BASELINE = BASE;
window.loadData();
const presetNames = window.unitDatabase.slice(0, 7).map((u) => u.name);
const baselineAdded = window.unitDatabase.filter((u) => window.isOfficialUnit(u));
check('基线合并：新增 4 个官方单位（10616 被预设锚点占位跳过）', baselineAdded.length === 4,
  baselineAdded.map((u) => u.officialId).join(','));
check('预设已被打上 officialId 锚点（5 个命中）',
  [10212, 10411, 11112, 10512, 10616].every((id) =>
    window.unitDatabase.some((u) => u._src !== 'official' && String(u.officialId) === String(id))));
check('官方 10616 只出现一次且是手写预设', window.unitDatabase.filter((u) => String(u.officialId) === '10616').length === 1
  && window.unitDatabase.filter((u) => String(u.officialId) === '10616')[0]._src !== 'official');

window.saveData();
const main0 = readKey(K.main) || [];
const ov0 = readKey(K.overrides) || [];
check('主库不含任何官方单位', main0.every((u) => u._src !== 'official'), `主库 ${main0.length} 个`);
check('主库仍是 7 个预设', main0.length === 7, String(main0.length));
check('与基线完全一致的官方单位不落覆盖层（省配额）', Array.isArray(ov0) && ov0.length === 0, `覆盖层 ${ov0.length}`);
check('墓碑键已写入（空数组）', Array.isArray(readKey(K.hidden)) && readKey(K.hidden).length === 0);

// 改一个官方单位 → 只有它进覆盖层
const target = window.unitDatabase.find((u) => String(u.officialId) === '9001');
target.level = 50;
window.saveData();
const ov1 = readKey(K.overrides) || [];
check('改过的官方单位进覆盖层（仅 1 个）', ov1.length === 1 && String(ov1[0].officialId) === '9001', `覆盖层 ${ov1.length}`);
check('主库依旧只有非官方单位', (readKey(K.main) || []).every((u) => u._src !== 'official'));

console.log('\n=== ③ 幂等迁移（旧存档主键混入官方单位） ===');
store.clear();
const legacyPresets = window.unitDatabase.slice(0, 7).map((u) => JSON.parse(JSON.stringify(u)));
const legacyMain = legacyPresets
  .concat([{ name: '手写单位A', type: 'HUMAN', level: 1, baseHp: 10, skills: [], passives: [] }])
  .concat(BASE.filter((u) => u.officialId !== 10616).map((u) => JSON.parse(JSON.stringify(u))));
store.set(K.main, JSON.stringify(legacyMain));
const moved = window.migrateOfficialStorage();
const mainAfter = readKey(K.main) || [];
check('迁移返回剥离条数 4', moved === 4, String(moved));
check('迁移后主库只剩非官方（7 预设 + 1 手写）', mainAfter.length === 8 && mainAfter[7].name === '手写单位A', String(mainAfter.length));
check('迁移后覆盖层收到 4 条', (readKey(K.overrides) || []).length === 4, String((readKey(K.overrides) || []).length));
const again = window.migrateOfficialStorage();
check('二次迁移 no-op（幂等）', again === 0);
check('二次迁移未改写主库', JSON.stringify(readKey(K.main)) === JSON.stringify(mainAfter));
window.loadData();
const totalAfterMigrate = window.unitDatabase.length;
check('迁移后 loadData 不重复：1 手写 + 7 预设 + 4 官方 = 12', totalAfterMigrate === 12, String(totalAfterMigrate));
check('db[0..6] 名称与默认顺序完全一致',
  JSON.stringify(window.unitDatabase.slice(0, 7).map((u) => u.name)) === JSON.stringify(presetNames));

console.log('\n=== ④ 墓碑：删掉的官方单位不复活 ===');
window.hideOfficialUnit('9002');
check('墓碑键记录 officialId=9002', (readKey(K.hidden) || []).map(String).includes('9002'));
window.loadData();
check('9002 不再被基线重建', !window.unitDatabase.some((u) => String(u.officialId) === '9002'));
check('未删除的 9001 仍在库', window.unitDatabase.some((u) => String(u.officialId) === '9001'));
check('墓碑对非官方单位无效（非官方仍 8 个）', window.unitDatabase.filter((u) => u._src !== 'official').length === 8,
  String(window.unitDatabase.filter((u) => u._src !== 'official').length));
check('editor_system.deleteUnit 写墓碑（接线存在）',
  /deleteUnit[\s\S]{0,400}hideOfficialUnit/.test(fs.readFileSync('js/editor_system.js', 'utf8')));

console.log('\n=== ⑤ 隔离：WikiFixes / SP 规则不碰官方单位 ===');
const offRodya = window.unitDatabase.find((u) => String(u.officialId) === '9101');
check('官方罗佳未被注入深泪接线', offRodya && (offRodya.skills[0].effects || []).length === 0,
  `effects=${offRodya ? (offRodya.skills[0].effects || []).length : '?'}`);
check('官方罗佳没有 spRules / _spBaseSeeded',
  offRodya && !offRodya._spBaseSeeded && (!Array.isArray(offRodya.spRules) || offRodya.spRules.length === 0));
check('seedSpBaseRules(官方) 返回 false 且不写规则',
  window.seedSpBaseRules(offRodya) === false && (!Array.isArray(offRodya.spRules) || offRodya.spRules.length === 0));
const offHonglu = window.unitDatabase.find((u) => String(u.officialId) === '9102');
check('官方鸿璐的「发劲」offenseOffset 未被 WikiFixes 改写（仍 0）',
  offHonglu && Number(offHonglu.skills[0].offenseOffset || 0) === 0,
  String(offHonglu ? offHonglu.skills[0].offenseOffset : '?'));
const presetRodya = window.unitDatabase.find((u) => u._src !== 'official' && /罗佳/.test(u.name || ''));
check('预设罗佳仍正常获得 SP 基础规则（隔离没误伤预设）',
  presetRodya && Array.isArray(presetRodya.spRules) && presetRodya.spRules.length >= 4,
  `spRules=${presetRodya && presetRodya.spRules ? presetRodya.spRules.length : '?'}`);
const presetHonglu = presetRodya && window.unitDatabase.find((u) => u._src !== 'official' && /鸿[璐路]/.test(u.name || ''));
check('预设鸿璐仍被 WikiFixes 校正（发劲 offenseOffset=2）',
  presetHonglu && Number((presetHonglu.skills.find((s) => (s.name || '').startsWith('发劲')) || {}).offenseOffset) === 2);

console.log('\n=== ⑥ 配额：QuotaExceededError 必须被捕获并告警 ===');
quotaChars = 50;                     // 任何真实写入都超限
window.__storageQuotaError = null;
let threw = false;
let ok = true;
try { ok = window.saveData(); } catch { threw = true; }
check('saveData 不抛异常', threw === false);
check('saveData 返回 false', ok === false);
check('记录了 __storageQuotaError 且标记 quota', !!window.__storageQuotaError && window.__storageQuotaError.quota === true,
  window.__storageQuotaError ? window.__storageQuotaError.kb + 'KB' : '未记录');
quotaChars = Infinity;
check('配额恢复后 saveData 成功', window.saveData() === true);

console.log('\n=== ⑦ 往返：用户改动经覆盖层存取 ===');
const u9001 = window.unitDatabase.find((u) => String(u.officialId) === '9001');
u9001.level = 60;
u9001.avatar = 'data:image/png;base64,TEST';
window.saveData();
window.loadData();
const back = window.unitDatabase.find((u) => String(u.officialId) === '9001');
check('level 改动被保留（覆盖层生效）', back && back.level === 60, String(back && back.level));
check('自定义字段被保留（avatar）', back && back.avatar === 'data:image/png;base64,TEST');
check('覆盖层仍只存 1 条', (readKey(K.overrides) || []).length === 1);

console.log('\n=== ⑧ resetUnitStorage 清空四键 ===');
window.resetUnitStorage();
check('四个键全部被清除', Object.values(K).every((k) => localStorage.getItem(k) === null));
check('内存墓碑数组同步清空', Array.isArray(window.officialHiddenIds) && window.officialHiddenIds.length === 0);

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} PASSED`);
process.exit(pass === results.length ? 0 : 1);
