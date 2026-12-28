/**
 * verify-official-manifest.mjs — 官方数据抽取产物的一致性门禁（P0）
 *
 * 校验：
 *   ① manifest 结构 / 源指纹 / 表数（2205）
 *   ② 每个源文件的 sha256 重算比对（全量，不是抽样）
 *   ③ 各表族 records 数与 tables/*.json 实际条数一致
 *   ④ 解析失败必须为 0；BOM / CRLF / 空表统计与实测基线一致
 *   ⑤ 关键表族存在且非空（personality / personality-skill / personality-passive / buff / panic-buff）
 *
 * 注：`data/official/` 是**生成物**。若尚未生成（新克隆未跑 extract），本验证器 SKIP 并 PASS，
 *     不阻塞门禁；但生成后一旦被改动/损坏，必须失败。
 *
 * 运行: node tests/verify-official-manifest.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'official');
const MANIFEST = path.join(OUT, 'manifest.json');
const TABLES = path.join(OUT, 'tables');

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };

if (!fs.existsSync(MANIFEST)) {
  console.log('SKIP  data/official/manifest.json 不存在（尚未运行 tools/official/extract.mjs）');
  console.log('\nALL CHECKS PASSED (0/0, skipped)');
  process.exit(0);
}

const m = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));

console.log('=== ① manifest 结构 ===');
check('schema = 1', m.schema === 1, String(m.schema));
check('source.sourceHash 形如 sha256:…', /^sha256:[0-9a-f]{64}$/.test(m.source?.sourceHash || ''), m.source?.sourceHash);
check('源表数 = 2205', m.source?.tableCount === 2205, String(m.source?.tableCount));
check('manifest.tables 条目数 = 源表数',
      Object.keys(m.tables || {}).length === m.source?.tableCount,
      `${Object.keys(m.tables || {}).length} vs ${m.source?.tableCount}`);

console.log('\n=== ② sha256 全量重算 ===');
{
  const src = m.source?.root;
  const names = Object.keys(m.tables || {});
  let ok = 0, missing = 0, mismatch = [];
  if (!src || !fs.existsSync(src)) {
    console.log('  (源目录不可访问，跳过 sha256 重算 — 只校验产物自身)');
  } else {
    for (const n of names) {
      const abs = path.join(src, n);
      if (!fs.existsSync(abs)) { missing++; continue; }
      const buf = fs.readFileSync(abs);
      const h = crypto.createHash('sha256').update(buf).digest('hex');
      if (h === m.tables[n].sha256) ok++;
      else if (mismatch.length < 5) mismatch.push(n);
    }
    check('所有源文件 sha256 与 manifest 一致', ok === names.length && missing === 0,
          `ok=${ok} missing=${missing}${mismatch.length ? ' mismatch=' + mismatch.join(',') : ''}`);
  }
}

console.log('\n=== ③ 表族 records 数 ===');
{
  const fams = Object.keys(m.stats?.families || {});
  let bad = [];
  for (const fam of fams) {
    const f = path.join(TABLES, fam + '.json');
    if (!fs.existsSync(f)) { bad.push(fam + '(缺文件)'); continue; }
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    const expect = m.stats.families[fam].records;
    if (!Array.isArray(j.records) || j.records.length !== expect) bad.push(`${fam}(${j.records?.length}≠${expect})`);
  }
  check('每个表族的 records 数与 manifest 一致', bad.length === 0, bad.join(', ') || `${fams.length} 个表族`);
}

console.log('\n=== ④ 解析与统计基线 ===');
check('解析失败 = 0', (m.parseErrors || []).length === 0 && m.stats?.parseErrors === 0, String((m.parseErrors || []).length));
check('BOM 文件数 = 42', m.stats?.bom === 42, String(m.stats?.bom));
check('CRLF 文件数 = 2181', m.stats?.crlf === 2181, String(m.stats?.crlf));
check('空 list 表 = 169', m.stats?.emptyList === 169, String(m.stats?.emptyList));

console.log('\n=== ⑤ 关键表族非空 ===');
{
  const need = ['personality', 'personality-skill', 'personality-passive', 'buff', 'panic-buff', 'passive', 'ego', 'ego-skill'];
  const bad = need.filter((f) => {
    const p = path.join(TABLES, f + '.json');
    if (!fs.existsSync(p)) return true;
    const j = JSON.parse(fs.readFileSync(p, 'utf8'));
    return !Array.isArray(j.records) || j.records.length === 0;
  });
  check('关键表族齐全且非空', bad.length === 0, bad.length ? '缺: ' + bad.join(',') : need.join(' / '));
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed === results.length ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${passed}/${results.length})`);
process.exitCode = passed === results.length ? 0 : 1;
