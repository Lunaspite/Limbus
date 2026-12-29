#!/usr/bin/env node
/**
 * build-units.mjs — 官方索引 → js/units_official.js（P3）
 *
 * 生成物：`window.OFFICIAL_UNIT_BASELINE = [ ... ]`
 *   · `_src: 'official'` —— P2 的存储分层 / WikiFixes 隔离都靠这个标记
 *   · officialId / officialKey / officialName{sinner,title,display}
 *   · 面板 100% 来自官方表（baseHp / hpGrowth / defenseVar / 速度 / 抗性）
 *   · 混乱阈值按 P0 取证口径换算（sectionList = 最大 HP 百分比；[0] = 无阈值）
 *   · 技能壳 100%（威力 / 硬币 / 容量 / 类型 / 修正值）
 *   · **effects 一律为空** —— 官方表没有本地化描述，脚本→效果映射尚无取证；
 *     按「无原文不猜」，全部脚本进 data/official/unresolved.json 的 scripts 台账（P9 消化）
 *
 * 分批：`--through=N`（1..4）按 characterId 累积输出；B4 = 全部 201。
 *   实际分布（官方表实测，计划里的 58/47/49/47 是估值）：
 *   B1 charId 1-3 = 50 · B2 4-6 = 50 · B3 7-9 = 52 · B4 10-12 = 49
 *
 * 用法：
 *   node tools/official/build-units.mjs --through=1|2|3|4
 *   node tools/official/build-units.mjs --verify      # 只校验现有文件与重算结果一致
 *   node tools/official/build-units.mjs --dry-run
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'data', 'official');
const TARGET = path.join(ROOT, 'js', 'units_official.js');
const args = process.argv.slice(2);
const getArg = (name, def) => {
  const hit = args.find((a) => a.startsWith('--' + name + '='));
  return hit ? hit.split('=')[1] : def;
};
const THROUGH = Math.max(1, Math.min(4, Number(getArg('through', '4')) || 4));
const DRY = args.includes('--dry-run');
const VERIFY = args.includes('--verify');

const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(OUT, rel), 'utf8'));

// ---------- 映射表（计划 §5，10616 已反证） ----------
// ⚠ 官方实际取值是 GUARD（不是 DEFEND）—— 漏映射会把 95 个守备技能静默变成普通攻击
const DEF_TYPE = { ATTACK: 'attack', GUARD: 'guard', DEFEND: 'guard', COUNTER: 'counter', EVADE: 'evade' };
const ATK_TYPE = { SLASH: 'slash', PENETRATE: 'pierce', HIT: 'blunt' };
const AFFINITY = {
  CRIMSON: 'wrath', SCARLET: 'lust', AMBER: 'sloth', SHAMROCK: 'gluttony',
  AZURE: 'gloom', INDIGO: 'pride', VIOLET: 'envy',
};
const BATCH_OF_CHAR = { 1: 1, 2: 1, 3: 1, 4: 2, 5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 4, 11: 4, 12: 4 };
const MAX_LEVEL = 60;

const idxSkills = readJson('index/skills.merged.json').skills;
const idxPers = readJson('index/personalities.normalized.json').items;
const namesAuto = readJson('maps/names.auto.json').names || [];
const namesManual = readJson('maps/names.manual.json').names || [];

/* ---------- P9b：脚本 → 效果（只认 script-map 里 approved 的文法） ---------- */
// 台账来源：tools/official/build-script-map.mjs（生成 data/official/maps/script-map.json）
// 口径：stack → potency，turn → count（有 Wiki 原文三处锚点，见 numericEvidence）
const scriptMap = readJson('maps/script-map.json');
const buffKeywords = readJson('maps/buff-keywords.json');
const kwStatus = new Map(buffKeywords.keywords.filter((k) => k.statusId).map((k) => [k.keyword, k.statusId]));
const approvedScripts = new Map(scriptMap.scripts.filter((s) => s.status === 'approved').map((s) => [s.scriptName, s]));
const TARGET_ACTION = scriptMap.grammar.target;   // { Self:{action:'gain_status'}, Target:{action:'apply_status'} }

/**
 * 一条脚本出现 → 一个引擎效果；不可表达时返回 null（并计数）。
 * 与 build-script-map.mjs 的 occurrenceBlocker 保持同一判据（verify-official-scriptmap 会核对两边计数一致）。
 */
