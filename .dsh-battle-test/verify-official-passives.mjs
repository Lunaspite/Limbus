/**
 * verify-official-passives.mjs — P9c-a 门禁
 *
 * 官方被动**没有效果体**（personality-passive 只有 id+解锁等级；passive.txt 只有觉醒门槛+资源条件），
 * 所以本批只交付**台账**，断言的重点是「台账完整、可复算、且没有偷偷预填效果」：
 *   ① 规模：202 人格 / 920 引用（战斗 689 + 支援 231）/ 665 个唯一被动
 *   ② 可重算：build-passive-index.mjs --check 通过
 *   ③ 每个被动都带**可用的取数 URL**（§4.2 的 expandtemplates + 精确 `id::`）
 *   ④ 没有一条预填 effects / evidence（status 必须全是 needs-wiki）
 *   ⑤ 觉醒门槛只有 CheckAwakenLevel{2,3,4} 三种，且全部以 CheckAwakenLevel 开头
 *   ⑥ 资源条件的类型全部是七种罪孽之一
 *   ⑦ 人格 id 全部存在于 personalities.normalized（台账不凭空造人）
 *   ⑧ 单位库里挂的被动 = 台账 approved/partial **逐字一致**（不多不少；deferred 零泄漏；
 *      每条 action/condition 都必须在引擎 switch 里）
 *   ⑨ 重复 id 已如实记录（3 个）
 *
 * 运行：node .dsh-battle-test/verify-official-passives.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

const idx = J('data/official/maps/passive-index.json');
const pers = J('data/official/index/personalities.normalized.json').items;
const pTable = J('data/official/tables/passive.json').records;

console.log('=== ① 规模 ===');
{
  check('人格 202 条', idx.counts.personalities === 202, String(idx.counts.personalities));
  check('引用 920（战斗 689 + 支援 231）',
    idx.counts.refs === 920 && idx.counts.battleRefs === 689 && idx.counts.supporterRefs === 231,
    `${idx.counts.refs}/${idx.counts.battleRefs}/${idx.counts.supporterRefs}`);
  check('唯一被动 665 个', idx.counts.uniquePassives === 665, String(idx.counts.uniquePassives));
  check('byPersonality 与 counts 自洽',
    idx.byPersonality.reduce((s, p) => s + p.battle.length + p.supporter.length, 0) === idx.counts.refs);
  check('passives 引用数之和 = 920', idx.passives.reduce((s, p) => s + p.refs, 0) === 920);
}

console.log('\n=== ② 可重算 ===');
{
  let ok = true;
  let out = '';
  try {
    out = execFileSync(process.execPath, ['tools/official/build-passive-index.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
  } catch (e) {
    ok = false;
    out = String(e.stdout || e.message);
  }
  check('build-passive-index --check 通过', ok, out.trim().split('\n').pop());
}

console.log('\n=== ③ 每条都有可用取数 URL ===');
{
  const bad = idx.passives.filter((p) => typeof p.wikiQuery !== 'string'
    || !p.wikiQuery.includes('action=expandtemplates')
    || !p.wikiQuery.includes(encodeURIComponent(`id::${p.passiveId}`).replace(/%3A/gi, '%3A')));
  // encodeURIComponent 把 : 也编码成 %3A，用包含关系判断
  check('665 条全部带 expandtemplates + 精确 id:: 的 URL', bad.length === 0, bad.slice(0, 3).map((p) => p.passiveId).join(','));
  const sample = idx.passives[0];
  check('URL 指向 Data:Personalitypassives.json',
    decodeURIComponent(sample.wikiQuery).includes('Data:Personalitypassives.json'), sample.passiveId);
  check('URL 用的是 ask 模板（不是 prop=text）', decodeURIComponent(sample.wikiQuery).includes('{{ask|query='));
}

console.log('\n=== ④ 没有预填效果（无原文不猜） ===');
{
  const filled = idx.passives.filter((p) => p.status !== 'needs-wiki' || p.effects !== null || p.evidence !== null);
  check('全部 665 条 status=needs-wiki 且 effects/evidence 为空', filled.length === 0,
    filled.slice(0, 5).map((p) => p.passiveId).join(','));
}

console.log('\n=== ⑤ 觉醒门槛 ===');
{
  const gates = new Set(idx.passives.flatMap((p) => p.requireIdList));
  check('只有 CheckAwakenLevel2/3/4 三种', gates.size === 3
    && [...gates].every((g) => /^CheckAwakenLevel[234]$/.test(g)), [...gates].join(','));
  check('没有空字符串门槛', [...gates].every((g) => g && g.trim().length > 0));
  check('带门槛的被动 499 个', idx.counts.withAwakenGate === 499, String(idx.counts.withAwakenGate));
}

console.log('\n=== ⑥ 资源条件类型 ===');
{
  const SIN = new Set(['CRIMSON', 'SCARLET', 'AMBER', 'SHAMROCK', 'AZURE', 'INDIGO', 'VIOLET']);
  const bad = idx.passives.flatMap((p) => p.attributeStockCondition).filter((c) => !SIN.has(c.type));
  check('全部是七罪孽之一', bad.length === 0, bad.slice(0, 5).map((c) => c.type).join(','));
  const badVal = idx.passives.flatMap((p) => p.attributeStockCondition).filter((c) => !(Number(c.value) > 0));
  check('条件数值都是正数', badVal.length === 0, String(badVal.length));
  check('有资源条件的 351 个', idx.counts.withStockCondition === 351, String(idx.counts.withStockCondition));
}

console.log('\n=== ⑦ 人格 id 不凭空造 ===');
{
  const real = new Set(pers.map((p) => p.officialId));
  const bad = idx.byPersonality.filter((p) => !real.has(p.personalityId));
  // 官方数据本身有 1 个孤儿：400005 在 personality-passive 里，但 personality 表里没有这个人格。
  // 这是**事实**，不是本台账的错 —— 如实记进 orphanPersonalities，并只允许这一个例外。
  check('除 1 个官方孤儿（400005）外，人格 id 全部在 normalized 里',
    bad.length === 1 && bad[0].personalityId === 400005,
    bad.map((p) => p.personalityId).join(','));
  check('孤儿已显式记录在 orphanPersonalities', JSON.stringify(idx.counts.orphanPersonalities) === JSON.stringify([400005]),
    JSON.stringify(idx.counts.orphanPersonalities));
  check('人格条目无重复', new Set(idx.byPersonality.map((p) => p.personalityId)).size === idx.byPersonality.length);
}

console.log('\n=== ⑧ 单位库被动 = 台账 approved/partial（不多不少） ===');
{
  const src = fs.readFileSync(path.join(ROOT, 'js/units_official.js'), 'utf8');
  const m = src.match(/window\.OFFICIAL_UNIT_BASELINE = (\[[\s\S]*?\]);\n\}\)\(\);/);
  check('能解析基线', !!m);
  const BASE = JSON.parse(m[1]);

  const pe = J('data/official/maps/passive-effects.json');
  // 引擎动作白名单（从源码 switch 提取，避免手抄漂移）
  const core = fs.readFileSync(path.join(ROOT, 'js/core_logic.js'), 'utf8');
  const caseSet = (anchor) => {
    const i = core.indexOf(anchor);
    const st = core.indexOf('{', i);
    let d = 0; let end = st;
    for (let k = st; k < core.length; k++) {
      const c = core[k];
      if (c === '{') d++;
      else if (c === '}') { d--; if (!d) { end = k; break; } }
    }
    return new Set([...core.slice(st, end).matchAll(/case '([a-z_0-9]+)':/g)].map((x) => x[1]));
  };
  const ACTIONS = caseSet('switch (evt.action)');
  const CONDS = caseSet('switch (condObj.type)');

  const excluded = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/official/maps/excluded-personas.json'))).ids.map(x => Number(x.officialId)));
  const allowed = new Map();   // `${officialId}|${passiveId}` → effects
  let badStatus = 0; let badEvidence = 0; let badAction = 0; let badCond = 0; let noEffectsField = 0;
  for (const e of pe.entries) {
    if (!Array.isArray(e.effects)) { noEffectsField++; continue; }
    if (!e.effects.length) continue;
    if (!['approved', 'partial'].includes(e.status)) badStatus++;
    if (!e.evidence || !e.evidence.desc || !e.evidence.rule) badEvidence++;
    for (const ef of e.effects) {
      if (!ACTIONS.has(ef.action)) badAction++;
      const ct = ef.condition && ef.condition.type;
      if (ct && ct !== 'none' && ct !== 'any' && ct !== 'all' && !CONDS.has(ct)) badCond++;
    }
    for (const pid of e.personalityIds || []) if (!excluded.has(Number(pid))) allowed.set(pid + '|' + e.passiveId, e.effects);
  }

  const actual = new Map();
  for (const u of BASE) {
    for (const p of u.passives || []) actual.set(u.officialId + '|' + p.passiveId, p.effects);
    for (const sk of u.skills || []) for (const p of sk.passives || []) actual.set(u.officialId + '|sk|' + p.passiveId, p.effects);
  }

  check('有 effects 的条目状态只可能是 approved/partial', badStatus === 0, String(badStatus));
  check('有 effects 的条目都带 evidence.desc + evidence.rule', badEvidence === 0, String(badEvidence));
  check('每条效果的 action 都在引擎 switch 里', badAction === 0, `actions=${ACTIONS.size} bad=${badAction}`);
  check('每条效果的条件类型都在引擎 switch 里', badCond === 0, `conds=${CONDS.size} bad=${badCond}`);
  check('每个台账条目都有 effects 字段（不允许 undefined）', noEffectsField === 0, String(noEffectsField));

  let mismatch = 0; let missing = 0;
  for (const [k, v] of actual) {
    const a = allowed.get(k);
    if (!a || JSON.stringify(a) !== JSON.stringify(v)) mismatch++;
  }
  for (const k of allowed.keys()) if (!actual.has(k)) missing++;
  check('单位库被动与台账逐字一致（无改写、无缺漏）', mismatch === 0 && missing === 0, `mismatch=${mismatch} missing=${missing}`);

  // 反例：deferred 的 passiveId 一个都不许出现在单位库（防"偷偷预填"）
  const deferredIds = new Set(pe.entries.filter((e) => e.status === 'deferred').map((e) => e.passiveId));
  const leaked = [...actual.keys()].filter((k) => deferredIds.has(Number(k.split('|').pop())));
  check('deferred 的被动没有泄漏进单位库', leaked.length === 0, leaked.slice(0, 3).join(',') || '0');

  // 计数自洽：台账声称挂了 N 处，单位库就必须是 N 处
  check('挂载处数与台账一致', actual.size === allowed.size, `${actual.size}/${allowed.size}（已取证 ${pe.counts.approved + pe.counts.partial} 条）`);
}

console.log('\n=== ⑨ 重复 id 如实记录 ===');
{
  const seen = new Set();
  const dup = new Set();
  for (const r of pTable) { if (seen.has(r.id)) dup.add(r.id); else seen.add(r.id); }
  check('passive.txt 里重复 id 3 个', dup.size === 3, [...dup].join(','));
  check('台账里记录了 duplicatedPassiveIds=3', idx.counts.duplicatedPassiveIds === 3, String(idx.counts.duplicatedPassiveIds));
  check('每个被动都有来源文件（不丢表）', idx.counts.missingInPassiveTable === 0, String(idx.counts.missingInPassiveTable));
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} PASSED ${pass === results.length ? ' ✅' : ' ❌'}`);
process.exit(pass === results.length ? 0 : 1);
