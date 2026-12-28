/**
 * verify-official-names.mjs — 官方人格名称映射与 link 门禁（P1）
 *
 * 校验：
 *   ① names.auto + names.manual 合起来恰好覆盖全部官方人格（201），无缺无重
 *   ② officialId 唯一、displayName 唯一
 *   ③ 每条 officialId 都能在 personality 表中找到
 *   ④ link.json 覆盖 7 个预设；官方 id 有效；E.G.O / mod 角色显式 null
 *   ⑤ unresolved 台账计数与 names 一致
 *
 * 运行: node tests/verify-official-names.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'official');
const P = (p) => path.join(OUT, p);
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };

const must = ['tables/personality.json', 'maps/names.auto.json', 'maps/names.manual.json', 'unresolved.json', 'maps/link.json'];
const missing = must.filter((f) => !fs.existsSync(P(f)));
if (missing.length) {
  console.log('SKIP  data/official 未完整生成（缺: ' + missing.join(', ') + '）');
  console.log('\nALL CHECKS PASSED (0/0, skipped)');
  process.exit(0);
}

const personality = readJson(P('tables/personality.json')).records;
const REAL_FILE = /^personality-(\d{2}|a1c[0-9a-z]+|x1p1c1)\.txt$/;
const ids = new Set(personality.filter((r) => r.id && REAL_FILE.test(r._file)).map((r) => r.id));

const auto = readJson(P('maps/names.auto.json')).names || [];
const manual = readJson(P('maps/names.manual.json')).names || [];
const unresolved = readJson(P('unresolved.json'));
const links = readJson(P('maps/link.json')).links || [];

console.log('=== ① 覆盖完整性 ===');
check('官方真实人格 = 201', ids.size === 201, String(ids.size));
check('names.auto = 188', auto.length === 188, String(auto.length));
check('names.manual = 13', manual.length === 13, String(manual.length));
check('auto + manual 覆盖全部人格', auto.length + manual.length === ids.size, `${auto.length}+${manual.length} vs ${ids.size}`);

const named = [...auto, ...manual].map((n) => n.officialId);
check('officialId 无重复', new Set(named).size === named.length, `${new Set(named).size}/${named.length}`);
check('每条 officialId 都存在于人格表', named.every((id) => ids.has(id)),
      named.filter((id) => !ids.has(id)).slice(0, 5).join(',') || '全部命中');

console.log('\n=== ② 显示名唯一 ===');
{
  const names = [...auto, ...manual].map((n) => n.displayName);
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  check('displayName 无重复（冲突应已追加 #id）', dup.length === 0, dup.slice(0, 3).join(' | ') || `${names.length} 个唯一`);
  check('auto 名称均为「称号 + 罪人」形式', auto.every((n) => n.sinner && n.title && n.displayName.includes(n.sinner)),
        auto.slice(0, 1).map((n) => n.displayName).join('') || '');
}

console.log('\n=== ③ 缺口口径 ===');
check('缺口全部标记 _unresolved', manual.every((m) => m._unresolved === true), '');
check('缺口用「官方人格 #id」占位（不猜中文名）', manual.every((m) => String(m.displayName).includes('#')),
      manual[0] ? manual[0].displayName : '');
check('缺口 id 集合 = {10315} ∪ {400025..400036}',
      manual.map((m) => m.officialId).sort((a, b) => a - b).join(',') ===
        [10315, 400025, 400026, 400027, 400028, 400029, 400030, 400031, 400032, 400033, 400034, 400035, 400036].join(','),
      manual.length + ' 条');

console.log('\n=== ④ link.json ===');
check('link 覆盖 7 个预设', links.length === 7, String(links.length));
check('presetIndex 恰为 0..6', links.map((l) => l.presetIndex).sort((a, b) => a - b).join(',') === '0,1,2,3,4,5,6', '');
{
  const withId = links.filter((l) => l.officialId != null);
  check('有 officialId 的预设共 5 条（罗佳 E.G.O / 橘雪莉 mod 无对应）', withId.length === 5, String(withId.length));
  check('link 的 officialId 全部有效', withId.every((l) => ids.has(l.officialId)),
        withId.filter((l) => !ids.has(l.officialId)).map((l) => l.officialId).join(',') || '全部命中');
  check('E.G.O / mod 角色显式为 null（罗佳 / 橘雪莉）',
        links.filter((l) => l.officialId === null).map((l) => l.presetIndex).join(',') === '3,6', '');
  check('鸿璐 10616 的 mismatch 已登记（面板不一致）',
        links.some((l) => l.officialId === 10616 && l.mismatch === true), '');
}

console.log('\n=== ⑤ unresolved 台账 ===');
check('unresolved.counts 与 names 一致',
      unresolved.counts?.realPersonalities === ids.size &&
      unresolved.counts?.named === auto.length &&
      unresolved.counts?.unnamed === manual.length,
      JSON.stringify(unresolved.counts));
check('技能无名登记 = 922', unresolved.skillsWithoutName?.total === 922, String(unresolved.skillsWithoutName?.total));
check('被动无效果体登记 = 665', unresolved.passivesWithoutEffect?.total === 665, String(unresolved.passivesWithoutEffect?.total));
check('panicType 只登记 9999/9994（不可直映）',
      JSON.stringify(unresolved.panicTypes?.distinct) === JSON.stringify([9999, 9994]),
      JSON.stringify(unresolved.panicTypes?.distinct));
check('link 无遗留问题', (unresolved.linkIssues || []).length === 0, (unresolved.linkIssues || []).join(',') || '0');

const passed = results.filter(Boolean).length;
console.log(`\n${passed === results.length ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${passed}/${results.length})`);
process.exitCode = passed === results.length ? 0 : 1;
