// ============================================================================
// vocab-gap-scan.mjs —— #21 词表缺口盘点（单向: Wiki库表desc → 引擎词表）
//
// 原则: 只用已落盘的 wiki-cache/Data-Buff.tabx.full.json (1424行) 与
//       wiki-cache/*.md 原文, 禁止模型记忆代偿; 缺口只登记不实现。
//
// 输出:
//   [T] desc 中的"触发短语"频次 — 标记 已覆盖(trigger key) / 未覆盖(缺口)
//   [E] desc 中的"效果动词"频次 — 标记 已覆盖(effect key) / 未覆盖(缺口)
// ============================================================================
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const REG = vm.runInNewContext(read('js/constants.js') + '\n;({TRIGGERS, EFFECTS})',
  { window: {}, console, Math, JSON, Object, Array });
const TRIGGERS = REG.TRIGGERS, EFFECTS = REG.EFFECTS;

// ---- 库表 desc 载入 (tabx: {schema:{fields}, data:[{name,desc,annotation,...}]}) ----
const tabx = JSON.parse(read('wiki-cache/Data-Buff.tabx.full.json'));
const rows = tabx.data || [];
const docs = [];
rows.forEach((r) => {
  const name = r?.name ?? r?.[0];
  const desc = r?.desc ?? r?.[7];
  const anno = r?.annotation ?? r?.[8] ?? '';
  if (desc && typeof desc === 'string') docs.push({ name, desc, anno });
});
console.log(`库表行数: ${rows.length} · 有效desc: ${docs.length}`);

// ---- 触发短语模式表: 正则 → 语义标签（手工枚举, 全部来自原文常见句式） ----
// 对照方式: 每个模式列出它对应引擎哪个 trigger key (或 null=引擎没有对应词)
const TRIG_PATTERNS = [
  [/回合开始时/, 'turn_start'],
  [/回合结束时/, 'turn_end'],
  [/战斗开始时/, 'combat_start'],
  [/使用.{0,6}技能时|使用时/, 'on_use'],
  [/命中时/, 'on_hit'],
  [/攻击命中时/, 'on_hit'],
  [/正面命中/, 'on_heads_hit'],
  [/反面命中/, 'on_tails_hit'],
  [/暴击时|暴击命中/, 'on_crit_hit'],
  [/抛掷硬币时|掷出硬币时|掷硬币时/, 'on_coin_toss'],
  [/拼点胜利时/, 'on_clash_win'],
  [/拼点失败时/, 'on_clash_lose'],
  [/拼点结束时/, 'on_clash_end'],
  [/拼点.{0,4}(?:胜|赢)/, 'on_clash_win'],
  [/击杀.{0,8}时|消灭.{0,8}时/, 'on_kill'],
  [/友方.{0,4}阵亡|我方.{0,4}阵亡|友军阵亡/, 'on_ally_death'],
  [/受到攻击时|被攻击时|受到.{0,6}攻击时/, 'on_hit_taken'],
  [/受到伤害时/, 'on_hit_taken'],
  [/闪避成功/, 'on_evade_success'],
  [/失去护盾/, 'on_shield_loss'],
  [/陷入混乱|进入混乱/, 'on_stagger'],
  [/混乱恢复|从混乱恢复/, 'on_stagger_recover'],
  [/理智.{0,6}(?:降低|减少|下降)/, 'on_sp_decrease'],
  [/士气低落/, 'on_sp_low'],
  [/陷入恐慌/, 'on_panic'],
  [/受到状态伤害|因.{0,6}状态.{0,6}受到伤害/, 'on_status_damage_taken'],
  [/被消耗时|被.{0,4}消耗时/, 'on_consume'],
  [/获得.{0,8}状态时|施加.{0,8}时/, 'on_status_gain'],
  [/部署时|上阵时|登场时|参战时/, null],   // ①
  [/死亡时|阵亡时/, null],                   // ② 自身死亡
  [/单方面攻击/, 'on_one_sided'],
  [/最后一枚硬币|最后一枚/, 'on_last_coin'],
  [/攻击后|攻击结束时/, 'after_attack'],
  [/防御时|受到攻击前/, null],               // ③ 防御/受击前
  [/将被击杀|体力.{0,6}(?:归零|变为0)|免死/, 'prevent_death'],
  [/每回合|每个回合开始/, null],             // ④ 每回合常发 (≈turn_start 已覆盖?)
  [/对.{0,6}目标.{0,4}攻击时|攻击容量/, null], // ⑤
  [/对手拼点/, null],                         // ⑥
  [/战斗中|在场时|持续生效/, 'aura'],
  [/技能取消/, 'on_skill_cancel'],
  [/硬币摧毁|硬币被摧毁/, null],             // ⑦ 硬币被摧毁时
  [/拼点开始时/, null],                       // ⑧ 拼点开始时
  [/移动时|换位时|调换/, null],               // ⑨
  [/每次.{0,6}投掷|每投/, null],              // ⑩
];