const genStats = { ok: 0, skip: {} };
const generatedByName = new Map();   // scriptName → 已生成次数（台账用）
const genScriptsBySkill = new Map(); // skillId → 生成过效果的脚本名（剔除占位技能后重算生成量）
function effectOf(script) {
  if (!script || !script.scriptName) return null;
  const rule = approvedScripts.get(script.scriptName);
  if (!rule) return null;
  const b = script.buffData || {};
  const bump = (why) => { genStats.skip[why] = (genStats.skip[why] || 0) + 1; return null; };
  if (!b.buffKeyword) return bump('缺 buffKeyword');
  const statusId = kwStatus.get(b.buffKeyword);
  if (!statusId) return bump('keyword 未落引擎状态');
  const ta = TARGET_ACTION[b.target];
  if (!ta) return bump('target 无引擎表达');
  if (b.activeRound) return bump('activeRound>0');
  if (script.turnLimit) return bump('turnLimit');
  const potency = Number(b.stack) || 0;
  const count = Number(b.turn) || 0;
  if (!potency && !count) return bump('zero-payload');
  genStats.ok++;
  generatedByName.set(script.scriptName, (generatedByName.get(script.scriptName) || 0) + 1);
  return {
    trigger: rule.event,
    action: ta.action,
    params: {
      status_id: statusId,
      potency_base: potency, potency_mode: 'fixed',
      count_base: count, count_mode: 'fixed',
    },
    condition: { type: 'none' },
  };
}
const link = readJson('maps/link.json').links || [];

const nameById = new Map();
[...namesAuto, ...namesManual].forEach((n) => nameById.set(String(n.officialId), n));
const linkedIds = new Set(link.filter((l) => l.officialId !== null && l.officialId !== undefined).map((l) => String(l.officialId)));
// 缺立绘 / 缺战场小人的人格不进基线（2026-12-06 用户裁定）。
// 清单由 tools/official/audit-persona-assets.mjs 的台账生成，补图后移除 id 重跑即可恢复。
const excludedIds = new Set((readJson('maps/excluded-personas.json').ids || [])
  .map((x) => String(x && x.officialId !== undefined ? x.officialId : x)));

/* ---------- 技能中文名（2026-10-22） ----------
 * 官方 static_data 的 personality-skill 表**没有名字字段**（922 条只有 11 条带 textID，且值是别人的技能 id），
 * 名字唯一来源是灰机 Wiki 人格页的 {{技能链接}} 模板 → data/official/maps/skill-names.json。
 * 对齐规则：official skills[] = skillSlots 升序 + defenseSkillIdList，长度与 names 必须一致；
 * 逐条做类型交叉校验（斩击/突刺/打击 ↔ dmgType；守备 ↔ guard|evade；第 4 位若是攻击属性 ↔ counter）。
 * **任何一条对不上就整条丢弃**，保持占位名，宁可不命名也不猜。
 */
const skillNamePath = path.join(OUT, 'maps', 'skill-names.json');
const skillNames = (() => {
  if (!fs.existsSync(skillNamePath)) return {};
  try { return JSON.parse(fs.readFileSync(skillNamePath, 'utf8')).byPersonality || {}; }
  catch (e) { console.warn('  [warn] skill-names.json 解析失败: ' + e.message); return {}; }
})();
const DMG_OF_WIKI = { '斩击': 'slash', '突刺': 'pierce', '打击': 'blunt' };
const nameStats = { applied: 0, partial: [], skipped: [], mismatch: [] };
/* ---------- 占位技能剔除（2026-12-29 用户裁定） ----------
 * Wiki 没有名称记录的槽位（name 仍是「技能 #id」）不留在基线：占位名会以「技能 #1030605」
 * 的形式出现在选技能界面，属于无取证的假数据。剔除的 skillId 记入 META.droppedPlaceholders
 * 供 verify-official-units 对账；若某人格全部技能都是占位（10315），整条人格不导入，
 * 必须在 excluded-personas.json 登记（下方有空技能守卫强制）。 */
const PLACEHOLDER_NAME = /^技能 #\d+$/;

/* 对齐口径（2026-10-22 晚修正，替代"第 4 位即守备"的位置假设）：
 *   本地 skills[] = skillSlots 按 skillId 升序 + defenseSkillIdList；
 *   官方 skillId 的编码是 `<人格id>NN`，尾部两位 NN 就是**技能槽号**（也是 Wiki 模板的 `NN技能-名称` 序号）。
 *   Wiki 页里 5 技能（替换技能）排在 4 技能（守备）之前，页内顺序恰好等于「1,2,3,5,4」——
 *   而本地升序正好也是 1,2,3,5,4，所以**不要按位置对齐，按槽号对齐**。
 *   slotNumbers[i] = names[i] 对应的槽号；缺省 [1..n]。映射不到槽号 / 槽号重复 → 整条丢弃。
 */
