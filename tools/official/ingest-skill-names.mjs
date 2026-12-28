/**
 * 技能名取证入库器（2026-10-22）
 * ------------------------------------------------------------------
 * 抓取通道（WebFetch）只能产出紧凑文本，本脚本负责把它变成结构化数据。
 *
 * 输入行格式（每页一行，9 段，用 | 分隔；字段名必须保留，防止模型串行）：
 *   title|1技能-名称=飞刺|1技能-类型=突刺|2技能-名称=X|2技能-类型=斩击|
 *        3技能-名称=Y|3技能-类型=打击|4技能-名称=防御|类型=守备
 *
 * 用法：
 *   node tools/official/ingest-skill-names.mjs <raw.txt> [more.txt ...]
 *   或 node tools/official/ingest-skill-names.mjs           # 默认读 tests/tmp/skill-raw/*.txt
 *
 * 行为：
 *   - 按标题（去空格，忽略全/半角差异）从 queue 的 pending 里查 officialId；
 *   - 只接受「名称数 = 类型数 = 槽号数」且无 MISSING 的页；支持 1,2,3,5,4 这类多槽页
 *     （守备块用共享字段 `|类型=守备`，恰好一段缺类型时自动回填）；任何 MISSING 一律跳过并登记；
 *   - 合并进 data/official/maps/skill-names.json 的 byPersonality，已有 id 不覆盖（防重复抓）；
 *   - 打印 applied / skipped / unmatched，以及每条的来源文件行号，便于回查。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MAP = path.join(ROOT, 'data', 'official', 'maps', 'skill-names.json');
const QUEUE = path.join(ROOT, 'data', 'official', 'queue', 'skill-names-queue.json');
const RAW_DIR = path.join(ROOT, 'tests', 'tmp', 'skill-raw');

const norm = (s) => String(s || '').replace(/\s+/g, '').replace(/：/g, ':').replace(/·/g, '·');

const files = process.argv.slice(2);
if (!files.length) {
  if (!fs.existsSync(RAW_DIR)) { console.error('没有输入文件，且 ' + RAW_DIR + ' 不存在'); process.exit(1); }
  files.push(...fs.readdirSync(RAW_DIR).filter((f) => f.endsWith('.txt')).map((f) => path.join(RAW_DIR, f)));
}

const map = JSON.parse(fs.readFileSync(MAP, 'utf8'));
const queue = JSON.parse(fs.readFileSync(QUEUE, 'utf8'));
const byTitle = new Map();
[...queue.pending, ...queue.skipped].forEach((it) => byTitle.set(norm(it.page), it.officialId));
// 已取证过的 id 不在 pending 里 —— 「多槽页补录」时必须能重新对上标题，
// 所以再用 names.auto 反推一次页面标题（规则与 build-skill-name-queue.mjs 完全一致）。
const NAMES_AUTO = path.join(ROOT, 'data', 'official', 'maps', 'names.auto.json');
if (fs.existsSync(NAMES_AUTO)) {
  for (const n of JSON.parse(fs.readFileSync(NAMES_AUTO, 'utf8')).names || []) {
    if (!n.sinner || !n.title) continue;
    const page = (String(n.sinner) + String(n.title)).replace(/\s+/g, '').replace(/(LCE)(E\.G\.O)/g, '$1 $2');
    if (!byTitle.has(norm(page))) byTitle.set(norm(page), n.officialId);
  }
}

const stats = { parsed: 0, applied: 0, dup: 0, missing: [], unmatched: [], badShape: [] };

for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    const t = line.trim();
    if (!t || t.startsWith('#') || t.startsWith('```')) return;
    const segs = t.split('|');
    if (segs.length < 5) { stats.badShape.push(path.basename(f) + ':' + (idx + 1) + ' 段数=' + segs.length); return; }
    const title = segs[0].trim();
    const kv = {};
    for (let i = 1; i < segs.length; i++) {
      const m = /^([^=]+)=([\s\S]*)$/.exec(segs[i]);
      if (m) kv[m[1].trim()] = m[2].trim();
    }
    let names;
    let types;
    let slotNumbers;
    let skillIds;
    let positional = false;   // 无槽号证据 → 按页面位置对齐（HTML 通道）
    if (Object.keys(kv).length) {
      // 带字段名格式（防串行首选）。按 `*-名称` 动态收集，**不假定槽数、不假定前缀**：
      // 实测三类页都有：① 标准 1..4；② 多槽 1,2,3,5,4（10114/10211/10213）；
      // ③ 带「强化」段（10216 的 `强化1技能-名称=联合`、`强化4技能攻击-名称=正午的解体`）。
      const nameKeys = Object.keys(kv).filter((k) => /-名称$/.test(k));
      if (nameKeys.length) {
        names = nameKeys.map((k) => kv[k]);
        types = nameKeys.map((k) => kv[k.replace(/-名称$/, '-类型')]);
        // ★ 最硬的 join 键：模板里的 `*-图标` 就是官方 skillId（实测 10213 的「7技能」图标=1021306，
        //   即 Wiki 序号 ≠ 槽号；10216 的强化段更是靠图标 id 才能对上）。
        skillIds = nameKeys.map((k) => {
          const v = kv[k.replace(/-名称$/, '-图标')];
          const n = Number(String(v || '').replace(/[^0-9]/g, ''));
          return Number.isFinite(n) && n > 0 ? n : null;
        });
        slotNumbers = nameKeys.map((k) => {
          const m = /^(\d+)技能-名称$/.exec(k);
          return m ? Number(m[1]) : null;
        });
        // 守备 / 反击技能在 Wiki 模板里写的是共享字段 `|类型=守备`：只回填**第一段**缺类型的；
        // 仍缺的（如 7 号守护技能）记做 '-'＝**Wiki 未标注**，导入时跳过该槽类型校验（名字照取，不猜）。
        const lack = types.map((v, i) => (v ? null : i)).filter((i) => i !== null);
        if (lack.length && kv['类型']) { types[lack[0]] = kv['类型']; lack.shift(); }
        lack.forEach((i) => { types[i] = '-'; });
        if (slotNumbers.some((n) => n === null)) slotNumbers = names.map((_, i) => i + 1);
      }
    } else {
      // 提炼格式（HTML 页面通道，2026-10-22 支持 N 槽）：
      //   title|名1/类型1|名2/类型2|…         ← 页面顺序；槽号由 build-units 按**位置**对齐
      //   title|1:名1/类型1|5:名5/类型5|…     ← 页面带编号时用显式槽号
      // 名称里可能含 /，所以从最后一个 / 切；类型必须是已知值，否则整段判为名称。
      const KNOWN = new Set(['斩击', '突刺', '打击', '守备', '攻击', '闪避', '反击', '防御']);
      const explicit = [];
      const pairs = segs.slice(1).map((s0) => {
        let s = s0.trim();
        let slot = null;
        const m = /^(\d+)\s*[:：]\s*([\s\S]+)$/.exec(s);
        if (m) { slot = Number(m[1]); s = m[2].trim(); }
        const i = s.lastIndexOf('/');
        explicit.push(slot);
        if (i > 0 && KNOWN.has(s.slice(i + 1).trim())) return [s.slice(0, i).trim(), s.slice(i + 1).trim()];
        return [s.trim(), null];
      });
      names = pairs.map((p) => p[0]);
      types = pairs.map((p) => p[1]);
      // 全部带编号才认槽号；否则记 order='page'（页面顺序 === 本地 skills[] 顺序，见 §3.16 ⑩）
      slotNumbers = explicit.every((x) => Number.isFinite(x)) ? explicit : names.map((_, i) => i + 1);
      skillIds = names.map(() => null);
      if (!explicit.every((x) => Number.isFinite(x))) positional = true;
    }
    if (!names) { stats.badShape.push(title + ' 无可识别技能段'); return; }
    const missingKeys = [...names, ...types].filter((v) => !v || v === 'MISSING');
    if (missingKeys.length) { stats.missing.push(title + '（缺 ' + missingKeys.length + '）'); return; }
    if (names.length !== slotNumbers.length || names.length !== types.length) {
      stats.badShape.push(title + ' 数量 ' + names.length + '/' + types.length + '/' + slotNumbers.length);
      return;
    }
    const id = byTitle.get(norm(title));
    if (!id) { stats.unmatched.push(title); return; }
    stats.parsed++;
    const key = String(id);
    if (map.byPersonality[key]) { stats.dup++; return; }
    const rec = { page: title, names, types };
    // slotNumbers / skillIds 与 names 一一对应；只在不是 1..n 时才写，保持旧记录体积不变
    if (positional) rec.order = 'page';
    else if (slotNumbers.some((n, i) => n !== i + 1)) rec.slotNumbers = slotNumbers;
    if (!positional && skillIds && skillIds.every((x) => Number.isFinite(x))) rec.skillIds = skillIds;
    map.byPersonality[key] = rec;
    stats.applied++;
  });
}

map.fetchedAt = new Date().toISOString().slice(0, 10);
map.stats = {
  personalities: Object.keys(map.byPersonality).length,
  skills: Object.values(map.byPersonality).reduce((n, r) => n + r.names.length, 0),
};
fs.writeFileSync(MAP, JSON.stringify(map, null, 1) + '\n', 'utf8');

console.log('解析行 ' + stats.parsed + ' · 新增 ' + stats.applied + ' · 已存在 ' + stats.dup);
console.log('总计 ' + map.stats.personalities + ' 人格 / ' + map.stats.skills + ' 条技能名');
if (stats.missing.length) { console.log('\n字段缺失（未入库，需单独核对）:'); stats.missing.forEach((s) => console.log('  - ' + s)); }
if (stats.unmatched.length) { console.log('\n标题对不上队列（未入库）:'); stats.unmatched.forEach((s) => console.log('  - ' + s)); }
if (stats.badShape.length) { console.log('\n行格式异常:'); stats.badShape.forEach((s) => console.log('  - ' + s)); }