// ---- 效果动词模式表: 正则 → effect key (或 null=缺口) ----
const EFF_PATTERNS = [
  [/施加.{0,10}层|赋予.{0,10}层|附加.{0,10}层/, 'apply_status'],
  [/获得.{0,10}层|自身获得/, 'gain_status'],
  [/消耗.{0,10}层|消耗所有/, 'consume_status'],
  [/移除|解除.{0,6}状态/, 'remove_status'],
  [/回复体力|恢复体力/, 'heal_hp'],
  [/回复理智|恢复理智/, 'heal_sp'],
  [/失去.{0,6}理智|理智减少/, 'lose_sp'],
  [/获得护盾|护盾值/, 'gain_shield'],
  [/固定伤害/, 'fixed_damage'],
  [/罪孽伤害|属性伤害/, 'sin_damage'],
  [/追加伤害|额外伤害/, 'extra_damage'],
  [/混乱阈值.{0,4}前移|阈值前移/, 'raise_stagger_threshold'],
  [/震颤引爆|引爆/, 'burst_tremor'],
  [/威力.{0,4}(?:提升|增加|提高|\+)/, 'mod_coin_power'],
  [/伤害量.{0,4}(?:提升|增加|\+)/, 'mod_coin_dmg'],
  [/攻击等级|攻击力等级/, 'mod_offense_level'],
  [/防御等级/, 'mod_defense_level'],
  [/转化为|变更为|转换成/, 'convert_status'],
  [/重投|重新投掷/, 'trigger_reuse_coin'],
  [/不可摧毁/, 'set_coin_indestructible'],
  [/免死|锁血|不会死亡/, 'prevent_death'],
  [/攻击容量/, 'mod_attack_weight'],
  [/重复.{0,4}触发|额外触发/, 'repeat_effect'],
  [/反击|使用.{0,8}进行反击/, 'use_skill_as_counter'],
  [/全部硬币/, 'make_all_coins_indestructible'],
  [/截除硬币|截断硬币/, null],               // E-01
  [/下回合.{0,10}获得|下个回合.{0,10}获得/, 'apply_status_next_turn'],
  [/使.{0,8}目标的?.{0,6}硬币.{0,6}变动值.{0,4}固定为0/, null], // E-02 (paralyze 特化?)
  [/合并|层.{0,4}转移.{0,4}给/, null],        // E-03 层数转移
  [/继承|复制.{0,6}层数/, null],              // E-04
  [/按.{0,8}比例.{0,6}(?:造成|受到)/, null],  // E-05
  [(/-\d+%|降低\d+%/), null],                 // E-06 百分比修正(应已走 mod_*)
  [(/\d+倍|×\d+/), null],                     // E-07 倍率
  [(/[+＋]\d+点?固定伤害/), null],            // E-08
];

// ---- 扫描 ----
const trigHits = new Map(), effHits = new Map();
const bump = (map, label, covered, ex) => {
  const k = label + '|' + (covered ?? 'GAP');
  const rec = map.get(k) || { label, covered, n: 0, ex: [] };
  rec.n++; if (rec.ex.length < 3) rec.ex.push(ex);
  map.set(k, rec);
};
docs.forEach(({ name, desc }) => {
  TRIG_PATTERNS.forEach(([re, key]) => {
    const m = desc.match(re);
    if (m) bump(trigHits, m[0], key, `${name}: ${desc.slice(Math.max(0, m.index - 6), m.index + 22)}`);
  });
  EFF_PATTERNS.forEach(([re, key]) => {
    const m = desc.match(re);
    if (m) bump(effHits, m[0], key, `${name}: ${desc.slice(Math.max(0, m.index - 6), m.index + 22)}`);
  });
});

// ---- 词表覆盖率小结 ----
console.log('\n===== [T] 触发短语 → 引擎 trigger =====');
const coveredT = new Set(), gapsT = [];
[...trigHits.values()].sort((a, b) => b.n - a.n).forEach((r) => {
  const tag = r.covered ? `✓ ${r.covered}` : '✗ 缺口';
  if (r.covered) coveredT.add(r.covered); else gapsT.push(r);
  console.log(`${tag.padEnd(20)} n=${String(r.n).padStart(4)}  "${r.label}"  e.g. ${r.ex[0].slice(0, 56)}`);
});
console.log('\n===== [E] 效果动词 → 引擎 effect =====');
const coveredE = new Set(), gapsE = [];
[...effHits.values()].sort((a, b) => b.n - a.n).forEach((r) => {
  const tag = r.covered ? `✓ ${r.covered}` : '✗ 缺口';
  if (r.covered) coveredE.add(r.covered); else gapsE.push(r);
  console.log(`${tag.padEnd(24)} n=${String(r.n).padStart(4)}  "${r.label}"  e.g. ${r.ex[0].slice(0, 56)}`);
});
console.log(`\n缺口触发短语类: ${gapsT.length} · 缺口效果动词类: ${gapsE.length}`);
console.log(`词表被引用: trigger ${coveredT.size}/${Object.keys(TRIGGERS).length} · effect ${coveredE.size}/${Object.keys(EFFECTS).length}`);