const DEF_WIKI_TYPES = new Set(['守备', '闪避', '防御']);

function skillSlotNumber(sk) {
  const id = Number(sk.officialSkillId);
  if (!Number.isFinite(id)) return null;
  const n = id % 100;
  return n > 0 ? n : null;
}

function applySkillNames(unit, officialId) {
  const rec = skillNames[String(officialId)];
  if (!rec) return;
  const skills = unit.skills || [];
  const names = rec.names || [];
  const types = rec.types || [];
  // ★ 位置对齐（2026-10-22 新增）：HTML 通道只能拿到「页面顺序」，拿不到槽号。
  //   而 Wiki 页内顺序 === 本地 skills[] 顺序（skillSlots 升序 + defenseSkillIdList，见 §3.16 ⑩），
  //   所以缺 slotNumbers/skillIds 时按位置一一对应；类型校验仍然兜底，错位会被整条丢弃。
  let positional = !Array.isArray(rec.slotNumbers) && !Array.isArray(rec.skillIds);
  const nums = Array.isArray(rec.slotNumbers) && rec.slotNumbers.length
    ? rec.slotNumbers
    : names.map((_, i) => i + 1);
  // ★ 部分命名（2026-10-23 P9e-b11）：Wiki 页有时只记录 n−1 个技能
  //   （实测 10712 希斯克利夫黑云会若众：页面只有 1~4，官方表另有 1071205 第 5 槽）。
  //   缺原文的那个槽**保持「技能 #id」占位**，只命名有原文的槽 —— 不猜、不补位。
  //   仅在 skillIds（Wiki `N技能-图标`）齐全时允许：图标是唯一可靠的 join 键，
  //   缺槽时"位置对齐"必然错位。全量命名的计数口径（applied）不变。
  const earlyIds = Array.isArray(rec.skillIds) && rec.skillIds.length === names.length ? rec.skillIds : null;
  // 槽号兜底也允许 partial，但只在「Wiki 只记录了 1..n 这个前缀」时启用：
  // 10306 堂吉诃德中指幼妹的 `*-图标` 是模板名（非数字 id），页面只有 1~4，官方表有第 5 槽。
  // 前缀语义最保守（等于"Wiki 页写到第 4 个就停了"），不会像错位页那样把名字安错槽。
  const explicitNums = Array.isArray(rec.slotNumbers) && rec.slotNumbers.length === names.length;
  const prefixByNum = !earlyIds && !explicitNums && nums.every((n, i) => n === i + 1);
  const shortByWiki = (Boolean(earlyIds) || prefixByNum)
    && names.length > 0 && names.length < skills.length;
  // 前缀 partial 必须按「槽号」对齐，不能按位置：本地可能是 1,2,3,5,4（守备在末位），
  // 页面却是 1..4 的顺序，位置法会把守备名安到第 5 槽的攻击技能上。
  if (prefixByNum && shortByWiki) positional = false;
  if (!names.length || nums.length !== names.length || types.length !== names.length
      || (names.length !== skills.length && !shortByWiki)) {
    nameStats.skipped.push(officialId + '(数量 ' + names.length + '/' + nums.length + '/' + types.length
      + ' vs ' + skills.length + ')');
    return;
  }
  const idxByNum = new Map();
  nums.forEach((n, i) => { if (!idxByNum.has(String(n))) idxByNum.set(String(n), i); });
  // 对齐优先级：① skillIds（Wiki 模板 `N技能-图标`，最硬）→ ② 槽号（officialSkillId % 100）
  const ids = earlyIds;
  const pick = [];
  for (let si = 0; si < skills.length; si++) {
    const sk = skills[si];
    let j = -1;
    if (ids) j = ids.findIndex((x) => Number(x) === Number(sk.officialSkillId));
    if (j < 0 && !positional) {
      const num = skillSlotNumber(sk);
      if (num !== null && idxByNum.has(String(num))) j = idxByNum.get(String(num));
    }
    if (j < 0 && positional) j = si;
    if (j < 0 && shortByWiki) { pick.push(-1); continue; }   // Wiki 无该槽原文 → 占位
    if (j < 0) {
      nameStats.mismatch.push(officialId + ' 技能 ' + sk.officialSkillId + ' 在 Wiki 页找不到对应槽');
      return;
    }
    if (pick.includes(j)) { nameStats.mismatch.push(officialId + ' 槽 ' + sk.officialSkillId + ' 重复'); return; }
    pick.push(j);
  }
  for (let i = 0; i < skills.length; i++) {
    const sk = skills[i];
    if (pick[i] < 0) continue;                  // 未命名的槽不参与类型校验
    const t = types[pick[i]];
    if (t === '-') continue;   // Wiki 未标注类型（如 7 号守护技能）→ 不校验，但名字照取
    let ok;
    if (DEF_WIKI_TYPES.has(t)) ok = sk.type === 'guard' || sk.type === 'evade';
    // 反击：Wiki 有三种写法 —— ①类型栏直接写「反击」（2026-10-22 P9e-b9 实测 10615/11014/11111 等）；
    // ②写共享字段「攻击」（守备块未单列类型）；③以攻击属性标注（斩击/突刺/打击）。
    else if (sk.type === 'counter') ok = t === '攻击' || t === '反击' || Boolean(DMG_OF_WIKI[t]);
    else ok = DMG_OF_WIKI[t] === sk.dmgType;
    if (!ok) {
      nameStats.mismatch.push(officialId + '#' + skillSlotNumber(sk) + ' wiki=' + t
        + ' 实际=' + (sk.dmgType || sk.type));
      return;
    }
  }
  let named = 0;
  skills.forEach((sk, i) => {
    if (pick[i] < 0) return;                    // 保持「技能 #id」占位
    sk.name = names[pick[i]];
    sk.nameSource = 'wiki';
    named++;
  });
  if (!named) {
    nameStats.skipped.push(officialId + '(Wiki 名字一个都没对上本地槽)');
    return;
  }
  unit.skillNamesSource = 'wiki';
  if (named === skills.length) nameStats.applied++;
  else nameStats.partial.push(officialId + '(' + named + '/' + skills.length + ')');
}

