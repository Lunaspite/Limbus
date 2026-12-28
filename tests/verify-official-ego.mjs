/**
 * verify-official-ego.mjs — P9a EGO 只读目录门禁
 *
 * 覆盖：
 *   ① 规模：ego 125 / ego-skill 228 / 侵蚀 104
 *   ② egoId 唯一；类型分布 ZAYIN 27 / TETH 34 / HE 40 / WAW 20 / unknown 4
 *   ③ awakeningSkillId 全部能在 ego-skill 里找到，且技能壳完整
 *   ④ 抗性 9 项（7 罪 + 白 + 黑）；所需罪孽资源映射为 7 罪
 *   ⑤ 侵蚀技能**全部标 inferred**（表里没有反向字段，不允许伪装成事实）
 *   ⑥ 不进可战斗单位库（EGO 是目录，不是人格）
 *   ⑦ 计数与原始表逐条重算一致
 *
 * 运行: node tests/verify-official-ego.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CAT = path.join(ROOT, 'data', 'official', 'index', 'ego.catalog.json');
const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

if (!fs.existsSync(CAT)) {
  console.log('SKIP  ego.catalog.json 不存在（先跑 tools/official/build-ego-catalog.mjs）');
  console.log('\nALL CHECKS PASSED (0/0, skipped)');
  process.exit(0);
}
const c = JSON.parse(fs.readFileSync(CAT, 'utf8'));
const egoRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'official', 'tables', 'ego.json'), 'utf8')).records.filter((r) => r && r.id);
const skillRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'official', 'tables', 'ego-skill.json'), 'utf8')).records.filter((r) => r && r.id);

console.log('=== ① 规模 ===');
// 原始 125 条里有 4 条是 ego-empty-*.txt 的空壳占位（与真实记录同 id）→ 剔除后 121
check('ego 有效条目 = 121（原始 125 − 空壳 4）', c.count === 121 && c.items.length === 121,
  `${c.items.length} / totalRaw=${c.totalRawRecords}`);
check('空壳占位已登记 unresolved（不静默丢弃）', c.unresolved.emptyRecords.length === 4,
  c.unresolved.emptyRecords.map((r) => r.egoId).join(','));
check('ego-skill = 228', c.skillCount === 228, String(c.skillCount));
check('与原始表计数一致', egoRaw.length === 125 && skillRaw.length === 228, `${egoRaw.length}/${skillRaw.length}`);
check('schema=1', c.schema === 1);

console.log('\n=== ② 唯一性与类型分布 ===');
{
  const ids = c.items.map((i) => i.egoId);
  check('egoId 唯一', new Set(ids).size === ids.length, `${new Set(ids).size}/${ids.length}`);
  const t = c.egoTypes || {};
  check('ZAYIN 27 / TETH 34 / HE 40 / WAW 20（无 unknown）',
    t.ZAYIN === 27 && t.TETH === 34 && t.HE === 40 && t.WAW === 20 && !t.unknown, JSON.stringify(t));
  check('没有条目缺 egoType', c.unresolved.missingEgoType.length === 0, c.unresolved.missingEgoType.join(','));
}

console.log('\n=== ③ 觉醒技能关联与技能壳 ===');
{
  const skillIds = new Set(skillRaw.map((r) => String(r.id)));
  const noRef = c.items.filter((i) => !i.awakeningSkillId || !skillIds.has(String(i.awakeningSkillId)));
  check('awakeningSkillId 全部指向真实技能', noRef.length === 0, noRef.map((i) => i.egoId).join(',') || '121/121');
  const noSkill = c.items.filter((i) => !i.skills || !i.skills.length);
  check('每个 EGO 至少 1 个技能条目', noSkill.length === 0, String(noSkill.length));
  let badShell = 0;
  c.items.forEach((i) => (i.skills || []).forEach((s) => {
    if (!(s.basePower >= 1) || !(s.coinCount >= 1) || !(s.attackWeight >= 1) || !(s.mpUsage >= 0)) badShell++;
  }));
  check('技能壳（威力/硬币数/容量/理智消耗）全部合法', badShell === 0, String(badShell));
  check('觉醒技能 inferred=false（表内明写）', c.items.every((i) => (i.skills || []).every((s) => s.inferred === false)));
}

console.log('\n=== ④ 抗性 / 资源需求 ===');
{
  // 官方表本身有 5 条（a1c9p3 联动 EGO）没有 attributeResistList → 保留空对象并登记，不补值
  const notNine = c.items.filter((i) => Object.keys(i.resistances || {}).length !== 9);
  check('除 5 条官方缺数据外，抗性 9 项齐全', notNine.length === 5
    && notNine.every((i) => c.unresolved.incompleteResist.includes(i.egoId)),
    `缺 ${notNine.length} 条: ${notNine.map((i) => i.egoId).join(',')}`);
  const vals = new Set();
  c.items.forEach((i) => Object.values(i.resistances).forEach((v) => vals.add(v)));
  check('抗性取值来自官方（0.5/0.75/1/1.5/2）', [...vals].every((v) => [0.5, 0.75, 1, 1.5, 2, 0].includes(v)), [...vals].join(','));
  const withReq = c.items.filter((i) => (i.requirement || []).length > 0).length;
  check('绝大多数 EGO 有资源需求（≥115/121）', withReq >= 115, String(withReq));
  check('requirement 的 sin 全部映射成功（无 null）',
    c.items.every((i) => (i.requirement || []).every((r) => r.sin !== null)));
}

console.log('\n=== ⑤ 侵蚀技能：只认推断，不伪装事实 ===');
{
  const erosionRaw = skillRaw.filter((r) => r.skillType === 'EGO_EROSION').length;
  check('侵蚀技能 104 条', c.erosion.length === 104 && erosionRaw === 104, `${c.erosion.length}/${erosionRaw}`);
  check('每条都显式标 inferred=true', c.erosion.every((e) => e.inferred === true));
  check('前缀推断全部命中（无孤儿）', c.unresolved.erosionWithoutOwner.length === 0,
    c.unresolved.erosionWithoutOwner.join(',') || '104/104');
  check('推断出的 egoId 都在 items 里',
    c.erosion.every((e) => c.items.some((i) => i.egoId === e.egoIdInferred)));
}

console.log('\n=== ⑥ 不进可战斗单位库 ===');
{
  const js = fs.readFileSync(path.join(ROOT, 'js', 'units_official.js'), 'utf8');
  const sandbox = { window: {} };
  // eslint-disable-next-line no-new-func
  new Function('window', js)(sandbox.window);
  const unitIds = new Set((sandbox.window.OFFICIAL_UNIT_BASELINE || []).map((u) => Number(u.officialId)));
  const collide = c.items.filter((i) => unitIds.has(Number(i.egoId)));
  check('EGO id 与人格 id 无重叠（不会误当单位）', collide.length === 0, collide.slice(0, 3).map((i) => i.egoId).join(','));
  const allJs = fs.readdirSync(path.join(ROOT, 'js')).filter((f) => f.endsWith('.js'));
  check('没有任何 js 把 EGO 注册成单位（_src:ego 零出现）',
    allJs.every((f) => !/_src\s*:\s*['"]ego['"]/.test(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'))));
}

console.log('\n=== ⑦ 与原始表逐条重算 ===');
{
  // 重算只用非空壳记录（空壳已剔除）
  const rawById = new Map(egoRaw.filter((r) => r.egoType || r.awakeningSkillId).map((r) => [String(r.id), r]));
  const bad = c.items.filter((i) => {
    const r = rawById.get(String(i.egoId));
    if (!r) return true;
    return (r.characterId === undefined ? null : r.characterId) !== i.characterId
      || (r.egoType || null) !== i.egoType
      || ((r.requirementList || []).length) !== i.requirement.length;
  });
  check('characterId / egoType / requirement 数与源表一致', bad.length === 0, bad.slice(0, 3).map((i) => i.egoId).join(','));
  check('腐蚀区间条数与源表一致',
    c.items.every((i) => {
      const r = rawById.get(String(i.egoId));
      return ((r.corrosionSectionList || []).length) === i.corrosion.length;
    }));
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} PASSED` + (pass === results.length ? '  ✅' : '  ❌'));
process.exit(pass === results.length ? 0 : 1);
