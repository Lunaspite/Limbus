/**
 * verify-status-meta.mjs —— 状态元数据（Wiki 描述/图标/正负）与缺口台账
 * ------------------------------------------------------------------
 * 用户 2026-10-22："状态那些你有逐个录入吗"
 * 事实：STATUS_TYPES 的 123 条只有名字+数值轴+衰减，**描述 / 图标 / Wiki 出处在改造前是 0 条**。
 * 本验证器锁住：
 *   ① js/status-meta.js 能加载，且覆盖 ≥ 90% 的 STATUS_TYPES
 *   ② 每条元数据有非空中文名与描述（允许极少数官方表里描述本来就空）
 *   ③ 覆盖率不能靠"新增假条目"刷 —— 元数据的 key 必须是真实存在的 statusId
 *   ④ status-queue 的待建条目必须带 Wiki 名与描述，且不能与已落地状态重名
 */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0; const fails = [];
const check = (name, cond, detail) => { if (cond) { pass++; console.log('  PASS  ' + name); } else { fails.push(name + (detail ? ' → ' + detail : '')); console.log('  FAIL  ' + name + (detail ? ' → ' + detail : '')); } };

// ---- 载入常量与元数据 ----
const sb = { console: { log() {}, warn() {}, error() {} } };
sb.window = sb;
sb.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, classList: { add() {} }, appendChild() {} }), addEventListener() {}, body: {}, head: {} };
sb.localStorage = { getItem: () => null, setItem() {} };
sb.navigator = { userAgent: 'node' };
vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'constants.js'), 'utf8'), sb, { filename: 'constants.js' });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'status-meta.js'), 'utf8'), sb, { filename: 'status-meta.js' });

const STATUS_TYPES = vm.runInContext('typeof STATUS_TYPES !== "undefined" ? STATUS_TYPES : {}', sb);
const META = sb.STATUS_META || {};
const byId = META.byStatusId || {};
const ids = Object.keys(STATUS_TYPES);
const metaIds = Object.keys(byId);

console.log('\n=== ① 覆盖率 ===');
{
  const covered = ids.filter((id) => byId[id]);
  const ratio = covered.length / ids.length;
  check('已加载 status-meta.js', metaIds.length > 0, 'byStatusId=' + metaIds.length);
  check('覆盖 ≥90% 的 STATUS_TYPES', ratio >= 0.9, covered.length + '/' + ids.length + ' = ' + Math.round(ratio * 100) + '%');
}

console.log('\n=== ② 元数据完整性 ===');
{
  const bad = metaIds.filter((id) => {
    const m = byId[id] || {};
    return !m.cnName || String(m.cnName).trim() === '';
  });
  check('每条都有中文名', bad.length === 0, bad.slice(0, 5).join(','));
  const noDesc = metaIds.filter((id) => !byId[id].desc || String(byId[id].desc).trim() === '');
  check('描述为空的比例 <5%', noDesc.length / metaIds.length < 0.05, noDesc.length + '/' + metaIds.length);
  const badPol = metaIds.filter((id) => byId[id].polarity && !/正面|负面|特殊/.test(byId[id].polarity));
  check('正负取值合法', badPol.length === 0, badPol.slice(0, 5).join(','));
}

console.log('\n=== ③ 不许用假 id 刷覆盖率 ===');
{
  const ghost = metaIds.filter((id) => !STATUS_TYPES[id]);
  check('元数据 key 全部是真实 statusId', ghost.length === 0, ghost.slice(0, 5).join(','));
  const noRow = META.localWithoutRow || [];
  check('无对应 Wiki 行的本地状态已登记', Array.isArray(noRow) && noRow.length > 0, String((noRow || []).length));
  const noRowGhost = (noRow || []).filter((x) => !STATUS_TYPES[x.id]);
  check('登记项本身是真实状态', noRowGhost.length === 0, noRowGhost.map((x) => x.id).join(','));
}

console.log('\n=== ④ 缺口台账 ===');
{
  const q = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'official', 'queue', 'status-queue.json'), 'utf8'));
  const pending = q.pending || [];
  check('台账可读且非空', pending.length > 0, String(pending.length));
  const noWiki = pending.filter((p) => !p.wikiName);
  check('每条都有 Wiki 名', noWiki.length === 0, noWiki.slice(0, 3).map((p) => p.keyword).join(','));
  const noDesc = pending.filter((p) => !p.wikiDesc);
  check('每条都有 Wiki 描述', noDesc.length === 0, noDesc.slice(0, 3).map((p) => p.keyword).join(','));
  const norm = (s) => String(s || '').replace(/\s+/g, '').replace(/[（(][^)）]*[)）]/g, '');
  const localNames = new Set(ids.map((id) => norm(STATUS_TYPES[id].name)));
  const dup = pending.filter((p) => localNames.has(norm(p.wikiName)));
  check('待建条目不与已落地状态重名', dup.length === 0, dup.slice(0, 3).map((p) => p.wikiName).join(','));
  check('pendingCount 与数组长度一致', q.pendingCount === pending.length, q.pendingCount + ' vs ' + pending.length);
}

console.log('\n' + (fails.length ? '❌ ' + pass + '/' + (pass + fails.length) + ' 通过' : '✅ ' + pass + '/' + pass + ' 全绿'));
process.exit(fails.length ? 1 : 0);