/** 混乱阈值：P0 取证口径 —— sectionList 是最大 HP 的百分比 */
function staggerOf(pers) {
  const pcts = (pers.breakSectionPct || []).filter((x) => Number(x) > 0);
  if (!pcts.length) return '';
  const maxHp = Math.round((Number(pers.baseHp) || 0) + (Number(pers.hpGrowth) || 0) * MAX_LEVEL);
  return pcts.map((p) => Math.round(maxHp * Number(p) / 100)).sort((a, b) => b - a).join(', ');
}

const unresolvedScripts = new Map();   // scriptName → 引用次数（P9 台账）
const stats = { coinsOp: {}, coinListMissing: 0, skillMissing: 0, effectsSkipped: 0, affinityMissing: 0 };

function buildSkill(skillId) {
  const raw = idxSkills[String(skillId)];
  if (!raw) { stats.skillMissing++; return null; }
  const type = DEF_TYPE[raw.defType] || 'attack';
  const atk = ATK_TYPE[raw.atkType];
  const aff = AFFINITY[raw.attributeType];
  const coinList = Array.isArray(raw.coinList) ? raw.coinList : [];
  if (!coinList.length) stats.coinListMissing++;
  // 脚本 → 效果（P9b）：技能级脚本落 sk.effects，硬币级落各硬币 effects
  const scripts = [];
  (raw.abilityScriptList || []).forEach((s) => { if (s && s.scriptName) scripts.push(s.scriptName); });
  coinList.forEach((c) => (c.abilityScriptList || []).forEach((s) => { if (s && s.scriptName) scripts.push(s.scriptName); }));
  scripts.forEach((n) => unresolvedScripts.set(n, (unresolvedScripts.get(n) || 0) + 1));
  stats.effectsSkipped += scripts.length;
  const genNames = [];
  const genEffect = (s) => { const e = effectOf(s); if (e && s && s.scriptName) genNames.push(s.scriptName); return e; };
  const skillEffects = [];
  (raw.abilityScriptList || []).forEach((s) => { const e = genEffect(s); if (e) skillEffects.push(e); });

  const sk = {
    name: '技能 #' + skillId,
    officialSkillId: skillId,
    skillTier: raw.skillTier === undefined ? null : raw.skillTier,
    type: type,
    basePower: Number(raw.defaultValue) || 0,
    coinPower: coinList.length ? (Number(coinList[0].scale) || 0) : 0,
    coinCount: coinList.length,
    attackWeight: Number(raw.targetNum) || 1,
    effects: skillEffects,
    coins: coinList.map((c) => {
      const op = String(c.operatorType || 'ADD');
      stats.coinsOp[op] = (stats.coinsOp[op] || 0) + 1;
      const coinEffects = [];
      (c.abilityScriptList || []).forEach((s) => { const e = genEffect(s); if (e) coinEffects.push(e); });
      return {
        coinType: /MINUS|SUB/.test(op) || Number(c.scale) < 0 ? 'minus' : 'plus',
        coinPower: Number(c.scale) || 0,
        effects: coinEffects,
      };
    }),
    passives: [],
  };
  if (atk) sk.dmgType = atk;
  if (aff) sk.affinity = aff; else stats.affinityMissing++;
  // 修正值归属：攻击/反击 → 攻击等级修正；守备/闪避 → 防御等级修正（HANDOFF §6）
  const corr = Number(raw.skillLevelCorrection) || 0;
  if (corr) {
    if (type === 'guard' || type === 'evade') sk.defenseOffset = corr;
    else sk.offenseOffset = corr;
  }
  genScriptsBySkill.set(String(skillId), genNames);
  return sk;
}

