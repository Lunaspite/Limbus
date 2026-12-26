/**
 * verify-official-scriptmap.mjs — P9b 门禁
 *
 * 校验「官方技能脚本名 → 引擎效果」这条映射链的**每一环**都有据可查：
 *   ① 台账可重算：build-script-map.mjs --check 与已产出一致
 *   ② buff-keywords：223 个 keyword 全部有出处（Wiki 行 or 明确"无对应"），52 个落到引擎状态 id
 *   ③ 别名表每条都有 evidence，且 id 在 STATUS_TYPES 里真实存在（写错必须能被抓到）
 *   ④ **数值维度归属**三处 Wiki 原文锚点（1061604 / 1061601 / 1061603）—— stack=强度, turn=层数
 *   ⑤ 文法白名单：12 个 approved，event 必须是 TRIGGERS 里真实注册的触发器
 *   ⑥ pending 每条都有 reason（不许静默丢弃）
 *   ⑦ 逐出现判定：同名脚本多关键字/多目标时按条过滤，不是整名一刀切
 *   ⑧ 生成物对账：units 里每条效果的 potency/count 与官方 buffData.stack/turn 完全一致
 *
 * 运行：node .dsh-battle-test/verify-official-scriptmap.mjs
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

const smap = J('data/official/maps/script-map.json');
const kw = J('data/official/maps/buff-keywords.json');
const skills = J('data/official/index/skills.merged.json').skills;
const unresolved = J('data/official/unresolved.json');

/* ── 引擎侧真值：STATUS_TYPES / TRIGGERS（从 constants.js 解析，避免抄第二份） ── */
const constSrc = fs.readFileSync(path.join(ROOT, 'js/constants.js'), 'utf8');
const statusIds = (() => {
  const start = constSrc.indexOf('let STATUS_TYPES = {');
  const body = constSrc.slice(start, constSrc.indexOf('\n};', start));
  const re = /^\s*["']?([a-zA-Z0-9_]+)["']?:\s*\{\s*name:/gm;
  const out = new Set();
  let m;
  while ((m = re.exec(body))) out.add(m[1]);
  return out;
})();
const triggerKeys = (() => {
  const start = constSrc.indexOf('const TRIGGERS = {');
  const body = constSrc.slice(start, constSrc.indexOf('\n};', start));
  const re = /^\s*["']([a-zA-Z0-9_]+)["']\s*:/gm;
  const out = new Set();
  let m;
  while ((m = re.exec(body))) out.add(m[1]);
  return out;
})();

console.log('=== ① 台账可重算 ===');
{
  let ok = true;
  let out = '';
  try {
    out = execFileSync(process.execPath, ['tools/official/build-script-map.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
  } catch (e) {
    ok = false;
    out = String(e.stdout || e.message);
  }
  check('build-script-map --check 通过（产出与重算一致）', ok, out.trim().split('\n').pop());
  check('台账声明了来源与数值取证', !!smap.numericEvidence && smap.numericEvidence.anchors.length === 3,
    String(smap.numericEvidence && smap.numericEvidence.anchors.length));
  check('脚本总数 1366', smap.counts.scripts === 1366, String(smap.counts.scripts));
}

console.log('\n=== ② buff-keywords 映射 ===');
{
  check('keyword 总数 223', kw.count === 223, String(kw.count));
  check('已落引擎状态 52 个', kw.resolved === 52, String(kw.resolved));
  check('未落 171 个（不是静默丢弃，是有明确出处说明）', kw.unresolved === 171, String(kw.unresolved));
  const badEvidence = kw.keywords.filter((k) => !k.evidence || !k.evidence.trim());
  check('每个 keyword 都有 evidence', badEvidence.length === 0, badEvidence.map((x) => x.keyword).join(','));
  const badId = kw.keywords.filter((k) => k.statusId && !statusIds.has(k.statusId));
  check('落地的 statusId 全部在 STATUS_TYPES 里', badId.length === 0, badId.map((x) => x.keyword + '→' + x.statusId).join(','));
  const aliasBad = kw.keywords.filter((k) => k.matchedBy === 'alias' && !k.evidence.includes('Wiki'));
  check('别名条目全部引用 Wiki 行作为证据', aliasBad.length === 0, aliasBad.map((x) => x.keyword).join(','));
  // 核心七兄弟必须落地（流血/破裂/烧伤/呼吸/震颤/沉沦/充能）
  const core = ['Laceration', 'Burst', 'Combustion', 'Breath', 'Vibration', 'Sinking', 'Charge'];
  const missing = core.filter((c) => !(kw.keywords.find((k) => k.keyword === c) || {}).statusId);
  check('七大核心关键字全部落地', missing.length === 0, missing.join(','));
}

console.log('\n=== ③ 数值维度归属（stack=强度 / turn=层数） ===');
{
  const coinScripts = (id) => {
    const sk = skills[id];
    return {
      skill: (sk.abilityScriptList || []).map((s) => ({ n: s.scriptName, b: s.buffData || {} })),
      coins: sk.coinList.map((c) => (c.abilityScriptList || []).map((s) => ({ n: s.scriptName, b: s.buffData || {} }))),
    };
  };
  // 锚点 A：1061604 战斗开始 +3层Breath → stack 0 / turn 3
  const a = coinScripts('1061604').skill.find((s) => s.n === 'GiveBuffOnBattleStart' && s.b.buffKeyword === 'Breath');
  check('锚点A 1061604 身轻如云：+3层Breath 落在 turn', !!a && a.b.stack === 0 && a.b.turn === 3,
    a ? `stack=${a.b.stack} turn=${a.b.turn}` : 'missing');
  // 锚点 B：1061601 使用 +3层Breath（turn=3）+ 硬币1 +1级Combustion（stack=1）
  const b1 = coinScripts('1061601');
  const bUse = b1.skill.find((s) => s.n === 'GiveBuffOnUse' && s.b.buffKeyword === 'Breath');
  const bCoin = b1.coins[0].find((s) => s.b.buffKeyword === 'Combustion');
  check('锚点B 1061601 使用：+3层Breath = turn 3', !!bUse && bUse.b.stack === 0 && bUse.b.turn === 3,
    bUse ? `stack=${bUse.b.stack} turn=${bUse.b.turn}` : 'missing');
  check('锚点B 1061601 硬币1：+1级Combustion = stack 1', !!bCoin && bCoin.b.stack === 1 && bCoin.b.turn === 0,
    bCoin ? `stack=${bCoin.b.stack} turn=${bCoin.b.turn}` : 'missing');
  // 锚点 C：1061603 拼点胜利 +5级Breath（stack=5）+ 硬币3 1层Combustion（turn=1）
  const c1 = coinScripts('1061603');
  const cWin = c1.skill.find((s) => s.n === 'GiveBuffOnWinDuelEastHonglu');
  const cCoin3 = c1.coins[2].find((s) => s.n === 'GiveBuffOnSucceedAttack' && s.b.buffKeyword === 'Combustion');
  check('锚点C 1061603 拼点胜利：+5级Breath = stack 5', !!cWin && cWin.b.stack === 5 && cWin.b.turn === 0,
    cWin ? `stack=${cWin.b.stack} turn=${cWin.b.turn}` : 'missing');
  check('锚点C 1061603 硬币3：1层Combustion = turn 1', !!cCoin3 && cCoin3.b.stack === 0 && cCoin3.b.turn === 1,
    cCoin3 ? `stack=${cCoin3.b.stack} turn=${cCoin3.b.turn}` : 'missing');
  check('台账的 numericEvidence 与上述锚点一致（potency=stack / count=turn）',
    smap.numericEvidence.potency === 'buffData.stack' && smap.numericEvidence.count === 'buffData.turn');
}

console.log('\n=== ④ 文法白名单 ===');
{
  const approved = smap.scripts.filter((s) => s.status === 'approved');
  check('approved 12 个', approved.length === 12, String(approved.length));
  const badEv = approved.filter((s) => !triggerKeys.has(s.event));
  check('approved 的 event 全部是 TRIGGERS 里注册的触发器', badEv.length === 0,
    badEv.map((x) => x.scriptName + '→' + x.event).join(','));
  const noEv = approved.filter((s) => !s.evidence || !s.evidence.length);
  check('approved 每条都带 evidence 数组', noEv.length === 0, noEv.map((x) => x.scriptName).join(','));
  const names = approved.map((s) => s.scriptName);
  check('三个大头都在白名单里（SucceedAttack / Use / SucceedAttackHead）',
    ['GiveBuffOnSucceedAttack', 'GiveBuffOnUse', 'GiveBuffOnSucceedAttackHead'].every((n) => names.includes(n)));
  const unknown = approved.filter((s) => {
    const m = s.scriptName.match(/^GiveBuffOn(.+)$/);
    return !m || m[1] !== s.when;
  });
  check('approved 都是「GiveBuffOn + 整词」结构（无附加条件）', unknown.length === 0, unknown.map((x) => x.scriptName).join(','));
}

console.log('\n=== ⑤ pending 都有理由 ===');
{
  const pending = smap.scripts.filter((s) => s.status === 'pending');
  check('pending 1354 个', pending.length === 1354, String(pending.length));
  const noReason = pending.filter((s) => !s.reason || !s.reason.trim());
  check('pending 每条都有 reason', noReason.length === 0, noReason.slice(0, 5).map((x) => x.scriptName).join(','));
  check('pending + approved = 全量 1366', pending.length + 12 === smap.counts.scripts);
  check('skipHistogram 记录了逐出现被跳过的原因', Object.keys(smap.skipHistogram || {}).length >= 4,
    Object.keys(smap.skipHistogram || {}).length + ' 类');
}

console.log('\n=== ⑥ 逐出现判定（不是整名一刀切） ===');
{
  const sa = smap.scripts.find((s) => s.scriptName === 'GiveBuffOnSucceedAttack');
  check('GiveBuffOnSucceedAttack 有多关键字（说明必须逐条判定）', sa.keywords.length > 10, String(sa.keywords.length));
  check('其可生成数 < 总引用（部分条目被逐条过滤）', sa.generatable > 0 && sa.generatable < sa.refs,
    `${sa.generatable}/${sa.refs}`);
  check('可生成 > 1000（主力脚本真的落地了）', sa.generatable > 1000, String(sa.generatable));
  check('台账覆盖率 76.6%（2045 条已过文法出现里 1567 可生成）',
    Math.abs(smap.counts.coverage - 0.766) < 0.005, String(smap.counts.coverage));
}

console.log('\n=== ⑦ 生成物对账（units ↔ 官方原始数据） ===');
{
  const src = fs.readFileSync(path.join(ROOT, 'js/units_official.js'), 'utf8');
  const m = src.match(/window\.OFFICIAL_UNIT_BASELINE = (\[[\s\S]*?\]);\n\}\)\(\);/);
  check('能从 units_official.js 解析出基线', !!m);
  const BASE = JSON.parse(m[1]);
  let total = 0;
  const bad = [];
  BASE.forEach((u) => u.skills.forEach((s) => {
    const idStr = String(s.officialSkillId);
    const raw = skills[idStr];
    if (!raw) return;
    const pairs = [];
    // 技能级效果 ↔ 技能级脚本（按出现顺序一一对应，生成时已按同序过滤）
    const rawSkillOk = (raw.abilityScriptList || []).map((x) => x).filter((x) => x && x.scriptName);
    pairs.push([s.effects || [], rawSkillOk]);
    (s.coins || []).forEach((c, i) => {
      const rawCoin = ((raw.coinList || [])[i] || {}).abilityScriptList || [];
      pairs.push([c.effects || [], rawCoin.filter((x) => x && x.scriptName)]);
    });
    pairs.forEach(([effs, scripts]) => {
      // scripts 里被生成的那些，其 (stack,turn) 必须与效果 (potency,count) 逐个相等
      const approvedNames = new Set(smap.scripts.filter((x) => x.status === 'approved').map((x) => x.scriptName));
      const okStatus = new Set(kw.keywords.filter((k) => k.statusId).map((k) => k.statusId));
      const kwToStatus = new Map(kw.keywords.filter((k) => k.statusId).map((k) => [k.keyword, k.statusId]));
      // ⚠ 这里的过滤条件必须与 build-units.mjs 的 effectOf 完全一致，否则下标会错位
      const usable = scripts.filter((x) => {
        const b = x.buffData || {};
        if (!approvedNames.has(x.scriptName)) return false;
        if (!b.buffKeyword || !kwToStatus.has(b.buffKeyword)) return false;
        if (!smap.grammar.target[b.target]) return false;
        if (b.activeRound || x.turnLimit) return false;
        if (!b.stack && !b.turn) return false;
        return okStatus.has(kwToStatus.get(b.buffKeyword));
      });
      if (effs.length !== usable.length) bad.push(s.officialSkillId + ': 效果数量与可生成脚本不符');
      total += effs.length;
      effs.forEach((e, i) => {
        const srcScript = usable[i];
        if (!srcScript) { bad.push(s.officialSkillId + ': 效果多于可生成脚本'); return; }
        if (e.params.potency_base !== (Number(srcScript.buffData.stack) || 0)) bad.push(s.officialSkillId + ': potency');
        if (e.params.count_base !== (Number(srcScript.buffData.turn) || 0)) bad.push(s.officialSkillId + ': count');
        const expectTrigger = smap.grammar.when[srcScript.scriptName.replace(/^GiveBuffOn/, '')];
        if (expectTrigger && e.trigger !== expectTrigger.event) bad.push(s.officialSkillId + ': trigger');
        const expectAction = smap.grammar.target[srcScript.buffData.target];
        if (expectAction && e.action !== expectAction.action) bad.push(s.officialSkillId + ': action');
      });
    });
  }));
  check('抽样对账全部一致（potency/count/trigger/action）', bad.length === 0, bad.slice(0, 4).join(' | '));
  check('生成效果非空', total > 0, String(total));
  const all = new Set();
  BASE.forEach((u) => u.skills.forEach((s) => {
    [...(s.effects || []), ...(s.coins || []).flatMap((c) => c.effects || [])].forEach((e) => all.add(e.params.status_id));
  }));
  check('只用到已落地的状态 id', [...all].every((id) => statusIds.has(id)), [...all].filter((id) => !statusIds.has(id)).join(','));
  check('台账与生成物对得上（unresolved.scripts.generated 与 META 一致）',
    unresolved.scripts.generated === Number((src.match(/"effectsGenerated":(\d+)/) || [])[1]),
    unresolved.scripts.generated + ' vs ' + (src.match(/"effectsGenerated":(\d+)/) || [])[1]);
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} PASSED ${pass === results.length ? ' ✅' : ' ❌'}`);
process.exit(pass === results.length ? 0 : 1);
