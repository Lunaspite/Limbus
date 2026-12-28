/**
 * js/constants.js - Ver 91.0 (Fix: HP Percent Option)
 * 修复了下拉框选项缺失的问题
 */

const TRIGGERS = {
    "passive": "常驻",
    "turn_start": "回合开始时",
    "turn_end": "回合结束时",
    "combat_start": "战斗开始时",
    // ★★★ 监工补(09-14·全库审计发现): 这两个触发器引擎会 fire(triggerEvents('onExpire'/'on_consume')),
    //   数据里也在用(咒杀【迅捷】/【破】 的 onExpire、魔女岛魔女「怪力魔法」的 on_consume), 但 TRIGGERS 表里没有
    //   → 编辑器下拉列不出现有值, 打开即被静默改成第一项。补上后既可选也可见。★★★
    "onExpire": "效果归零/结束时",
    "on_consume": "被消耗时",
    "on_use": "使用技能时",
    "on_use_before": "使用前",
    "on_coin_toss": "抛掷硬币时",
    "on_hit": "命中时",
    "on_reuse_hit": "重复使用时命中",
    "on_status_gain": "获得状态时",
    "on_sp_decrease": "理智值降低时",
    "on_shield_loss": "失去护盾时",
    "on_heads_hit": "正面命中时",
    "on_tails_hit": "反面命中时",
    "on_crit_hit": "暴击命中时",
    "on_before_hit": "命中前",
    "on_last_coin": "最后一枚硬币命中时",
    "on_one_sided": "单方面攻击时",
    "after_attack": "攻击后",
    "on_clash_win": "拼点胜利时",
    "on_clash_lose": "拼点失败时",
    // ★★★ Wiki 罗佳的[加护]/[绝望] 都写着「**拼点结束时**，使目标…/(对目标施加…)」
    //   —— 那是**不分胜负**的时点 (胜负两侧都要结算), on_clash_win/on_clash_lose 都覆盖不了。★★★
    "on_clash_end": "拼点结束时",
    // ★★★ #21 词表缺口盘点(2026-09-25, 库表 1424 行 desc 扫描)补齐的 3 个触发器 ★★★
    //   T-01 on_death:「自身阵亡时」库表 10+ 行 (泄愤对象/罪孽缠身/视线（良秀）/遗留的意志等)
    //     + 「带有本效果的单位阵亡时」载体语义 (葬花针/超亚光蓄能)。派发点=handleKill(死亡单位自身)。
    "on_death": "阵亡时",
    //   T-02 on_clash_start:「拼点开始时」库表 1 行 (瓦吉特之眼【先锋】「首次拼点目标所有硬币
    //     朝向正面的概率减半」)。派发点=resolveClash 开头 (整个拼点一次, 非每轮硬币)。
    "on_clash_start": "拼点开始时",
    //   T-03 on_defend_before_hit:「受到攻击前」库表 3 行 (野兽派-狼面/染血狼面/次元漂流)。
    //     引擎 on_before_hit 只在攻击方派发(battle_system applyDamage), 受击方需独立触发器。
    //     派发点=applyDamage 命中判定前, 对 defender 派发 (u=受击者, t=攻击者)。
    "on_defend_before_hit": "受到攻击前",
    "on_kill": "击杀敌方时",
    "on_ally_death": "友方阵亡时",
    "on_sp_low": "士气低落时",
    "on_panic": "陷入恐慌时",
    "on_evade_success": "闪避成功时",
    "on_hit_taken": "受到攻击时",
    "on_burst_tremor": "被震颤引爆时",
    "on_status_damage_taken": "受到状态伤害时",
    "on_stagger": "陷入混乱时",
    "on_stagger_recover": "混乱恢复时",
    "on_stagger_end": "混乱解除时",
    "prevent_death": "体力将归零时",
    "on_target_killed": "击杀目标时",
    // ★★★ 修复: battle_system.js fire 了 on_skill_cancel(弹药不足导致技能取消), 但注册表缺此项,
    //     导致编辑器下拉框选不到、作者无法给该时点挂效果。★★★
    "on_skill_cancel": "技能取消时",
    // ★★★ #34 理智值规则数据驱动化 (2026-09-29) ★★★
    //   on_sp_gain/on_sp_loss: adjustSP 在钳制/落账**前**派发, context 带 {amount, kind, _spDelta};
    //     配合 mod_sp_delta 动作可"拦截/修改"本次变动 (如「命中恢复理智无效」「理智减少-50%」)。
    //   on_ally_kill: 友方击杀敌方时, 对击杀者的**其他友方**各派发一次 (u=旁观友方, t=受害者)。
    //     Wiki《理智值》基础增加条件第三条「若友方单位击杀的敌方单位等级不低于自身等级，则增加5」。
    "on_sp_gain": "理智值恢复时",
    "on_sp_loss": "理智值减少时",
    "on_ally_kill": "友方击杀敌方时",
    "aura": "光环"
};

const SKILL_TYPES = { "attack": "攻击", "guard": "防御", "evade": "闪避", "counter": "反击", "ego": "E.G.O" };
const SKILL_SUBTYPES = { "standard": "普通", "enhanced": "强化", "awakening": "觉醒(E.G.O)", "corrosion": "侵蚀(E.G.O)" };
const DAMAGE_TYPES = { "slash": "斩击", "pierce": "突刺", "blunt": "打击" };
const SIN_TYPES = { "wrath": "愤怒", "lust": "色欲", "sloth": "怠惰", "gluttony": "暴食", "gloom": "忧郁", "pride": "傲慢", "envy": "嫉妒" };

const CONDITION_TARGETS = { "self": "自身", "target": "目标", "ally": "友方", "any_ally": "任意友方", "any_enemy": "任意敌方" };
const CONDITION_OPS = { ">=": "≥", "<=": "≤", ">": ">", "<": "<", "==": "=" };