/* ---------- P9c-b：手写被动效果 → 单位 passives ---------- */
// 只有 passive-effects.json 里 approved / partial 的条目才会有非空 effects；
// deferred 一律 effects:[]（verify-official-passives ⑧ 盯着"别偷偷预填"）。
const PE_REL = 'data/official/maps/passive-effects.json';
const passiveByPersonality = new Map();
let passiveAttached = 0;
if (fs.existsSync(PE_REL)) {
  const pe = JSON.parse(fs.readFileSync(PE_REL, 'utf8'));
  for (const e of pe.entries || []) {
    if (!Array.isArray(e.effects) || !e.effects.length) continue;
    const support = (e.kinds || []).includes('supporter') && !(e.kinds || []).includes('battle');
    const entry = {
      name: e.name || ('被动 #' + e.passiveId),
      passiveId: e.passiveId,
      support: support,
      effects: e.effects,
    };
    for (const pid of e.personalityIds || []) {
      if (!passiveByPersonality.has(pid)) passiveByPersonality.set(pid, []);
      passiveByPersonality.get(pid).push(entry);
      passiveAttached++;
    }
  }
}
const passivesOf = (officialId) => (passiveByPersonality.get(officialId) || []).map((p) => JSON.parse(JSON.stringify(p)));

function buildUnit(pers) {
  const nm = nameById.get(String(pers.officialId)) || {};
  const display = nm.displayName || ('官方人格 #' + pers.officialId);
  const skills = [];
  // ⚠ 不要用 attributeList[].number 排序：官方表里它是**倒序**的（10101: skillId ...01 → number 3）。
  //   按 skillId 升序即「一技能→二技能→三技能」，与项目预设顺序（1061601→1061602→1061603→守备）一致。
  (pers.skillSlots || []).slice().sort((a, b) => (a.skillId || 0) - (b.skillId || 0)).forEach((slot) => {
    const s = buildSkill(slot.skillId);
    if (s) skills.push(s);
  });
  (pers.defenseSkillIdList || []).forEach((id) => {
    const s = buildSkill(id);
    if (s) skills.push(s);
  });
  const unit = {
    officialId: pers.officialId,
    officialKey: (pers.characterId === null ? 'x' : pers.characterId) + '-' + pers.officialId,
    officialName: { sinner: nm.sinner || null, title: nm.title || null, display: display },
    officialBatch: BATCH_OF_CHAR[pers.characterId] || 1,
    _src: 'official',
    name: display,
    type: 'HUMAN',
    level: MAX_LEVEL,
    baseHp: Number(pers.baseHp) || 0,
    hpGrowth: Number(pers.hpGrowth) || 0,
    offenseOffset: 0,
    defenseVar: Number(pers.defenseVar) || 0,
    speedMinBase: pers.speedMinBase === null ? 3 : pers.speedMinBase,
    speedMaxBase: pers.speedMaxBase === null ? 7 : pers.speedMaxBase,
    staggerThresholds: staggerOf(pers),
    resistances: pers.resistances || { slash: 1, pierce: 1, blunt: 1 },
    skills: skills,
    passives: passivesOf(pers.officialId),
  };
  // 官方原始恐慌类型数值（9999/9994 语义未取证 → 不写 panicType，只留痕迹供 P9 对照）
  if (pers.panicTypeRaw !== null) unit.officialPanicTypeRaw = pers.panicTypeRaw;
  // 技能中文名（有 Wiki 取证才写，否则保持「技能 #id」占位）
  applySkillNames(unit, pers.officialId);
  // 占位技能剔除：命名后仍是「技能 #id」的槽位直接移出基线（见文件头 PLACEHOLDER_NAME 说明）
  unit.skills = (unit.skills || []).filter((sk) => !PLACEHOLDER_NAME.test(sk.name || ''));
  if (nm._unresolved) unit.officialNameUnresolved = true;
  return unit;
}

