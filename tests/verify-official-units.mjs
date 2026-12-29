/**
 * verify-official-units.mjs — P3 官方人格生成物门禁
 *
 * 校验 js/units_official.js（build-units.mjs 产物）：
 *   ① 规模与唯一性：196 个（201 - 5 个已被 link 锚定的预设）
 *   ② link 命中的 5 个 officialId 不得重复导入
 *   ③ 面板字段完整、速度区间合法、抗性三元素齐
 *   ④ 混乱阈值与 **重算值** 一致（P0 口径：round(maxHp × pct/100)）
 *   ⑤ 技能壳完整（威力/硬币数/容量/类型），coins 长度 = coinCount
 *   ⑥ 修正值归属：guard/evade → defenseOffset；attack/counter → offenseOffset
 *   ⑦ 效果策略：**effects 一律为空**（无取证不猜），且 unresolved.scripts 有台账
 *   ⑧ 分批：--batch=N 只断言该批；默认断言四批计数
 *   ⑨ 集成：真实 loadData() 后 = 7 预设 + 196 官方；预设顺序不变；官方单位不被 WikiFixes 污染；
 *      saveData() 后覆盖层为空（基线指纹有效 —— 否则 196 个会全塞进覆盖层）
 *
 * 运行: node tests/verify-official-units.mjs [--batch=1|2|3|4]
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const arg = process.argv.find((a) => a.startsWith('--batch='));
const BATCH = arg ? Number(arg.split('=')[1]) : 0;

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

// ---------- ① 纯数据层 ----------
const nodes = new Map();
const mkEl = (id) => ({
  id, style: {}, dataset: {}, innerHTML: '', textContent: '', value: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {},
  insertBefore() {}, querySelector: () => null, querySelectorAll: () => [], remove() {},
});
globalThis.window = globalThis;
globalThis.document = {
  readyState: 'complete',
  getElementById: (id) => { if (!nodes.has(id)) nodes.set(id, mkEl(id)); return nodes.get(id); },
  querySelector: () => null, querySelectorAll: () => [], createElement: (t) => mkEl('new_' + t),
  addEventListener() {}, body: mkEl('body'), head: mkEl('head'),
};
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.alert = () => {};
globalThis.confirm = () => true;
globalThis.location = { pathname: '/index.html' };

const readBundle = (files) => files.map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n');
vm.runInThisContext(readBundle(['js/constants.js', 'js/core_logic.js', 'js/units_honglu.js',
  'js/units_yukari.js', 'js/units_official.js']), { filename: 'units-bundle.js' });

const BASE = window.OFFICIAL_UNIT_BASELINE;
const META = window.OFFICIAL_UNIT_META;
const norm = JSON.parse(fs.readFileSync('data/official/index/personalities.normalized.json', 'utf8'));
const link = JSON.parse(fs.readFileSync('data/official/maps/link.json', 'utf8')).links;
const unresolved = JSON.parse(fs.readFileSync('data/official/unresolved.json', 'utf8'));

console.log('=== ① 规模与唯一性 ===');
check('基线是数组', Array.isArray(BASE));
// 分批期间文件是"累积到 --through"的部分态 —— 断言依据 META 自述，而不是硬编码 196；
// through=4 才是最终态，见 ⑧ 的 196 断言。
const THROUGH = (META && META.through) || 4;
const excluded = new Set(JSON.parse(fs.readFileSync('data/official/maps/excluded-personas.json')).ids.map(x => Number(x.officialId)));
const linked = new Set(link.map(x => Number(x.officialId)));
const eligible = norm.items.filter(x => !excluded.has(Number(x.officialId)) && !linked.has(Number(x.officialId)));
const batchOf = x => Math.ceil(x.characterId / 3) || 1;
const expectedIds = eligible.filter(x => batchOf(x) <= THROUGH).map(x => Number(x.officialId)).sort((a,b)=>a-b);
const EXPECTED = expectedIds.length;
check('规模与 META.count 一致', BASE.length === EXPECTED && BASE.length === META.count, BASE.length + ' vs ' + EXPECTED + ' (through=' + THROUGH + ')');
check('基线 ID 集合与源表减去明确排除项一致', JSON.stringify(BASE.map(x=>Number(x.officialId)).sort((a,b)=>a-b)) === JSON.stringify(expectedIds));
check('officialId 唯一', new Set(BASE.map((u) => u.officialId)).size === BASE.length);
check('全部 _src=official', BASE.every((u) => u._src === 'official'));
check('名称非空且唯一', BASE.every((u) => u.name && u.name.trim()) && new Set(BASE.map((u) => u.name)).size === BASE.length);
check('officialKey 唯一', new Set(BASE.map((u) => u.officialKey)).size === BASE.length);

console.log('\n=== ①b 非可玩人格标记（序章剧情形态） ===');
{
  // 400025–400036 = 序章「小孩形态」12 罪人。它们是官方基线的一部分（规模仍 196），
  // 但被打上 _nonPlayable，编辑器默认不列 —— 只标记、不删除，故此处同时验"标记到位"和"没多标"。
  const marked = BASE.filter((u) => u._nonPlayable);
  const meta = (META && META.nonPlayable) || {};
  const ids = (arr) => arr.map((x) => Number(x)).sort((a, b) => a - b);
  check('非可玩计数与排除台账一致', meta.count === eligible.filter(x => x.officialId >= 400025 && x.officialId <= 400036).length, String(meta.count));
  check('基线标记数 = META.count', marked.length === meta.count, marked.length + ' vs ' + meta.count);
  check('标记 id 集合与 META.ids 完全一致',
    JSON.stringify(ids(marked.map((u) => u.officialId))) === JSON.stringify(ids(meta.ids || [])),
    marked.map((u) => u.officialId).join(','));
  check('标记全部落在 400000+ 段（正式人格为 1xxxx）', marked.every((u) => u.officialId >= 400000));
  check('标记项都带非空原因码',
    marked.every((u) => typeof u._nonPlayableReason === 'string' && u._nonPlayableReason.length > 0));
  check('未标记项不含 _nonPlayable 字段', BASE.filter((u) => !u._nonPlayable).every((u) => u._nonPlayable === undefined));
  // 反向：正式人格绝不能被误标（rank1 的 10101/10201… 也在 400000 段之外，此处兜底）
  const formal = BASE.filter((u) => u.officialId < 400000);
  check('正式单位无误标', formal.length === expectedIds.filter(id=>id<400000).length && formal.every((u) => !u._nonPlayable),
    formal.length + ' 条正式 / 误标 ' + formal.filter((u) => u._nonPlayable).length);
}

console.log('\n=== ② link 锚定的 5 个不重复导入 ===');
{
  const linked = link.filter((l) => l.officialId != null).map((l) => String(l.officialId));
  check('link 命中 5 个', linked.length === 5, linked.join(','));
  const dup = BASE.filter((u) => linked.includes(String(u.officialId)));
  check('这 5 个都不在官方基线里', dup.length === 0, dup.map((u) => u.officialId).join(',') || '全部跳过');
}

console.log('\n=== ③ 面板字段 ===');
{
  const bad = BASE.filter((u) => !(u.baseHp > 0) || !(u.hpGrowth > 0)
    || !(u.speedMinBase >= 1) || !(u.speedMaxBase >= u.speedMinBase)
    || !u.resistances || ['slash', 'pierce', 'blunt'].some((k) => typeof u.resistances[k] !== 'number'));
  check('面板字段全部合法', bad.length === 0, bad.slice(0, 5).map((u) => u.officialId).join(','));
  check('等级统一 60', BASE.every((u) => u.level === 60));
  const resistVals = new Set();
  BASE.forEach((u) => ['slash', 'pierce', 'blunt'].forEach((k) => resistVals.add(u.resistances[k])));
  check('抗性取值来自官方（0.5/1/2）', [...resistVals].every((v) => [0.5, 1, 2, 0].includes(v)), [...resistVals].join(','));
}

console.log('\n=== ④ 混乱阈值重算一致 ===');
{
  const pctOf = new Map(norm.items.map((p) => [String(p.officialId), p.breakSectionPct || []]));
  const bad = [];
  BASE.forEach((u) => {
    const pct = (pctOf.get(String(u.officialId)) || []).filter((x) => Number(x) > 0);
    const maxHp = Math.round(u.baseHp + u.hpGrowth * 60);
    const want = pct.length ? pct.map((p) => Math.round(maxHp * p / 100)).sort((a, b) => b - a).join(', ') : '';
    if (want !== (u.staggerThresholds || '')) bad.push(u.officialId + ': ' + u.staggerThresholds + ' ≠ ' + want);
  });
  check('全部 196 条阈值与重算一致', bad.length === 0, bad.slice(0, 3).join(' | '));
  const noTh = BASE.filter((u) => !u.staggerThresholds).length;
  check('sectionList:[0] 的人格 → 空阈值（不是 "0"）', BASE.every((u) => u.staggerThresholds !== '0'), '空阈值 ' + noTh + ' 个');
}

console.log('\n=== ⑤ 技能壳 ===');
{
  const noSkill = BASE.filter((u) => !Array.isArray(u.skills) || !u.skills.length);
  check('每个人格都有技能', noSkill.length === 0, noSkill.map((u) => u.officialId).join(',') || '196/196');
  let badCoin = 0, badPower = 0;
  BASE.forEach((u) => (u.skills || []).forEach((s) => {
    if ((s.coins || []).length !== s.coinCount) badCoin++;
    if (!(s.basePower >= 1) || !(s.attackWeight >= 1)) badPower++;
  }));
  check('coins 长度 = coinCount', badCoin === 0, String(badCoin));
  check('基础威力/攻击容量合法', badPower === 0, String(badPower));
  const kinds = {};
  BASE.forEach((u) => u.skills.forEach((s) => { kinds[s.type] = (kinds[s.type] || 0) + 1; }));
  // 期望值**独立重算**：按 index 的 skillId 集合 + 已排除的 5 个 link id 反推，不照抄生成器输出。
  const idxSkills = JSON.parse(fs.readFileSync('data/official/index/skills.merged.json', 'utf8')).skills;
  const DEF = { ATTACK: 'attack', GUARD: 'guard', DEFEND: 'guard', COUNTER: 'counter', EVADE: 'evade' };
  // 只重算"文件里实际存在的"人格（分批期间是部分态）
  const present = new Set(BASE.map((u) => String(u.officialId)));
  const droppedIds = ((META.droppedPlaceholders && META.droppedPlaceholders.skillIds) || []).map(String);
  const droppedSet = new Set(droppedIds);
  const want = {};
  norm.items.filter((p) => present.has(String(p.officialId))).forEach((p) => {
    (p.skillSlots || []).concat((p.defenseSkillIdList || []).map((id) => ({ skillId: id }))).forEach((slot) => {
      const sk = idxSkills[String(slot.skillId)];
      if (!sk) return;
      if (droppedSet.has(String(slot.skillId))) return;   // 占位技能已从基线剔除，不计入分布
      const t = DEF[sk.defType];
      if (t) want[t] = (want[t] || 0) + 1;
    });
  });
  check('技能类型分布与官方表逐条重算一致（按文件内实际人格）',
    JSON.stringify(kinds) === JSON.stringify({ attack: want.attack, guard: want.guard, counter: want.counter, evade: want.evade }),
    JSON.stringify(kinds) + ' vs ' + JSON.stringify(want));
  check('守备技能存在（GUARD 映射不能漏）', kinds.guard > 0, String(kinds.guard));
  // 占位技能剔除对账（2026-12-29）：META.droppedPlaceholders 必须与源表槽位、基线逐项对得上
  {
    const dp = META.droppedPlaceholders || {};
    const ids = (dp.skillIds || []).map(String);
    const byPers = dp.byPersonality || {};
    const flat = Object.values(byPers).flat().map(String);
    check('占位剔除台账：count = skillIds 长度 = byPersonality 展开长度，且无重复',
      dp.count === ids.length && ids.length === flat.length && new Set(ids).size === ids.length,
      String(dp.count));
    const persMap = new Map(norm.items.map((p) => [String(p.officialId), p]));
    const badDrop = [];
    const perBad = [];
    Object.entries(byPers).forEach(([pid, arr]) => {
      const p = persMap.get(String(pid));
      const unit = BASE.find((u) => String(u.officialId) === String(pid));
      const srcIds = [...(p ? (p.skillSlots || []).map((s) => s.skillId) : []), ...(p ? (p.defenseSkillIdList || []) : [])];
      const slots = new Set(srcIds.map(String));
      const kept = new Set(((unit && unit.skills) || []).map((s) => String(s.officialSkillId)));
      (arr || []).forEach((id) => {
        if (!slots.has(String(id))) badDrop.push(pid + ' 槽位不存在:' + id);
        if (kept.has(String(id))) badDrop.push(pid + ' 仍留在基线:' + id);
        if (!idxSkills[String(id)]) badDrop.push(pid + ' 源表无此技能:' + id);
      });
      if (!unit) { badDrop.push(pid + ' 不在基线'); return; }
      const n = srcIds.filter((id) => idxSkills[String(id)]).length;
      if (n !== unit.skills.length + (arr || []).length) perBad.push(pid + ': ' + n + ' ≠ ' + unit.skills.length + '+' + (arr || []).length);
    });
    check('被剔除的占位技能都来自本人格源表槽位、且已不在基线', badDrop.length === 0, badDrop.slice(0, 3).join(','));
    check('每个人格：源表槽位数 = 基线技能数 + 剔除占位数', perBad.length === 0, perBad.slice(0, 3).join(' | '));
    check('基线内不再有任何「技能 #id」占位名',
      BASE.every((u) => (u.skills || []).every((s) => !/^技能 #\d+$/.test(s.name))));
    // 全局独立重算：源表槽位数 - 基线技能数 = 剔除数
    let srcSlots = 0;
    BASE.forEach((u) => {
      const p = persMap.get(String(u.officialId));
      if (!p) return;
      srcSlots += [...(p.skillSlots || []).map((s) => s.skillId), ...(p.defenseSkillIdList || [])].filter((id) => idxSkills[String(id)]).length;
    });
    const baseSkills = BASE.reduce((n, u) => n + (u.skills || []).length, 0);
    check('源表槽位数 - 基线技能数 = 剔除占位数', srcSlots - baseSkills === ids.length, (srcSlots - baseSkills) + ' vs ' + ids.length);
  }
  // 技能名只允许两个来源：① skill-names.json 里逐字相符的 Wiki 取证名；② 「技能 #id」占位。
  // 任何第三种（凭空冒出的中文名，或与取证表不一致的名字）都算伪造，直接失败。
  {
    const SKILL_NAMES = JSON.parse(fs.readFileSync('data/official/maps/skill-names.json', 'utf8')).byPersonality || {};
    // 槽号口径：officialSkillId 尾两位 = 技能槽号 = Wiki 模板的 `NN技能-名称` 序号。
    // 多槽页（1,2,3,5,4）靠 slotNumbers 对齐，**不能按数组下标对齐**。
    const slotOf = (sk) => {
      const id = Number(sk.officialSkillId);
      return Number.isFinite(id) && id % 100 > 0 ? id % 100 : null;
    };
    const slotsOf = (rec) => (Array.isArray(rec.slotNumbers) && rec.slotNumbers.length
      ? rec.slotNumbers
      : (rec.names || []).map((_, i) => i + 1));
    // 对齐优先级必须与 build-units 完全一致（否则会出现"生成器错、验证器还绿"的最坏情况）：
    // ① skillIds（Wiki `*-图标`）→ ② slotNumbers（仅当记录里真有）→ ③ 位置（HTML 通道无槽号，
    //   页面顺序 === 本地 skills[] 顺序）。
    // 10216 的页内顺序是 1,强化1,2,3,5,4,强化4，按下标比会把「联合」当成 2 技能；
    // 11009 / 11215 走 HTML 通道、页面末位是守备，与本地末位一致 ⇒ 只能按位置比。
    const nameFor = (rec, sk, unit) => {
      const names = rec.names || [];
      if (Array.isArray(rec.skillIds) && rec.skillIds.length === names.length) {
        const j = rec.skillIds.findIndex((x) => Number(x) === Number(sk.officialSkillId));
        if (j >= 0) return names[j];
      }
      if (Array.isArray(rec.slotNumbers) && rec.slotNumbers.length) {
        const j = rec.slotNumbers.indexOf(slotOf(sk));
        return j >= 0 ? names[j] : null;
      }
      const i = (unit.skills || []).indexOf(sk);
      return i >= 0 && i < names.length ? names[i] : null;
    };
    const phantom = [];
    let wikiNamed = 0, placeholder = 0;
    BASE.forEach((u) => {
      const rec = SKILL_NAMES[String(u.officialId)];
      (u.skills || []).forEach((s, i) => {
        if (rec && Array.isArray(rec.names) && nameFor(rec, s, u) === s.name) { wikiNamed++; return; }
        if (/^技能 #\d+$/.test(s.name)) { placeholder++; return; }
        phantom.push(u.officialId + '#' + (i + 1) + '=' + s.name);
      });
    });
    check('基线技能名 100% 来自 Wiki 取证（无占位、无凭空命名）', phantom.length === 0 && placeholder === 0,
      phantom.length ? phantom.slice(0, 3).join(',') : ('Wiki ' + wikiNamed + ' 条 / 占位 ' + placeholder + ' 条'));
    // 取证表里有 187 个人格，其中 5 个是预设锚定的（不进基线），所以只比「基线内命中数」。
    // 基线内命中 ≠ 全部生效：多技能槽人格长度对不上会被跳过，类型不符会被整条丢弃，
    // 「Wiki 页记录数少于本地槽数」则只命名对得上的槽（partial，其余占位槽已按 2026-12-29 裁定剔除）。
    // 因此恒等式是 inBase = applied + partial + skipped + mismatch。
    const inBase = BASE.filter((u) => SKILL_NAMES[String(u.officialId)]).length;
    const sn = META.skillNames || {};
    check('基线内取证人格 = 已命名 + 部分命名 + 长度跳过 + 类型丢弃',
      inBase === (sn.applied || 0) + (sn.partial || 0) + (sn.skipped || 0) + (sn.mismatch || 0),
      inBase + ' vs ' + (sn.applied || 0) + '+' + (sn.partial || 0) + '+' + (sn.skipped || 0) + '+' + (sn.mismatch || 0)
        + '（取证表共 ' + Object.keys(SKILL_NAMES).length + ' 条，含 5 个预设）');
    check('基线内每个人格都有技能名取证记录（10315 占位人格已整条排除）',
      BASE.every((u) => SKILL_NAMES[String(u.officialId)]));
    // 部分命名人格：Wiki 只记录了 n−k 个技能，剩余占位槽已被剔除。
    // 用「有占位剔除记录的人格数」独立重算，防止把"整体失败"记成 partial 蒙混过关。
    const droppedPers = Object.keys((META.droppedPlaceholders && META.droppedPlaceholders.byPersonality) || {}).map(String);
    const baseDroppedPers = droppedPers.filter((pid) => BASE.some((u) => String(u.officialId) === pid));
    check('部分命名人格数 = 有占位剔除记录的人格数',
      baseDroppedPers.length === (sn.partial || 0), baseDroppedPers.length + ' vs ' + (sn.partial || 0));
    // ⑥ 多槽槽号自洽：slotNumbers 必须与 names 等长、槽号为正整数且唯一。
    const badSlots = Object.entries(SKILL_NAMES).filter(([, rec]) => {
      const nums = slotsOf(rec);
      if (nums.length !== (rec.names || []).length) return true;
      if (new Set(nums).size !== nums.length) return true;
      return nums.some((n) => !Number.isInteger(n) || n < 1 || n > 9);
    }).map(([k]) => k);
    check('slotNumbers 与 names 等长 · 槽号 1-9 且不重复', badSlots.length === 0,
      badSlots.length ? badSlots.slice(0, 5).join(',') : ('多槽记录 ' + Object.values(SKILL_NAMES).filter((r) => r.slotNumbers).length + ' 条'));
    // ⑥b skillIds（Wiki `*-图标`）若存在，必须与 names 等长、正整数且唯一 —— 它是首选 join 键。
    const badIds = Object.entries(SKILL_NAMES).filter(([, rec]) => {
      if (!rec.skillIds) return false;
      if (rec.skillIds.length !== (rec.names || []).length) return true;
      if (new Set(rec.skillIds).size !== rec.skillIds.length) return true;
      return rec.skillIds.some((n) => !Number.isInteger(n) || n < 100);
    }).map(([k]) => k);
    check('skillIds 与 names 等长 · 唯一 · 形如官方 skillId', badIds.length === 0,
      badIds.length ? badIds.slice(0, 5).join(',') : ('带 skillIds 记录 ' + Object.values(SKILL_NAMES).filter((r) => r.skillIds).length + ' 条'));

    // ⑦ 端到端：10114 李箱黑兽-午魁首 是首个多槽用例 —— 替换技能「黑风马蹄月斩」必须落在槽 5，
    //    守备「突击前，须准备周全。」必须落在槽 4；且顺序不能按数组下标错位。
    const u14 = BASE.find((u) => u.officialId === 10114);
    if (u14) {
      const bySlot = {};
      u14.skills.forEach((s) => { bySlot[slotOf(s)] = s; });
      check('10114 多槽按槽号命名（5=黑风马蹄月斩 / 4=守备）',
        bySlot[5] && bySlot[5].name === '黑风马蹄月斩' && bySlot[4]
          && bySlot[4].name === '突击前，须准备周全。'
          && (bySlot[4].type === 'guard' || bySlot[4].type === 'evade'),
        [4, 5].map((n) => n + '=' + (bySlot[n] ? bySlot[n].name : '缺失')).join(' | '));
    } else {
      check('10114 多槽按槽号命名（5=黑风马蹄月斩 / 4=守备）', false, '基线内找不到 10114');
    }

    // ⑧ 10216 是「强化」段样板：`强化1技能-图标=1021605`（联合）、`强化4技能攻击-图标=1021607`（正午的解体）。
    //    Wiki 页内顺序是 1,强化1,2,3,5,4,强化4，只有按图标 id 才对得上；按下标会全错位。
    const u16 = BASE.find((u) => u.officialId === 10216);
    if (u16) {
      const nm = (id) => (u16.skills.find((s) => Number(s.officialSkillId) === id) || {}).name;
      check('10216 强化段按图标 id 命名（1021605=联合 / 1021607=正午的解体）',
        nm(1021605) === '联合' && nm(1021607) === '正午的解体' && nm(1021601) === '黎明闪光',
        ['1021601', '1021605', '1021607'].map((id) => id + '=' + nm(Number(id))).join(' | '));
    } else {
      check('10216 强化段按图标 id 命名（1021605=联合 / 1021607=正午的解体）', false, '基线内找不到 10216');
    }
  }
}

console.log('\n=== ⑥ 修正值归属 ===');
{
  let bad = 0;
  BASE.forEach((u) => u.skills.forEach((s) => {
    if (s.type === 'guard' || s.type === 'evade') { if (s.offenseOffset) bad++; }
    else if (s.defenseOffset) bad++;
  }));
  check('守备/闪避只吃 defenseOffset，攻击/反击只吃 offenseOffset', bad === 0, String(bad));
  // 锚点：1010104 是守备技能，修正值 -2（官方 skillLevelCorrection）
  const anchor = BASE.find((u) => u.officialId === 10101).skills.find((s) => s.officialSkillId === 1010104);
  check('锚点 1010104 = guard 且 defenseOffset=-2', anchor && anchor.type === 'guard' && anchor.defenseOffset === -2,
    anchor ? anchor.type + '/' + anchor.defenseOffset : 'missing');
}

console.log('\n=== ⑦ 效果策略：只生成 approved 文法 ===');
{
  // P9b 起策略由「一律为空」升级为「只生成 script-map 里 approved 的文法」。
  // 断言从"数量为 0"改成"每一条生成的效果都能溯源到 approved 规则 + 已落地的状态 id"。
  const smap = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/official/maps/script-map.json'), 'utf8'));
  const kwmap = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/official/maps/buff-keywords.json'), 'utf8'));
  const approved = new Set(smap.scripts.filter((s) => s.status === 'approved').map((s) => s.scriptName));
  const okStatus = new Set(kwmap.keywords.filter((k) => k.statusId).map((k) => k.statusId));
  const evGate = smap.grammar;
  const evEvents = new Set(Object.values(evGate.when).map((w) => w.event));
  const evActions = new Set(Object.values(evGate.target).map((t) => t.action));

  let effCount = 0;
  let badEvent = 0;
  let badAction = 0;
  let badStatus = 0;
  const byEvent = {};
  BASE.forEach((u) => u.skills.forEach((s) => {
    const all = [...(s.effects || [])];
    (s.coins || []).forEach((c) => all.push(...(c.effects || [])));
    effCount += all.length;
    all.forEach((e) => {
      byEvent[e.trigger] = (byEvent[e.trigger] || 0) + 1;
      if (!evEvents.has(e.trigger)) badEvent++;
      if (!evActions.has(e.action)) badAction++;
      if (!okStatus.has(e.params && e.params.status_id)) badStatus++;
    });
  }));
  check('生成了效果（P9b 有产出）', effCount > 0, effCount + ' 条');
  check('生成量与 META.effectsGenerated 一致', effCount === META.effectsGenerated, effCount + ' vs ' + META.effectsGenerated);
  check('所有效果的 trigger 都属于 approved 文法时点', badEvent === 0, String(badEvent));
  check('所有效果的 action 都属于目标映射（gain_status/apply_status）', badAction === 0, String(badAction));
  check('所有效果的 status_id 都在已落地的 52 个关键字内', badStatus === 0, String(badStatus));
  check('approved 文法只有 12 个（不多不少）', approved.size === 12, String(approved.size));
  check('效果只在 on_hit / on_use / on_clash_win 等已注册触发器上',
    Object.keys(byEvent).every((k) => evEvents.has(k)), Object.keys(byEvent).join(','));
  check('unresolved.scripts 与纳入源表的脚本引用逐项一致', !!unresolved.scripts && (() => {
    const raw = JSON.parse(fs.readFileSync('data/official/index/skills.merged.json')).skills;
    const counts = new Map();
    for (const p of eligible) for (const id of [...(p.skillSlots||[]).map(s=>s.skillId), ...(p.defenseSkillIdList||[])]) {
      const sk = raw[String(id)]; if (!sk) continue;
      for (const a of [...(sk.abilityScriptList||[]), ...(sk.coinList||[]).flatMap(c=>c.abilityScriptList||[])]) if(a?.scriptName) counts.set(a.scriptName,(counts.get(a.scriptName)||0)+1);
    }
    return unresolved.scripts.count === counts.size && unresolved.scripts.byFrequency.length === counts.size && unresolved.scripts.byFrequency.every(x=>counts.get(x.scriptName)===x.refs);
  })(),
    unresolved.scripts ? String(unresolved.scripts.count) : '缺失');
  check('台账每条都带 generated 计数', (unresolved.scripts.byFrequency || []).every((x) => typeof x.generated === 'number'));
  check('台账按频次降序', (unresolved.scripts.byFrequency || []).every((x, i, a) => i === 0 || a[i - 1].refs >= x.refs));
}

console.log('\n=== ⑧ 分批 ===');
{
  const meta = META && META.batchCount;
  check('META 四批计数与纳入源表一致', !!meta && meta[1] + meta[2] + meta[3] + meta[4] === eligible.length, JSON.stringify(meta));
  check('各批计数按源表角色组核对', [1,2,3,4].every(b => meta[b] === eligible.filter(x=>batchOf(x)===b).length),
    `${meta[1]}/${meta[2]}/${meta[3]}/${meta[4]}`);
  if (BATCH) {
    const inBatch = BASE.filter((u) => u.officialBatch === BATCH);
    const wantCount = BATCH <= THROUGH ? meta[BATCH] : 0;   // 尚未生成到该批 → 成员数应为 0
    check(`--batch=${BATCH} 的成员数 = ${wantCount}`, inBatch.length === wantCount, String(inBatch.length));
    check(`--batch=${BATCH} 的成员 officialBatch 标记一致`, inBatch.every((u) => u.officialBatch === BATCH));
  } else {
    const perBatch = {};
    BASE.forEach((u) => { perBatch[u.officialBatch] = (perBatch[u.officialBatch] || 0) + 1; });
    const ok = [1, 2, 3, 4].every((b) => (perBatch[b] || 0) === (b <= THROUGH ? meta[b] : 0));
    check('文件内的分批分布与 META 一致（含未生成批次为 0）', ok, JSON.stringify(perBatch));
  }
}

console.log('\n=== ⑨ 集成：真实 loadData ===');
{
  window.loadData();
  const db = window.unitDatabase;
  check(`总库 = 7 预设 + ${META.count} 官方`, db.length === 7 + META.count, String(db.length));
  check('前 7 个仍是预设（顺序未变）',
    JSON.stringify(db.slice(0, 7).map((u) => u.name)) === JSON.stringify([
      '浮士德 黑兽-卯魁首', '良秀 黑兽-卯', '奥提斯 黑兽-卯', '罗佳 泪锋之剑 EGO',
      '默尔索 拇指东部指挥官 IIII', '鸿路 东部5协会3科 科长', '魔女岛的魔女 橘雪莉']));
  check(`官方单位数量 = ${META.count}`, db.filter((u) => u._src === 'official').length === META.count,
    String(db.filter((u) => u._src === 'official').length));
  check('官方单位未被分配 spRules（隔离生效）',
    db.filter((u) => u._src === 'official').every((u) => !Array.isArray(u.spRules) || u.spRules.length === 0));
  check('官方默尔索未被挂「插翅虎」豁免',
    db.filter((u) => u._src === 'official' && /默尔索/.test(u.name)).every((u) => !u.flags || u.flags.ammoNoCancel !== true));
  check('官方单位 panicType 未被默认套成 helpless',
    db.filter((u) => u._src === 'official').every((u) => !u.panicType || u.panicType === 'none'));

  window.saveData();
  const main = JSON.parse(localStorage.getItem('lc_sim_units_v40') || '[]');
  const ov = JSON.parse(localStorage.getItem('lc_sim_official_overrides_v1') || '[]');
  check('saveData 主库只有 7 个非官方', main.length === 7, String(main.length));
  check('saveData 覆盖层为空（基线指纹有效，官方单位不重复落盘）', ov.length === 0, String(ov.length));
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} PASSED` + (pass === results.length ? '  ✅' : '  ❌'));
process.exit(pass === results.length ? 0 : 1);