// ★★★ 编辑器下拉框数据源 ★★★
//   约定: 除数字用数字输入框外, 一切选项都用 <select> 下拉, 不用自由文本输入。
//   (肌理上这些表同时也把"引擎支持哪些取值"显式化了, 加新值只需在这里登记。)
const DMG_TYPE_OPTIONS = { "slash": "斩击", "pierce": "突刺", "blunt": "打击" };
// 弹药类型: 与技能上的 ammoType 字段对应 (编辑器里还会合并单位库里出现过的其它值)
const AMMO_TYPE_OPTIONS = { "tiger_bullet": "虎标弹", "fierce_bullet": "猛虎标弹" };
// 是 / 否 (用于把布尔勾选框统一成下拉框)
const BOOL_OPTIONS = { "1": "是", "0": "否" };
// 「乘法值 A×B÷因子」的取值来源 (A/B 各自可选)
const MULTIPLY_SOURCE_OPTIONS = {
    "speed_diff": "速度差(自身−目标)",
    "status_count": "目标状态层数",
    "status_potency": "目标状态强度",
    "self_status_count": "自身状态层数",
    "self_status_potency": "自身状态强度"
};
// 理智变动来源: 与 adjustSP 的 opts.kind 判定一致 —— forced 会绕过"理智损失倍率"
// ★★★ "damage" = 理智伤害 ★★★
//   Wiki《受叛骑士之私语》(1091303) 的理智下限 -40 **只对四类来源生效**
//   (自身基础技能的失去理智 / 友方支援被动的失去理智 / [泪锋]的失去理智 / 友方阵亡),
//   并明确「※ 仅适用于理智伤害」的 -44 保命段是**只对理智伤害**生效 ——
//   所以"理智伤害"必须能与"失去理智值"区分开, 否则两种规则会互相打架。
//   引擎侧实际的理智伤害承担者: 见 battle_system 的 [沉沦] 结算 (sinking → adjustSP(kind:'damage'))。
const SP_KIND_OPTIONS = { "forced": "强制(无视理智损失倍率)", "skill": "技能", "passive": "被动", "status": "状态", "ally": "友方", "death": "友方阵亡", "damage": "理智伤害(不受理智下限保护)", "unknown": "未分类",
    // ★★★ #34 理智值条件组来源标注 (spRules 种子 + 战斗结算点标注) ★★★
    //   注意 spFloor(-40 下限)白名单是 ['skill','passive','status','ally','death'] ——
    //   clash_win/kill/hit 等**增加**来源与 clash_lose(罗佳拼点失败减少)不在白名单内, 属预期。
    "hit": "攻击命中", "clash_win": "拼点胜利", "clash_lose": "拼点失败", "kill": "击杀敌方", "ally_kill": "友方击杀敌方" };
// ★★★ #34 理智变动拦截方式 (mod_sp_delta 的 op) ★★★
//   与 core_logic 的 mod_sp_delta 分支一一对应: zero=归零 / percent=绝对值减少N% / abs_add=绝对值增减N。
//   (原先只写死在 skill-blocks.js 里 —— 登记到本表后两个编辑器共用同一份取值。)
const SP_OP_OPTIONS = { "zero": "归零(该次变动无效化)", "percent": "绝对值减少N%", "abs_add": "绝对值增减N(负值=减少)" };
// 单位标记: 与引擎里 unit.flags.X 的读取点一一对应
const UNIT_FLAG_OPTIONS = {
    "dmgTakenMult": "受到伤害倍率 (1=正常, 0.5=减半)",
    "spLossMult": "理智损失倍率",
    "spFloor": "理智下限 (如 -40)",
    "spHoldAt": "理智保命锚点 (如 -44, 仅对理智伤害生效)",
    "staggerShiftMult": "混乱阈值偏移倍率",
    "ammoNoCancel": "弹药不足时攻击不取消 (仅作废该硬币的烧伤)",
    "staggeredThisBattle": "本场战斗曾陷入混乱",
    "resOverride": "抗性覆盖 (对象, 通常改用状态字段)"
};
// === 状态分类模板 (四轴) ===
// 一个状态的行为由四个正交轴决定, category 仅作向后兼容的镜像字段:
//   dims   : 有无强度/层数 + 各自上限
//   decay  : 回合结束如何衰减 (count_per_turn / clear_turn_end / none)
//   settle : 谁在结算 (periodic=自身周期伤害 / on_hit=受击或翻硬币时 / on_consume=被技能消耗时 / flag_only=只作标记)
//   consume: 消耗语义 (onCrit=暴击时-1层 / onUse=使用时-1层)
const STATUS_TEMPLATES = {
    "effect": {
        label: "持续效果 (烧伤/流血类)",
        category: "status",
        dims: { potency: { on: true, max: 99 }, count: { on: true, max: 99 } },
        decay: { mode: "count_per_turn", timing: "turn_end", amount: 1 },
        settle: { trigger: "on_hit" },
        primary: "count"
    },
    "resource": {
        label: "储备资源 (充能/呼吸法/子弹)",
        category: "resource",
        dims: { potency: { on: true, max: 99 }, count: { on: true, max: 99 } },
        decay: { mode: "none", timing: "turn_end", amount: 0 },
        settle: { trigger: "on_consume" },
        primary: "count"
    },
    "marker": {
        label: "标记条件 (钉子/点穴类)",
        category: "resource",
        dims: { potency: { on: false, max: 0 }, count: { on: true, max: 99 } },
        decay: { mode: "none", timing: "turn_end", amount: 0 },
        settle: { trigger: "flag_only" },
        primary: "count"
    },
    "temporary": {
        label: "临时修正 (保护/迅捷类)",
        category: "temporary",
        dims: { potency: { on: true, max: 99 }, count: { on: false, max: 0 } },
        decay: { mode: "clear_turn_end", timing: "turn_end", amount: 1 },
        settle: { trigger: "flag_only" },
        primary: "potency"
    }
};