/* ---------- 非可玩人格标记（数据事实判定，不猜、不删） ----------
 * 400025–400036 = 序章剧情里的「小孩形态」12 罪人。三条判据同时成立才标记：
 *   ① officialId 落在 400000+ 段（正式人格是 1xxxx）
 *   ② rank === 1
 *   ③ associationList 含 X1P1C1_* 前缀（X1P1C1 = 序章脚本号）
 * 原始表 `personality.json` 另有 appearance=*_KidAppearance 与 season=0 两条旁证
 * （normalized index 不携带这两列，故生成器只用上面三条，效果等价、零误伤）。
 * 标记 ≠ 删除：它们仍是官方基线的一部分（规模仍 196），只是编辑器默认不列，
 * 避免"一屏全是官方人格 #4000xx"的观感问题。不写 id 白名单，防同类新形态漏判。
 */
const isStoryKid = (p) => Number(p.officialId) >= 400000
  && Number(p.rank) === 1
  && (p.associationList || []).some((a) => /^X1P1C1_/.test(String(a)));
const storyKidIds = idxPers.filter(isStoryKid).map((p) => p.officialId);

// ---------- 组装 ----------
const all = idxPers
  .filter((p) => !linkedIds.has(String(p.officialId)))     // 5 个预设已锚定，不重复导入
  .filter((p) => !excludedIds.has(String(p.officialId)))   // 缺立绘/缺战场小人：不进基线
  .map(buildUnit)
  .map((u) => {
    if (storyKidIds.includes(u.officialId)) {
      u._nonPlayable = true;
      u._nonPlayableReason = '序章剧情形态（KidAppearance / season 0 / rank 1 / Wiki 无该 id）';
    }
    return u;
  })
  .sort((a, b) => a.officialId - b.officialId);

const batchCount = { 1: 0, 2: 0, 3: 0, 4: 0 };
all.forEach((u) => { batchCount[u.officialBatch] = (batchCount[u.officialBatch] || 0) + 1; });
// 空技能守卫：剔除占位技能后某人格一个技能都不剩 → 不能进基线（游戏无法选技能），
// 必须在 excluded-personas.json 显式登记原因后再重跑，不允许静默输出空壳人格。
const emptySkillUnits = all.filter((u) => !Array.isArray(u.skills) || !u.skills.length);
if (emptySkillUnits.length) {
  console.error('  ❌ 以下人格剔除占位技能后没有任何技能，请先登记到 data/official/maps/excluded-personas.json：'
    + emptySkillUnits.map((u) => u.officialId + '(' + u.name + ')').join(', '));
  process.exit(1);
}
const units = all.filter((u) => u.officialBatch <= THROUGH);
const includedKidIds = storyKidIds.filter((id) => !excludedIds.has(String(id)));

// 剔除占位技能的台账（按实际输出 units 统计，供 verify-official-units 对账）
const droppedPlaceholders = { count: 0, skillIds: [], byPersonality: {} };
{
  const persById = new Map(idxPers.map((p) => [String(p.officialId), p]));
  for (const u of units) {
    const p = persById.get(String(u.officialId));
    if (!p) continue;
    const kept = new Set((u.skills || []).map((s) => String(s.officialSkillId)));
    const srcIds = [...(p.skillSlots || []).map((s) => s.skillId), ...(p.defenseSkillIdList || [])];
    const dropped = srcIds.filter((id) => idxSkills[String(id)] && !kept.has(String(id)));
    if (!dropped.length) continue;
    dropped.forEach((id) => droppedPlaceholders.skillIds.push(id));
    droppedPlaceholders.byPersonality[u.officialId] = dropped;
  }
  droppedPlaceholders.count = droppedPlaceholders.skillIds.length;
}

// 生成量只统计最终留在基线里的技能：占位技能被剔除后，它们的效果不再计入 META / 台账
{
  const keptSkillIds = new Set();
  units.forEach((u) => (u.skills || []).forEach((s) => keptSkillIds.add(String(s.officialSkillId))));
  let ok = 0;
  generatedByName.clear();
  for (const [sid, names] of genScriptsBySkill) {
    if (!keptSkillIds.has(String(sid))) continue;
    ok += names.length;
    names.forEach((n) => generatedByName.set(n, (generatedByName.get(n) || 0) + 1));
  }
  genStats.ok = ok;
}

console.log('=== build-units ===');
console.log('  跳过（link 已锚定）: ' + (idxPers.length - all.length - excludedIds.size));
console.log('  跳过（缺立绘/缺战场小人）: ' + excludedIds.size);
console.log('  分批实际: B1=' + batchCount[1] + ' B2=' + batchCount[2] + ' B3=' + batchCount[3] + ' B4=' + batchCount[4] + ' 合计 ' + all.length);
console.log('  非可玩（剧情形态，默认不在列表显示）: ' + storyKidIds.length + ' → ' + storyKidIds.join(','));
console.log('  技能中文名（Wiki 取证）: ' + nameStats.applied + ' 个人格已命名'
  + (nameStats.partial.length ? ' / 部分命名 ' + nameStats.partial.length + ': ' + nameStats.partial.slice(0, 4).join(',') : '')
  + (nameStats.skipped.length ? ' / 数量不符跳过 ' + nameStats.skipped.length + ': ' + nameStats.skipped.slice(0, 3).join(',') : '')
  + (nameStats.mismatch.length ? ' / 类型不符丢弃 ' + nameStats.mismatch.length + ': ' + (process.argv.includes('--verbose-mismatch') ? nameStats.mismatch : nameStats.mismatch.slice(0, 3)).join(',') : ''));
console.log('  本次输出 --through=' + THROUGH + ' → ' + units.length + ' 个');
console.log('  占位技能剔除: ' + droppedPlaceholders.count + ' 个 / ' + Object.keys(droppedPlaceholders.byPersonality).length + ' 个人格'
  + (droppedPlaceholders.count ? ' → ' + droppedPlaceholders.skillIds.join(',') : ''));
console.log('  硬币 operatorType: ' + JSON.stringify(stats.coinsOp));
console.log('  无 coinList 的技能: ' + stats.coinListMissing + ' / 技能表缺失: ' + stats.skillMissing);
console.log('  脚本引用总数: ' + stats.effectsSkipped + ' 次 / 脚本名 ' + unresolvedScripts.size + ' 个');
console.log('  P9c-b 已挂被动: ' + passiveAttached + ' 处 / ' + passiveByPersonality.size + ' 个人格');
console.log('  P9b 已生成效果: ' + genStats.ok + ' 条（approved 文法 ' + approvedScripts.size + ' 个）');
const skipTop = Object.entries(genStats.skip).sort((a, b) => b[1] - a[1]).slice(0, 6);
if (skipTop.length) console.log('  未生成原因 Top: ' + skipTop.map(([k, v]) => k + '×' + v).join(' | '));