// 状态定义 — 严格按类别分组
let STATUS_TYPES = {
    // ============ 增益 (temporary, 仅potency) ============
    "attack_up": { name: "攻击等级提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "defense_up": { name: "防御等级提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "power_up": { name: "威力提升(强壮)", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "clash_power_up": { name: "拼点威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "coin_power_up": { name: "硬币威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "base_power_up": { name: "基础威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "dmg_up": { name: "伤害强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "crit_dmg_up": { name: "暴击伤害强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    // ★★★ Wiki《E.G.O资源获取量提升》(pageid 2241) 正面/可解除:
    //   「本回合内使用技能时获得的E.G.O资源数量+{0}」({0}=效果层数)
    //   名称按 Wiki 逐字对齐 (原名"罪孽碎片获取提升"与 Wiki 不符)。
    //   接线点: core_logic.js generateSinResource()
    "sin_gain_up": { name: "E.G.O资源获取量提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "haste": { name: "迅捷", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    // ★ 2026-10-12 复核(任务#4): 过热(我方) 此前 addStatus('overheat') 挂的是**幽灵状态**
    //   (id 未注册 → 状态栏「未知状态」+ 全部机制静默失效)。Wiki《过热（我方）》原文:
    //   「- 自身获得[猛虎标弹]时，解除本效果
    //    - 使自身的最小与最大速度值+2
    //    - 基础攻击技能的拼点威力-(总计消耗的[虎标弹]与[猛虎标弹]数之和/2)(最多-10)，并获得以下效果(所有效果均会触发)：
    //      · 累计消耗弹药数：{0}
    //      · 消耗的弹药数不低于8:回合开始时，自身每失去体力上限10%的体力，使自身获得1层[守护](最多5层)
    //      · 消耗的弹药数不低于14:拼点失败时，使自身基础攻击技能中的不可摧毁的硬币造成的伤害+(75+自身已损失体力比例)%(最多+150%)
    //      · 消耗的弹药数不低于20:使自身对剩余体力比例高于自身的目标造成的伤害+(体力比例差)%(最多+50%，不包括E.G.O技能)」
    //   已接线: 速度+2(calculateStats) / 拼点威力衰减(resolveClash) / 获得猛虎弹时解除(换弹段)。
    //   三档消耗量效果(≥8守护/≥14不可摧毁伤害/≥20体力差伤害)登记待实现 —— 依赖体力损失快照与
    //   "不可摧毁硬币伤害"挂点, 本轮未做, 原文已归档 wiki-cache/53414-meursault-wikitext.md。
    "overheat": { name: "过热", category: 'resource', maxPotency: 99, maxCount: 1
,dims: { potency: {on:false, max:0}, count: {on:true, max:1} },
settle: { trigger:'flag_only' },
primary:'count',
    },
    "protection": { name: "守护", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "endurance": { name: "忍耐(守备威力提升)", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "heal_boost": { name: "体力恢复提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "hp_max_up": { name: "体力上限提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "plus_coin_boost": { name: "加算硬币强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "minus_coin_boost": { name: "减算硬币强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "min_speed_up": { name: "速度下限提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "max_speed_up": { name: "速度上限提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "aggro_up": { name: "攻击欲望提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    // 伤害类型强化
    "slash_dmg_up": { name: "斩击伤害强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pierce_dmg_up": { name: "突刺伤害强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "blunt_dmg_up": { name: "打击伤害强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    // 罪孽伤害强化
    "wrath_dmg_up": { name: "暴怒伤害强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "lust_dmg_up": { name: "色欲伤害强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "sloth_dmg_up": { name: "怠惰伤害强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gluttony_dmg_up": { name: "暴食伤害强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gloom_dmg_up": { name: "忧郁伤害强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pride_dmg_up": { name: "傲慢伤害强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "envy_dmg_up": { name: "嫉妒伤害强化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    // 罪孽威力提升
    "wrath_power_up": { name: "暴怒威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "lust_power_up": { name: "色欲威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "sloth_power_up": { name: "怠惰威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gluttony_power_up": { name: "暴食威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gloom_power_up": { name: "忧郁威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pride_power_up": { name: "傲慢威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "envy_power_up": { name: "嫉妒威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    // 攻击类型威力提升
    "slash_power_up": { name: "斩击威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pierce_power_up": { name: "突刺威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "blunt_power_up": { name: "打击威力提升", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    // 罪孽守护
    "wrath_protection": { name: "暴怒守护", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "lust_protection": { name: "色欲守护", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "sloth_protection": { name: "怠惰守护", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gluttony_protection": { name: "暴食守护", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gloom_protection": { name: "忧郁守护", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pride_protection": { name: "傲慢守护", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "envy_protection": { name: "嫉妒守护", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "slash_protection": { name: "斩击守护", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pierce_protection": { name: "突刺守护", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "blunt_protection": { name: "打击守护", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "rupture_protection": { name: "破裂守护", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },

    // ============ 减益 (temporary, 仅potency) ============
    "offense_down": { name: "攻击等级降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "defense_down": { name: "防御等级降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "power_down": { name: "威力降低(虚弱)", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "clash_power_down": { name: "拼点威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "coin_power_down": { name: "硬币威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "base_power_down": { name: "基础威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "dmg_down": { name: "伤害弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "fragile": { name: "易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "bind": { name: "束缚", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "breach": { name: "破绽(守备威力降低)", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "heal_nerf": { name: "体力恢复降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "plus_coin_drop": { name: "加算硬币弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "minus_coin_drop": { name: "减算硬币弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    // ★★★ Wiki《理智值恢复效率减少》(通用减益) 名称逐字对齐 (原缺"值"字) ★★★
    //   接线点: core_logic.js adjustSP() — min(5, 层数) × 10%
    "sp_heal_nerf": { name: "理智值恢复效率减少", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "aggro_down": { name: "攻击欲望降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    // 伤害弱化
    "slash_dmg_down": { name: "斩击伤害弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pierce_dmg_down": { name: "突刺伤害弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "blunt_dmg_down": { name: "打击伤害弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "wrath_dmg_down": { name: "暴怒伤害弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "lust_dmg_down": { name: "色欲伤害弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "sloth_dmg_down": { name: "怠惰伤害弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gluttony_dmg_down": { name: "暴食伤害弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gloom_dmg_down": { name: "忧郁伤害弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pride_dmg_down": { name: "傲慢伤害弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "envy_dmg_down": { name: "嫉妒伤害弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    // 罪孽易损
    "wrath_fragile": { name: "暴怒易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "lust_fragile": { name: "色欲易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "sloth_fragile": { name: "怠惰易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gluttony_fragile": { name: "暴食易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gloom_fragile": { name: "忧郁易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pride_fragile": { name: "傲慢易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "envy_fragile": { name: "嫉妒易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "slash_fragile": { name: "斩击易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pierce_fragile": { name: "突刺易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "blunt_fragile": { name: "打击易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "rupture_fragile": { name: "破裂易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "sinking_fragile": { name: "沉沦易损", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    // 抗性弱化
    "wrath_res_down": { name: "暴怒抗性弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "slash_res_down": { name: "斩击抗性弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pierce_res_down": { name: "突刺抗性弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "blunt_res_down": { name: "打击抗性弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gloom_res_down": { name: "忧郁抗性弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "envy_res_down": { name: "嫉妒抗性弱化", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    // 威力降低
    "wrath_power_down": { name: "暴怒威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "lust_power_down": { name: "色欲威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "sloth_power_down": { name: "怠惰威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gluttony_power_down": { name: "暴食威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "gloom_power_down": { name: "忧郁威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pride_power_down": { name: "傲慢威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "envy_power_down": { name: "嫉妒威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "slash_power_down": { name: "斩击威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "pierce_power_down": { name: "突刺威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "blunt_power_down": { name: "打击威力降低", category: 'temporary', maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:false, max:0} },
decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },
settle: { trigger:'flag_only' },
primary:'potency',
    },

    // ============ 资源 (resource, 仅count, 不衰减) ============
    // ============ 资源 (resource, 仅层数; 部分资源也有强度) ============
    "ammo":   { name: "弹药", category: 'resource', maxCount: 99,
                dims: { potency: {on:false, max:0}, count: {on:true, max:99} },
                decay: { mode:'none', amount:0 }, settle: { trigger:'on_consume' }, primary:'count' },
    "charge": { name: "充能", category: 'resource', maxCount: 20, maxPotency: 99,
                dims: { potency: {on:true, max:99}, count: {on:true, max:20} },
                // P2: 库表 desc 逐字「回合结束时本效果的层数降低1层」→ count_per_turn (原 none 属实现侧遗漏)
                decay: { mode:'count_per_turn', timing:'turn_end', amount:1 }, settle: { trigger:'on_consume' }, primary:'count' },
    "bloodfeast": { name: "血宴", category: 'resource', maxCount: 999, isGlobal: true,
                dims: { potency: {on:false, max:0}, count: {on:true, max:999} },
                decay: { mode:'none', amount:0 }, settle: { trigger:'on_consume' }, primary:'count' },
    "hardblood": { name: "硬血", category: 'resource', maxCount: 10,
                dims: { potency: {on:false, max:0}, count: {on:true, max:10} },
                decay: { mode:'none', amount:0 }, settle: { trigger:'on_consume' }, primary:'count' },

    // ============ 状态异常 (status, potency+count, 回合结束count-1) ============
    "burn":   { name: "烧伤", category: 'status', maxCount: 99, maxPotency: 99,
                dims: { potency: {on:true, max:99}, count: {on:true, max:99} },
                decay: { mode:'count_per_turn', timing:'turn_end', amount:1 },
                settle: { trigger:'periodic', formula: { source:'potency', type:'damage' } }, primary:'potency' },
    "bleed":  { name: "流血", category: 'status', maxCount: 99, maxPotency: 99,
                dims: { potency: {on:true, max:99}, count: {on:true, max:99} },
                decay: { mode:'none', timing:'turn_end', amount:0 },   // ★ 流血: 层数=硬币个数(Wiki), 掷币时消耗(:1710)
                settle: { trigger:'on_hit', note:'翻硬币时受到强度伤害' }, primary:'potency' },
    "tremor": { name: "震颤", category: 'status', maxCount: 99, maxPotency: 99,
                dims: { potency: {on:true, max:99}, count: {on:true, max:99} },
                decay: { mode:'none', timing:'turn_end', amount:0 },   // ★ 震颤: 层数由[震颤引爆]消耗(Wiki: 引爆并使其层数减少1层), 不自然衰减
                settle: { trigger:'on_hit', note:'受震颤引爆时前移混乱阈值' }, primary:'count' },
    "tremor_chain": { name: "震颤转化", category: 'status', maxCount: 99, maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:true, max:99} },
decay: { mode:'none', timing:'turn_end', amount:0 },   // P2: 无原文支持自衰减(P0),
settle: { trigger:'flag_only' },
primary:'potency',
    },
    "tremor_reverb": { name: "震颤-回响", category: 'status', maxCount: 99, maxPotency: 99,
                dims: { potency: {on:true, max:99}, count: {on:true, max:99} }, decay: { mode:'count_per_turn', timing:'turn_end', amount:1 },   // ★ 库表 desc 逐字「回合结束时，本效果的层数减少1」(Data-Buff.tabx.full 2026-09-25 取证)；引爆消耗层数仍走 triggerTremorBurst
                settle: { trigger:'on_hit' }, primary:'count' },
    "tremor_decay": { name: "震颤-崩坏", category: 'status', maxCount: 99, maxPotency: 99,
                dims: { potency: {on:true, max:99}, count: {on:true, max:99} }, decay: { mode:'none', amount:0 },   // ★ 震颤-崩坏: 引爆时消耗（库表 desc 无自衰减语句，另实现「每4级震颤强度→防御等级-1」见 calculateStats）
                settle: { trigger:'on_hit' }, primary:'count' },
    "tremor_fracture": { name: "震颤-裂痕", category: 'status', maxCount: 99, maxPotency: 99,
                dims: { potency: {on:true, max:99}, count: {on:true, max:99} }, decay: { mode:'none', amount:0 },   // ★ 震颤-裂痕: 引爆时消耗（库表 desc 无自衰减语句）
                settle: { trigger:'on_hit' }, primary:'count' },
    "tremor_sear": { name: "震颤-灼热", category: 'status', maxCount: 99, maxPotency: 99,
                dims: { potency: {on:true, max:99}, count: {on:true, max:99} }, decay: { mode:'count_per_turn', timing:'turn_end', amount:1 },   // ★ 库表 desc 逐字「回合结束时，本效果的层数减少1」(Data-Buff.tabx.full 2026-09-25 取证)；引爆消耗层数仍走 triggerTremorBurst
                settle: { trigger:'on_hit' }, primary:'count' },
    "rupture": { name: "破裂", category: 'status', maxCount: 99, maxPotency: 99,
                dims: { potency: {on:true, max:99}, count: {on:true, max:99} },
                decay: { mode:'none', timing:'turn_end', amount:0 },  // ★ 破裂: 层数=攻击次数(Wiki), 只消耗不衰减,
                settle: { trigger:'on_hit', note:'受击时按强度追加固定伤害' }, primary:'potency' },
    "sinking": { name: "沉沦", category: 'status', maxCount: 99, maxPotency: 99,
                dims: { potency: {on:true, max:99}, count: {on:true, max:99} },
                decay: { mode:'none', timing:'turn_end', amount:0 },   // ★ 沉沦: 层数=攻击次数(Wiki), 受击消耗(:1236)
                settle: { trigger:'on_hit', note:'受击时按强度扣理智(异想体扣血)' }, primary:'potency' },
    "poise":  { name: "呼吸法", category: 'resource', maxCount: 99, maxPotency: 99,
                dims: { potency: {on:true, max:99}, count: {on:true, max:99} },
                decay: { mode:'none', timing:'turn_end', amount:0 },  // ★ 呼吸法: 层数=攻击次数(Wiki), 只消耗不衰减,
                settle: { trigger:'on_consume', note:'强度=暴击率, 层数在暴击时-1; 归入资源(与充能/子弹同类)' },
                consume: { onCrit: 1 }, primary:'potency' },
    "paralyze": { name: "麻痹", category: 'status', maxCount: 99, maxPotency: 99,
                dims: { potency: {on:true, max:99}, count: {on:true, max:99} },
                decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 },   // ★ 麻痹: "本回合内"生效(Wiki), 回合末清除
                settle: { trigger:'on_hit', note:'影响硬币时-1层, 硬币强制反面' }, primary:'count' },
    "morale_up": { name: "士气提升", category: 'status', maxCount: 99, maxPotency: 99
,dims: { potency: {on:true, max:99}, count: {on:true, max:99} },
decay: { mode:'none', timing:'turn_end', amount:0 },   // P2: 无原文支持自衰减(P0),
settle: { trigger:'flag_only' },
primary:'potency',
    }
};

// === 动态数值模式 (Value Modes) ===
// 用于UI生成下拉框，取代公式输入
// 约定: per_stack = "每N点折算" (除数), multiplier = "倍率"(默认1, 可0.5/2), max_limit = 上限
const VALUE_MODES = {
    "fixed": { name: "固定数值", params: ["base"] },
    // ★ 2026-10-22: 所有「按量换算」模式加 offset（基础值）。
    //   语义 = offset + floor(量 ÷ per_stack) × multiplier，再取上限。
    //   这样 "10 + max(0, target.level - self.level) × 10" 能配成
    //   [等级差(目标-自身)] + 基础10 + 每1级×10，不必再写表达式。
    "stat_diff": { name: "属性差值 (自身-目标)", params: ["offset", "stat", "per_stack", "multiplier", "max_limit"] },
    "status_potency": { name: "状态强度 (单项)", params: ["offset", "target", "status_id", "per_stack", "multiplier", "max_limit"] },
    "status_count": { name: "状态层数 (单项)", params: ["offset", "target", "status_id", "per_stack", "multiplier", "max_limit"] },
    "status_sum": { name: "强度求和 (自身+目标)", params: ["offset", "status_id", "status_id_b", "per_stack", "multiplier", "max_limit"] },
    "status_count_sum": { name: "层数求和 (自身+目标)", params: ["offset", "status_id", "status_id_b", "per_stack", "multiplier", "max_limit"] },
    "status_diff": { name: "强度差 (自身-目标)", params: ["offset", "status_id", "status_id_b", "per_stack", "multiplier", "max_limit"] },
    "status_count_diff": { name: "层数差 (自身-目标)", params: ["offset", "status_id", "status_id_b", "per_stack", "multiplier", "max_limit"] },
    "damage_percent": { name: "造成伤害比例(%)", params: ["percent", "max_limit"] },
    "res_percent": { name: "当前体力/理智比例", params: ["target", "stat", "factor"] },
    "coin_toss": { name: "硬币正反面", params: ["factor"] },
    "consumed_amount": { name: "上次消耗量", params: ["offset", "per_stack", "multiplier", "max_limit"] },
    "consumed_total": { name: "本次累计消耗量", params: ["offset", "per_stack", "multiplier", "max_limit"] },
    "remaining_coins": { name: "剩余硬币数", params: ["offset", "per_stack", "multiplier", "max_limit"] },
    "coin_index": { name: "当前硬币序号(0起)", params: ["offset", "per_stack", "multiplier", "max_limit"] },
    // ★ 2026-10-22: 拼点次数（从第 2 次起算，即 max(0, n-1)）。
    //   Wiki 的「基础值10，从第二次拼点起每次增加10%」= 基础10 + (n-1)×0.5 之类，
    //   以前只能写表达式，现在配 [基础10 + 拼点次数×2] 即可。
    "clash_count": { name: "拼点次数(从第2次起)", params: ["offset", "per_stack", "multiplier", "max_limit"] },
    "skill_coins": { name: "技能总硬币数", params: ["offset", "per_stack", "multiplier", "max_limit"] },
    "skill_consumed": { name: "该技能累计消耗的指定状态层数", params: ["offset", "status_id", "per_stack", "multiplier", "max_limit"] },
    "multiply": { name: "乘法值 (A×B÷因子)", params: ["source_a", "stat_a", "status_id_a", "source_b", "stat_b", "status_id_b", "factor", "max_limit"] },
    "expression": { name: "表达式 (self/target/status 可引用)", params: ["formula"] }
};

// ★★★ 修复：添加了 hp_percent 选项 ★★★
// ★ 2026-10-22: 补 level / level_diff / level_gap（此前等级差只能写表达式）；
//   offense/defense 之前在下拉里能选、但 calculateDynamicValue 里没实现 → 恒为 0，已同步修好。
const STAT_OPTIONS = {
    "speed": "速度",
    "speed_diff": "速度差(自身-目标)",
    "hp": "体力(当前)",
    "hp_percent": "体力(%)", 
    "sp": "理智",
    "offense": "攻击等级",
    "defense": "防御等级",
    "level": "等级",
    "level_diff": "等级差(自身-目标)",
    "level_gap": "等级差(目标-自身)"
};

// === 动作定义 ===
// inputs 中的 'dynamic' 表示这个参数需要使用上面的 VALUE_MODES 构建器
const EFFECTS = {
    // 基础
    "heal_hp": { name: "恢复体力", inputs: [{k:"value", type:"dynamic"}] },
    "heal_sp": { name: "恢复理智", inputs: [{k:"value", type:"dynamic"}, {k:"kind", type:"select_sp_kind", label:"来源"}] },
    "lose_sp": { name: "失去理智", inputs: [{k:"value", type:"dynamic"}, {k:"kind", type:"select_sp_kind", label:"来源"}] },
    "gain_shield": { name: "获得护盾", inputs: [{k:"value", type:"dynamic"}] },
    "take_damage": { name: "受到固定伤害", inputs: [{k:"value", type:"dynamic"}, {k:"min_hp", type:"number", label:"保底生命(0=无)"}] },
    // ★★★ 罪孽伤害: 与"固定伤害"的区别是它会乘以承受者对应**罪孽抗性**的增伤系数。
    //   Wiki《伤害计算》: 追加伤害/状态伤害"如果特意提及了伤害类型, 则抗性增伤受到对应抗性的影响"。
    "sin_damage": { name: "罪孽伤害", inputs: [{k:"value", type:"dynamic"}, {k:"affinity", type:"select_sin", label:"罪孽"}, {k:"target", type:"select_target", label:"承受者(默认自身)"}] },
    "set_sp": { name: "设定理智值", inputs: [{k:"value", type:"dynamic"}, {k:"kind", type:"select_sp_kind", label:"来源"}] },
    // ★★★ #34 理智变动拦截 (on_sp_gain/on_sp_loss 触发器专用, 2026-09-29) ★★★
    //   在 adjustSP 钳制/落账前修改本次变动量 (context._spDelta 读回):
    //   zero=归零(该次变动无效化) / percent=绝对值减少value%(50=减半) / abs_add=绝对值增减value(方向不变, 负值=减少)。
    "mod_sp_delta": { name: "修改本次理智变动", inputs: [{k:"op", type:"select_sp_op", label:"方式"}, {k:"value", type:"dynamic", label:"数值(percent/abs_add 用)"}] },
    "apply_status_fastest_enemy": { name: "对速度最高的敌方施加状态", inputs: [{k:"status_id", type:"select_status"}, {k:"count", type:"dynamic"}] },
    "apply_status_all_allies": { name: "对全体友方施加状态", inputs: [{k:"status_id", type:"select_status"}, {k:"potency", type:"dynamic"}, {k:"count", type:"dynamic"}] },
    "redirect_status_gain": { name: "获得X时改为获得Y", inputs: [{k:"from", type:"select_status"}, {k:"normal_id", type:"select_status"}, {k:"witch_id", type:"select_status"}] },
    "damage_hp": { name: "造成效果伤害", inputs: [{k:"value", type:"dynamic"}] },
    
    // 修正
    "mod_damage_mult": { name: "临时伤害修正", inputs: [{k:"value", type:"dynamic"}] },
    "mod_coin_power": { name: "硬币威力修正", inputs: [{k:"value", type:"dynamic"}] },
    "mod_coin_dmg": { name: "硬币伤害修正", inputs: [{k:"value", type:"dynamic"}] },
    "mod_base_power": { name: "基础威力修正", inputs: [{k:"value", type:"dynamic"}] },
    "mod_final_power": { name: "最终威力修正", inputs: [{k:"value", type:"dynamic"}] },
    "mod_clash_power": { name: "拼点威力修正", inputs: [{k:"value", type:"dynamic"}] },
    "mod_offense_level": { name: "攻击等级修正", inputs: [{k:"value", type:"dynamic"}] },
    "mod_defense_level": { name: "防御等级修正", inputs: [{k:"value", type:"dynamic"}] },

    // 状态
    "gain_status": { name: "使自身获得状态", inputs: [{k:"status_id", type:"select_status"}, {k:"potency", type:"dynamic"}, {k:"count", type:"dynamic"}] },
    "apply_status": { name: "对目标施加状态", inputs: [{k:"status_id", type:"select_status"}, {k:"potency", type:"dynamic"}, {k:"count", type:"dynamic"}] },
    "apply_status_with_source": { name: "对目标施加状态（标记施加者）", inputs: [{k:"status_id", type:"select_status"}, {k:"count", type:"dynamic"}] },
    "apply_status_ally": { name: "对友方施加状态", inputs: [{k:"status_id", type:"select_status"}, {k:"potency", type:"dynamic"}, {k:"count", type:"dynamic"}] },
    "apply_status_all_enemies": { name: "对全体敌方施加状态", inputs: [{k:"status_id", type:"select_status"}, {k:"potency", type:"dynamic"}, {k:"count", type:"dynamic"}] },
    "consume_status": { name: "消耗自身状态", inputs: [{k:"status_id", type:"select_status"}, {k:"count", type:"dynamic"}, {k:"max_consume", type:"number", label:"消耗上限(可选)"}, {k:"allow_partial", type:"number", label:"有多少消耗多少(1=是)"}] },
    "consume_status_on_target": { name: "消耗目标状态", inputs: [{k:"status_id", type:"select_status"}, {k:"count", type:"dynamic"}, {k:"max_consume", type:"number", label:"消耗上限(可选)"}, {k:"allow_partial", type:"number", label:"有多少消耗多少(1=是)"}] },
    "remove_status": { name: "移除状态", inputs: [{k:"target", type:"select_target"}, {k:"status_id", type:"select_status"}] },

    // 机制
    "burst_tremor": { name: "震颤引爆", inputs: [{k:"factor", type:"number", label:"倍率(默认1.0)"}] },
    "extra_damage": { name: "追加伤害", inputs: [{k:"value", type:"dynamic"}, {k:"dmg_type", type:"select_dmg_type", label:"伤害类型"}, {k:"use_resist", type:"number", label:"受抗性影响(1=是)"}] },
    "fixed_damage": { name: "追加固定伤害", inputs: [{k:"value", type:"dynamic"}] },
    "set_status_count": { name: "设定状态层数", inputs: [{k:"status_id", type:"select_status"}, {k:"target", type:"select_target"}, {k:"count", type:"dynamic"}] },
    "convert_status": { name: "转化状态", inputs: [{k:"status_id", type:"select_status"}, {k:"to_id", type:"select_status"}, {k:"mode", type:"number", label:"1=强度+层数 2=仅层数 3=仅强度"}] },
    "apply_status_next_turn": { name: "下回合对目标施加状态", inputs: [{k:"status_id", type:"select_status"}, {k:"potency", type:"dynamic"}, {k:"count", type:"dynamic"}] },
    "gain_status_next_turn": { name: "下回合使自身获得状态", inputs: [{k:"status_id", type:"select_status"}, {k:"potency", type:"dynamic"}, {k:"count", type:"dynamic"}] },
    // ★★★ Wiki 支援被动句式:「使速度值最高的1名友方单位下回合获得N层<状态>」★★★
    "gain_status_next_turn_fastest_ally": { name: "下回合使速度最高的友方获得状态", inputs: [{k:"status_id", type:"select_status"}, {k:"potency", type:"dynamic"}, {k:"count", type:"dynamic"}] },
    // 立刻给"速度最高的友方"(用于支援被动挂载体状态)
    "gain_status_fastest_ally": { name: "立刻使速度最高的友方获得状态", inputs: [{k:"status_id", type:"select_status"}, {k:"potency", type:"dynamic"}, {k:"count", type:"dynamic"}] },
    // ★★★ 立刻给"最先编入的友方"(队伍第 0 位, 与速度无关) ★★★
    //   例: Wiki 罗佳支援被动「为所有绝望之人…」——「战斗开始时，适用于最先编入的友方单位」
    "gain_status_first_ally": { name: "立刻使最先编入的友方获得状态", inputs: [{k:"status_id", type:"select_status"}, {k:"potency", type:"dynamic"}, {k:"count", type:"dynamic"}] },
    "clear_stagger": { name: "解除混乱", inputs: [] },
    "set_res_override": { name: "设定物理抗性覆盖", inputs: [{k:"slash", type:"number"}, {k:"pierce", type:"number"}, {k:"blunt", type:"number"}] },
    "use_skill_as_counter": { name: "改为使用指定技能反击", inputs: [{k:"skill_name", type:"select_skill", label:"技能"}] },
    "gain_shield_from_status": { name: "按状态层数获得护盾", inputs: [{k:"status_id", type:"select_status"}, {k:"per", type:"number", label:"每层护盾"}, {k:"w_per", type:"number", label:"W公司每层(可选)"}] },
    "potency_per_consumed": { name: "累计消耗达阈值增加强度", inputs: [{k:"threshold", type:"number", label:"每累计消耗N层"}, {k:"status_ids", type:"select_status_multi", label:"状态(可多选, 空=全部)"}, {k:"potency", type:"number", label:"每次+强度"}] },
    "kill_self": { name: "使自身阵亡", inputs: [] },
    "set_unit_flag": { name: "设定单位标记", inputs: [{k:"flag", type:"select_flag", label:"标记"}, {k:"value", type:"dynamic"}] },
    // ★★★ 「受到来自攻击的体力伤害-X%」★★★
    //   只登记"公式 + 条件", 真正的求值在挨打那一刻 (因为源公式常含自身理智值, 回合内会变)。
    //   条件就填在效果自己的条件框里 → 由 applyDamage 每次受击重判, 与触发时机无关。
    //   例: Wiki《罗佳 正义之魔法少女/绝望骑士》→ 条件 [加护]≥1, 公式 min(20, floor(self.sp / 2))
    "set_dmg_taken_reduction": { name: "受到攻击伤害-X%", inputs: [{k:"value", type:"dynamic"}] },
    // ★★★ 攻击容量 (Wiki pageid 7549) ★★★
    //   「技能的初始攻击容量与最终攻击容量不同，后者代表技能在获得其他效果加成后的最终攻击容量」
    //   → 本动作给**最终攻击容量**做加法 (点数), 作用于"本次使用中"的技能。
    //   例: Wiki 默尔索「插翅虎」4阶「自身使用基础攻击技能消耗了最后的[猛虎标弹]时，攻击前使该技能的攻击容量+2」
    "mod_attack_weight": { name: "最终攻击容量+N", inputs: [{k:"value", type:"dynamic"}] },
    "set_unit_trait": { name: "设定单位标签", inputs: [{k:"trait", type:"select_trait"}] },
    "convert_tremor": { name: "振幅转换", inputs: [{k:"variant", type:"select_tremor_variant", label:"变体"}, {k:"factor", type:"number", label:"继承比例(默认1.0)"}] },
    "repeat_effect": { name: "重复触发上个效果", inputs: [{k:"times", type:"dynamic", label:"额外次数"}, {k:"max_limit", type:"number", label:"次数上限(可选)"}] },
    // ★★★ Wiki「消耗<弹药>时，额外触发N次该效果」—— 重放本硬币的**整组**效果 (与 repeat_effect 不同) ★★★
    "repeat_coin_effects": { name: "额外触发N次本硬币效果", inputs: [{k:"times", type:"number", label:"额外次数"}] },
    "raise_stagger_threshold": { name: "混乱阈值前移", inputs: [{k:"value", type:"dynamic"}] },
    "trigger_reuse_coin": { name: "重投硬币", inputs: [{k:"chance", type:"number", label:"概率%"}, {k:"max_times", type:"number", label:"最大次数"}, {k:"per_skill_max", type:"number", label:"每技能上限(0=不限)"}, {k:"per_turn_max", type:"number", label:"每回合上限(0=不限)"}] },
    "set_coin_indestructible": { name: "使硬币不可摧毁", inputs: [{k:"coin_index", type:"number", label:"硬币序号(0起)"}] },
    "make_all_coins_indestructible": { name: "使全部硬币不可摧毁", inputs: [] },
    "make_all_coins_severed": { name: "使当前技能全部硬币转化为截除硬币", inputs: [] },
    "field_effect": { name: "场地效果", inputs: [{k:"apply_allies", type:"number", label:"对友方(1=是)"}, {k:"apply_enemies", type:"number", label:"对敌方(1=是)"}, {k:"status_id", type:"select_status"}, {k:"potency", type:"dynamic"}, {k:"count", type:"dynamic"}] },
    
    // 全局/资源
    "add_global_resource": { name: "增加全局资源", inputs: [{k:"resource_id", type:"select_resource"}, {k:"value", type:"dynamic"}] },
    "consume_sin_resource": { name: "消耗罪孽资源", inputs: [{k:"resource_id", type:"select_resource"}, {k:"value", type:"dynamic"}] }
};

// === 恐慌类型 / 士气低落 (Wiki《理智值》) ===
// 规则原文:
//   * 拥有理智槽的单位, 理智值不高于 -20 且不为 -45 时, 按自身"恐慌类型"进入"士气低落"状态,
//     此时**敌人会被赋予 1 层自身恐慌类型的士气低落效果**, 并在单位身上显示图标。
//   * 理智值为 -45 时, 按自身"恐慌类型"进入"陷入恐慌"状态, 敌人同样被赋予 1 层对应效果。
//   * 恐慌类型一般是固定的, 可被特定负面状态改变: 山庄的回响 / 破灭将至 / 破碎痕 / 青沙;
//     拥有"固定恐慌"被动时无法被改变。
//   * 异想体与机械类敌人通常不拥有理智值显示, 因此不参与士气低落/恐慌 (本作按 type==='ABNO' 豁免)。
//   * 恐慌效果不一定全是负面效果。
// 数据来源: 灰机 Wiki《理智值》页"士气低落与恐慌"章节及各类型条目页。
// low / panic 字段保存 Wiki 原文效果描述 (作为事实依据), resolved 字段标记该类型是否已接入引擎结算。
const PANIC_TYPES = {
    "none":      { name: "无 (异想体/机械类)", low: null, panic: null },
    // ---- 以下为已从 Wiki 抄录原文效果的类型 ----
    "helpless":  { name: "无措",       low: "回合开始时，对自身施加2层虚弱",            panic: "本回合内无法行动" },
    "cower":     { name: "畏缩",       low: "回合开始时，对自身施加2层虚弱",            panic: "回合开始时，对自身施加4层虚弱" },
    "wrath":     { name: "愤怒",       low: "回合开始时，对自身施加1层伤害强化与2层易损", panic: "回合开始时，对自身施加2层伤害强化与5层易损" },
    "selfharm":  { name: "自残",       low: "回合开始时，使自身获得2层迅捷并对自身施加2层易损", panic: "回合开始时，使自身失去10点体力" },
    "transfury": { name: "迁怒",       low: "回合开始时，使自身获得2层强壮并对自身施加2层易损", panic: "回合开始时，随机友方单位失去20点理智值" },
    "depress":   { name: "抑郁",       low: "若拼点时硬币掷出过反面，则本次拼点威力-1",  panic: "若拼点时硬币掷出过反面，则本次拼点威力-3" },
    "lonely":    { name: "孤独",       low: null,                                      panic: "回合结束时，对自身施加3层沉沦" },
    "suicide":   { name: "自尽",       low: "初次进入士气低落状态时，无法行动",          panic: null },
    "madness":   { name: "疯狂",       low: "初次进入士气低落状态时，进入无差别攻击状态", panic: null },
    "wander":    { name: "徘徊",       low: "回合结束时，所有友方单位失去2点理智值",     panic: null },
    "split":     { name: "分裂",       low: "每次拼点使自身失去2点体力。回合开始时，使自身获得1层攻击等级提升", panic: null },
    "unclean":   { name: "不洁",       low: "对自身施加1层易损。该单位拼点失败时，使目标失去2点理智值", panic: null },
    "revenge":   { name: "报复",       low: null,                                      panic: null },
    "avenge":    { name: "复仇",       low: "对自身施加3层防御等级降低并使自身获得3层伤害强化", panic: null },
    "thorn":     { name: "荆棘",       low: "拼点胜利时，使自身获得1层伤害强化",        panic: null },
    "pale":      { name: "苍白恐慌",   low: "理智值减少效率+2",                        panic: "回合结束时，对自身施加2层束缚。自身所有硬币的朝向都必定是反面" },
    "noise":     { name: "噪音恐慌",   low: null,                                      panic: "该单位所有硬币的朝向都必定是反面。下回合解除该效果" },
    "darkwrist": { name: "暗腕",       low: "自身的拼点威力-1，受到的伤害-10%",         panic: null },
    "ambush":    { name: "暗算",       low: "自身的速度值高于目标或进行单方面攻击时，对目标造成的伤害+10%", panic: null },
    "oldtree":   { name: "古木化",     low: "使自身获得1层伤害强化并对自身施加1层易损与1层破裂易损", panic: null },
    "resent":    { name: "怨恨",       low: "回合开始时，使自身获得2层伤害强化，并对自身施加3层防御等级降低", panic: null },
    "loathe":    { name: "憎恶",       low: "拼点胜利时，下回合使自身获得1层攻击等级提升(每回合最多3次)；拼点失败时，使自身获得1层防御等级提升(每回合最多3次)", panic: null },
    "cripple":   { name: "破损至无可挽回的身体", low: "回合开始时对自身施加1层易损，并使以斯拉与韦斯帕获得2层忍耐", panic: "回合开始时，对自身施加1层易损，并使用“调整呼吸”" },
    "malice":    { name: "邪心",       low: "与带有不详符咒的目标进行拼点时，使自身的拼点威力+2；回合开始时，使自身获得2层伤害强化并对自身施加1层易损", panic: "与带有不详符咒的目标进行拼点时，使自身的拼点威力+3；回合开始时，使自身获得3层伤害强化并对自身施加2层易损" },
    "sulk":      { name: "郁愤",       low: "与带有不详符咒的目标进行拼点时，使自身的拼点威力+2；回合开始时，使自身获得2层伤害强化并对自身施加1层易损", panic: "与带有不详符咒的目标进行拼点时，使自身的拼点威力+3；回合开始时，使自身获得3层伤害强化并对自身施加2层易损" },
    "zeal":      { name: "狂热",       low: null, panic: "回合开始时，使自身获得1层强壮并对自身施加3层防御等级降低；上回合每受到25点体力伤害，使自身获得1层伤害强化(最多5层)" },
    "fury":      { name: "狂怒",       low: null, panic: "回合开始时，使自身获得3层强壮并对自身施加5层防御等级降低；上回合每受到25点体力伤害，使自身获得1层伤害强化(最多5层)" },
    "rest":      { name: "调息",       low: null, panic: "回合开始时，使自身获得5层防御等级提升并使自身的呼吸法强度减少5级" },
    "gloom":     { name: "眩惑",       low: null, panic: "回合结束时，下回合对自身施加1层束缚与4层攻击等级降低" },
    "bloodshow": { name: "呈血",       low: null, panic: "若目标带有流血，则使自身的拼点威力+2；若目标未带有流血，则使自身的拼点威力-2，攻击命中时使自身恢复相当于目标流血强度的体力" },
    "unhappy":   { name: "不快",       low: "使自身获得1层突刺威力提升并对自身施加1层理智值恢复效率减少", panic: "使自身获得2层突刺威力提升，1层突刺伤害强化并对自身施加2层理智值恢复效率减少" },
    "jiaqiu":    { name: "贾丘",       low: null, panic: "对除鸿璐以外的目标造成的伤害+20%" },
    "candysweet":{ name: "糖果",       low: null, panic: null },
    "fixed":     { name: "固定恐慌",   low: null, panic: null, note: "被动型: 被施加改变恐慌类型的状态时, 自身的恐慌类型不会改变" }
};

// 新建角色(罪人)的默认恐慌类型。Wiki 中每个罪人的恐慌类型是固定的, 自定义角色需要一个默认值。
const DEFAULT_PANIC_TYPE = "helpless";

// 士气低落 / 陷入恐慌 两个档位
const PANIC_LEVELS = {
    low:   { id: "panic_low",   name: "士气低落", threshold: -20, color: "#BB521F" },
    panic: { id: "panic_full",  name: "陷入恐慌", threshold: -45, color: "#FF0000" }
};

// 两个档位的载体状态: 回合结束时清除 (Wiki: 士气低落/恐慌在理智回升或持续一回合后结束)
STATUS_TYPES["panic_low"] = {
    name: "士气低落", category: 'marker', maxCount: 1,
    dims: { potency: { on: false, max: 0 }, count: { on: true, max: 1 } },
    decay: { mode: 'none', timing: 'turn_end', amount: 0 },
    settle: { trigger: 'flag_only' }, primary: 'count'
};
STATUS_TYPES["panic_full"] = {
    name: "陷入恐慌", category: 'marker', maxCount: 1,
    dims: { potency: { on: false, max: 0 }, count: { on: true, max: 1 } },
    decay: { mode: 'none', timing: 'turn_end', amount: 0 },
    settle: { trigger: 'flag_only' }, primary: 'count'
};

// === 恐慌类型的机械效果 (Wiki 原文 → 引擎状态) ===
// 每个条目形如 [状态id, 强度, 层数]。turnStart 的效果由 window.applyPanicTurnStart
// 在每回合开始时按当前档位执行; turnEnd 的同理由 processTurnEnd 执行。
// special 字段标记需要引擎额外支持、暂未自动化 wiki 原文(便于后续逐条接)。
const PANIC_FX = {
    "helpless":  { low:  { turnStart: [['power_down', 2, 0]] },                                  panic: {} },
    "cower":     { low:  { turnStart: [['power_down', 2, 0]] },                                  panic: { turnStart: [['power_down', 4, 0]] } },
    "wrath":     { low:  { turnStart: [['dmg_up', 1, 0], ['fragile', 2, 0]] },                   panic: { turnStart: [['dmg_up', 2, 0], ['fragile', 5, 0]] } },
    // 自残 / 迁怒 的【士气低落】原为空实现, 且自残的 low 文本被误抄成了「自尽」的文本。
    // 依 Wiki Data:PanicInfo.json (pageid 59245, id=1001 / id=1002) 原文补齐:
    //   自残 low: 回合开始时，使自身获得2层迅捷并对自身施加2层易损
    //   迁怒 low: 回合开始时，使自身获得2层强壮并对自身施加2层易损
    // 核对脚本: node tests\audit-panic-wiki-coverage.mjs
    "selfharm":  { low:  { turnStart: [['haste', 2, 0], ['fragile', 2, 0]] },                    panic: { hpLoss: 10 } },
    "transfury": { low:  { turnStart: [['power_up', 2, 0], ['fragile', 2, 0]] },                 panic: { allySpLoss: 20 } },
    "lonely":    { low:  {},                                                                     panic: { turnEnd: [['sinking', 0, 3]] } },
    "pale":      { low:  {},                                                                     panic: { turnEnd: [['bind', 0, 2]], allCoinsTails: true } },
    "noise":     { low:  {},                                                                     panic: { allCoinsTails: true } },
    "unhappy":   { low:  { turnStart: [['pierce_power_up', 1, 0], ['sp_heal_nerf', 1, 0]] },
                   panic:{ turnStart: [['pierce_power_up', 2, 0], ['pierce_dmg_up', 1, 0], ['sp_heal_nerf', 2, 0]] } },
    "zeal":      { low:  {}, panic: { turnStart: [['power_up', 1, 0], ['defense_down', 3, 0]] } },
    "fury":      { low:  {}, panic: { turnStart: [['power_up', 3, 0], ['defense_down', 5, 0]] } },
    "rest":      { low:  {}, panic: { turnStart: [['defense_up', 5, 0]], poiseLoss: 5 } },
    "gloom":     { low:  {}, panic: { turnEnd: [['bind', 0, 1], ['offense_down', 0, 4]] } },
    "resent":    { low:  { turnStart: [['dmg_up', 2, 0], ['defense_down', 3, 0]] },              panic: {} },
    "oldtree":   { low:  { turnStart: [['dmg_up', 1, 0], ['fragile', 1, 0], ['rupture_fragile', 1, 0]] }, panic: {} },
    "malice":    { low:  { turnStart: [['dmg_up', 2, 0], ['fragile', 1, 0]] },                   panic: { turnStart: [['dmg_up', 3, 0], ['fragile', 2, 0]] } },
    "sulk":      { low:  { turnStart: [['dmg_up', 2, 0], ['fragile', 1, 0]] },                   panic: { turnStart: [['dmg_up', 3, 0], ['fragile', 2, 0]] } },
    "avenge":    { low:  { turnStart: [['defense_down', 3, 0], ['dmg_up', 3, 0]] },              panic: {} },
    "cripple":   { low:  { turnStart: [['fragile', 1, 0]] },                                     panic: { turnStart: [['fragile', 1, 0]] } },
    "depress":   { low:  { clashPenaltyOnTails: 1 },                                             panic: { clashPenaltyOnTails: 3 } },
    "bloodshow": { low:  {}, panic: { clashVsBleed: 2, healOnHitFromBleed: 1 } },
    "darkwrist": { low:  { clashPowerFlat: -1 },                                                 panic: {} },
    "thorn":     { low:  { onClashWinDmgUp: 1 },                                                 panic: {} },
    "loathe":    { low:  { onClashWinUp: 1, onClashLoseDefUp: 1 },                               panic: {} },
    "jiaqiu":    { low:  {}, panic: { dmgVsNonHonglu: 20 } },
    // 暗算: 自身的速度值高于目标或进行单方面攻击时, 对目标造成的伤害+10%
    "ambush":    { low:  { dmgVsSlower: 10 }, panic: { dmgVsSlower: 10 } },
    // 分裂: 回合开始时获得1层攻击等级提升 + 每次拼点使自身失去2点体力
    "split":     { low:  { turnStart: [['attack_up', 1, 0]], clashHpCost: 2 }, panic: {} },
    // 不洁: 对自身施加1层易损 + 拼点失败时使目标失去2点理智值
    "unclean":   { low:  { turnStart: [['fragile', 1, 0]], onClashLoseTargetSpLoss: 2 }, panic: {} }
};