const header = [
  '/* AUTO-GENERATED by tools/official/build-units.mjs — 请勿手改。',
  ' * 源: F:\\各个版本的limbussim\\①主程序-免解压版（推荐）\\_internal\\assets\\static_data（只读）',
  ' * 口径: 面板/技能壳 100% 自动；effects 只由 script-map.json 里 status=approved 的文法生成',
  ' * 分批: --through=' + THROUGH + '，本文件含 ' + units.length + ' 个人格。',
  ' */',
  '(function () {',
  "  'use strict';",
  '  window.OFFICIAL_UNIT_META = ' + JSON.stringify({
    schema: 1,
    generatedBy: 'tools/official/build-units.mjs',
    through: THROUGH,
    count: units.length,
    batchCount: batchCount,
    maxLevel: MAX_LEVEL,
    staggerRule: 'Math.round(maxHp * pct/100)，maxHp = round(baseHp + hpGrowth*60)',
    effectsPolicy: 'approved-only — 仅 GiveBuffOn* 白名单文法（12 个）+ buffKeyword 已落引擎状态（52 个）；stack→potency / turn→count',
    effectsGenerated: genStats.ok,
    effectsSkipped: stats.effectsSkipped - genStats.ok,
    scriptMap: 'data/official/maps/script-map.json',
    nonPlayable: {
      count: includedKidIds.length,
      ids: includedKidIds,
      judge: 'officialId>=400000 && rank===1 && associationList 含 X1P1C1_*（原始表旁证：appearance=*_KidAppearance / season 0）',
      note: '序章剧情小孩形态，非可玩人格；Wiki Data:Personalities 无该 id。本批 12 个全部因缺立绘 + 缺小人被排除，故实际输出为 0。',
    },
    excluded: {
      count: excludedIds.size,
      source: 'data/official/maps/excluded-personas.json',
      rule: '缺立绘/缺战场小人 → 不进基线（补图后移除 id 重跑即可恢复）；全部技能无 Wiki 名称的占位人格（10315）→ 整条不导入',
      note: '2026-12-06 用户裁定（资产）；2026-12-29 追加占位人格 10315。证据见 data/official/persona-asset-audit.json 与 skill-names.json。',
    },
    skillNames: {
      applied: nameStats.applied,
      partial: nameStats.partial.length,
      source: 'data/official/maps/skill-names.json（灰机 Wiki 人格页 {{技能链接}} 模板）',
      rule: '对齐优先级 ① skillIds（Wiki 模板 `N技能-图标`=官方 skillId）→ ② 槽号（officialSkillId % 100）→ ③ 位置（HTML 通道无槽号时，页面顺序 === 本地 skills[] 顺序）；长度必须等于技能数，唯一例外是「Wiki 页记录数少于本地槽数且带 skillIds」→ 只命名对得上的槽、其余保持占位（partial）；逐条类型校验（斩击/突刺/打击↔dmgType，守备↔guard|evade，反击按 Wiki 标注的攻击属性）；任一条不符则整条丢弃',
      skipped: nameStats.skipped.length,
      mismatch: nameStats.mismatch.length,
    },
    droppedPlaceholders: {
      count: droppedPlaceholders.count,
      skillIds: droppedPlaceholders.skillIds,
      byPersonality: droppedPlaceholders.byPersonality,
      rule: 'Wiki 无名称记录的槽位（命名后仍为「技能 #id」）不再进入基线，占位名不展示给玩家；全部技能都是占位的人格整条不导入（见 excluded-personas.json）',
    },
  }) + ';',
  '  window.OFFICIAL_UNIT_BASELINE = [',
  units.map((u) => JSON.stringify(u)).join(',\n'),
  '  ];',
  '})();',
  '',
].join('\n');

if (DRY) {
  console.log('  [dry-run] units_official.js 将约 ' + (Buffer.byteLength(header) / 1024).toFixed(1) + ' KB');
} else if (VERIFY) {
  const cur = fs.existsSync(TARGET) ? fs.readFileSync(TARGET, 'utf8') : '';
  console.log(cur === header ? '  ✅ 现有文件与重算结果一致' : '  ❌ 不一致（需重新生成）');
  process.exit(cur === header ? 0 : 1);
} else {
  fs.writeFileSync(TARGET, header, 'utf8');
  console.log('  写入 js/units_official.js（' + (fs.statSync(TARGET).size / 1024).toFixed(1) + ' KB）');
}

// ---------- unresolved 台账（只增不删，保留 P9 需要的信息） ----------
if (!DRY && !VERIFY) {
  const up = path.join(OUT, 'unresolved.json');
  const obj = fs.existsSync(up) ? JSON.parse(fs.readFileSync(up, 'utf8')) : {};
  obj.scripts = {
    note: 'P9b 后：只有 script-map.json 里 status=approved 的文法会生成效果（GiveBuffOn* 白名单 + 关键字符已落引擎状态）。'
      + '本台账保留**全部**脚本名与「已生成/总引用」，未落地部分按频次排，供 P9c/后续消化。',
    updatedFor: 'P9b (--through=' + THROUGH + ')',
    count: unresolvedScripts.size,
    generated: genStats.ok,
    byFrequency: [...unresolvedScripts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([scriptName, refs]) => ({ scriptName, refs, generated: generatedByName.get(scriptName) || 0 })),
  };
  fs.writeFileSync(up, JSON.stringify(obj, null, 1), 'utf8');
  console.log('  更新 data/official/unresolved.json（scripts ' + unresolvedScripts.size + ' 条）');
}
console.log('=== done ===');
