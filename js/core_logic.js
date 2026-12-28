/**
 * js/core_logic.js - Ver 99.0 (Logging & Logic Fixes)
 * 增加动作执行时的日志反馈
 */

window.unitDatabase = [];
window.customStatusDatabase = [];
window.allyTeam = [];
window.enemyTeam = [];

// --- 基础数据加载 ---
window.createDefaultStatusDB = function() {
    return [
        // ================= 橘雪莉 (魔女岛的魔女) 体系 =================
        { id: "witch_factor", name: "魔女因子", category: "resource", maxCount: 100,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 100 } },
          decay: { mode: "none", timing: "turn_end", amount: 0 },
          settle: { trigger: "flag_only" }, primary: "count", schema: 2,
          // 每有1层本效果，造成的伤害+0.5% (最多50%)
          powerFromCount: { per: 1, mult: 0.5, cap: 50 },
          description: "最大层数:100。每有1层本效果，造成的伤害+0.5%(最多50%)" },

        { id: "witch_yukari", name: "魔女化-橘雪莉", category: "resource", maxCount: 100,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 100 } },
          decay: { mode: "none", timing: "turn_end", amount: 0 },
          settle: { trigger: "flag_only" }, primary: "count", schema: 2,
          resOverride: { slash: 0.5, pierce: 0.5, blunt: 0.5 },
          events: [
            // 回合开始时，降低(本效果层数/5)点理智 (最多10)
            { trigger: 'turn_start', action: 'lose_sp', params: { value_mode: 'expression', value_formula: 'min(floor(self.status.witch_yukari.count/5),10)' }, condition: { type: 'status_count', target: 'self', status_id: 'witch_yukari', op: '>=', value: 1 } },
            // 回合开始时，获得(本效果层数/10)层[强壮]与[忍耐] (最多3)
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'power_up', potency_mode: 'expression', potency_formula: 'min(floor(self.status.witch_yukari.count/10),3)', count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'witch_yukari', op: '>=', value: 10 } },
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'endurance', potency_mode: 'expression', potency_formula: 'min(floor(self.status.witch_yukari.count/10),3)', count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'witch_yukari', op: '>=', value: 10 } },
            // 回合结束时，使本效果层数+1，每有10层[魔女因子]，额外使本效果层数+1
            { trigger: 'turn_end', action: 'gain_status', params: { status_id: 'witch_yukari', potency_mode: 'fixed', count_base: 1, count_mode: 'fixed' }, condition: { type: 'none' } },
            { trigger: 'turn_end', action: 'gain_status', params: { status_id: 'witch_yukari', potency_mode: 'fixed', count_mode: 'expression', count_formula: 'floor(self.status.witch_factor.count/10)' }, condition: { type: 'status_count', target: 'self', status_id: 'witch_factor', op: '>=', value: 10 } }
          ],
          description: "最大层数:100。回合开始降低(层数/5)点理智(最多10)；回合结束层数+1, 每10层[魔女因子]再+1；理智不会高于0；基础物理抗性全部0.5；回合开始获得(层数/10)层[强壮]与[忍耐](最多3)" },

        { id: "power_fist", name: "力", category: "resource", maxCount: 20, maxPotency: 20,
          dims: { potency: { on: true, max: 20 }, count: { on: true, max: 20 } },
          decay: { mode: "none", timing: "turn_end", amount: 0 },
          settle: { trigger: "on_consume" }, primary: "count", schema: 2,
          // ★ 监工按 mod 最终平衡修正(2026-09-14, 用户提供 mod 仓库出处):
          //   《Limbus-TachibanaSherry-Mod》v1.0 说明表「力: 原版每级+10%最高100% → 最终调整 每级+2%最高20%」
          powerFromPotency: { per: 1, mult: 2, cap: 20 },
          description: "最大层数:20。特殊充能(强度与层数增减同样受普通充能影响)。每有1级本效果强度，造成的伤害+2%(最多20%)【mod v1.0 最终平衡; 原版为+10%/100%】" },

        { id: "power_fist_g", name: "怪力", category: "resource", maxCount: 20, maxPotency: 20,
          dims: { potency: { on: true, max: 20 }, count: { on: true, max: 20 } },
          decay: { mode: "none", timing: "turn_end", amount: 0 },
          settle: { trigger: "on_consume" }, primary: "count", schema: 2,
          // ★ 监工按 mod 最终平衡修正(2026-09-14): 「怪力: 原版每级+15%最高150% → 最终 每级+4%最高40%」
          powerFromPotency: { per: 1, mult: 4, cap: 40 },
          events: [
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'attack_up', potency_mode: 'expression', potency_formula: 'min(floor(self.status.witch_factor.count/15),4)', count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'witch_factor', op: '>=', value: 15 } }
          ],
          description: "最大层数:20。特殊充能。回合开始时获得(自身[魔女因子]层数/15)层[攻击等级提升](最多4层)；每有1级本效果强度，造成的伤害+15%(最多150%)" },

        { id: "pain_block", name: "痛觉阻断", category: "resource", maxCount: 2,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 2 } },
          decay: { mode: "count_per_turn", timing: "turn_end", amount: 1 },
          settle: { trigger: "flag_only" }, primary: "count", schema: 2,
          onExpire: { action: 'kill_self', params: {} },
          description: "最大值:2。受到致命伤害时不会使生命值低于1；回合结束层数-1；本效果解除时使该单位立刻阵亡" },

        { id: "charge_field", name: "充能力场", category: "resource", maxCount: 20,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 20 } },
          decay: { mode: "none", timing: "turn_end", amount: 0 },
          settle: { trigger: "flag_only" }, primary: "count", schema: 2,
          shieldPerCount: 3, wCorpShieldPerCount: 5, onShieldLossConsume: 1,
          turnEnd: { to: 'charge', perCount: 1, removeSelf: true, removeShield: true },
          description: "获得(层数×3)的护盾(隶属W公司则为×5)。若失去该护盾，则使自身消耗1层本效果。回合结束时，获得等同于本效果层数的[充能]层数，并解除本效果与相应的护盾" },

        { id: "refute", name: "反驳", category: "resource", maxCount: 5,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 5 } },
          decay: { mode: "count_per_turn", timing: "turn_end", amount: 1 },
          settle: { trigger: "flag_only" }, primary: "count", schema: 2,
          description: "最大值:5。标记: 带有本效果的敌方单位, 其技能目标会被改为施加者(可无视速度)；回合结束时层数-1" },

        // ================= 既有自定义状态 =================
        { id: "point_hl", name: "点穴-鸿璐", category: "resource", maxCount: 99,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 99 } },
          decay: { mode: "none", timing: "turn_end", amount: 0 },
          settle: { trigger: "flag_only" }, primary: "count", schema: 2,
          description: "自定义状态(鸿路 东部5协会3科 科长): 标记类·仅层数·不衰减, 供其技能的条件判定使用" },
        // ★★★ Wiki《咒杀【迅捷】》(pageid 45064) 原文: 负面 / 可解除 / 基础值:3
        //   · 因受到**速度值不低于10**的目标的攻击技能攻击而触发自身的破裂时, 使本效果层数减为1层并对自身施加1层破裂
        //   · 若本效果层数为0层, 则受到相当于自身破裂强度的暴食伤害, 并解除本效果
        //   · 带有本效果时, 本效果层数不会额外获得
        { id: "curse_haste", name: "咒杀【迅捷】", category: "status", maxCount: 3,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 3 } },
          decay: { mode: 'count_per_turn', timing: 'turn_end', amount: 1 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2, noExtraGain: true,
          events: [
            { trigger: 'onExpire', action: 'sin_damage', params: { value_mode: 'status_potency', value_target: 'self', value_status_id: 'rupture', value_per_stack: 1, affinity: 'gluttony' }, condition: { type: 'none' } }
          ],
          description: "基础值:3。因受到速度值不低于10的目标的攻击技能攻击而触发自身破裂时, 使本效果的层数减为1层并对自身施加1层破裂; 若本效果层数为0层, 则受到相当于自身破裂强度的暴食伤害, 并解除本效果; ※带有本效果时, 本效果层数不会额外获得。(Wiki pageid 45064)" },

        // ★★★ Wiki《咒杀【破】》(pageid 48807) 原文: 负面 / 基础值:3
        //   · 若自身带有咒杀时触发自身的破裂, 则使本效果层数减为1层, 并在下回合对自身施加1层束缚
        //   · 触发该效果时, 若下回合将对自身施加不低于3层束缚, 则不会施加束缚, 改为使本效果层数减为2层
        //   · 若本效果层数为0层, 则受到相当于自身破裂强度的暴食伤害
        { id: "curse_break", name: "咒杀【破】", category: "status", maxCount: 3,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 3 } },
          decay: { mode: 'count_per_turn', timing: 'turn_end', amount: 1 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2, noExtraGain: true,
          events: [
            { trigger: 'onExpire', action: 'sin_damage', params: { value_mode: 'status_potency', value_target: 'self', value_status_id: 'rupture', value_per_stack: 1, affinity: 'gluttony' }, condition: { type: 'none' } },
            // ★★★ Wiki《浮士德黑兽-卯魁首》被动「天究星」(id 1021201) 原文:
            //   「单位的[咒杀【破】]层数降至0层时，对其施加[崩坏印记]」
            //   挂在状态自身的 onExpire 上 —— "单位的"即任何单位, 状态事件天然跟随持有者。
            //   (引擎没有"某单位在场时全局生效"的概念, 这是最贴近的落点。)
            { trigger: 'onExpire', action: 'gain_status', params: { status_id: 'break_mark', count_base: 1, count_mode: 'fixed', potency_mode: 'fixed' }, condition: { type: 'none' } }
            // ★★★ 监工移除(09-14): 此处原有一条
            //     `gain_status gluttony_res_down potency 10` —— **空壳**:
            //     `gluttony_res_down` 在整个工程里从未定义(状态库里只有 wrath/gloom/envy_res_down),
            //     也无任何读取方, 所以「受到暴食伤害+10%」实际从未生效, 且让描述里出现 [未知状态]。
            //     已改为由《崩坏印记》自身的 sinDmgTaken 字段承接 (见下方 break_mark 定义 +
            //     battle_system.sinDamageValue 的 statusSinDmgUp)。★★★
          ],
          description: "基础值:3。若自身带有咒杀时触发自身的破裂, 则使本效果层数减为1层, 并在下回合对自身施加1层束缚; 触发该效果时, 若下回合将对自身施加不低于3层束缚, 则不会施加束缚, 改为使本效果层数减为2层; 若本效果层数为0层, 则受到相当于自身破裂强度的暴食伤害; ※带有本效果时, 本效果层数不会额外获得。(Wiki pageid 48807)" },
        // ★★★ Wiki《崩坏印记》(Data:Buff.tabx) 原文 ★★★
        //   最大值：1 / 受到暴食技能的伤害+10% / 受到咒杀效果的伤害+10% / 回合结束时解除
        //   ★ 监工修复(09-14): 原实现用 `gluttony_res_down` 表达, 但该状态**从未定义** → 空壳。
        //   现由 `sinDmgTaken: { gluttony: 0.10 }` 直接承接 (battle_system.sinDamageValue 读取):
        //   咒杀效果造成的伤害本身就是[暴食]罪孽伤害, 因此两条增伤落在同一个口上。★★★
        { id: "break_mark", name: "崩坏印记", category: "temporary", maxCount: 1,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 1 } },
          decay: { mode: 'clear_turn_end', timing: 'turn_end', amount: 1 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          sinDmgTaken: { gluttony: 0.10 },
          description: "最大值1。受到暴食技能的伤害+10%; 受到咒杀效果的伤害+10%; 回合结束时解除。(Wiki Buff.tabx)" },
        { id: "heaven_star_blade", name: "天究星刀", category: "resource", maxCount: 20, description: "最大20。≥10层下回合获得迅捷。用于特定技能" },
        // ★★★ Wiki《脚力【卯】》(pageid 45063) 原文: 正面 / 可解除 / 最大值:3
        //   · 回合结束时，下回合使自身获得 5 层[迅捷]
        //   · 回合结束时，本效果的层数减为 1 层
        //   此前只有 description 写了规则、没有任何结算 —— 现用状态自带 events 接线。★★★
        { id: "foot_power_u", name: "脚力【卯】", category: "resource", maxCount: 3,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 3 } },
          decay: { mode: 'none', timing: 'turn_end', amount: 0 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'turn_end', action: 'gain_status_next_turn', params: { status_id: 'haste', potency_base: 5, potency_mode: 'fixed', count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'foot_power_u', op: '>=', value: 1 } },
            { trigger: 'turn_end', action: 'set_status_count', params: { status_id: 'foot_power_u', target: 'self', count_base: 1, count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'foot_power_u', op: '>=', value: 2 } }
          ],
          description: "最大值:3。回合结束时，下回合使自身获得5层[迅捷]；回合结束时本效果层数减为1层。(Wiki《脚力【卯】》)" },
        { id: "cover_defense", name: "援护防御", category: "resource", maxCount: 3, description: "最大3。友方被单方面攻击时消耗1层替其拦截。无法被移除。回合结束解除" },
        { id: "cover_attack", name: "援护攻击", category: "resource", maxCount: 99, description: "赋予者攻击后,携带者对同目标使用1技能进行单方面攻击" },
        // ★★★ Wiki《守护之剑》(pageid 54172) 原文: 正面 / 无法解除(阵亡或撤退时解除) / 最大值:5
        //   · 回合开始时，每带有1层本效果，使自身获得1层[防御等级提升](最多5层)
        //   · 回合开始时，使自身位于仪表盘最左侧的行动槽的挑衅值+(本效果层数×3)(最多+15)
        //   · 回合结束时，解除本效果
        { id: "guard_blade", name: "守护之剑", category: "resource", maxCount: 5,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 5 } },
          decay: { mode: 'clear_turn_end', timing: 'turn_end', amount: 1 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'defense_up', potency_mode: 'expression', potency_formula: 'min(self.status.guard_blade.count, 5)', count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'guard_blade', op: '>=', value: 1 } },
            // 挑衅值: 本模拟器每单位仅 1 个行动槽, 故"最左侧行动槽挑衅值"等价于该单位的被选中权重,
            //          用 aggro_up 表达并由 getUnitTarget 的权重消费 (1 点 ≈ 1 点速度权重)。
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'aggro_up', potency_mode: 'expression', potency_formula: 'min(self.status.guard_blade.count * 3, 15)', count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'guard_blade', op: '>=', value: 1 } }
          ],
          description: "最大值:5。回合开始时每带有1层使自身获得1层[防御等级提升](最多5层); 回合开始时使自身最左侧行动槽的挑衅值+(层数×3)(最多+15); 回合结束时解除。(Wiki)" },
        // ★★★ Wiki《穿刺之剑》(pageid 54174) 原文: 正面 / 无法解除(阵亡或撤退时解除) / 最大值:5
        //   · 回合开始时，每带有1层本效果，使自身获得1层[攻击等级提升](最多5层)
        //   · 回合开始时，使自身所有行动槽的挑衅值−(本效果层数×0.15)(最多−0.75)
        //   · 回合结束时，解除本效果
        { id: "pierce_blade", name: "穿刺之剑", category: "resource", maxCount: 5,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 5 } },
          decay: { mode: 'clear_turn_end', timing: 'turn_end', amount: 1 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'attack_up', potency_mode: 'expression', potency_formula: 'min(self.status.pierce_blade.count, 5)', count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'pierce_blade', op: '>=', value: 1 } },
            // 挑衅值 −(层数×0.15)(最多−0.75): 游戏内挑衅值是一个 0~1 的概率权重, 本引擎用离散权重近似,
            // 故这里取"每层降 1 点权重、最多 5 点", 方向与 Wiki 一致。
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'aggro_down', potency_mode: 'expression', potency_formula: 'min(self.status.pierce_blade.count, 5)', count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'pierce_blade', op: '>=', value: 1 } }
          ],
          description: "最大值:5。回合开始时每带有1层使自身获得1层[攻击等级提升](最多5层); 回合开始时使自身所有行动槽挑衅值−(层数×0.15)(最多−0.75); 回合结束时解除。(Wiki)" },
        { id: "deep_tear", name: "深泪", category: "resource", maxCount: 20,
          // ★ 2026-09-28 规范化: 补显式四轴 (原靠 normalizeStatusDef 按 category 推导)
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 20 } },
          decay: { mode: 'none', timing: 'turn_end', amount: 0 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          description: "特殊充能。最大20。用于特定技能附加效果" },
        // ★★★ Wiki《泪锋》(pageid 54176) 原文: 正面 / 无法解除(单位阵亡时解除, 撤退时无法解除)
        //   · 回合开始时，使自身获得5层[深泪]; 若本效果层数为3层, 则额外获得5层[深泪]
        //   · 回合结束时，使自身失去(本效果层数×15)点理智值
        //   · 使自身基础攻击技能造成的伤害+(本效果层数×10)%(最多+30%)
        //   · 若自身带有[加护], 则回合开始时获得层数相当于本效果层数的[拼点威力提升]
        //   · 若自身带有[绝望], 则回合开始时获得层数相当于本效果层数的[突刺威力提升]
        { id: "tear_blade", name: "泪锋", category: "resource", maxCount: 3,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 3 } },
          decay: { mode: 'none', timing: 'turn_end', amount: 0 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          // "使自身基础攻击技能造成的伤害+(层数×10)%" —— 复用引擎既有的 powerFromCount 通道
          powerFromCount: { per: 1, mult: 10, cap: 30 },
          events: [
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'deep_tear', count_base: 5, count_mode: 'fixed', potency_mode: 'fixed' }, condition: { type: 'none' } },
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'deep_tear', count_base: 5, count_mode: 'fixed', potency_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'tear_blade', op: '>=', value: 3 } },
            { trigger: 'turn_end', action: 'lose_sp', params: { value_mode: 'expression', value_formula: 'self.status.tear_blade.count * 15', kind: 'status' }, condition: { type: 'status_count', target: 'self', status_id: 'tear_blade', op: '>=', value: 1 } },
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'clash_power_up', potency_mode: 'expression', potency_formula: 'self.status.tear_blade.count', count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'blessing', op: '>=', value: 1 } },
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'pierce_power_up', potency_mode: 'expression', potency_formula: 'self.status.tear_blade.count', count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'despair', op: '>=', value: 1 } }
          ],
          description: "无法解除。回合开始获得5层[深泪](3层时额外+5); 回合结束失去(层数×15)点理智; 基础攻击技能伤害+(层数×10)%(最多+30%); 带[加护]时回合开始获得等层[拼点威力提升], 带[绝望]时改为等层[突刺威力提升]。(Wiki)" },
        // ★★★ Wiki《罗佳…泪锋之剑》4技能/强化4技能 原文 ★★★
        //   「回合结束时，若自身的[泪锋]层数低于3层，则使自身失去15点理智值并使自身获得1层[泪锋](每回合最多1次)」
        //   引擎没有"技能级 turn_end"调用点 —— 回合结束时拿不到"当前技能"。
        //   解法: 使用该技能时挂上本内部标记, 把结算挂在状态的 turn_end 事件上。
        //   状态事件在 decayStatus **之前**触发 (battle_system.js:1269 vs :1300), 所以本回合内有效、回合结束即清除。
        //   注: 另一半「若自身带有[泪锋]，则额外失去(层数×15)点理智」由 tear_blade 状态自身实现(上方 :171)。
        { id: "knight_oath", name: "骑士誓约(内部结算)", category: "temporary", maxCount: 1,
          internal: true,   // ★ 2026-09-28: 引擎内部结算标记 —— 不进玩家状态栏 / 效果编辑器下拉
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 1 } },
          decay: { mode: 'clear_turn_end', timing: 'turn_end', amount: 1 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'turn_end', action: 'lose_sp', params: { value_base: 15, value_mode: 'fixed', kind: 'skill' }, condition: { type: 'status_count', target: 'self', status_id: 'tear_blade', op: '<', value: 3 } },
            { trigger: 'turn_end', action: 'gain_status', params: { status_id: 'tear_blade', count_base: 1, count_mode: 'fixed', potency_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'tear_blade', op: '<', value: 3 } }
          ],
          description: "内部标记: 本回合使用了[骑士的信条]/[磨灭的自尊]。回合结束时若[泪锋]低于3层, 则失去15点理智并获得1层[泪锋]。(Wiki 罗佳泪锋之剑 pageid 53757)" },
        // ★★★ Wiki《罗佳 摧毁、撕裂、刺穿》(被动 id 1091304) 段3 的"回合末抬理智"承接状态 ★★★
        //   原文:「触发该效果时，若回合结束时自身的理智值低于0点，则使自身的理智值**恢复为0点**
        //          (解除自身的恐慌或E.G.O侵蚀)，随后使自身**恢复30点理智值**」
        //   实现: 触发段3 的当回合给自身挂本标记; 回合结束时若 SP<0 → 用 heal_sp 补到 30。
        //   为什么用 heal_sp 而不是 set_sp: 只有 adjustSP 会在收尾处按阈值**解除 panic_full/panic_low**,
        //   set_sp 只改数值、不清恐慌状态。而"恢复为0点(解除恐慌)随后+30"合计正是"补到 30"。
        { id: "tear_release", name: "深泪释放(内部结算)", category: "temporary", maxCount: 1,
          internal: true,   // ★ 2026-09-28: 引擎内部结算标记 —— 不进玩家状态栏 / 效果编辑器下拉
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 1 } },
          decay: { mode: 'clear_turn_end', timing: 'turn_end', amount: 1 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'turn_end', action: 'heal_sp',
              params: { value_mode: 'expression', value_formula: '30 - self.sp', kind: 'forced' },
              condition: { type: 'stat', target: 'self', stat: 'sp', op: '<', value: 0 } }
          ],
          description: "内部标记: 本回合触发过[泪锋]3层的释放效果。回合结束时若理智值<0, 则理智归0(解除恐慌)并恢复30点, 即补到30。(Wiki 罗佳泪锋之剑 1091304)" },
        // ★★★ Wiki 奥提斯「成群之兔」(支援被动, id 1111221) 的载体状态 ★★★
        //   原文:「速度值最高的1名友方单位攻击带有[破裂]的目标时，造成的伤害+10%；
        //         下回合使该友方单位获得1层[迅捷](每回合最多1次)」
        //   实现: 支援被动把这个标记挂给速度最高的队友, 之后**由该队友自己出手时**的
        //         on_use 事件结算 —— 状态事件跟随持有者, 天然实现跨单位效果, 不必新增全局钩子。
        { id: "rabbit_swarm", name: "成群之兔(支援)", category: "temporary", maxCount: 1,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 1 } },
          decay: { mode: 'clear_turn_end', timing: 'turn_end', amount: 1 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'on_use', action: 'mod_damage_mult', params: { value_base: 10, value_mode: 'fixed' },
              condition: { type: 'status_count', target: 'target', status_id: 'rupture', op: '>=', value: 1 } }
          ],
          description: "支援被动[成群之兔]的载体: 出手时若目标带有[破裂], 使本次伤害+10%。(Wiki 奥提斯黑兽-卯 被动 id 1111221)" },
        // ★★★ Wiki 浮士德「快刀」(支援被动, id 1021221) 的载体状态 ★★★
        //   原文:「速度值最高的1名友方单位**造成[破裂]伤害时**，下回合使其获得1层[攻击等级提升]
        //          (每回合最多3次)」
        //   实现: 同「成群之兔」——标记挂给"速度最高的友方", 由该队友自己的 on_hit 结算。
        //   判据用 rupture_dealt (本枚硬币**实际打出了破裂伤害**), 而不是"目标破裂层数≥1":
        //   后者在最后一层破裂被消耗的那一刻会判负, 恰好漏掉"造成破裂伤害"本身。
        { id: "fast_blade", name: "快刀(支援)", category: "temporary", maxCount: 1,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 1 } },
          decay: { mode: 'clear_turn_end', timing: 'turn_end', amount: 1 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'on_hit', action: 'gain_status_next_turn',
              params: { status_id: 'attack_up', potency_base: 1, potency_mode: 'fixed',
                        count_mode: 'fixed', per_turn_max: 3 },
              condition: { type: 'rupture_dealt', op: '==', value: 1 } }
          ],
          description: "支援被动[快刀]的载体: 造成[破裂]伤害时, 下回合获得1层[攻击等级提升](每回合最多3次)。(Wiki 浮士德黑兽-卯魁首 被动 id 1021221)" },
        // ★★★ Wiki 默尔索「猛虎暴跃」(支援被动, id 1051221) 的载体状态 ★★★
        //   原文(4阶):「速度值最高的1名友方单位使用**消耗[弹药]的技能**时，若其速度值高于目标
        //          至少3点，则使该友方单位造成的伤害+(与目标的速度差×3)%(最多+15%)」
        //          (1阶为 ×2% / 最多+10%; 本模拟器统一按 4阶 取值, 与既有技能/被动的口径一致)
        //          「(该效果不会对**完全不带有[弹药]效果**的单位生效，但会对带有[弹药]效果
        //            但[弹药]数为0的单位生效)」
        //   实现: "消耗弹药的技能"用 skill_uses_ammo 判定 (看技能是否带 ammoCost, 与剩余弹药无关)
        //         —— 这不带弹药的单位根本用不出这类技能, 原文那半句自然满足。
        { id: "fierce_leap", name: "猛虎暴跃(支援)", category: "temporary", maxCount: 1,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 1 } },
          decay: { mode: 'clear_turn_end', timing: 'turn_end', amount: 1 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'on_use', action: 'mod_damage_mult',
              params: { value_mode: 'stat_diff', value_stat: 'speed_diff', value_per_stack: 1,
                        value_multiplier: 3, value_max_limit: 15 },
              condition: { type: 'all', conds: [
                { type: 'skill_uses_ammo', op: '==', value: 1 },
                { type: 'stat', target: 'self', stat: 'speed_diff', op: '>=', value: 3 } ] } }
          ],
          description: "支援被动[猛虎暴跃]的载体: 使用消耗[弹药]的技能且速度高于目标≥3时, 伤害+(速度差×3)%(最多+15%)。(Wiki 默尔索拇指东部指挥官IIII 被动 id 1051221, 4阶)" },
        // ★★★ Wiki 罗佳「为所有绝望之人…」(支援被动, id 1091321) 的载体状态 ★★★
        //   原文:「战斗开始时，适用于**最先编入的友方单位**; 若其理智值不高于-15点，
        //          则使其**减算硬币技能**的最终威力+1」
        //   4阶强化: 「若其理智值不高于-30点，**改为**使其减算硬币技能的最终威力+1，
        //             造成的伤害+15%」
        //   实现: 标记在 combat_start 挂给队伍第一位 (gain_status_first_ally), 且**不过期**
        //         (支援被动是整场战斗生效); 由持有者出手时的 on_use 结算。
        //         "-30 改为"在引擎里等价于"两条同时成立"(威力+1 相同, 再额外 +15% 伤害)。
        { id: "despair_oath", name: "为所有绝望之人(支援)", category: "temporary", maxCount: 1,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 1 } },
          decay: { mode: 'none', timing: 'turn_end', amount: 0 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'on_use', action: 'mod_final_power', params: { value_base: 1, value_mode: 'fixed' },
              condition: { type: 'all', conds: [
                { type: 'skill_uses_minus_coin', op: '==', value: 1 },
                { type: 'stat', target: 'self', stat: 'sp', op: '<=', value: -15 } ] } },
            { trigger: 'on_use', action: 'mod_damage_mult', params: { value_base: 15, value_mode: 'fixed' },
              condition: { type: 'all', conds: [
                { type: 'skill_uses_minus_coin', op: '==', value: 1 },
                { type: 'stat', target: 'self', stat: 'sp', op: '<=', value: -30 } ] } }
          ],
          description: "支援被动[为所有绝望之人…]的载体: 减算硬币技能最终威力+1 (SP≤-15); SP≤-30 时再 +15% 伤害。(Wiki 罗佳泪锋之剑 被动 id 1091321)" },
        // ★★★ Wiki《加护》(pageid 54171) 原文 —— 类型:正面 / 属性:无法解除(阵亡·撤退时解除) ★★★
        //   · 回合开始时，自身每带有8点理智值，使自身获得1层[守护之剑](最多5层)
        //   · 拼点结束时，使目标增加2级[沉沦]强度(每回合最多1次)
        //   · 受到攻击时，使攻击者增加2级[沉沦]强度(每回合最多1次)
        //   · 自身每带有20点理智值，令以上效果增加的[沉沦]强度额外+1级(最多+2)
        //   · 自身使用加算硬币技能作为基础攻击技能
        //   ⚠⚠ 原先**只实现了最后一条**(而且那条还是在 battle_system 里按 SP 硬判的) ——
        //      前四条全缺, 于是"守护之剑"永远不会自然增长, 罗佳整套双剑机制等于空转。
        //      [加护]/[绝望] 的互斥由被动 1091302 在回合开始处处理。
        { id: "blessing", name: "加护", category: "resource", maxCount: 1,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 1 } },
          decay: { mode: 'none', timing: 'turn_end', amount: 0 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'turn_start', action: 'gain_status',
              params: { status_id: 'guard_blade', potency_mode: 'fixed',
                        count_mode: 'expression', count_formula: 'min(5, floor(self.sp / 8))' },
              condition: { type: 'stat', target: 'self', stat: 'sp', op: '>=', value: 8 } },
            // 「每带有20点理智值，令以上效果的沉沦强度额外+1级(最多+2)」→ 2 + min(2, floor(sp/20))
            { trigger: 'on_clash_end', action: 'apply_status',
              params: { status_id: 'sinking', count_mode: 'fixed',
                        potency_mode: 'expression',
                        potency_formula: '2 + min(2, floor(self.sp / 20))', per_turn_max: 1 },
              condition: { type: 'none' } },
            // 「受到攻击时，使攻击者增加2级沉沦强度」—— 承受者侧触发, target 即攻击者
            { trigger: 'on_hit_taken', action: 'apply_status',
              params: { status_id: 'sinking', count_mode: 'fixed',
                        potency_mode: 'expression',
                        potency_formula: '2 + min(2, floor(self.sp / 20))', per_turn_max: 1 },
              condition: { type: 'none' } }
          ],
          description: "正面/无法解除。回合开始时每8点理智→1层[守护之剑](最多5层); 拼点结束时使目标+2级[沉沦]强度(每回合1次); 受到攻击时使攻击者+2级[沉沦]强度(每回合1次); 每20点理智令上述沉沦强度额外+1级(最多+2); 使用加算硬币技能作为基础攻击技能。(Wiki)" },
        // ★★★ Wiki《绝望》(pageid 54173) 原文 —— 类型:正面 / 属性:无法解除(阵亡·撤退时解除) ★★★
        //   · 回合开始时，自身每带有-8点理智值，使自身获得1层[穿刺之剑](最多5层)
        //   · 拼点结束时，对目标施加1层[沉沦](每回合最多1次)
        //   · 自身基础攻击技能的首枚硬币命中时，对目标施加1层[沉沦](每回合最多1次)
        //   · 自身每带有-20点理智值，令以上效果施加的[沉沦]层数额外+1层(最多+2)
        //   · 自身使用减算硬币技能作为基础攻击技能
        { id: "despair", name: "绝望", category: "resource", maxCount: 1,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 1 } },
          decay: { mode: 'none', timing: 'turn_end', amount: 0 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'turn_start', action: 'gain_status',
              params: { status_id: 'pierce_blade', potency_mode: 'fixed',
                        count_mode: 'expression', count_formula: 'min(5, floor((0 - self.sp) / 8))' },
              condition: { type: 'stat', target: 'self', stat: 'sp', op: '<=', value: -8 } },
            // 「每带有-20点理智值，令以上效果的沉沦层数额外+1层(最多+2)」→ 1 + min(2, floor(-sp/20))
            { trigger: 'on_clash_end', action: 'apply_status',
              params: { status_id: 'sinking', potency_mode: 'fixed',
                        count_mode: 'expression',
                        count_formula: '1 + min(2, floor((0 - self.sp) / 20))', per_turn_max: 1 },
              condition: { type: 'none' } },
            { trigger: 'on_hit', action: 'apply_status',
              params: { status_id: 'sinking', potency_mode: 'fixed',
                        count_mode: 'expression',
                        count_formula: '1 + min(2, floor((0 - self.sp) / 20))', per_turn_max: 1 },
              condition: { type: 'all', conds: [
                  { type: 'coin_is_first', op: '==', value: 1 },
                  { type: 'skill_type', skill_type: 'attack', op: '==', value: 1 } ] } }
          ],
          description: "正面/无法解除。回合开始时每-8点理智→1层[穿刺之剑](最多5层); 拼点结束时对目标施加1层[沉沦](每回合1次); 基础攻击技能首枚硬币命中时对目标施加1层[沉沦](每回合1次); 每-20点理智令上述沉沦层数额外+1层(最多+2); 使用减算硬币技能作为基础攻击技能。(Wiki)" },
        { id: "tiger_bullet", name: "虎标弹", category: "resource", maxCount: 12, description: "特殊弹药。最大12。消耗后累计弹药计数" },
        { id: "fierce_bullet", name: "猛虎标弹", category: "resource", maxCount: 8, description: "特殊弹药。最大8。适用于虎标弹效果" },
        { id: "heaven_retreat", name: "天退星", category: "resource", maxCount: 1, description: "速度+1。speed_diff≥3→伤害+(diff×2.5)%(max20%)。震颤额外+1。总弹药≥8→转化为心-天退星" },
        // ★★★ Wiki《心-天退星》(pageid 52920) 原文: 正面 / 无法解除
        //   · 回合开始时，自身每失去15%的体力，使自身获得1层[伤害强化]与1层[威力提升](分别最多5层)
        //   · 令技能使敌方单位增加的震颤强度额外+3级，施加的震颤层数额外+1层
        //   · 若自身的速度值高于目标至少3点，则使自身造成的伤害+(速度差×5)%(最多+20%)
        //   · "二连斩-爆"与"三连击-爆"的最后一枚硬币转化为[不可摧毁的硬币]
        //   注: 原 description 写的是"速度+3 / 伤害+(diff×5)%(max40%) / 震颤额外+2", 与 Wiki 不符, 已按 Wiki 更正。
        { id: "heart_heaven", name: "心-天退星", category: "resource", maxCount: 1,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 1 } },
          decay: { mode: 'none', timing: 'turn_end', amount: 0 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'dmg_up', potency_mode: 'expression', potency_formula: 'min(floor((self.max_hp - self.hp) / (self.max_hp * 0.15)), 5)', count_mode: 'fixed' }, condition: { type: 'none' } },
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'power_up', potency_mode: 'expression', potency_formula: 'min(floor((self.max_hp - self.hp) / (self.max_hp * 0.15)), 5)', count_mode: 'fixed' }, condition: { type: 'none' } }
          ],
          description: "无法解除。回合开始时自身每失去15%体力获得1层[伤害强化]与1层[威力提升](各最多5层); 令技能使敌方增加的震颤强度额外+3级、层数额外+1层; 速度高于目标≥3点时伤害+(速度差×5)%(最多+20%); 二连斩-爆/三连击-爆的最后一枚硬币转为不可摧毁。(Wiki)" },
        // ★★★ Wiki《过热》(pageid 52916) 原文: 负面 / 无法解除
        //   · 最大值：5
        //   · 回合开始时，对自身施加层数相当于本效果层数的[拼点威力降低]与[易损]
        //   · 回合结束时，解除本效果
        //   注: 原 description 写的是"速度+2 / 拼点威力-总消耗/2 / 多重阈值效果", 与 Wiki 不符, 已按 Wiki 更正。
        { id: "overheat", name: "过热", category: "status", maxCount: 5,
          dims: { potency: { on: false, max: 0 }, count: { on: true, max: 5 } },
          decay: { mode: 'clear_turn_end', timing: 'turn_end', amount: 1 },
          settle: { trigger: 'flag_only' }, primary: 'count', schema: 2,
          events: [
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'clash_power_down', potency_mode: 'expression', potency_formula: 'self.status.overheat.count', count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'overheat', op: '>=', value: 1 } },
            { trigger: 'turn_start', action: 'gain_status', params: { status_id: 'fragile', potency_mode: 'expression', potency_formula: 'self.status.overheat.count', count_mode: 'fixed' }, condition: { type: 'status_count', target: 'self', status_id: 'overheat', op: '>=', value: 1 } }
          ],
          description: "最大值:5。回合开始时对自身施加层数相当于本效果层数的[拼点威力降低]与[易损]; 回合结束时解除。(Wiki)" }
    ];
};

window.createDefaultDB = function() {
    const fs = {
        name: "浮士德 黑兽-卯魁首", type: "HUMAN", level: 60, baseHp: 76, hpGrowth: 3.19,
        offenseOffset: 0, defenseVar: 3, speedMinBase: 4, speedMaxBase: 7,
        sourceUrl: "https://limbuscompany.wiki.gg/wiki/Mao_Faust", sourceStatus: "partial",
        staggerThresholds: "134",
        resistances: { slash: 0.5, pierce: 1.0, blunt: 2.0 },
        skills: [
            { name: "瞬步", type: "attack", dmgType: "slash", affinity: "sloth", basePower: 3, coinPower: 1, coinCount: 2, attackWeight: 1, effects: [
                { trigger:'on_use', action:'mod_coin_power', params:{value_base:1, value_mode:'fixed'}, condition:{type:'stat', target:'self', stat:'speed_diff', op:'>=', value:3}},
                { trigger:'on_use', action:'mod_coin_power', params:{value_mode:'status_potency', value_target:'target', value_status_id:'rupture', value_per_stack:4, value_max_limit:1}, condition:{type:'status_potency', status_id:'rupture', target:'target', op:'>=', value:4}},
                { trigger:'on_clash_win', action:'apply_status', params:{status_id:'rupture', potency_base:0, potency_mode:'fixed', count_base:1, count_mode:'fixed'}, condition:{type:'none'}}
            ], coins: [
                { coinType:'plus', isIndestructible:false, coinPower:1, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'rupture', potency_base:1, potency_mode:'fixed'}, condition:{type:'none'}}] },
                { coinType:'plus', isIndestructible:false, coinPower:1, effects:[
                    { trigger:'on_hit', action:'apply_status', params:{status_id:'rupture', potency_base:0, potency_mode:'fixed', count_base:1, count_mode:'fixed'}, condition:{type:'none'}},
                    { trigger:'on_hit', action:'trigger_reuse_coin', params:{chance:100, max_times:1, per_skill_max:1}, condition:{type:'stat', target:'self', stat:'speed', op:'>=', value:10}}
                ] }
            ] },
            { name: "我将开拓道路，主公。", type: "attack", dmgType: "slash", affinity: "pride", basePower: 4, coinPower: 2, coinCount: 2, attackWeight: 1, effects: [
                { trigger:'on_use', action:'mod_coin_power', params:{value_base:1, value_mode:'fixed'}, condition:{type:'stat', target:'self', stat:'speed_diff', op:'>=', value:3}},
                { trigger:'on_use', action:'mod_coin_power', params:{value_mode:'status_potency', value_target:'target', value_status_id:'rupture', value_per_stack:4, value_max_limit:1}, condition:{type:'status_potency', status_id:'rupture', target:'target', op:'>=', value:4}},
                { trigger:'on_use', action:'gain_status', params:{status_id:'haste', potency_base:2, potency_mode:'fixed'}, condition:{type:'none'}},
                { trigger:'on_clash_win', action:'apply_status', params:{status_id:'rupture', potency_base:0, potency_mode:'fixed', count_base:1, count_mode:'fixed'}, condition:{type:'none'}}
            ], coins: [
                { coinType:'plus', isIndestructible:false, coinPower:2, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'rupture', potency_base:0, potency_mode:'fixed', count_base:1, count_mode:'fixed'}, condition:{type:'none'}}] },
                { coinType:'plus', isIndestructible:false, coinPower:2, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'rupture', potency_base:1, potency_mode:'fixed'}, condition:{type:'none'}}] }
            ] },
            { name: "目不能追，耳未可及。", type: "attack", dmgType: "slash", affinity: "gluttony", basePower: 5, coinPower: 3, coinCount: 3, attackWeight: 1,
              replaceSkill: "黑兽-卯 奥义-云解显现", replaceCondition: { type:'status_count', target:'self', op:'>=', value:10, status_id:'heaven_star_blade'},
              effects: [
                { trigger:'on_use', action:'mod_coin_power', params:{value_mode:'stat_diff', value_stat:'speed_diff', value_per_stack:2, value_max_limit:2}, condition:{type:'stat', target:'self', stat:'speed_diff', op:'>=', value:2}},
                { trigger:'on_use', action:'mod_coin_power', params:{value_mode:'status_potency', value_target:'target', value_status_id:'rupture', value_per_stack:15, value_max_limit:1}, condition:{type:'status_potency', status_id:'rupture', target:'target', op:'>=', value:15}},
                { trigger:'on_use', action:'gain_status', params:{status_id:'foot_power_u', potency_base:3, potency_mode:'fixed', count_base:3, count_mode:'fixed'}, condition:{type:'none'}},
                { trigger:'on_use_before', action:'gain_status', params:{status_id:'cover_defense', potency_base:0, potency_mode:'fixed', count_base:1, count_mode:'fixed'}, condition:{type:'none'}},
                { trigger:'on_clash_win', action:'apply_status', params:{status_id:'rupture', potency_base:0, potency_mode:'fixed', count_base:2, count_mode:'fixed'}, condition:{type:'none'}}
            ], coins: [
                { coinType:'plus', isIndestructible:false, coinPower:3, effects:[
                    { trigger:'on_hit', action:'apply_status', params:{status_id:'rupture', potency_base:0, potency_mode:'fixed', count_base:1, count_mode:'fixed'}, condition:{type:'none'}},
                    { trigger:'on_hit', action:'apply_status', params:{status_id:'curse_haste', potency_base:0, potency_mode:'fixed', count_base:3, count_mode:'fixed'}, condition:{type:'none'}}
                ] },
                { coinType:'plus', isIndestructible:false, coinPower:3, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'rupture', potency_base:1, potency_mode:'fixed'}, condition:{type:'none'}}] },
                { coinType:'plus', isIndestructible:false, coinPower:3, effects:[
                    { trigger:'on_hit', action:'apply_status', params:{status_id:'rupture', potency_base:3, potency_mode:'fixed'}, condition:{type:'none'}},
                    { trigger:'on_hit', action:'trigger_reuse_coin', params:{chance:100, max_times:1, per_skill_max:1}, condition:{type:'stat', target:'self', stat:'speed', op:'>=', value:10}}
                ] }
            ] },
            { name: "黑兽-卯 奥义-云解显现", type: "attack", dmgType: "slash", affinity: "gluttony", basePower: 5, coinPower: 4, coinCount: 3, attackWeight: 1, effects: [
                { trigger:'on_use', action:'mod_coin_power', params:{value_mode:'stat_diff', value_stat:'speed_diff', value_per_stack:2, value_max_limit:2}, condition:{type:'stat', target:'self', stat:'speed_diff', op:'>=', value:2}},
                { trigger:'on_use', action:'mod_coin_power', params:{value_mode:'status_potency', value_target:'target', value_status_id:'rupture', value_per_stack:10, value_max_limit:2}, condition:{type:'status_potency', status_id:'rupture', target:'target', op:'>=', value:10}},
                { trigger:'on_use', action:'gain_status', params:{status_id:'foot_power_u', potency_base:3, potency_mode:'fixed', count_base:3, count_mode:'fixed'}, condition:{type:'none'}},
                { trigger:'on_use', action:'gain_status', params:{status_id:'poise', potency_base:20, potency_mode:'fixed', count_base:0, count_mode:'fixed'}, condition:{type:'stat', target:'self', stat:'speed', op:'>=', value:10}},
                { trigger:'on_use', action:'gain_status', params:{status_id:'poise', potency_base:0, potency_mode:'fixed', count_base:4, count_mode:'fixed'}, condition:{type:'status_count', target:'self', status_id:'poise', op:'<', value:4}},
                { trigger:'on_clash_win', action:'apply_status', params:{status_id:'rupture', potency_base:0, potency_mode:'fixed', count_base:2, count_mode:'fixed'}, condition:{type:'none'}},
                { trigger:'after_attack', action:'consume_status', params:{status_id:'heaven_star_blade', count_base:10, count_mode:'fixed'}, condition:{type:'none'}}
            ], coins: [
                { coinType:'plus', isIndestructible:false, coinPower:4, effects:[
                    { trigger:'on_hit', action:'apply_status', params:{status_id:'rupture', potency_base:0, potency_mode:'fixed', count_base:1, count_mode:'fixed'}, condition:{type:'none'}},
                    { trigger:'on_hit', action:'apply_status', params:{status_id:'curse_break', potency_base:0, potency_mode:'fixed', count_base:3, count_mode:'fixed'}, condition:{type:'none'}},
                    { trigger:'on_hit', action:'apply_status', params:{status_id:'curse_haste', potency_base:0, potency_mode:'fixed', count_base:3, count_mode:'fixed'}, condition:{type:'none'}}
                ] },
                { coinType:'plus', isIndestructible:false, coinPower:4, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'rupture', potency_base:1, potency_mode:'fixed'}, condition:{type:'none'}}] },
                { coinType:'plus', isIndestructible:false, coinPower:4, effects:[
                    { trigger:'on_hit', action:'apply_status', params:{status_id:'rupture', potency_base:3, potency_mode:'fixed'}, condition:{type:'none'}},
                    { trigger:'on_hit', action:'trigger_reuse_coin', params:{chance:100, max_times:1, per_skill_max:1}, condition:{type:'stat', target:'self', stat:'speed', op:'>=', value:10}}
                ] }
            ] },
            { name: "遵命", type: "counter", subtype:"enhanced", dmgType: "slash", affinity: "gluttony", basePower: 5, coinPower: 2, coinCount: 2, attackWeight: 1, effects: [
                { trigger:'on_use', action:'gain_status', params:{status_id:'foot_power_u', potency_base:3, potency_mode:'fixed', count_base:3, count_mode:'fixed'}, condition:{type:'none'}},
                { trigger:'on_use_before', action:'gain_status', params:{status_id:'cover_defense', potency_base:0, potency_mode:'fixed', count_base:1, count_mode:'fixed'}, condition:{type:'none'}}
            ], coins: [
                { coinType:'plus', isIndestructible:false, coinPower:2, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'rupture', potency_base:1, potency_mode:'fixed'}, condition:{type:'none'}}] },
                { coinType:'plus', isIndestructible:false, coinPower:2, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'rupture', potency_base:1, potency_mode:'fixed'}, condition:{type:'none'}}] }
            ] },
            { name: "超速护卫", type: "guard", subtype:"enhanced", dmgType: "slash", affinity: "gluttony", basePower: 4, coinPower: 2, coinCount: 1, attackWeight: 1,
              replaceSkill: "黑兽-卯 奥义-云解显现", replaceCondition: { type:'status_count', target:'self', op:'>=', value:10, status_id:'heaven_star_blade'},
              effects: [
                { trigger:'on_use', action:'gain_status', params:{status_id:'protection', potency_base:2, potency_mode:'fixed'}, condition:{type:'none'}}
                // 原有 `on_use_before/mod_offense_level {value_base:0, value_mode:'fixed'}` 已删除：
                //   守备技能的攻击等级修正恒 0 = 空壳（恒不生效）。Wiki 4阶该技能的等级条款是
                //   「每累计失去体力上限 10% → **防御等级** +1(最多+6)」，已由下方 `mod_defense_level`
                //   表达式承接（见 (5) 号 Wiki 校正块）。哨兵：`tests/verify-effects-noop.mjs`
            ], coins: [
                { coinType:'plus', isIndestructible:true, coinPower:2, effects:[] }
            ] }
        ],
        passives: [
            { name: "天究星", effects: [
                { trigger:'turn_start', action:'gain_status', params:{status_id:'haste', potency_base:1, potency_mode:'fixed'}, condition:{type:'status_count', target:'self', status_id:'heaven_star_blade', op:'>=', value:10}}
            ] },
            { name: "黑兽化【卯】/卯魁首", effects: [
                // ★★★ R17 修正: 「使自身造成的伤害+X%」类**持有型**被动必须挂在**伤害时点**。
                //   原先挂 turn_start: processTurnStart(u, null) 的 target 是 null → speed_diff 条件恒 0,
                //   实战中从未生效(测试直接传 target 才是绿的, 典型 R12/R06 复合)。
                //   改 on_before_hit: 有真实 target、发生在 applyDamage 之前、每枚硬币各判一次。
                //   Wiki 原文(pageid 75931 表, 1021202, trigger=持有):
                //   「若自身的速度值高于目标，则每高于目标1点，使自身造成的伤害+2%(最多+10%)」
                { trigger:'on_before_hit', action:'mod_damage_mult', params:{value_mode:'stat_diff', value_stat:'speed_diff', value_per_stack:1, value_max_limit:10, value_multiplier:2}, condition:{type:'stat', target:'self', stat:'speed_diff', op:'>=', value:1}},
                { trigger:'on_hit', action:'gain_status', params:{status_id:'heaven_star_blade', potency_base:0, potency_mode:'fixed', count_base:1, count_mode:'fixed'}, condition:{type:'none'}}
            ] }
        ]
    };
    // ★★★ Wiki 校正 (灰机 Wiki《浮士德黑兽-卯魁首》4阶) ★★★
    //   原数据把「修正值(攻击等级修正)」那一列填进了 coinPower, 导致硬币威力偏小:
    //     技能1 瞬步 3+(4)×2 / 技能2 我将开拓道路 4+(6)×2 / 技能3 目不能追 5+(4)×3
    //     技能5 云解显现 5+(4)×3 / 技能4 遵命 5+(4)×2
    //   同时按 Wiki 的「修正值」补上 offenseOffset (= +1/+2/+3/+4/+2)。
    [ [4, 1], [6, 2], [4, 3], [4, 4], [4, 2] ].forEach(([cp, off], i) => {
        const sk = fs.skills[i];
        if (!sk) return;
        sk.coinPower = cp;
        sk.offenseOffset = off;
        (sk.coins || []).forEach(c => { c.coinPower = cp; });
    });
    const ry = { name:"良秀 黑兽-卯", type:"HUMAN", level:60, baseHp:69, hpGrowth:2.34, offenseOffset:0, defenseVar:-2, speedMinBase:3, speedMaxBase:7, staggerThresholds:"136, 73", resistances:{slash:0.5,pierce:1.0,blunt:2.0}, skills:[{ name:"瞬步",type:"attack",dmgType:"slash",affinity:"lust",basePower:3,coinPower:1,coinCount:2,attackWeight:1,effects:[{ trigger:'on_use',action:'mod_coin_power',params:{value_base:1,value_mode:'fixed'},condition:{type:'stat',target:'self',stat:'speed_diff',op:'>=',value:3}},{ trigger:'on_use',action:'mod_coin_power',params:{value_mode:'status_potency',value_target:'target',value_status_id:'rupture',value_per_stack:4,value_max_limit:1},condition:{type:'status_potency',status_id:'rupture',target:'target',op:'>=',value:4}},{ trigger:'on_clash_win',action:'apply_status',params:{status_id:'rupture',potency_base:0,potency_mode:'fixed',count_base:1,count_mode:'fixed'},condition:{type:'none'}}],coins:[{ coinType:'plus',coinPower:1,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:1,potency_mode:'fixed'},condition:{type:'none'}}]},{ coinType:'plus',coinPower:1,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:0,potency_mode:'fixed',count_base:1,count_mode:'fixed'},condition:{type:'none'}},{ trigger:'on_hit',action:'trigger_reuse_coin',params:{chance:100,max_times:1,per_skill_max:1},condition:{type:'stat',target:'self',stat:'speed',op:'>=',value:10}}]}]},{ name:"如镌刻所示",type:"attack",dmgType:"slash",affinity:"gluttony",basePower:4,coinPower:2,coinCount:2,attackWeight:1,effects:[{ trigger:"on_use",action:"mod_damage_mult",params:{value_mode:"multiply",value_source_a:"speed_diff",value_source_b:"status_potency",value_status_id_b:"rupture",value_factor:1,value_max_limit:50},condition:{type:"stat",target:"self",stat:"speed_diff",op:">=",value:1}},{ trigger:'on_use',action:'mod_coin_power',params:{value_base:1,value_mode:'fixed'},condition:{type:'stat',target:'self',stat:'speed_diff',op:'>=',value:3}},{ trigger:'on_use',action:'mod_coin_power',params:{value_mode:'status_potency',value_target:'target',value_status_id:'rupture',value_per_stack:4,value_max_limit:1},condition:{type:'status_potency',status_id:'rupture',target:'target',op:'>=',value:4}},{ trigger:'on_use',action:'gain_status',params:{status_id:'haste',potency_base:2,potency_mode:'fixed'},condition:{type:'none'}},{ trigger:'on_clash_win',action:'apply_status',params:{status_id:'rupture',potency_base:0,potency_mode:'fixed',count_base:1,count_mode:'fixed'},condition:{type:'none'}}],coins:[{ coinType:'plus',coinPower:2,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:1,potency_mode:'fixed'},condition:{type:'none'}}]},{ coinType:'plus',coinPower:2,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:1,potency_mode:'fixed'},condition:{type:'none'}}]}]},{ name:"以镌刻诅咒之剑刺穿吧",type:"attack",dmgType:"slash",affinity:"pride",basePower:5,coinPower:4,coinCount:3,attackWeight:1,effects:[{ trigger:"on_use",action:"mod_damage_mult",params:{value_mode:"multiply",value_source_a:"speed_diff",value_source_b:"status_potency",value_status_id_b:"rupture",value_factor:1,value_max_limit:50},condition:{type:"stat",target:"self",stat:"speed_diff",op:">=",value:1}},{ trigger:'on_use',action:'mod_coin_power',params:{value_mode:'stat_diff',value_stat:'speed_diff',value_per_stack:2,value_max_limit:2},condition:{type:'stat',target:'self',stat:'speed_diff',op:'>=',value:2}},{ trigger:'on_use',action:'mod_coin_power',params:{value_mode:'status_potency',value_target:'target',value_status_id:'rupture',value_per_stack:15,value_max_limit:1},condition:{type:'status_potency',status_id:'rupture',target:'target',op:'>=',value:15}},{ trigger:'on_use',action:'gain_status',params:{status_id:'foot_power_u',potency_base:3,potency_mode:'fixed',count_base:3,count_mode:'fixed'},condition:{type:'none'}},{ trigger:'on_clash_win',action:'apply_status',params:{status_id:'rupture',potency_base:0,potency_mode:'fixed',count_base:2,count_mode:'fixed'},condition:{type:'none'}}],coins:[{ coinType:'plus',coinPower:4,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:0,potency_mode:'fixed',count_base:1,count_mode:'fixed'},condition:{type:'none'}},{ trigger:'on_hit',action:'apply_status',params:{status_id:'curse_haste',potency_base:0,potency_mode:'fixed',count_base:3,count_mode:'fixed'},condition:{type:'none'}}]},{ coinType:'plus',coinPower:4,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:1,potency_mode:'fixed'},condition:{type:'none'}}]},{ coinType:'plus',coinPower:4,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:3,potency_mode:'fixed'},condition:{type:'none'}},{ trigger:'on_hit',action:'trigger_reuse_coin',params:{chance:100,max_times:1,per_skill_max:1},condition:{type:'stat',target:'self',stat:'speed',op:'>=',value:10}}]}]},{ name:"脚力。解放。呵。",type:"counter",subtype:"enhanced",dmgType:"slash",affinity:"gluttony",basePower:5,coinPower:1,coinCount:1,attackWeight:1,effects:[{ trigger:'on_use',action:'gain_status',params:{status_id:'foot_power_u',potency_base:3,potency_mode:'fixed',count_base:3,count_mode:'fixed'},condition:{type:'none'}},{ trigger:'on_use',action:'mod_base_power',params:{value_mode:'stat_diff',value_stat:'speed_diff',value_per_stack:2,value_max_limit:2},condition:{type:'stat',target:'self',stat:'speed_diff',op:'>=',value:2}}],coins:[{ coinType:'plus',coinPower:1,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:0,potency_mode:'fixed',count_base:1,count_mode:'fixed'},condition:{type:'none'}}]}]}],passives:[{ name:"黑兽化【卯】",effects:[{ trigger:'on_before_hit',action:'mod_damage_mult',params:{value_base:5,value_mode:'fixed'},condition:{type:'status_count',target:'self',status_id:'foot_power_u',op:'>=',value:1}},{ trigger:'on_before_hit',action:'mod_damage_mult',params:{value_base:5,value_mode:'fixed'},condition:{type:'status_count',target:'target',status_id:'curse_haste',op:'>=',value:1}}]}]};
    const ot = { name:"奥提斯 黑兽-卯", type:"HUMAN", level:60, baseHp:69, hpGrowth:2.34, offenseOffset:0, defenseVar:-3, speedMinBase:3, speedMaxBase:7, staggerThresholds:"147, 84, 42", resistances:{slash:0.5,pierce:1.0,blunt:2.0}, skills:[{ name:"瞬步",type:"attack",dmgType:"slash",affinity:"sloth",basePower:4,coinPower:2,coinCount:2,attackWeight:1,effects:[{ trigger:'on_use',action:'mod_coin_power',params:{value_base:1,value_mode:'fixed'},condition:{type:'stat',target:'self',stat:'speed_diff',op:'>=',value:3}},{ trigger:'on_use',action:'mod_coin_power',params:{value_mode:'status_potency',value_target:'target',value_status_id:'rupture',value_per_stack:4,value_max_limit:1},condition:{type:'status_potency',status_id:'rupture',target:'target',op:'>=',value:4}}],coins:[{ coinType:'plus',coinPower:2,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:1,potency_mode:'fixed'},condition:{type:'none'}}]},{ coinType:'plus',coinPower:2,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:1,potency_mode:'fixed'},condition:{type:'none'}},{ trigger:'on_hit',action:'trigger_reuse_coin',params:{chance:100,max_times:1,per_skill_max:1},condition:{type:'stat',target:'self',stat:'speed',op:'>=',value:10}}]}]},{ name:"刺杀",type:"attack",dmgType:"slash",affinity:"gluttony",basePower:4,coinPower:3,coinCount:2,attackWeight:1,effects:[{ trigger:"on_use",action:"mod_damage_mult",params:{value_mode:"multiply",value_source_a:"speed_diff",value_source_b:"status_potency",value_status_id_b:"rupture",value_factor:1,value_max_limit:50},condition:{type:"stat",target:"self",stat:"speed_diff",op:">=",value:1}},{ trigger:"on_one_sided",action:"apply_status",params:{status_id:"rupture",potency_base:0,potency_mode:"fixed",count_base:1,count_mode:"fixed"},condition:{type:"none"}},{ trigger:'on_use',action:'mod_coin_power',params:{value_base:1,value_mode:'fixed'},condition:{type:'stat',target:'self',stat:'speed_diff',op:'>=',value:3}},{ trigger:'on_use',action:'mod_coin_power',params:{value_mode:'status_potency',value_target:'target',value_status_id:'rupture',value_per_stack:4,value_max_limit:1},condition:{type:'status_potency',status_id:'rupture',target:'target',op:'>=',value:4}}],coins:[{ coinType:'plus',coinPower:3,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:0,potency_mode:'fixed',count_base:1,count_mode:'fixed'},condition:{type:'none'}},{ trigger:'on_hit',action:'gain_status',params:{status_id:'haste',potency_base:1,potency_mode:'fixed'},condition:{type:'none'}}]},{ coinType:'plus',coinPower:3,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:0,potency_mode:'fixed',count_base:1,count_mode:'fixed'},condition:{type:'none'}}]}]},{ name:"刻咒杀剑",type:"attack",dmgType:"slash",affinity:"gloom",basePower:5,coinPower:5,coinCount:3,attackWeight:1,effects:[{ trigger:"on_use",action:"mod_damage_mult",params:{value_mode:"multiply",value_source_a:"speed_diff",value_source_b:"status_potency",value_status_id_b:"rupture",value_factor:1,value_max_limit:50},condition:{type:"stat",target:"self",stat:"speed_diff",op:">=",value:1}},{ trigger:"on_one_sided",action:"apply_status",params:{status_id:"rupture",potency_base:0,potency_mode:"fixed",count_base:2,count_mode:"fixed"},condition:{type:"none"}},{ trigger:'on_use',action:'mod_coin_power',params:{value_mode:'stat_diff',value_stat:'speed_diff',value_per_stack:2,value_max_limit:2},condition:{type:'stat',target:'self',stat:'speed_diff',op:'>=',value:2}},{ trigger:'on_use',action:'mod_coin_power',params:{value_mode:'status_potency',value_target:'target',value_status_id:'rupture',value_per_stack:15,value_max_limit:1},condition:{type:'status_potency',status_id:'rupture',target:'target',op:'>=',value:15}},{ trigger:'on_use',action:'gain_status',params:{status_id:'foot_power_u',potency_base:3,potency_mode:'fixed',count_base:3,count_mode:'fixed'},condition:{type:'none'}}],coins:[{ coinType:'plus',coinPower:5,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:1,potency_mode:'fixed'},condition:{type:'none'}},{ trigger:'on_hit',action:'apply_status',params:{status_id:'curse_haste',potency_base:0,potency_mode:'fixed',count_base:3,count_mode:'fixed'},condition:{type:'none'}}]},{ coinType:'plus',coinPower:5,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:1,potency_mode:'fixed'},condition:{type:'none'}}]},{ coinType:'plus',coinPower:5,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:1,potency_mode:'fixed'},condition:{type:'none'}},{ trigger:'on_hit',action:'trigger_reuse_coin',params:{chance:100,max_times:1,per_skill_max:1},condition:{type:'stat',target:'self',stat:'speed',op:'>=',value:10}}]}]},{ name:"部分黑兽化",type:"counter",subtype:"enhanced",dmgType:"slash",affinity:"gluttony",basePower:5,coinPower:0,coinCount:1,attackWeight:1,effects:[{ trigger:'on_use',action:'gain_status',params:{status_id:'foot_power_u',potency_base:3,potency_mode:'fixed',count_base:3,count_mode:'fixed'},condition:{type:'none'}},{ trigger:'on_use',action:'mod_base_power',params:{value_mode:'stat_diff',value_stat:'speed_diff',value_per_stack:2,value_max_limit:2},condition:{type:'stat',target:'self',stat:'speed_diff',op:'>=',value:2}}],coins:[{ coinType:'plus',coinPower:0,effects:[{ trigger:'on_hit',action:'apply_status',params:{status_id:'rupture',potency_base:0,potency_mode:'fixed',count_base:1,count_mode:'fixed'},condition:{type:'none'}}]}]}],passives:[{ name:"黑兽化【卯】",effects:[{ trigger:'on_before_hit',action:'mod_damage_mult',params:{value_mode:'status_count',value_target:'self',value_status_id:'foot_power_u',value_per_stack:20,value_max_limit:15},condition:{type:'status_count',target:'self',status_id:'foot_power_u',op:'>=',value:1}}]}]};
    // ★★★ Wiki 校正 (灰机 Wiki《良秀黑兽-卯》4阶) ★★★
    //   同浮士德: 原 coinPower 填成了「修正值」列。Wiki 4阶为
    //   瞬步 3+(4)×2 / 如镌刻所示 4+(6)×2 / 以镌刻诅咒之剑刺穿吧 5+(4)×3 / 脚力。解放。呵。 5+(8)×1
    [ [4, 1], [6, 2], [4, 4], [8, 1] ].forEach(([cp, off], i) => {
        const sk = ry.skills[i];
        if (!sk) return;
        sk.coinPower = cp;
        sk.offenseOffset = off;
        (sk.coins || []).forEach(c => { c.coinPower = cp; });
    });
    // ★★★ Wiki 校正 (灰机 Wiki《奥提斯黑兽-卯》4阶) ★★★
    //   同前两个: coinPower 被填成「修正值」。Wiki 4阶为
    //   瞬步 4+(3)×2 / 刺杀 4+(6)×2 / 刻咒杀剑 5+(4)×3 / 部分黑兽化 5+(7)×1
    //   (按技能名匹配, 避免技能顺序变化导致错位)
    const OT_FIX = { '瞬步': [3, 2], '刺杀': [6, 3], '刻咒杀剑': [4, 5], '部分黑兽化': [7, 0] };
    ot.skills.forEach((sk) => {
        const f = OT_FIX[sk.name];
        if (!f) return;
        sk.coinPower = f[0];
        sk.offenseOffset = f[1];
        (sk.coins || []).forEach(c => { c.coinPower = f[0]; });
    });
    const db = [fs, ry, ot, {
        name: "罗佳 泪锋之剑 EGO", type: "HUMAN", level: 60, baseHp: 90, hpGrowth: 3.14,
        offenseOffset: 0, defenseVar: 5, speedMinBase: 3, speedMaxBase: 7,
        staggerThresholds: "139",
        resistances: { slash: 1.0, pierce: 0.5, blunt: 2.0 },
        skills: [
            { name: "骑士的护佑 [加护]", type: "attack", dmgType: "pierce", affinity: "gloom", basePower: 4, coinPower: 1, coinCount: 2, attackWeight: 1, _spMode:"blessing", _spModeGroup:1, effects: [
                { trigger:'on_use', action:'mod_coin_power', params:{value_mode:'status_potency', value_target:'target', value_status_id:'sinking', value_per_stack:6, value_max_limit:1}, condition:{type:'status_potency', status_id:'sinking', target:'target', op:'>=', value:6}}
            ], coins: [
                { coinType:'plus', isIndestructible:false, coinPower:1, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:1, potency_mode:'fixed'}, condition:{type:'none'}}] },
                { coinType:'plus', isIndestructible:false, coinPower:1, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:1, potency_mode:'fixed'}, condition:{type:'none'}}] }
            ] },
            { name: "以正义之力 [加护]", type: "attack", dmgType: "pierce", affinity: "envy", basePower: 4, coinPower: 2, coinCount: 3, attackWeight: 1, _spMode:"blessing", _spModeGroup:2, effects: [
                { trigger:'on_use', action:'mod_coin_power', params:{value_mode:'status_potency', value_target:'target', value_status_id:'sinking', value_per_stack:6, value_max_limit:1}, condition:{type:'status_potency', status_id:'sinking', target:'target', op:'>=', value:6}}
            ], coins: [
                { coinType:'plus', isIndestructible:false, coinPower:2, effects:[] },
                { coinType:'plus', isIndestructible:false, coinPower:2, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:3, potency_mode:'fixed'}, condition:{type:'none'}}] },
                { coinType:'plus', isIndestructible:false, coinPower:2, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:0, potency_mode:'fixed', count_base:2, count_mode:'fixed'}, condition:{type:'none'}}] }
            ] },
            { name: "阿卡纳穿刺 [加护]", type: "attack", dmgType: "pierce", affinity: "pride", basePower: 5, coinPower: 3, coinCount: 3, attackWeight: 1, _spMode:"blessing", _spModeGroup:3, effects: [
                { trigger:'on_use', action:'mod_coin_power', params:{value_mode:'status_potency', value_target:'target', value_status_id:'sinking', value_per_stack:6, value_max_limit:1}, condition:{type:'status_potency', status_id:'sinking', target:'target', op:'>=', value:6}},
                { trigger:'on_use', action:'lose_sp', params:{value_base:10, value_mode:'fixed'}, condition:{type:'none'}},
                { trigger:'on_use', action:'consume_status', params:{status_id:'deep_tear', count_base:10, count_mode:'fixed', max_consume:20}, condition:{type:'status_count', target:'self', status_id:'deep_tear', op:'>=', value:10}},
                { trigger:'on_use', action:'mod_damage_mult', params:{value_mode:'consumed_amount', value_per_stack:1, value_max_limit:30}, condition:{type:'status_count', target:'self', status_id:'deep_tear', op:'>=', value:10}},
                { trigger:'on_use', action:'mod_base_power', params:{value_mode:'consumed_amount', value_per_stack:5, value_max_limit:4}, condition:{type:'status_count', target:'self', status_id:'deep_tear', op:'>=', value:10}}
            ], coins: [
                { coinType:'plus', isIndestructible:false, coinPower:3, effects:[] },
                { coinType:'plus', isIndestructible:false, coinPower:3, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:0, potency_mode:'fixed', count_base:3, count_mode:'fixed'}, condition:{type:'none'}}] },
                { coinType:'plus', isIndestructible:false, coinPower:3, effects:[{ trigger:'on_hit', action:'trigger_reuse_coin', params:{chance:100, max_times:1, per_turn_max:1}, condition:{type:'none'}}] }
            ] },
            { name: "骑士的信条 [可拼点防御]", type: "guard", subtype:"enhanced", dmgType: "pierce", affinity: "gloom", basePower: 3, coinPower: 1, coinCount: 1, attackWeight: 1, effects: [], coins: [
                { coinType:'plus', isIndestructible:true, coinPower:1, effects:[] }
            ] },
            { name: "磨灭的自尊 [可拼点反击]", type: "counter", subtype:"enhanced", dmgType: "pierce", affinity: "gloom", basePower: 12, coinPower: 2, coinCount: 2, attackWeight: 1, effects: [], coins: [
                { coinType:'minus', isIndestructible:true, coinPower:2, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:1, potency_mode:'fixed'}, condition:{type:'none'}}] },
                { coinType:'minus', isIndestructible:true, coinPower:2, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:2, potency_mode:'fixed'}, condition:{type:'none'}}] }
            ] },
            { name: "褪色的信条 [绝望]", type: "attack", dmgType: "pierce", affinity: "gloom", basePower: 10, coinPower: 3, coinCount: 2, attackWeight: 1, _spMode:"despair", _spModeGroup:1, effects: [
                { trigger:'on_use', action:'mod_final_power', params:{value_mode:'status_potency', value_target:'target', value_status_id:'sinking', value_per_stack:3, value_max_limit:3}, condition:{type:'status_potency', status_id:'sinking', target:'target', op:'>=', value:3}},
                { trigger:'on_use', action:'lose_sp', params:{value_base:7, value_mode:'fixed'}, condition:{type:'none'}}
            ], coins: [
                { coinType:'minus', isIndestructible:false, coinPower:3, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:2, potency_mode:'fixed'}, condition:{type:'none'}}] },
                { coinType:'minus', isIndestructible:false, coinPower:3, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:1, potency_mode:'fixed'}, condition:{type:'none'}}] }
            ] },
            { name: "以泪锋之剑 [绝望]", type: "attack", dmgType: "pierce", affinity: "envy", basePower: 16, coinPower: 4, coinCount: 3, attackWeight: 1, _spMode:"despair", _spModeGroup:2, effects: [
                { trigger:'on_use', action:'mod_final_power', params:{value_mode:'status_potency', value_target:'target', value_status_id:'sinking', value_per_stack:3, value_max_limit:3}, condition:{type:'status_potency', status_id:'sinking', target:'target', op:'>=', value:3}},
                { trigger:'on_use', action:'lose_sp', params:{value_base:10, value_mode:'fixed'}, condition:{type:'none'}}
            ], coins: [
                { coinType:'minus', isIndestructible:false, coinPower:4, effects:[] },
                { coinType:'minus', isIndestructible:false, coinPower:4, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:3, potency_mode:'fixed'}, condition:{type:'none'}}] },
                { coinType:'minus', isIndestructible:false, coinPower:4, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:2, potency_mode:'fixed', count_base:2, count_mode:'fixed'}, condition:{type:'none'}}] }
            ] },
            { name: "阿卡纳裂泪穿刺 [绝望]", type: "attack", dmgType: "pierce", affinity: "pride", basePower: 20, coinPower: 5, coinCount: 3, attackWeight: 1, _spMode:"despair", _spModeGroup:3, effects: [
                { trigger:'on_use', action:'mod_final_power', params:{value_mode:'status_potency', value_target:'target', value_status_id:'sinking', value_per_stack:3, value_max_limit:4}, condition:{type:'status_potency', status_id:'sinking', target:'target', op:'>=', value:3}},
                { trigger:'on_use', action:'lose_sp', params:{value_base:15, value_mode:'fixed'}, condition:{type:'none'}},
                { trigger:'on_use', action:'consume_status', params:{status_id:'deep_tear', count_base:10, count_mode:'fixed', max_consume:20}, condition:{type:'status_count', target:'self', status_id:'deep_tear', op:'>=', value:10}},
                { trigger:'on_use', action:'mod_damage_mult', params:{value_mode:'consumed_amount', value_per_stack:1, value_max_limit:60}, condition:{type:'status_count', target:'self', status_id:'deep_tear', op:'>=', value:10}},
                { trigger:'on_use', action:'mod_base_power', params:{value_mode:'consumed_amount', value_per_stack:5, value_max_limit:4}, condition:{type:'status_count', target:'self', status_id:'deep_tear', op:'>=', value:10}}
            ], coins: [
                { coinType:'minus', isIndestructible:false, coinPower:5, effects:[] },
                { coinType:'minus', isIndestructible:false, coinPower:5, effects:[{ trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:0, potency_mode:'fixed', count_base:4, count_mode:'fixed'}, condition:{type:'none'}}] },
                { coinType:'minus', isIndestructible:false, coinPower:5, effects:[
                    { trigger:'on_hit', action:'apply_status', params:{status_id:'sinking', potency_base:5, potency_mode:'fixed'}, condition:{type:'none'}, per_skill_max:1},
                    { trigger:'on_hit', action:'trigger_reuse_coin', params:{chance:100, max_times:1, per_turn_max:1}, condition:{type:'none'}}
                ] }
            ] }
        ],
        passives: [
            { name: "泪锋之剑-同步率警告", effects: [
                { trigger:'turn_start', action:'gain_status', params:{status_id:'haste', potency_base:1, potency_mode:'fixed'}, condition:{type:'none'}}
            ] },
            { name: "受叛骑士之私语", effects: [
                { trigger:'turn_start', action:'gain_status', params:{status_id:'protection', potency_base:1, potency_mode:'fixed'}, condition:{type:'stat', target:'self', stat:'sp', op:'>=', value:0}}
            ] }
        ]
    }, { name:"默尔索 拇指东部指挥官 IIII", type:"HUMAN", level:60, baseHp:82, hpGrowth:2.82, offenseOffset:0, defenseVar:2, speedMinBase:3, speedMaxBase:6, staggerThresholds:"163", resistances:{slash:1.0,pierce:0.5,blunt:2.0}, skills:[
{ name:"二连斩-爆", type:"attack", dmgType:"slash", affinity:"sloth", basePower:4, coinPower:3, coinCount:2, attackWeight:1, ammoType:"tiger_bullet", ammoCost:0, effects:[{ trigger:"on_use",action:"mod_final_power",params:{value_mode:"status_sum",value_status_id:"burn",value_status_id_b:"tremor",value_per_stack:4,value_max_limit:3},condition:{type:"none"}}], coins:[{ coinType:"plus",coinPower:3,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"tremor",potency_base:1,potency_mode:"fixed"},condition:{type:"none"}}]},{ coinType:"plus",coinPower:3,ammoCost:1,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"tremor",potency_base:2,potency_mode:"fixed"},condition:{type:"none"}},{ trigger:"on_hit",action:"apply_status",params:{status_id:"burn",potency_base:2,potency_mode:"fixed"},condition:{type:"none"}}]}]},
{ name:"三连击-爆", type:"attack", dmgType:"slash", affinity:"lust", basePower:4, coinPower:4, coinCount:3, attackWeight:1, ammoType:"tiger_bullet", ammoCost:0, effects:[{ trigger:"on_use",action:"mod_final_power",params:{value_mode:"status_sum",value_status_id:"burn",value_status_id_b:"tremor",value_per_stack:4,value_max_limit:4},condition:{type:"none"}}], coins:[{ coinType:"plus",coinPower:4,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"tremor",potency_base:1,potency_mode:"fixed"},condition:{type:"none"}}]},{ coinType:"plus",coinPower:4,ammoCost:1,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"tremor",potency_base:2,potency_mode:"fixed"},condition:{type:"none"}},{ trigger:"on_hit",action:"apply_status",params:{status_id:"burn",potency_base:2,potency_mode:"fixed"},condition:{type:"none"}}]},{ coinType:"plus",coinPower:4,ammoCost:1,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"tremor",potency_base:0,potency_mode:"fixed",count_base:2,count_mode:"fixed"},condition:{type:"none"}},{ trigger:"on_hit",action:"apply_status",params:{status_id:"burn",potency_base:0,potency_mode:"fixed",count_base:2,count_mode:"fixed"},condition:{type:"none"}},{ trigger:"on_hit",action:"burst_tremor",params:{factor:1.0},condition:{type:"status_count",target:"target",status_id:"tremor",op:">=",value:3}}]}]},
{ name:"快刀乱麻", type:"attack", dmgType:"blunt", affinity:"wrath", basePower:5, coinPower:5, coinCount:3, attackWeight:1, ammoType:"tiger_bullet", ammoCost:0, replaceSkill:"超绝猛虎杀击乱斩", replaceCondition:{type:"status_count",target:"self",status_id:"fierce_bullet",op:">=",value:1}, effects:[{ trigger:"on_use",action:"mod_coin_power",params:{value_mode:"status_sum",value_status_id:"burn",value_status_id_b:"tremor",value_per_stack:8,value_max_limit:2},condition:{type:"none"}}], coins:[{ coinType:"plus",coinPower:5,ammoCost:1,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"tremor",potency_base:3,potency_mode:"fixed"},condition:{type:"none"}},{ trigger:"on_hit",action:"apply_status",params:{status_id:"burn",potency_base:3,potency_mode:"fixed"},condition:{type:"none"}}]},{ coinType:"plus",coinPower:5,ammoCost:1,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"tremor",potency_base:0,potency_mode:"fixed",count_base:3,count_mode:"fixed"},condition:{type:"none"}},{ trigger:"on_hit",action:"apply_status",params:{status_id:"burn",potency_base:0,potency_mode:"fixed",count_base:3,count_mode:"fixed"},condition:{type:"none"}}]},{ coinType:"plus",coinPower:5,ammoCost:1,effects:[{ trigger:"on_coin_toss",action:"mod_coin_dmg",params:{value_base:50,value_mode:"fixed"},condition:{type:"ammo_used",op:"==",value:1}},{ trigger:"on_hit",action:"convert_tremor",params:{variant:"tremor_sear",factor:1.0},condition:{type:"none"}},{ trigger:"on_hit",action:"burst_tremor",params:{factor:1.0},condition:{type:"status_count",target:"target",status_id:"tremor",op:">=",value:1}}]}]},
{ name:"超绝猛虎杀击乱斩", type:"attack", dmgType:"blunt", affinity:"wrath", basePower:3, coinPower:6, coinCount:5, attackWeight:1, ammoType:"fierce_bullet", cancelCondition:{type:"status_count",target:"self",status_id:"fierce_bullet",op:"<",value:1}, effects:[{ trigger:"on_use",action:"mod_coin_power",params:{value_mode:"status_sum",value_status_id:"burn",value_status_id_b:"tremor",value_per_stack:8,value_max_limit:2},condition:{type:"none"}}], coins:[{ coinType:"plus",coinPower:6,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"tremor",potency_base:3,potency_mode:"fixed"},condition:{type:"none"}}]},{ coinType:"plus",coinPower:6,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"tremor",potency_base:0,potency_mode:"fixed",count_base:3,count_mode:"fixed"},condition:{type:"none"}}]},{ coinType:"plus",coinPower:6,ammoCost:1,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"burn",potency_base:3,potency_mode:"fixed"},condition:{type:"none"}}]},{ coinType:"plus",coinPower:6,ammoCost:1,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"burn",potency_base:0,potency_mode:"fixed",count_base:3,count_mode:"fixed"},condition:{type:"none"}}]},{ coinType:"plus",coinPower:6,ammoCost:1,effects:[{ trigger:"on_hit",action:"convert_tremor",params:{variant:"tremor_sear",factor:1.0},condition:{type:"none"}},{ trigger:"on_hit",action:"burst_tremor",params:{factor:1.0},condition:{type:"none"}}]}]},
{ name:"令人热血沸腾。", type:"counter", subtype:"enhanced", dmgType:"slash", affinity:"sloth", basePower:5, coinPower:3, coinCount:2, attackWeight:1, effects:[{ trigger:"on_use",action:"mod_final_power",params:{value_mode:"status_sum",value_status_id:"burn",value_status_id_b:"tremor",value_per_stack:4,value_max_limit:2},condition:{type:"none"}},{ trigger:"on_use",action:"mod_clash_power",params:{value_base:2,value_mode:"fixed"},condition:{type:"any",conds:[{type:"status_count",target:"self",status_id:"tiger_bullet",op:"<=",value:0},{type:"status_count",target:"self",status_id:"fierce_bullet",op:"<=",value:0}]}}], coins:[{ coinType:"plus",coinPower:3,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"tremor",potency_base:1,potency_mode:"fixed"},condition:{type:"none"}}]},{ coinType:"plus",coinPower:3,effects:[{ trigger:"on_hit",action:"apply_status",params:{status_id:"tremor",potency_base:0,potency_mode:"fixed",count_base:1,count_mode:"fixed"},condition:{type:"none"}}]}]}
    // ★★★ 天退星刀 修正 (2026-09-29, 依 Data:Personalitypassives 1051201 desc1 逐字) ★★★
    //   · 虎标形态: 「快刀乱麻」中的所有硬币→不可摧毁 (限定技能名, 原先任何技能都触发=臆造)；
    //     「使技能中消耗[虎标弹]的硬币的威力+1(仅在该硬币有剩余弹药可消耗时生效)」
    //     → 条件 = 带弹 + coin_ammo_used(该硬币实际消耗成功, _coinAmmoUsed)。
    //   · 猛虎形态: 「自身基础攻击技能中的所有硬币→不可摧毁」—— 仅此一条；
    //     引擎原先的 威力+2/伤害+30% **Wiki 无此条款 → 删除** (引擎有 Wiki 无的臆造, 比缺失更有害)。
    //   · 技能4「令人热血沸腾。」: 「若自身的虎标弹**或猛虎标弹数为0** → 拼点威力+2」
    //     → 引擎原先写成 tiger_bullet>=1 (方向相反), 已改 any[虎<=0, 猛<=0]。
], passives:[{ name:"插翅虎",effects:[{ trigger:"combat_start",action:"gain_status",params:{status_id:"tiger_bullet",potency_base:12,potency_mode:"fixed",count_base:12,count_mode:"fixed"},condition:{type:"status_count",target:"self",status_id:"tiger_bullet",op:"<",value:1}}]},{ name:"天退星刀-虎标",effects:[{ trigger:"on_use",action:"make_all_coins_indestructible",params:{},condition:{type:"all",conds:[{type:"status_count",target:"self",status_id:"tiger_bullet",op:">=",value:1},{type:"skill_name",skill_name:"快刀乱麻",op:"==",value:1}]}},{ trigger:"on_coin_toss",action:"mod_coin_power",params:{value_base:1,value_mode:"fixed"},condition:{type:"all",conds:[{type:"status_count",target:"self",status_id:"tiger_bullet",op:">=",value:1},{type:"coin_ammo_used",op:"==",value:1}]}}]},{ name:"天退星刀-猛虎",effects:[{ trigger:"on_use",action:"make_all_coins_indestructible",params:{},condition:{type:"all",conds:[{type:"status_count",target:"self",status_id:"fierce_bullet",op:">=",value:1},{type:"skill_type",skill_type:"attack",op:"==",value:1}]}}]}]}];
db.forEach(u => u.skills.forEach(s => { s.coins.forEach(c => { if(c.coinPower===undefined) c.coinPower=s.coinPower; if(!c.coinType) c.coinType='plus'; }); }));
    // ★★★ Wiki 校正 (灰机 Wiki《罗佳脑叶公司E.G.O::泪锋之剑》4阶) ★★★
    //   与前三个黑兽-卯 同源错误: 原 coinPower 填成了「修正值」列。Wiki 4阶为
    //     骑士的护佑 4+(4)×2 修1 ／ 以正义之力 4+(4)×3 修2
    //     褪色的信条 10+(−4)×2 修3 ／ 以泪锋之剑 16+(−4)×3 修4
    //   (绝望系的 −4 是减算硬币, 代码以正值存储 + coinTypeDefault:'minus')
    //   R_FIX 全部 8 技能已与 wiki-cache/53757-rodya-wikitext.txt (2026-09-25 取证全文)
    //   逐条核对一致, 无待取项。骑士的信条 3+(10)×1修1 / 磨灭的自尊 12+(−4)×2修2 /
    //   阿卡纳裂泪穿刺 20+(−5)×3修5(真名"穿刺"非"穿剑") 均已实证。
    const R_FIX = {
        '骑士的护佑': [4, 1], '以正义之力': [4, 2], '褪色的信条': [4, 3], '以泪锋之剑': [4, 4],
        '阿卡纳穿刺': [4, 3],   // 4阶 5+(4)×3 修3
        '骑士的信条': [10, 1],  // 4阶 3+(10)×1 修1 (1 硬币 可拼点防御, 不可摧毁硬币)
        '磨灭的自尊': [4, 2],   // 4阶 12+(−4)×2 修2 (减算, 以正值存储)
        '阿卡纳裂泪穿刺': [5, 5] // 4阶 20+(−5)×3 修5 (减算) —— 原值即正确, 列在此处保持完整
    };
    (db[3].skills || []).forEach((sk) => {
        const key = Object.keys(R_FIX).find((k) => (sk.name || '').startsWith(k));
        if (!key) return;
        const [cp, off] = R_FIX[key];
        sk.coinPower = cp;
        sk.offenseOffset = off;
        (sk.coins || []).forEach((c) => { c.coinPower = cp; });
    });

    // ★★★ 罗佳《脑叶公司E.G.O::泪锋之剑》深泪/泪锋接线 —— 幂等可复用函数 ★★★
    //   (2026-09-28 抽成函数) Wiki 4阶原文要点:
    //     · 骑士的护佑 / 褪色的信条 「命中时使自身获得2层深泪」
    //     · 以正义之力 / 以泪锋之剑 「命中时使自身获得3层深泪」
    //     · 阿卡纳穿刺   「自身每带有1层[守护之剑]，使本技能的拼点威力+1(最多+5)」
    //     · 以正义之力  「自身每带有2层[守护之剑]，使本技能的拼点威力+1(最多+2)」
    //     · 骑士的护佑  「若自身的[守护之剑]层数不低于3层，则使本技能的拼点威力+1」
    //   ⚠ 为什么必须抽出来: 本段原先只写在 createDefaultDB() 内, 而 loadData() 命中
    //     localStorage 旧存档(lc_sim_units_v40) 时**完全不执行** createDefaultDB()
    //     → 旧存档里的罗佳拿不到深泪获取/骑士誓约接线 → 深泪与泪锋恒为 0
    //     → 三技能的"消耗深泪"整条链失效 → 玩家在战斗里看不到这两个效果。
    //   幂等: 以"接线特征是否已存在"判定 —— 2026-09-29 拆为**两个独立探针**:
    //     · 深泪家族（本函数）: 检测 以正义之力 的 on_hit→deep_tear
    //     · 誓约家族（applyRodyaOathWiring）: 检测 骑士的信条 的 on_use→knight_oath
    //   为什么要拆: 旧版单一探针会让"半旧存档"（深泪接线已有、誓约接线尚未加入的版本期间
    //   保存的档）被误判为"已接线" → 誓约 -15 永远补不进 → 回合末只扣泪锋、看不到 -30。
    //   applyExtraUnitWikiFixes 每次 loadData 都会跑, 不幂等会让效果翻倍。
    //   ⚠ 若将来修改注入内容, 需同步更新对应探针的检测键, 否则旧存档不会更新。
    window.applyRodyaTearWiring = function(unit) {
    const _rd = unit;
    if (!_rd || !Array.isArray(_rd.skills)) return 0;
    const _rSkill = (pre) => (_rd.skills || []).find((s) => (s.name || '').startsWith(pre));
    const _probe = _rSkill('以正义之力');
    if (_probe && Array.isArray(_probe.effects) && _probe.effects.some((e) =>
        e && e.trigger === 'on_hit' && e.action === 'gain_status' && e.params && e.params.status_id === 'deep_tear')) {
        return 0;   // 深泪接线已存在 → 不重复注入
    }
    const _gainTear = (n) => ({
        trigger: 'on_hit', action: 'gain_status',
        params: { status_id: 'deep_tear', count_base: n, count_mode: 'fixed', potency_mode: 'fixed' },
        condition: { type: 'none' }
    });
    [['骑士的护佑', 2], ['褪色的信条', 2], ['以正义之力', 3], ['以泪锋之剑', 3]].forEach(([nm, n]) => {
        const s = _rSkill(nm);
        if (!s) return;
        if (!Array.isArray(s.effects)) s.effects = [];
        s.effects.push(_gainTear(n));
    });
    // 「自身每带有N层[守护之剑]，使自身额外获得1层[深泪](最多M层)」
    //   count 走 status_count 动态模式: floor(层数/per)*倍率, 再受上限封顶
    [['骑士的护佑', 2, 2], ['以正义之力', 1, 5]].forEach(([nm, per, cap]) => {
        const s = _rSkill(nm);
        if (!s) return;
        if (!Array.isArray(s.effects)) s.effects = [];
        s.effects.push({
            trigger: 'on_hit', action: 'gain_status',
            params: {
                status_id: 'deep_tear', potency_mode: 'fixed',
                count_mode: 'status_count', count_target: 'self', count_status_id: 'guard_blade',
                count_per_stack: per, count_multiplier: 1, count_max_limit: cap
            },
            condition: { type: 'status_count', target: 'self', status_id: 'guard_blade', op: '>=', value: per }
        });
    });
    // 双剑 → 拼点威力 (value_mode:'status_count' 走 floor(层数/per)*倍率, 再受上限封顶)
    const _clashFrom = (sid, per, cap, need, nm) => {
        const s = _rSkill(nm);
        if (!s) return;
        if (!Array.isArray(s.effects)) s.effects = [];
        s.effects.push({
            trigger: 'on_use', action: 'mod_clash_power',
            params: (per === null)
                ? { value_base: 1, value_mode: 'fixed' }
                : { value_mode: 'status_count', value_target: 'self', value_status_id: sid,
                    value_per_stack: per, value_multiplier: 1, value_max_limit: cap },
            condition: { type: 'status_count', target: 'self', status_id: sid, op: '>=', value: need }
        });
    };
    _clashFrom('guard_blade', null, 1, 3, '骑士的护佑');   // 守护之剑≥3 → 拼点威力+1 (定值)
    _clashFrom('guard_blade', 2, 2, 1, '以正义之力');      // 每2层 → +1 (最多+2)
    _clashFrom('guard_blade', 1, 5, 1, '阿卡纳穿刺');      // 每1层 → +1 (最多+5)
    // 深泪伤害系数: 三技能 每层×1.5% ／ 强化三技能 每层×3% (原实现每层只算 1%)
    //   条件必须换成 consumed_amount —— 消耗词条已把深泪清零, 用 status_count 判会直接失效。
    [['阿卡纳穿刺', 1.5], ['阿卡纳裂泪穿刺', 3]].forEach(([nm, mult]) => {
        const s = _rSkill(nm);
        if (!s) return;
        (s.effects || []).forEach((e) => {
            if (e.action !== 'mod_damage_mult' && e.action !== 'mod_base_power') return;
            if (e.action === 'mod_damage_mult') e.params.value_multiplier = mult;
            e.condition = { type: 'consumed_amount', status_id: 'deep_tear', op: '>=', value: 1 };
        });
        // 「消耗至多20层深泪」—— 两个问题:
        //   ① count_base 是"想要消耗的量", 原写 10 只消耗一半
        //   ② consume_status 默认要求**足量**才消耗, 18 层时 18<20 会直接不消耗;
        //      Wiki 的"至多20层"是有多少消耗多少 → 需要 allow_partial
        (s.effects || []).forEach((e) => {
            if (e.action !== 'consume_status') return;
            e.params.count_base = 20;
            e.params.allow_partial = 1;
        });
    });

    // ★★★ (A0) Wiki 4阶 二技能系的两条「深泪阈值消耗」——**原先整条缺失** ★★★
    //   以正义之力(加护/2技能)：「使用时 若自身的[深泪]层数不低于15层，则消耗5层[深泪]
    //                            并使本技能造成的伤害+15%」
    //   以泪锋之剑(绝望/强化2技能)：「…消耗5层[深泪]并使本技能造成的伤害+20%」
    //   ⚠ 与三技能的"消耗至多20层"不同: 这里是**固定消耗5层**且门槛是 15 层。
    //     顺序必须是「先消耗、后增伤」, 增伤条件用 consumed_amount 读本次消耗量。
    [['以正义之力', 15], ['以泪锋之剑', 20]].forEach(([nm, pct]) => {
        const s = _rSkill(nm);
        if (!s) { console.warn('[wiki-fix] 未找到罗佳技能: ' + nm); return; }
        if (!Array.isArray(s.effects)) s.effects = [];
        const _enough = { type: 'status_count', target: 'self', status_id: 'deep_tear', op: '>=', value: 15 };
        s.effects.push({
            trigger: 'on_use', action: 'consume_status',
            params: { status_id: 'deep_tear', count_base: 5, count_mode: 'fixed', allow_partial: 1 },
            condition: _enough
        });
        s.effects.push({
            trigger: 'on_use', action: 'mod_damage_mult',
            params: { value_base: pct, value_mode: 'fixed' },
            condition: { type: 'consumed_amount', status_id: 'deep_tear', op: '>=', value: 1 }
        });
    });

    // (A) 强化1技能/强化2技能:「自身每带有N层[穿刺之剑]，使自身额外获得1层[深泪](最多M层)」    //     原文标的是「战斗开始时」, 在技能语境下即"本技能开始结算时" → on_use
    [['褪色的信条', 2, 2], ['以泪锋之剑', 1, 5]].forEach(([nm, per, cap]) => {
        const s = _rSkill(nm);
        if (!s) return;
        if (!Array.isArray(s.effects)) s.effects = [];
        s.effects.push({
            trigger: 'on_use', action: 'gain_status',
            params: { status_id: 'deep_tear', potency_mode: 'fixed',
                      count_mode: 'status_count', count_target: 'self', count_status_id: 'pierce_blade',
                      count_per_stack: per, count_multiplier: 1, count_max_limit: cap },
            condition: { type: 'status_count', target: 'self', status_id: 'pierce_blade', op: '>=', value: per }
        });
    });

    // (B) 三技能/强化三技能:「攻击后若目标阵亡，则使自身获得相当于本技能消耗的[深泪]层数一半的[深泪]」
    //     依赖 consumed_amount 的 _perSkillCounters 回退 (after_attack 阶段拿不到硬币 context)
    ['阿卡纳穿刺', '阿卡纳裂泪穿刺'].forEach((nm) => {
        const s = _rSkill(nm);
        if (!s) return;
        if (!Array.isArray(s.effects)) s.effects = [];
        s.effects.push({
            trigger: 'after_attack', action: 'gain_status',
            params: { status_id: 'deep_tear', potency_mode: 'fixed',
                      count_mode: 'skill_consumed', count_status_id: 'deep_tear',
                      count_per_stack: 2, count_multiplier: 1 },
            condition: { type: 'all', conds: [
                { type: 'stat', target: 'target', stat: 'hp_percent', op: '<=', value: 0 },
                { type: 'consumed_amount', status_id: 'deep_tear', op: '>=', value: 1 }
            ] }
        });
    });

    // (C) 三技能 第3枚硬币:「若自身带有[泪锋]…则使本硬币造成的伤害+20%」
    //     「命中时使目标增加相当于自身的[守护之剑]层数的[沉沦]强度(最多5级)」
    (() => {
        const s = _rSkill('阿卡纳穿刺');
        if (!s || !Array.isArray(s.coins) || !s.coins[2]) return;
        const c3 = s.coins[2];
        if (!Array.isArray(c3.effects)) c3.effects = [];
        c3.effects.push({
            trigger: 'on_coin_toss', action: 'mod_coin_dmg',
            params: { value_base: 20, value_mode: 'fixed' },
            condition: { type: 'status_count', target: 'self', status_id: 'tear_blade', op: '>=', value: 1 }
        });
        c3.effects.push({
            trigger: 'on_hit', action: 'apply_status',
            params: { status_id: 'sinking', count_mode: 'fixed',
                      potency_mode: 'status_count', potency_target: 'self', potency_status_id: 'guard_blade',
                      potency_per_stack: 1, potency_multiplier: 1, potency_max_limit: 5 },
            condition: { type: 'status_count', target: 'self', status_id: 'guard_blade', op: '>=', value: 1 }
        });
    })();

    // (D) 4技能/强化4技能 —— 「使用时」与「战斗开始时」的三条
    //   骑士的信条: 战斗开始每2层守护之剑 → 硬币威力+1(最多+2)；获得体力上限(理智/3)%的护盾(每回合1次)；
    //               使用时获得5层深泪(每回合2次)
    //   磨灭的自尊: 战斗开始每2层穿刺之剑 → 最终威力+1(最多+2)；使用时获得5层深泪(每回合2次)
    (() => {
        const kot = _rSkill('骑士的信条');
        if (kot) {
            if (!Array.isArray(kot.effects)) kot.effects = [];
            kot.effects.push({
                trigger: 'on_use', action: 'mod_coin_power',
                params: { value_mode: 'status_count', value_target: 'self', value_status_id: 'guard_blade',
                          value_per_stack: 2, value_multiplier: 1, value_max_limit: 2 },
                condition: { type: 'status_count', target: 'self', status_id: 'guard_blade', op: '>=', value: 2 }
            });
            kot.effects.push({
                trigger: 'on_use', action: 'gain_shield',
                // 「体力上限(自身的理智值/3)%的护盾」= maxHp × (sp/3) / 100
                params: { value_mode: 'expression', value_formula: 'max(0, floor(self.max_hp * (self.sp / 3) / 100))',
                          per_turn_max: 1 },
                condition: { type: 'none' }
            });
            kot.effects.push({
                trigger: 'on_use', action: 'gain_status',
                params: { status_id: 'deep_tear', count_base: 5, count_mode: 'fixed',
                          potency_mode: 'fixed', per_turn_max: 2 },
                condition: { type: 'none' }
            });
        }
        const mot = _rSkill('磨灭的自尊');
        if (mot) {
            if (!Array.isArray(mot.effects)) mot.effects = [];
            mot.effects.push({
                trigger: 'on_use', action: 'mod_final_power',
                params: { value_mode: 'status_count', value_target: 'self', value_status_id: 'pierce_blade',
                          value_per_stack: 2, value_multiplier: 1, value_max_limit: 2 },
                condition: { type: 'status_count', target: 'self', status_id: 'pierce_blade', op: '>=', value: 2 }
            });
            mot.effects.push({
                trigger: 'on_use', action: 'gain_status',
                params: { status_id: 'deep_tear', count_base: 5, count_mode: 'fixed',
                          potency_mode: 'fixed', per_turn_max: 2 },
                condition: { type: 'none' }
            });
        }
        // (E) 誓约接线已拆到独立的 applyRodyaOathWiring（独立探针，见下）
    })();
    return 1;
    };   // ← window.applyRodyaTearWiring 结束（深泪家族）

    // ★★★ 罗佳「骑士誓约」接线 —— 独立幂等函数（2026-09-29 从 applyRodyaTearWiring 拆出）★★★
    //   「骑士的信条/磨灭的自尊」使用时挂 knight_oath（内部标记）→ 回合末 -15 并 +1 层[泪锋]。
    //   单独拆出的原因: 旧版单一探针只测深泪接线，"半旧存档"（深泪已有、誓约未有）会被整体跳过
    //   → 誓约 -15 永远不生效 → 用户实测开守备看不到 -30。
    //   探针: 骑士的信条 的 on_use 是否已有 knight_oath。
    window.applyRodyaOathWiring = function(unit) {
    const _rd = unit;
    if (!_rd || !Array.isArray(_rd.skills)) return 0;
    const _rSkill = (pre) => (_rd.skills || []).find((s) => (s.name || '').startsWith(pre));
    const _probe = _rSkill('骑士的信条');
    if (_probe && Array.isArray(_probe.effects) && _probe.effects.some((e) =>
        e && e.trigger === 'on_use' && e.action === 'gain_status' && e.params && e.params.status_id === 'knight_oath')) {
        return 0;   // 誓约接线已存在 → 不重复注入
    }
    ['骑士的信条', '磨灭的自尊'].forEach((nm) => {
        const s = _rSkill(nm);
        if (!s) return;
        if (!Array.isArray(s.effects)) s.effects = [];
        s.effects.push({
            trigger: 'on_use', action: 'gain_status',
            params: { status_id: 'knight_oath', count_base: 1, count_mode: 'fixed',
                      potency_mode: 'fixed', per_turn_max: 1 },
            condition: { type: 'none' }
        });
    });
    return 1;
    };   // ← window.applyRodyaOathWiring 结束
    window.applyRodyaTearWiring(db[3]);   // 默认库构建时立即应用 (旧存档路径由 applyExtraUnitWikiFixes 兜底)
    window.applyRodyaOathWiring(db[3]);

    // ★★★ Wiki《浮士德黑兽-卯魁首》4阶 —— 逐条比对后的补齐 ★★★
    //   原文要点(4阶):
    //     · 二技能 「若自身的速度值高于目标，则使本技能造成的伤害+(速度差×**自身的[天究星刀]层数**)%(最多+50%)」
    //     · 二技能 「**下回合**使自身获得2层[迅捷](每回合最多1次)」← 原实现写成了本回合
    //     · 二技能 币2「若目标带有[咒杀【迅捷】]或[咒杀【破】]，则使本硬币造成的伤害+50%」
    //     · 三/五技能 「若自身的速度值高于目标，则使本技能造成的伤害+(速度差×**目标的[破裂]强度**)%(最多+50%)」
    //     · 三/五技能 币3「若自身的速度值不低于10，则使本硬币造成的伤害+30%」
    //     · 三/五技能 币3「重复使用-命中时 对目标施加[咒杀…]」
    //     · 四技能 「本场战斗自身每累计失去体力上限10%的体力，使本技能的攻击等级+1(最多+6)」
    //     · 四技能 「若自身的速度值高于目标，则每高于目标2点，使本技能的基础威力+1(最多+2)」
    //     · 七技能 4阶硬币威力 **+10**(原填 2); 「每累计失去体力上限10%→防御等级+1(最多+6)」
    //     · 三/四技能「战斗开始获得1层[援护防御](每回合最多1次)」与七技能「获得2层[守护](每回合最多1次)」的次数上限
    //   (七技能的「直到本技能结束，自身不会陷入混乱」无需接线 —— 守备技能本来就会置 _chaosImmune)
    const _fa = db[0];
    const _fSkill = (pre) => (_fa.skills || []).find((s) => (s.name || '').startsWith(pre));
    const _fPush = (sk, eff) => { if (!sk) return; if (!Array.isArray(sk.effects)) sk.effects = []; sk.effects.push(eff); };
    const _SPEED_GT = { type: 'stat', target: 'self', stat: 'speed_diff', op: '>=', value: 1 };
    const _HP_LOST_LV = 'min(floor(self.hp_lost_total / (self.max_hp * 0.1)), 6)';   // 每累计失去体力上限10% → +1 (最多+6)
    const _multDmg = (bSource, bStatusId, cap) => ({
        trigger: 'on_use', action: 'mod_damage_mult',
        params: { value_mode: 'multiply', value_source_a: 'speed_diff',
                  value_source_b: bSource, value_status_id_b: bStatusId,
                  value_factor: 1, value_max_limit: cap },
        condition: _SPEED_GT
    });
    const _speedCoinDmg = { trigger: 'on_coin_toss', action: 'mod_coin_dmg',
                            params: { value_base: 30, value_mode: 'fixed' },
                            condition: { type: 'stat', target: 'self', stat: 'speed', op: '>=', value: 10 } };

    // (1) 二技能
    const _f2 = _fSkill('我将开拓道路');
    if (_f2) {
        _fPush(_f2, _multDmg('self_status_count', 'heaven_star_blade', 50));
        (_f2.effects || []).forEach((e) => {
            if (e.action === 'gain_status' && e.params && e.params.status_id === 'haste') {
                e.action = 'gain_status_next_turn';   // Wiki:「下回合」使自身获得2层迅捷
                e.params.per_turn_max = 1;
            }
        });
        const _c2 = (_f2.coins || [])[1];
        if (_c2) {
            if (!Array.isArray(_c2.effects)) _c2.effects = [];
            _c2.effects.push({
                trigger: 'on_hit', action: 'mod_coin_dmg', params: { value_base: 50, value_mode: 'fixed' },
                condition: { type: 'any', conds: [
                    { type: 'status_count', target: 'target', status_id: 'curse_haste', op: '>=', value: 1 },
                    { type: 'status_count', target: 'target', status_id: 'curse_break', op: '>=', value: 1 }
                ] }
            });
        }
    }

    // (2) 三技能 / 五技能: 灵速差×目标破裂强度 的增伤、币3 速度≥10 增伤、重投命中施加咒杀
    [['目不能追', ['curse_haste']], ['黑兽-卯 奥义', ['curse_break', 'curse_haste']]].forEach(([nm, curses]) => {
        const sk = _fSkill(nm);
        if (!sk) return;
        _fPush(sk, _multDmg('status_potency', 'rupture', 50));
        const _c3 = (sk.coins || [])[2];
        if (!_c3) return;
        if (!Array.isArray(_c3.effects)) _c3.effects = [];
        _c3.effects.push(_speedCoinDmg);
        curses.forEach((cid) => {
            _c3.effects.push({
                trigger: 'on_reuse_hit', action: 'apply_status',
                params: { status_id: cid, count_base: 3, count_mode: 'fixed', potency_mode: 'fixed' },
                condition: { type: 'none' }
            });
        });
    });

    // (3) 四技能 遵命
    const _f4 = _fSkill('遵命');
    if (_f4) {
        _fPush(_f4, { trigger: 'on_use', action: 'mod_offense_level',
                      params: { value_mode: 'expression', value_formula: _HP_LOST_LV }, condition: { type: 'none' } });
        _fPush(_f4, { trigger: 'on_use', action: 'mod_base_power',
                      params: { value_mode: 'stat_diff', value_stat: 'speed_diff', value_per_stack: 2,
                                value_multiplier: 1, value_max_limit: 2 },
                      condition: { type: 'stat', target: 'self', stat: 'speed_diff', op: '>=', value: 2 } });
    }

    // (4) 三/四技能的「战斗开始获得1层援护防御(每回合最多1次)」
    ['目不能追', '遵命'].forEach((nm) => {
        const _sk = _fSkill(nm);
        (_sk && _sk.effects ? _sk.effects : []).forEach((e) => {
            if (e.action === 'gain_status' && e.params && e.params.status_id === 'cover_defense') {
                // ★ 09-14 实测轮·三十五: Wiki 原文是「**战斗开始**使自身获得1层[援护防御](每回合最多1次)」,
                //   不是「使用时」。原先因引擎技能级事件不被求值而绕行挂 on_use_before;
                //   现已补上技能级"单位级事件"(triggerEvents 末尾 + SKILL_UNIT_TRIGGERS) ⇒ 改回忠实时点:
                //   turn_start = 每回合的战斗开始阶段(与 Wiki/LC 措辞一致)。
                e.trigger = 'turn_start';
                e.params.per_turn_max = 1;
            }
        });
    });

    // (5) 七技能 超速护卫: 4阶硬币威力 +10; 累计失去体力→防御等级; 守护每回合1次
    const _f7 = _fSkill('超速护卫');
    if (_f7) {
        _f7.coinPower = 10;
        (_f7.coins || []).forEach((c) => { c.coinPower = 10; });
        _fPush(_f7, { trigger: 'on_use', action: 'mod_defense_level',
                      params: { value_mode: 'expression', value_formula: _HP_LOST_LV }, condition: { type: 'none' } });
        (_f7.effects || []).forEach((e) => {
            if (e.action === 'gain_status' && e.params && e.params.status_id === 'protection') e.params.per_turn_max = 1;
        });
    }

    // ★★★ Wiki《良秀黑兽-卯》4阶 —— 逐条比对后的补齐 ★★★
    //   一技能「瞬步」与四技能「脚力。解放。呵。」原本已完全正确, 不动。
    //   原文要点(4阶):
    //     · 二技能 「**下回合**使自身获得2层[迅捷](每回合最多1次)」← 原实现写成了本回合
    //     · 二技能 「命中时 若自身的速度值不低于10，则对目标施加1层[破裂]」
    //     · 二技能 币2「若自身的速度值不低于10，则使本硬币造成的伤害+30%」
    //     · 三技能 币3「若自身的速度值不低于10，则使本硬币造成的伤害+30%」
    //     · 三技能 币3「重复使用-命中时 对目标施加[咒杀【迅捷】]」
    const _lx = db[1];
    const _lSkill = (pre) => (_lx.skills || []).find((s) => (s.name || '').startsWith(pre));
    const _lPush = (sk, eff) => { if (!sk) return; if (!Array.isArray(sk.effects)) sk.effects = []; sk.effects.push(eff); };
    const _SPEED10 = { type: 'stat', target: 'self', stat: 'speed', op: '>=', value: 10 };

    const _l2 = _lSkill('如镌刻所示');
    if (_l2) {
        (_l2.effects || []).forEach((e) => {
            if (e.action === 'gain_status' && e.params && e.params.status_id === 'haste') {
                e.action = 'gain_status_next_turn';    // Wiki:「下回合」
                e.params.per_turn_max = 1;
            }
        });
        // ★★★ Wiki 4阶 (pageid 44770):「硬币1 命中时：若自身的速度值不低于10，则对目标施加1层破裂」
        //   ★ 原先挂在**技能级** on_hit —— 技能级 on_hit 对**每一枚硬币**都触发,
        //     于是硬币2 也会额外多施加 1 层破裂, 与原文"硬币1 专属"不符 → 已移到硬币1 的效果里。
        //     (幂等: 先删掉旧的技能级那条, 再往硬币1 里补。)
        _l2.effects = (_l2.effects || []).filter((e) => !(
            e.trigger === 'on_hit' && e.action === 'apply_status'
            && e.params && e.params.status_id === 'rupture' && Number(e.params.count_base) === 1
            && e.condition && e.condition.stat === 'speed'));
        const _lc1 = (_l2.coins || [])[0];
        if (_lc1) {
            if (!Array.isArray(_lc1.effects)) _lc1.effects = [];
            if (!_lc1.effects.some((e) => e.action === 'apply_status' && e.params.status_id === 'rupture'
                                          && e.condition && e.condition.stat === 'speed')) {
                _lc1.effects.push({ trigger: 'on_hit', action: 'apply_status',
                                    params: { status_id: 'rupture', count_base: 1, count_mode: 'fixed', potency_mode: 'fixed' },
                                    condition: _SPEED10 });
            }
        }
        const _lc2 = (_l2.coins || [])[1];
        if (_lc2) {
            if (!Array.isArray(_lc2.effects)) _lc2.effects = [];
            _lc2.effects.push({ trigger: 'on_coin_toss', action: 'mod_coin_dmg',
                                params: { value_base: 30, value_mode: 'fixed' }, condition: _SPEED10 });
        }
    }

    const _l3 = _lSkill('以镌刻诅咒之剑刺穿吧');
    if (_l3 && Array.isArray(_l3.coins) && _l3.coins[2]) {
        const _lc3 = _l3.coins[2];
        if (!Array.isArray(_lc3.effects)) _lc3.effects = [];
        _lc3.effects.push({ trigger: 'on_coin_toss', action: 'mod_coin_dmg',
                            params: { value_base: 30, value_mode: 'fixed' }, condition: _SPEED10 });
        _lc3.effects.push({ trigger: 'on_reuse_hit', action: 'apply_status',
                            params: { status_id: 'curse_haste', count_base: 3, count_mode: 'fixed', potency_mode: 'fixed' },
                            condition: { type: 'none' } });
    }

    // ★★★ Wiki《奥提斯黑兽-卯》4阶 ★★★
    //   一技能「瞬步」与四技能「部分黑兽化」原本已完全正确, 不动。
    //   原文要点(4阶):
    //     · 二技能「刺杀」**没有**「速度差×目标破裂强度→伤害%」这一条 ——
    //       原实现是从良秀的同名逻辑串过来的**多余效果**, 按 Wiki 移除
    //     · 二技能 「命中时 **下回合**使自身获得1层[迅捷](每回合最多2次)」← 原写成本回合
    //     · 二技能 币2「若自身的速度值不低于10，造成的伤害+30%」
    //     · 三技能 币3「重复使用-命中时 对目标施加[咒杀【迅捷】]」
    const _ot = db[2];
    const _oSkill = (pre) => (_ot.skills || []).find((s) => (s.name || '').startsWith(pre));
    const _o2 = _oSkill('刺杀');
    if (_o2) {
        _o2.effects = (_o2.effects || []).filter((e) => e.action !== 'mod_damage_mult');
        (_o2.coins || []).forEach((c) => {
            (c.effects || []).forEach((e) => {
                if (e.action === 'gain_status' && e.params && e.params.status_id === 'haste') {
                    e.action = 'gain_status_next_turn';   // Wiki:「下回合」
                    e.params.per_turn_max = 2;            // (每回合最多2次)
                }
            });
        });
        const _oc2 = (_o2.coins || [])[1];
        if (_oc2) {
            if (!Array.isArray(_oc2.effects)) _oc2.effects = [];
            _oc2.effects.push({ trigger: 'on_coin_toss', action: 'mod_coin_dmg',
                                params: { value_base: 30, value_mode: 'fixed' }, condition: _SPEED10 });
        }
    }
    const _o3 = _oSkill('刻咒杀剑');
    if (_o3 && Array.isArray(_o3.coins) && _o3.coins[2]) {
        const _oc3 = _o3.coins[2];
        if (!Array.isArray(_oc3.effects)) _oc3.effects = [];
        _oc3.effects.push({ trigger: 'on_reuse_hit', action: 'apply_status',
                            params: { status_id: 'curse_haste', count_base: 3, count_mode: 'fixed', potency_mode: 'fixed' },
                            condition: { type: 'none' } });
    }

    // ★★★ Wiki《鸿璐Cinq协会东部3科》4阶 的校正不在这里 ★★★
    //   鸿璐属于 EXTRA_DEFAULT_UNITS (units_honglu.js), 是在 createDefaultDB() **之后**
    //   由 loadData() 并入 unitDatabase 的 —— 在本函数里拿不到它。
    //   相应校正见 window.applyExtraUnitWikiFixes() (由 loadData 在合并后调用)。

    // ★★★ 守备技能的「修正值」必须落在 defenseOffset 上 ★★★
    //   引擎: skillOffense(u,s) = u.offenseLevel + s.offenseOffset
    //         skillDefense(u,s) = u.defenseLevel + s.defenseOffset
    //   Wiki 技能表的「修正值」列对**守备技能**是**防御等级修正**, 不是攻击等级修正。
    //   原先两个预设的守备技能都没设 defenseOffset → 拼点时守备方少了一段等级修正
    //   (鸿璐「身轻如云」是唯一设对的, 说明约定本就是这样, 只是没贯彻)。
    //   只处理 type==='guard' 的技能 —— 反击(counter)的修正值该算哪一侧 Wiki 未明说,
    //   仍留在 offenseOffset, 已登记为待确认项, 不擅自改。
    const GUARD_DEF_OFF = { '超速护卫': 2, '骑士的信条': 1 };
    (db[0].skills || []).forEach((sk) => {
        const k = Object.keys(GUARD_DEF_OFF).find((n) => (sk.name || '').startsWith(n) && sk.type === 'guard');
        if (!k) return;
        if (Number(sk.defenseOffset || 0) !== GUARD_DEF_OFF[k]) { sk.defenseOffset = GUARD_DEF_OFF[k]; }
    });
    const _kotG = (db[3].skills || []).find((s) => (s.name || '').startsWith('骑士的信条') && s.type === 'guard');
    if (_kotG) _kotG.defenseOffset = GUARD_DEF_OFF['骑士的信条'];

    // ★★★ Wiki 校正 (灰机 Wiki《默尔索拇指东部指挥官IIII》4阶) ★★★
    //   同源错误: coinPower 被填成「修正值」。Wiki 4阶为
    //     二连斩-爆 4+(4)×2 修3 ／ 三连击-爆 4+(4)×3 修4 ／ 快刀乱麻 5+(4)×3 修5
    //     超绝猛虎杀击乱斩 3+(3)×5 修6 ／ 令人热血沸腾。 修3 (4阶文本截断, 沿用3阶 +3)
    //   (三连击-爆 与 令人热血沸腾。 的硬币威力恰好等于修正值, 故原值本就正确)
    const M_FIX = {
        '二连斩-爆': [4, 3], '三连击-爆': [4, 4], '快刀乱麻': [4, 5],
        '超绝猛虎杀击乱斩': [3, 6], '令人热血沸腾。': [3, 3]
    };
    (db[4].skills || []).forEach((sk) => {
        const key = Object.keys(M_FIX).find((k) => (sk.name || '').startsWith(k));
        if (!key) return;
        const [cp, off] = M_FIX[key];
        sk.coinPower = cp;
        sk.offenseOffset = off;
        (sk.coins || []).forEach((c) => { c.coinPower = cp; });
    });
    // ★★★ N05 修正 (Wiki 4阶原文, pageid 53414, wiki-cache/53414-meursault.md):
    //     超绝猛虎杀击乱斩 的弹药消耗**只在硬币级**——「{{硬币|3}}消耗1发猛虎标弹」
    //     「{{硬币|4}}消耗1发猛虎标弹」「{{硬币|5}}消耗1发猛虎标弹」，技能级**没有**"消耗X发"前缀。
    //   ⇒ 技能级 ammoCost 必须为 0（原先补的 ammoCost:3 会造成双扣，一次使用合计扣 6 发）。
    //   弹药不足的取消问题由「插翅虎」(1051202) 的 ammoNoCancel 处理，不再依赖技能级判定。
    const _mxSkill = (db[4].skills || []).find((s) => (s.name || '').startsWith('超绝猛虎杀击乱斩'));
    if (_mxSkill) {
        _mxSkill.ammoType = _mxSkill.ammoType || 'fierce_bullet';
        _mxSkill.ammoCost = 0;
    }

    // ★★★ Wiki《默尔索拇指东部指挥官IIII》4阶 —— 取到完整 4 阶文本后的追加校正 ★★★
    //   1) 令人热血沸腾。 4阶为 技能威力5 / 硬币威力 **+4** / 修3
    //      (上表 M_FIX 当初 4阶文本被截断, 沿用了 3阶的 +3)
    //   2) 「若自身的虎标弹**或**猛虎标弹**数为0**，则使本技能的拼点威力+2」
    //      —— 原条件写成 tiger_bullet>=1, 与 Wiki 的判定**正好相反**
    //   3) 该技能两枚硬币的震颤施加均标注「(每回合最多2次)」
    const _hb = (db[4].skills || []).find((s) => (s.name || '').startsWith('令人热血沸腾'));
    if (_hb) {
        _hb.coinPower = 4;
        (_hb.coins || []).forEach((c) => { c.coinPower = 4; });
        (_hb.effects || []).forEach((e) => {
            if (e.action !== 'mod_clash_power') return;
            // ★ N05轮修正 (Wiki 4阶, pageid 53414):「若自身的虎标弹**或**猛虎标弹数为0，
            //   则使本技能的拼点威力+2」→ 是**或**不是**且**。原写 all 会漏掉"只剩一种弹药为0"的情形。
            e.condition = { type: 'any', conds: [
                { type: 'status_count', target: 'self', status_id: 'tiger_bullet', op: '==', value: 0 },
                { type: 'status_count', target: 'self', status_id: 'fierce_bullet', op: '==', value: 0 }
            ] };
        });
        (_hb.coins || []).forEach((c) => (c.effects || []).forEach((e) => {
            if (!e.params) e.params = {};
            e.params.per_turn_max = 2;
        }));
    }

    // ★★★ Wiki 4阶:「消耗<虎标弹/猛虎标弹>时，额外触发2次该效果」★★★
    //   挂在各自最后一枚硬币上; 依赖新增的 ammo_used 条件与 repeat_coin_effects 动作
    //   (既有的 repeat_effect 只重放"上一条效果", 表达不了"整组效果再触发一遍")。
    ['快刀乱麻', '超绝猛虎杀击乱斩'].forEach((nm) => {
        const sk = (db[4].skills || []).find((s) => (s.name || '').startsWith(nm));
        if (!sk || !sk.coins || !sk.coins.length) return;
        const last = sk.coins[sk.coins.length - 1];
        if (!Array.isArray(last.effects)) last.effects = [];
        last.effects.push({
            trigger: 'on_hit', action: 'repeat_coin_effects', params: { times: 2, times_mode: 'fixed' },
            condition: { type: 'ammo_used', op: '==', value: 1 }
        });
    });
    return db;
}

// ===============================================
// ★★★ #34 理智值规则种子 (2026-09-29) ★★★
//   Wiki 每个人格页「理智值」栏位 = Data:Personalities.json 的 mentalConditionInfo
//   + Data:MentalCondition.json 条件模板 (逐字取证: wiki-cache/理智值-各人格收割.md)。
//   已实装 6 人格的 增加条件×3 / 减少条件×1 为同一「标准组」; 罗佳(泪锋之剑)减少侧
//   多一条「拼点失败按次数比例减少」。
//   基础条件组预置进 unit.spRules —— 与技能效果同构 {trigger,action,params,condition},
//   编辑器可见可增删改。幂等: 单位级 _spBaseSeeded 标记, 种过一次后用户的任何改动
//   (包括整组删除)都不回种。
//   ⚠ kind 语义: clash_win/kill/ally_kill=增加来源; clash_lose/death=减少来源;
//     spFloor(-40 下限)白名单 ['skill','passive','status','ally','death'] —— death 在内(符合
//     Wiki 1091303「友方阵亡失去理智值受下限保护」), 其余减少/增加来源不在白名单内, 属预期。
window.seedSpBaseRules = function(unit) {
    if (!unit || unit.type === 'ABNO') return false;
    // ★★★ P2 官方单位隔离 (2026-10-18) ★★★
    //   官方 201 人格的理智值规则由 mentalConditionInfo 单独生成 (P3 随 units_official.js 落地),
    //   不能套用这里写死的「六预设标准组」—— 否则 201 个官方人格全部凭空获得 +10 拼点胜利回蓝。
    if (unit._src === 'official') return false;
    if (unit._spBaseSeeded) return false;
    unit._spBaseSeeded = true;
    const rules = [
        // 「拼点胜利后根据拼点次数按比例增加（增加量：基础值为10，从第二次拼点起，每次拼点增加20%）」
        //   → 每次+20%×基础10 = +2/次 → 表达式与原引擎硬编码 10+(n-1)*2 完全一致, 行为不变。
        //   ★ 2026-10-22: 已改成结构化（基础10 + 拼点次数×2），与公式逐值等价，编辑器里不再显示表达式。
        { trigger: 'on_clash_win', action: 'heal_sp', spBase: true,
          params: { value_mode: 'clash_count', value_offset: 10, value_per_stack: 1, value_multiplier: 2, kind: 'clash_win' },
          condition: { type: 'none' },
          _src: 'OnWinDuelAsParryingCountMultiply10AndPlus20Percent' },
        // 「击杀敌方单位时，若击杀的敌方单位等级不低于自身，则增加10」
        { trigger: 'on_kill', action: 'heal_sp', spBase: true,
          params: { value_base: 10, value_mode: 'fixed', kind: 'kill' },
          condition: { type: 'level_compare', side: 'target', op: '>=' },
          _src: 'OnKillEnemyAsLevelRatioMultiply10' },
        // 「若友方单位击杀的敌方单位等级不低于自身等级，则增加5」
        { trigger: 'on_ally_kill', action: 'heal_sp', spBase: true,
          params: { value_base: 5, value_mode: 'fixed', kind: 'ally_kill' },
          condition: { type: 'level_compare', side: 'target', op: '>=' },
          _src: 'OnKillEnemyByOtherAllyAsLevelRatioMultiply5' },
        // 「友方单位阵亡时，若该友方单位等级不低于自身等级，根据等级差相应减少
        //   （减少量：基础值为10，根据等级差相应增加10）」→ 10 + 等级差×10
        //   ★ 2026-10-22: 结构化 —— 等级差(目标-自身) + 基础10 + 每1级×10，与公式逐值等价。
        { trigger: 'on_ally_death', action: 'lose_sp', spBase: true,
          params: { value_mode: 'stat_diff', value_stat: 'level_gap', value_offset: 10, value_per_stack: 1, value_multiplier: 10, kind: 'death' },
          condition: { type: 'level_compare', side: 'target', op: '>=' },
          _src: 'OnDieAllyAsLevelRatio10' }
    ];
    // 罗佳《脑叶公司E.G.O::泪锋之剑》独有 (6人中唯一):
    // 「拼点失败时，根据拼点次数按比例减少（减少量：基础值为5，从第二次拼点起，每次拼点增加10%）」
    //   → 5 + (n-1)*0.5; adjustSP 对总量四舍五入 (n=2 → 5.5→6)。⚠ 递进读法与胜利侧同构, 已在收割文档登记。
    if (/罗佳/.test(unit.name || '') && /泪锋/.test(unit.name || '')) {
        rules.push({ trigger: 'on_clash_lose', action: 'lose_sp', spBase: true,
            // ★ 2026-10-22: 结构化（基础5 + 拼点次数×0.5），与 5+(n-1)*0.5 逐值等价。
            params: { value_mode: 'clash_count', value_offset: 5, value_per_stack: 1, value_multiplier: 0.5, kind: 'clash_lose' },
            condition: { type: 'none' },
            _src: 'OnLoseDuelAsParryingCountMultiply5AndPlus10Percent (仅罗佳泪锋之剑)' });
    }
    if (!Array.isArray(unit.spRules)) unit.spRules = [];
    unit.spRules.push(...rules);
    return true;
};

// 仅移除旧版本临时生成的演示记录；绝不按名称前缀或单位类型误删原库。
window.isRetiredDemoUnit = u => !!u && u.officialId == null &&
    (u.demoUnit === true || u.name === '演示 · 哨站守卫' || u.name === '演示 · 巡逻机关');

window.loadData = function() {
    // ★★★ P2 幂等迁移 (2026-10-18) ★★★
    //   旧存档把官方单位混在主键里 (未来 P3 导入后也会出现"用户手改存档") → 先剥离到覆盖层,
    //   再把主键重写成"仅非官方单位"。无官方单位时是一次 no-op (直接返回 0), 不写盘。
    if (window.migrateOfficialStorage) window.migrateOfficialStorage();
    try {
        const u = localStorage.getItem('lc_sim_units_v40'); 
        window.unitDatabase = u ? JSON.parse(u) : window.createDefaultDB();
        if (u && Array.isArray(window.unitDatabase)) {
            const kept = window.unitDatabase.filter(unit => !window.isRetiredDemoUnit(unit));
            if (kept.length !== window.unitDatabase.length) {
                window.unitDatabase = kept;
                // 原始主库只删除这两类旧演示数据；不重写官方覆盖层、状态或其它存档。
                try { localStorage.setItem('lc_sim_units_v40', JSON.stringify(kept)); } catch (_) {}
            }
        }
        const s = localStorage.getItem('lc_sim_status_v40');
        window.customStatusDatabase = s ? JSON.parse(s) : window.createDefaultStatusDB();
    } catch(e) { window.unitDatabase = window.createDefaultDB(); }
    // ⚠ 隐患修复: catch 路径下 customStatusDatabase 未赋值 → 后续 refreshStatusTypes 会直接抛错
    if (!Array.isArray(window.customStatusDatabase)) window.customStatusDatabase = window.createDefaultStatusDB();
    // ★★★ 内置状态补种 (2026-09-28) ★★★
    //   旧存档(lc_sim_status_v40)可能缺后来新增的内置状态 → getStatusDef 返回 null →
    //   状态 chip 与战斗日志显示英文 id (deep_tear / tear_blade)、技能效果静默失效。
    //   规则: 只补"内置默认库有、用户库里缺"的条目, **不覆盖**用户已有定义 (用户改动优先)。
    (function _seedBuiltinStatuses() {
        try {
            const _builtin = window.createDefaultStatusDB();
            const _cur = window.customStatusDatabase;
            if (!Array.isArray(_cur) || !Array.isArray(_builtin)) return;
            const _have = new Set(_cur.map((x) => x && x.id));
            let _added = 0;
            _builtin.forEach((x) => {
                if (!x || !x.id || _have.has(x.id)) return;
                _cur.push(JSON.parse(JSON.stringify(x)));
                _added++;
            });
            if (_added) console.log('[status-seed] 已补种内置状态 ' + _added + ' 条 (旧存档缺项)');
        } catch (err) { console.warn('[status-seed] 补种失败:', err && err.message); }
    })();
    // ★★★ 内部机制状态强同步 (2026-09-29，罗佳 -30 缺口②修复) ★★★
    //   这 4 条是**引擎实现细节**（knight_oath/tear_release 已 internal；tear_blade/deep_tear 是
    //   罗佳机制组成），用户存档里的旧版定义（turn_end 事件不全等）会让事件永不派发 →
    //   "开守备 -30"失效。规则: 以引擎默认定义**覆盖**存档旧版，与"只补缺失"的通用规则不同。
    //   幂等: 内容一致时不动作。
    (function _syncInternalStatuses() {
        try {
            const _builtin = window.createDefaultStatusDB();
            if (!Array.isArray(window.customStatusDatabase) || !Array.isArray(_builtin)) return;
            ['deep_tear', 'tear_blade', 'knight_oath', 'tear_release'].forEach((id) => {
                const def = _builtin.find((x) => x && x.id === id);
                if (!def) return;
                const cur = window.customStatusDatabase.find((x) => x && x.id === id);
                const snap = JSON.stringify(def);
                if (!cur) {
                    window.customStatusDatabase.push(JSON.parse(snap));
                    console.log('[status-sync] ' + id + ' 缺失 → 已按引擎默认补入');
                } else if (JSON.stringify(cur) !== snap) {
                    const idx = window.customStatusDatabase.indexOf(cur);
                    window.customStatusDatabase[idx] = JSON.parse(snap);
                    console.log('[status-sync] ' + id + ' 与引擎默认不一致 → 已强同步 (内部机制状态以引擎为准)');
                }
            });
        } catch (err) { console.warn('[status-sync] 强同步失败:', err && err.message); }
    })();
    // ★★★ 追加人格: 若本地存档中不存在则自动补入 (不覆盖用户数据) ★★★
    if (window.EXTRA_DEFAULT_UNITS) {
        window.EXTRA_DEFAULT_UNITS.forEach(eu => {
            if (!window.unitDatabase.find(x => x.name === eu.name)) {
                window.unitDatabase.push(JSON.parse(JSON.stringify(eu)));
            }
        });
    }
    // ★ P2 预设 → 官方 id 锚点 (必须在 mergeOfficialUnits 之前: 否则基线里 id=10616 的官方鸿璐会被重复导入)
    if (window.stampPresetOfficialIds) window.stampPresetOfficialIds();
    // ★★★ P2 官方单位合并 (2026-10-18) ★★★
    //   顺序必须在 EXTRA_DEFAULT_UNITS 之后 —— 鸿璐/橘雪莉要先在库里占位, 基线里 id=10616 的
    //   官方鸿璐才会被"已被预设锚定"判据跳过, 不然会出现两个鸿璐。
    if (window.mergeOfficialUnits) window.mergeOfficialUnits();
    // The optional legacy pack still works in archive tests. Do not erase a saved custom skin.
    const retiredName = '鸿路 东部5协会3科 科长';
    if (!window.EXTRA_DEFAULT_UNITS?.some(u => u.name === retiredName)) {
        window.unitDatabase = window.unitDatabase.filter(u =>
            u.name !== retiredName || u.avatar || u.chibi);
    }
    if(window.refreshStatusTypes) window.refreshStatusTypes();
    // ★★★ 追加人格的 Wiki 校正 (必须在合并之后 —— createDefaultDB() 里拿不到 EXTRA_DEFAULT_UNITS) ★★★
    if (window.applyExtraUnitWikiFixes) window.applyExtraUnitWikiFixes();
    // ★★★ 状态四轴迁移 (旧存档/旧自定义状态 → 显式 dims/decay/settle), 幂等 ★★★
    if (window.migrateStatusAxes) window.migrateStatusAxes();
    // ★★★ #34 理智值规则种子 (Wiki《理智值》基础条件组 → unit.spRules), 幂等 ★★★
    if (window.seedSpBaseRules) window.unitDatabase.forEach((u) => window.seedSpBaseRules(u));
    window.unitDatabase.forEach(u => window.calculateStats(u));
    // ★ P2: 计算完派生属性后再给官方基线拍指纹（顺序错了会把 maxHp 当成"用户改动"）
    if (window.snapshotOfficialBaseline) window.snapshotOfficialBaseline();
}

// ★★★ Wiki《鸿璐Cinq协会东部3科》(pageid 76458) 4阶 校正 ★★★
//   一技能「发劲」与四技能「身轻如云」原本已完全正确, 不动。
//   原文要点(4阶):
//     · 二技能 「若自身的[呼吸法]**强度**与目标的[燃烧]**强度**之和不低于6级，则使本技能的最终威力+1」
//     · 三技能 「若自身的[呼吸法]强度与目标的[燃烧]强度之和不低于6级，则使本技能的硬币威力+1」
//   原实现的 `status_sum` 条件**只写了 status_id='poise'** ——
//   checkCondition 在缺 status_id_b 时会退化成"自身呼吸法 + 目标呼吸法"; 而 Wiki 要的是
//   "自身呼吸法 + 目标**燃烧**"(目标身上通常没有呼吸法, 所以原条件实际等价于只看自身强度)。
//   幂等: 每次 loadData 都会重设同样的值。
window.applyExtraUnitWikiFixes = function() {
    // ★★★ P2 官方单位隔离 (2026-10-18) ★★★
    //   本函数通篇按**名字正则**全库过滤 (`/罗佳/`、`/鸿[璐路]/`、`/^奥提斯/`…) 并注入预设专属接线
    //   (深泪/誓约/天退星刀/插翅虎…)。导入 201 个官方人格后, 17 个罗佳会全部被 `applyRodyaTearWiring`
    //   污染、每个官方默尔索都会吃「插翅虎」豁免。
    //   ⇒ 只对**非官方**单位执行。官方单位仅由 units_official.js 的生成数据描述。
    //   ⚠ 注意: 既有 5 个预设虽然带 officialId (link 锚点), 但 _src 不是 'official' —— 它们仍然照常校正。
    const list = (window.unitDatabase || []).filter((u) => u && u._src !== 'official');
    // ⚠ 预设里写的是「鸿**路**」, Wiki 用的是「鸿**璐**」—— 两种都匹配, 否则会静默失配
    const honglu = list.find((u) => /鸿[璐路]/.test(u.name || ''));
    // ⚠⚠ 原实现在这里直接 `return` —— 一旦列表里没有鸿璐(例如只加载 core_logic 的回归脚本),
    //    后面**浮士德 / 良秀 / 奥提斯 / 罗佳**的全部校正都会被静默跳过, 且只留一行 warning。
    //    改为: 只跳过鸿璐这一段, 其余校正无条件执行。
    let touched = 0;
    // ★★★ 罗佳 深泪/泪锋接线 —— 旧存档加载路径的兜底 (2026-09-28) ★★★
    //   createDefaultDB() 只在"无存档"时执行; 命中 localStorage 旧存档(lc_sim_units_v40)时
    //   本函数仍会跑 ⇒ 在此补一次。applyRodyaTearWiring 自带幂等检测(已有接线则不重复注入),
    //   所以新存档/新建单位重复调用无副作用。
    (list.filter((u) => /罗佳/.test(u.name || ''))).forEach((u) => {
        if (!window.applyRodyaTearWiring) return;
        let _n = window.applyRodyaTearWiring(u);
        if (window.applyRodyaOathWiring) _n += window.applyRodyaOathWiring(u);
        if (_n > 0) { touched++; console.log('[wiki-fix] 罗佳「' + u.name + '」深泪/誓约接线已补齐'); }
    });
    // ★★★ 默尔索「插翅虎」特殊弹豁免 (2026-09-29) ★★★
    //   Wiki 原文(1051202):「掷出消耗[虎标弹]或[猛虎标弹]的硬币时，即使自身未带有该特殊[弹药]，
    //   攻击也不会取消，但该硬币的命中时增加[烧伤]强度与施加[烧伤]层数效果不会生效」
    //   → flags.ammoNoCancel = true (battle_system 弹药分级按此豁免: 缺弹时仅[烧伤]作废)。
    //   按被动持有者判定(而非写死单位名) —— 任何拥有[插翅虎]被动的单位都豁免。幂等: 每次重设同值。
    (list.filter((u) => (u.passives || []).some((p) => /插翅虎/.test(p.name || '')))).forEach((u) => {
        if (!u.flags) u.flags = {};
        if (u.flags.ammoNoCancel !== true) { u.flags.ammoNoCancel = true; touched++; }
    });
    // ★★★ 橘雪莉「侦探的直觉」持有条件补齐 (2026-09-29 旧存档路径) ★★★
    //   mod README 原文:「侦探的直觉 【持有 嫉妒×2、傲慢×2】」。sin_resource 条件类型已存在
    //   ⇒ 旧存档里该被动若没有 condition, 在此补挂。幂等: 已有 condition 则**不覆盖**用户数据。
    (list.filter((u) => (u.passives || []).some((p) => /侦探的直觉/.test(p.name || '')))).forEach((u) => {
        (u.passives || []).forEach((p) => {
            if (!/侦探的直觉/.test(p.name || '')) return;
            const e0 = (p.effects || [])[0];
            if (e0 && !e0.condition) {
                e0.condition = { type: 'all', conds: [
                    { type: 'sin_resource', resource_id: 'envy', op: '>=', value: 2 },
                    { type: 'sin_resource', resource_id: 'pride', op: '>=', value: 2 }
                ] };
                touched++;
            }
        });
    });
    if (honglu) {
    let hongluTouched = 0;   // ★ 2026-09-29: 鸿璐段改用**局部**计数 —— touched 是全函数共享的,
                             //   前面新增的罗佳/默尔索/侦探段也会累加, 导致下方"期望 2"告警误报
    ['翠炎掌', '到最后一招为止'].forEach((nm) => {
        const sk = (honglu.skills || []).find((s) => (s.name || '').startsWith(nm));
        if (!sk) { console.warn('[wiki-fix] 未找到技能: ' + nm); return; }
        (sk.effects || []).forEach((e) => {
            const c = e.condition;
            if (!c || c.type !== 'status_sum') return;
            c.status_id = 'poise';        // 自身[呼吸法]强度
            c.status_id_b = 'burn';       // 目标[燃烧]强度 ← 原先缺这一半
            hongluTouched++;
        });
    });
    // 修正值 (Wiki 4阶): 发劲+2 / 翠炎掌+2 / 到最后一招为止+3 / 身轻如云+2
    //   前三条在 units_honglu.js 里已对, 只有「身轻如云」原为 0 —— 这里统一按表核对
    //   ⚠ 「身轻如云」是**守备技能**, 它的修正值是**防御等级修正** → 走 defenseOffset,
    //      不能写进 offenseOffset (否则同一条修正值被攻/防两侧各算一次)。
    const OFFICIAL_OFF = { '发劲': 2, '翠炎掌': 2, '到最后一招为止': 3, '身轻如云': 2 };
    Object.keys(OFFICIAL_OFF).forEach((nm) => {
        const sk = (honglu.skills || []).find((s) => (s.name || '').startsWith(nm));
        if (!sk) { console.warn('[wiki-fix] 未找到技能: ' + nm); return; }
        if (sk.type === 'guard') {
            if (Number(sk.defenseOffset || 0) !== OFFICIAL_OFF[nm]) { sk.defenseOffset = OFFICIAL_OFF[nm]; hongluTouched++; }
            if (sk.offenseOffset) { delete sk.offenseOffset; hongluTouched++; }
            return;
        }
        if (Number(sk.offenseOffset || 0) !== OFFICIAL_OFF[nm]) {
            sk.offenseOffset = OFFICIAL_OFF[nm];
            hongluTouched++;
        }
    });
    //   ⚠ 期望 2 处 = 2 条 status_sum 条件修正;
    //      「身轻如云」的修正值在 units_honglu.js 里**本来就是对的**(defenseOffset: 2),
    //      所以这里不会再改动它 (计数因此是 2 而不是 3)。
    if (hongluTouched !== 2) console.warn(`[wiki-fix] Cinq协会东部3科 修正命中 ${hongluTouched} 处 (期望 2 = 2条条件)`);
    } // ← if (honglu) 结束: 以下校正与鸿璐是否存在无关

    // ★★★ Wiki《奥提斯黑兽-卯》战斗被动「黑兽化[卯]」(被动 id 1111201) 原文 ★★★
    //   「若自身带有[脚力【卯】]**且目标带有[咒杀【迅捷】]**，则自身每带有1层[脚力【卯】]，
    //     使自身造成的伤害+5%(最多+15%)」
    //   原实现有两个问题:
    //     ① `value_per_stack: 20` —— 脚力【卯】上限只有 3 层, floor(3/20)=0, **这条被动恒为 0**;
    //     ② **漏掉了"目标带有[咒杀【迅捷】]"这半个条件**。
    //   ⚠ 良秀的同名被动(1041101)是**两条各自独立的 +5%**(带脚力 +5%; 目标带咒杀再 +5%),
    //     那条是对的 —— 不要照着奥提斯一起改。
    const outis = list.find((u) => /^奥提斯/.test(u.name || ''));
    if (outis) {
        (outis.passives || []).forEach((p) => {
            (p.effects || []).forEach((e) => {
                if (e.action !== 'mod_damage_mult') return;
                if (!e.params || e.params.value_status_id !== 'foot_power_u') return;
                e.params.value_mode = 'status_count';
                e.params.value_target = 'self';
                e.params.value_status_id = 'foot_power_u';
                e.params.value_per_stack = 1;      // 每 1 层
                e.params.value_multiplier = 5;     // +5%
                e.params.value_max_limit = 15;     // 最多 +15%
                e.condition = { type: 'all', conds: [
                    { type: 'status_count', target: 'self', status_id: 'foot_power_u', op: '>=', value: 1 },
                    { type: 'status_count', target: 'target', status_id: 'curse_haste', op: '>=', value: 1 }
                ] };
                touched++;
            });
        });
    } else {
        console.warn('[wiki-fix] 未找到奥提斯人格，跳过「黑兽化[卯]」被动校正');
    }

    // ★★★ 浮士德「黑兽化【卯】/卯 魁首」(被动 id 1021202) 原文 ★★★
    //   「若自身的速度值高于目标，则每高于目标1点，使自身造成的伤害 **+2%**(最多+10%)」
    //   原实现 value_per_stack:1 → 每点只算 +1%。改 value_multiplier 即可。
    const faust = list.find((u) => /^浮士德/.test(u.name || ''));
    if (faust) {
        (faust.passives || []).forEach((p) => {
            (p.effects || []).forEach((e) => {
                if (e.action !== 'mod_damage_mult') return;
                if (!e.params || e.params.value_stat !== 'speed_diff') return;
                if (Number(e.params.value_multiplier || 1) !== 2) {
                    e.params.value_multiplier = 2;   // 每 1 点速度差 +2%
                    e.params.value_per_stack = 1;
                    e.params.value_max_limit = 10;   // 最多 +10%
                    touched++;
                }
            });
        });
    } else {
        console.warn('[wiki-fix] 未找到浮士德人格，跳过「黑兽化【卯】」速度加伤校正');
    }

    // ★★★ 浮士德被动「天究星」(id 1021201) ★★★
    //   原文:「单位的[咒杀【破】]层数降至0层时，对其施加[崩坏印记]」
    //   原实现是**臆造**的「若天究星刀≥10 则获得1层迅捷」, 与 Wiki 毫无关系, 已清空。
    //   规则本体挂在《咒杀【破】》状态的 onExpire 上(见 createDefaultStatusDB) ——
    //   引擎没有"某单位在场时全局生效"的概念, 而 Wiki 写的正是"**单位的**…", 挂状态最贴近。
    if (faust) {
        (faust.passives || []).forEach((p) => {
            if (!/天究星/.test(p.name || '')) return;
            if ((p.effects || []).length > 0) { p.effects = []; touched++; }
        });
    }

    // ★★★ Wiki《默尔索 拇指东部指挥官IIII》战斗被动 ★★★
    //   (1) 天退星刀 (id 1051201)
    //     自身带有[虎标弹]时:
    //       · 若[虎标弹]数≥1, 则使「**快刀乱麻**」中的所有硬币转化为[不可摧毁的硬币]
    //       · 使技能中**消耗[虎标弹]的硬币**的威力+1, 造成的伤害+10%
    //         (4阶; 1阶无伤害项。后半句"仅在该硬币有剩余的弹药可消耗时生效"由 ammo_used 一并覆盖)
    //     自身带有[猛虎标弹]时:
    //       · 若[猛虎标弹]数≥1, 则使自身**基础攻击技能**中的所有硬币转化为[不可摧毁的硬币]
    //     ⚠ 原实现两处不符:
    //       ① 「不可摧毁」被无条件套到**所有技能**上 —— 虎标弹分支未限定"快刀乱麻";
    //       ② 猛虎标弹分支多出「硬币威力+2 / 伤害+30%」—— Wiki 的该分支**只有"不可摧毁"一句**,
    //          属臆造内容, 已移除。(逐条比对要双向看: 既找缺失, 也找多余)
    //   (2) 插翅虎 (id 1051202)
    //     常驻: 关卡开始时带 12 发[虎标弹] (原有)
    //     · 「掷出消耗[虎标弹]或[猛虎标弹]的硬币时, 即使自身未带有该特殊[弹药], 攻击也不会取消,
    //        但该硬币的命中时增加[烧伤]强度与施加[烧伤]层数效果不会生效」
    //       → 由单位标记 ammoNoCancel 驱动 (battle_system 的弹药不足分支 + apply_status 的烧伤豁免)
    //     · 换弹三条件之一「自身陷入混乱」→ 由 on_stagger 置标记 staggeredThisBattle 驱动
    //     ⚠ 尚未实现: 4阶强化「自身使用基础攻击技能消耗了最后的[猛虎标弹]时, **攻击前使该技能的攻击容量+2**」
    //       —— 引擎没有"攻击容量/多目标"概念 (attackWeight 仅存储、无消费点), 属引擎能力缺口, 已登记。
    const mer2 = list.find((u) => /^默尔索/.test(u.name || ''));
    if (mer2) {
        if (!Array.isArray(mer2.passives)) mer2.passives = [];
        const _dropP = (nm) => {
            const i = mer2.passives.findIndex((p) => p.name === nm);
            if (i >= 0) mer2.passives.splice(i, 1);
        };
        _dropP('天退星刀-虎标'); _dropP('天退星刀-猛虎'); _dropP('插翅虎');
        mer2.passives.push({
            name: '天退星刀-虎标',
            effects: [
                { trigger: 'on_use', action: 'make_all_coins_indestructible', params: {},
                  condition: { type: 'all', conds: [
                      { type: 'status_count', target: 'self', status_id: 'tiger_bullet', op: '>=', value: 1 },
                      { type: 'skill_name', skill_name: '快刀乱麻', op: '==', value: 1 } ] } },
                { trigger: 'on_coin_toss', action: 'mod_coin_power', params: { value_base: 1, value_mode: 'fixed' },
                  condition: { type: 'all', conds: [
                      { type: 'status_count', target: 'self', status_id: 'tiger_bullet', op: '>=', value: 1 },
                      { type: 'ammo_used', op: '==', value: 1 } ] } }
                // ★ 2026-10-12 复核(任务#4): 此处原有 mod_coin_dmg +10% —— 1051201 全文
                //   (wiki-cache/53414-meursault-wikitext.md) 无此条款, 属臆造残留, 删除。
                //   虎标形态原文仅两条: 不可摧毁(快刀乱麻限定) + 消耗弹硬币威力+1。
            ]
        });
        mer2.passives.push({
            name: '天退星刀-猛虎',
            effects: [
                { trigger: 'on_use', action: 'make_all_coins_indestructible', params: {},
                  condition: { type: 'all', conds: [
                      { type: 'status_count', target: 'self', status_id: 'fierce_bullet', op: '>=', value: 1 },
                      { type: 'skill_type', skill_type: 'attack', op: '==', value: 1 } ] } }
            ]
        });
        mer2.passives.push({
            name: '插翅虎',
            effects: [
                { trigger: 'combat_start', action: 'gain_status',
                  params: { status_id: 'tiger_bullet', potency_base: 0, potency_mode: 'fixed', count_base: 12, count_mode: 'fixed' },
                  condition: { type: 'status_count', target: 'self', status_id: 'tiger_bullet', op: '<', value: 1 } },
                { trigger: 'passive', action: 'set_unit_flag',
                  params: { flag: 'ammoNoCancel', value_base: 1, value_mode: 'fixed' },
                  condition: { type: 'none' } },
                { trigger: 'on_stagger', action: 'set_unit_flag',
                  params: { flag: 'staggeredThisBattle', value_base: 1, value_mode: 'fixed' },
                  condition: { type: 'none' } },
                // ★★★ 4阶 desc2:「自身使用基础攻击技能消耗了**最后的**[猛虎标弹]时，
                //   **攻击前使该技能的攻击容量+2**」★★★
                //   用新增条件 ammo_is_last (剩余量够用但会刚好用尽) + 新增动作 mod_attack_weight。
                //   时点 on_use = 原文的"攻击前"(那时弹药尚未真正扣除)。
                { trigger: 'on_use', action: 'mod_attack_weight',
                  params: { value_base: 2, value_mode: 'fixed' },
                  condition: { type: 'all', conds: [
                      { type: 'skill_type', skill_type: 'attack', op: '==', value: 1 },
                      { type: 'ammo_is_last', op: '==', value: 1 } ] } }
            ]
        });
        touched++;
    } else {
        console.warn('[wiki-fix] 未找到默尔索人格，跳过「天退星刀」/「插翅虎」校正');
    }

    // ★★★ Wiki 支援被动（人格页「被动」段列出，原引擎未实现）★★★
    //   良秀「部分黑兽化修炼」(被动 id 1041121, 持有/暴食×5, 场合:支援):
    //     「回合结束时，使速度值最高的1名友方单位下回合获得2层[迅捷]」
    //   奥提斯「成群之兔」(被动 id 1111221, 共鸣/暴食×3, 场合:支援):
    //     「速度值最高的1名友方单位攻击带有[破裂]的目标时，造成的伤害+10%；
    //       下回合使该友方单位获得1层[迅捷](每回合最多1次)」
    //     ↳ 前半段需要"友方攻击时"的跨单位伤害钩子, 引擎目前只有本单位的 on_hit 通道,
    //       属于需要新增的能力, 本轮**未实现**, 已在交接文档登记。
    const supportPassives = {
        '良秀': {
            name: '部分黑兽化修炼',
            effects: [{
                trigger: 'turn_end', action: 'gain_status_next_turn_fastest_ally',
                // ⚠ 「迅捷」是 temporary 类状态 —— 引擎统一把它的数值放在 **potency** 上
                //   (addStatusNext 对 temporary 会把 count 强制归 0)。Wiki 写作"2层",
                //   与引擎既有的 gain_status_next_turn(haste, potency_base) 用法保持一致。
                params: { status_id: 'haste', potency_base: 2, potency_mode: 'fixed', count_mode: 'fixed' },
                condition: { type: 'none' }
            }]
        },
        // 奥提斯「成群之兔」(被动 id 1111221, 共鸣/暴食×3, 场合:支援)
        //   「速度值最高的1名友方单位攻击带有[破裂]的目标时，造成的伤害+10%；
        //     下回合使该友方单位获得1层[迅捷](每回合最多1次)」
        //   两段都挂在"速度最高的队友"身上: 回合开始挂载体状态(给伤害加成),
        //   回合结束把迅捷写进该队友的"下回合"队列。
        '奥提斯': {
            name: '成群之兔',
            effects: [
                { trigger: 'turn_start', action: 'gain_status_fastest_ally',
                  params: { status_id: 'rabbit_swarm', count_base: 1, count_mode: 'fixed', potency_mode: 'fixed' },
                  condition: { type: 'none' } },
                { trigger: 'turn_end', action: 'gain_status_next_turn_fastest_ally',
                  params: { status_id: 'haste', potency_base: 1, potency_mode: 'fixed', count_mode: 'fixed', per_turn_max: 1 },
                  condition: { type: 'none' } }
            ]
        },
        // 浮士德「快刀」(被动 id 1021221, 共鸣/暴食×4, 场合:支援)
        //   「速度值最高的1名友方单位造成[破裂]伤害时，下回合使其获得1层[攻击等级提升](每回合最多3次)」
        //   载体状态 fast_blade 自己带 on_hit 判定 (rupture_dealt), 每回合重新挂给速度最高的友方。
        '浮士德': {
            name: '快刀',
            effects: [
                { trigger: 'turn_start', action: 'gain_status_fastest_ally',
                  params: { status_id: 'fast_blade', count_base: 1, count_mode: 'fixed', potency_mode: 'fixed' },
                  condition: { type: 'none' } }
            ]
        },
        // 默尔索「猛虎暴跃」(被动 id 1051221, 持有/怠惰×3, 场合:支援)
        //   「速度值最高的1名友方单位使用消耗[弹药]的技能时，若其速度值高于目标至少3点，
        //     则使该友方单位造成的伤害+(与目标的速度差×3)%(最多+15%)」
        '默尔索': {
            name: '猛虎暴跃',
            effects: [
                { trigger: 'turn_start', action: 'gain_status_fastest_ally',
                  params: { status_id: 'fierce_leap', count_base: 1, count_mode: 'fixed', potency_mode: 'fixed' },
                  condition: { type: 'none' } }
            ]
        },
        // 罗佳「为所有绝望之人…」(被动 id 1091321, 持有/忧郁×5, 场合:支援)
        //   「战斗开始时，适用于最先编入的友方单位; 若其理智值不高于-15点，则使其减算硬币技能的
        //     最终威力+1」(4阶: SP≤-30 时再 +15% 伤害)
        //   与上面两条不同: 一次性挂在**最先编入**的友方身上 (不是速度最高), 且整场不过期。
        '罗佳': {
            name: '为所有绝望之人…',
            effects: [
                { trigger: 'combat_start', action: 'gain_status_first_ally',
                  params: { status_id: 'despair_oath', count_base: 1, count_mode: 'fixed', potency_mode: 'fixed' },
                  condition: { type: 'none' } }
            ]
        }
    };
    Object.keys(supportPassives).forEach((who) => {
        const u = list.find((x) => new RegExp('^' + who).test(x.name || ''));
        if (!u) { console.warn('[wiki-fix] 未找到人格: ' + who); return; }
        const def = supportPassives[who];
        if (!Array.isArray(u.passives)) u.passives = [];
        if (u.passives.some((p) => p.name === def.name)) return;   // 幂等
        // ★ 2026-09-29 支援被动搁置 (用户裁决): 游戏里支援被动只在角色**不上场、在后台**时才生效,
        //   引擎没有编队/后台概念 → 统一打 support 标记, triggerEvents 会跳过 support 被动 ——
        //   等将来实现编队功能后再启用 (去掉标记即可, 效果数据保留)。
        u.passives.push(Object.assign(JSON.parse(JSON.stringify(def)), { support: true }));
        touched++;
    });

    // ★★★ Wiki《罗佳 脑叶公司E.G.O::泪锋之剑》的两条战斗被动 —— 原实现与原文完全不符, 按原替换 ★★★
    const rodya2 = list.find((u) => /^罗佳/.test(u.name || ''));
    if (rodya2) {
        const P = rodya2.passives || [];
        // (1) 被动 id 1091302「泪锋之剑- !E.G.O装备同步率过高警告!」原文:
        //   回合开始时，若自身的理智值不低于0点，则使自身获得[加护] —— 使用加算硬币技能作为基础技能
        //   回合开始时，若自身的理智值低于0点，则使自身获得[绝望] —— 使用减算硬币技能作为基础技能
        //   获得[充能]层数时，改为获得[深泪] —— [深泪]不受[充能]强度影响
        //   ↳ 原实现只写了「回合开始获得1层迅捷」, 与 Wiki 无关; 且**没有这一步, 加护/绝望 永远不会被施加**,
        //     罗佳那套「[加护]技能 / [绝望]技能」的分支等于全废。
        const sync = P.find((p) => /同步率/.test(p.name || ''));
        if (sync) {
            // ★★★ 追加 Wiki「人格相关信息」第 2 条 (pageid 53757) ★★★
            //   「**回合开始时**，若该人格带有的是[加护]，则使用**加算**基础技能；
            //     若该人格带有的是[绝望]，则自身模型的表情将变得阴暗并使用**减算**基础技能。」
            //   → 技能组由**回合开始时定下的状态**决定, 不是出手那一刻的理智值;
            //     且两种状态互斥(同一时刻只带其中一个) —— 授予一个时必须移除另一个,
            //     否则 sign 翻转一次后两个状态会同时残留, 判定就无从下手。
            const _spGE0 = { type: 'stat', target: 'self', stat: 'sp', op: '>=', value: 0 };
            const _spLT0 = { type: 'stat', target: 'self', stat: 'sp', op: '<', value: 0 };
            sync.effects = [
                { trigger: 'turn_start', action: 'gain_status',
                  params: { status_id: 'blessing', count_base: 1, count_mode: 'fixed', potency_mode: 'fixed' },
                  condition: _spGE0 },
                { trigger: 'turn_start', action: 'remove_status',
                  params: { status_id: 'despair' },
                  condition: _spGE0 },
                { trigger: 'turn_start', action: 'gain_status',
                  params: { status_id: 'despair', count_base: 1, count_mode: 'fixed', potency_mode: 'fixed' },
                  condition: _spLT0 },
                { trigger: 'turn_start', action: 'remove_status',
                  params: { status_id: 'blessing' },
                  condition: _spLT0 },
                { trigger: 'on_status_gain', action: 'redirect_status_gain',
                  params: { from: 'charge', normal_id: 'deep_tear', witch_id: 'deep_tear' },
                  condition: { type: 'none' } }
            ];
            touched++;
        } else { console.warn('[wiki-fix] 未找到罗佳「同步率警告」被动'); }

        // (2) 被动 id 1091303「受叛骑士之私语」原文:
        //   自身的理智值不会因以下效果而低于-40点 —— 自身基础技能的失去理智 / 友方支援被动的失去理智 /
        //   [泪锋]的失去理智 / 友方阵亡时失去理智
        //   (后半段「降至-45时该回合维持-44, 每场战斗1次」尚未实现, 已在 wiki-passives.json 登记)
        //   ↳ 引擎**已有** spFloor 机制 (魔女化-橘雪莉 用的就是它), 直接把标记接上即可。
        const whisper = P.find((p) => /受叛骑士/.test(p.name || ''));
        if (whisper) {
            whisper.effects = [
                // ① 理智下限 -40 (只对 Wiki 列出的四类来源生效 —— 具体名单在 adjustSP 里判定)
                { trigger: 'passive', action: 'set_unit_flag',
                  params: { flag: 'spFloor', value_base: -40, value_mode: 'fixed' },
                  condition: { type: 'none' } },
                // ② 「受到使自身的理智值降至-45点的**理智伤害**时，该回合期间维持为-44点(每场战斗最多1次)」
                //    锚点值 -44 只被 adjustSP 在 opts.kind === 'damage' 时消费;
                //    `_spHoldUsed` 每场 1 次、`_spHoldActive` 每回合重置 (battle_system.processTurnStart)。
                { trigger: 'passive', action: 'set_unit_flag',
                  params: { flag: 'spHoldAt', value_base: -44, value_mode: 'fixed' },
                  condition: { type: 'none' } }
            ];
            touched++;
        } else { console.warn('[wiki-fix] 未找到罗佳「受叛骑士之私语」被动'); }

        // (3) ★★★ 被动 id 1091301「正义之魔法少女/绝望骑士」★★★
        //   desc1 (1阶):
        //     处于[加护]状态时 —— 受到来自攻击的体力伤害 -(自身的理智值/2)% (最多 -20%)
        //     处于[绝望]状态时 —— 基础技能造成的伤害 +(-自身的理智值/2)% (最多 +20%)
        //   desc2 (4阶强化): 战斗开始时
        //     [加护] 且 守护之剑 ≥3 → 1层[守护]; 守护之剑 =5 → 改为 2层[守护] + 1层[拼点威力提升]
        //     [绝望] 且 穿刺之剑 ≥3 → 1层[伤害强化]; 穿刺之剑 =5 → 改为 2层[伤害强化] + 1层[威力提升]
        //   ⚠ 实现要点:
        //     · 减伤走 set_dmg_taken_reduction(登记公式+运行期条件, 挨打那一刻实时求值) ——
        //       因为"自身理智值/2"在回合内会随受击/技能不断变化, 触发时快照必然失准。
        //       运行期条件写在 params.value_condition 上(不是效果自己的 condition):
        //       [加护] 由另一条被动「同步率警告」在 turn_start 才施加, 若用效果 condition 拦截登记,
        //       两条被动之间就会出现隐式顺序依赖。
        //     · 「层数为5」的强化是"改为", 不是叠加 → 用 `<5` / `>=5` 互斥条件分隔。
        //     · 强化段用 turn_start + per_battle_max:1 承接(限 1 次避免每回合重复叠加)。
        //       ⚠ 09-14 实测轮·三十六 更正: 本处原写「"战斗开始时"本引擎没有独立触发点」——**该说法已过时**:
        //         引擎有 `combat_start`(constants.js 触发表; 罗佳支援被动在用, battle_system 以 `_combatStartDone`
        //         保证每场 1 次), 且自本轮起**技能级**效果同样能被 combat_start 求值(SKILL_UNIT_TRIGGERS)。
        //         这里仍保留 turn_start + per_battle_max:1 —— 与本段其它 turn_start 效果同一批结算、
        //         行为等价(第 1 回合开始即战斗开始), 无必要改动; 将来若要精确到 combat_start 需整段一起迁移。
        const JUST_NAME = '正义之魔法少女/绝望骑士';
        const _justConds = (sid, lo, hi) => {
            const cs = [{ type: 'status_count', target: 'self', status_id: sid === 'guard_blade' ? 'blessing' : 'despair', op: '>=', value: 1 },
                        { type: 'status_count', target: 'self', status_id: sid, op: '>=', value: lo }];
            if (hi !== undefined) cs.push({ type: 'status_count', target: 'self', status_id: sid, op: '<', value: hi });
            return { type: 'all', conds: cs };
        };
        const JUST_EFFECTS = [
            { trigger: 'passive', action: 'set_dmg_taken_reduction',
              // 运行期条件就写在效果自己的 condition 上: 登记是无条件的, 条件只由
              // applyDamage 在挨打那一刻重判 → 与"[加护]何时获得"解耦, 编辑器里也一眼能看懂。
              params: { value_mode: 'expression', value_formula: 'min(20, floor(self.sp / 2))', value_max_limit: 20 },
              condition: { type: 'status_count', target: 'self', status_id: 'blessing', op: '>=', value: 1 } },
            { trigger: 'on_use', action: 'mod_damage_mult',
              params: { value_mode: 'expression', value_formula: 'min(20, floor((0 - self.sp) / 2))', value_max_limit: 20 },
              condition: { type: 'status_count', target: 'self', status_id: 'despair', op: '>=', value: 1 } },
            // [加护]: 守护之剑 3~4 层 → 1层[守护]
            { trigger: 'turn_start', action: 'gain_status',
              params: { status_id: 'protection', potency_base: 1, potency_mode: 'fixed', count_mode: 'fixed',
                        per_battle_max: 1, per_battle_key: 'just_guard3' },
              condition: _justConds('guard_blade', 3, 5) },
            // [加护]: 守护之剑 5 层 → 2层[守护]
            { trigger: 'turn_start', action: 'gain_status',
              params: { status_id: 'protection', potency_base: 2, potency_mode: 'fixed', count_mode: 'fixed',
                        per_battle_max: 1, per_battle_key: 'just_guard5' },
              condition: _justConds('guard_blade', 5) },
            // [加护]: 守护之剑 5 层 → 1层[拼点威力提升]
            { trigger: 'turn_start', action: 'gain_status',
              params: { status_id: 'clash_power_up', potency_base: 1, potency_mode: 'fixed', count_mode: 'fixed',
                        per_battle_max: 1, per_battle_key: 'just_clash5' },
              condition: _justConds('guard_blade', 5) },
            // [绝望]: 穿刺之剑 3~4 层 → 1层[伤害强化]
            { trigger: 'turn_start', action: 'gain_status',
              params: { status_id: 'dmg_up', potency_base: 1, potency_mode: 'fixed', count_mode: 'fixed',
                        per_battle_max: 1, per_battle_key: 'just_dmg3' },
              condition: _justConds('pierce_blade', 3, 5) },
            // [绝望]: 穿刺之剑 5 层 → 2层[伤害强化] + 1层[威力提升]
            { trigger: 'turn_start', action: 'gain_status',
              params: { status_id: 'dmg_up', potency_base: 2, potency_mode: 'fixed', count_mode: 'fixed',
                        per_battle_max: 1, per_battle_key: 'just_dmg5' },
              condition: _justConds('pierce_blade', 5) },
            { trigger: 'turn_start', action: 'gain_status',
              params: { status_id: 'power_up', potency_base: 1, potency_mode: 'fixed', count_mode: 'fixed',
                        per_battle_max: 1, per_battle_key: 'just_pow5' },
              condition: _justConds('pierce_blade', 5) }
        ];
        const _just = P.find((p) => p.name === JUST_NAME);
        if (_just) { _just.effects = JSON.parse(JSON.stringify(JUST_EFFECTS)); touched++; }
        else { P.push({ name: JUST_NAME, effects: JSON.parse(JSON.stringify(JUST_EFFECTS)) }); touched++; }

        // (4) ★★★ 被动 id 1091304「摧毁、撕裂、刺穿」★★★
        //   段1: 若自身带有[穿刺之剑]，则自身的基础攻击技能**命中前**，消耗1层[穿刺之剑]
        //        并使目标增加1级[沉沦]强度
        //   段2: 本回合自身使用的**最后一个技能**的**最后一枚硬币命中前**，若[穿刺之剑]≥2层，
        //        则消耗所有[穿刺之剑]并使目标增加**相当于消耗量**的[沉沦]强度
        //   段3: 若自身[泪锋]=3层，则自身基础攻击技能的**最后一枚硬币命中前**，消耗所有[泪锋]，
        //        使目标增加3级[沉沦]强度并施加3层[沉沦]，使该硬币造成的伤害+50%；
        //        触发后若回合结束时 SP<0，则 SP 归0 再恢复30
        //   ⚠ 实现要点:
        //     · 「基础攻击技能」用新增的 `skill_type === 'attack'` 条件收窄 ——
        //       被动挂在单位上时, 守备/反击技能也会走同一套 on_before_hit 钩子;
        //       段2 原文说的是"本回合使用的最后一个技能"(不限类型), 故**不加**该条件。
        //     · 「命中前」是**硬币级**时机 → on_before_hit, 每枚硬币触发一次。
        //     · 段1 的"施加沉沦"必须排在"消耗穿刺之剑"**之前** —— 两条效果的条件都在各自执行时判定,
        //       若先消耗再判 `pierce_blade >= 1`, 最后一层会被消耗掉导致同一次不再施加沉沦。
        //       先施加后消耗 → 两条都用"消耗前"的层数判定, 天然配对。
        //     · 段2 的沉沦强度用 `consumed_amount` 动态量读本次消耗量 (与罗佳深泪同款机制)。
        //     · 段3 的"回合末抬理智"由 tear_release 状态的 turn_end 事件承接。
        const BREAK_NAME = '摧毁、撕裂、刺穿';
        const _BASE_ATK = { type: 'skill_type', skill_type: 'attack', op: '==', value: 1 };
        const _COIN_LAST = { type: 'coin_is_last', op: '==', value: 1 };
        const _PIERCE = (n) => ({ type: 'status_count', target: 'self', status_id: 'pierce_blade', op: '>=', value: n });
        const _TEAR3 = { type: 'status_count', target: 'self', status_id: 'tear_blade', op: '==', value: 3 };
        const BREAK_EFFECTS = [
            // ---- 段2: 最后一枚硬币命中前, [穿刺之剑]≥2 → 消耗**全部**, 沉沦强度 += 消耗量 ----
            //   ⚠ 必须排在段1之前。Wiki 两条的顺序是"段1(每枚硬币各消耗1层)"与
            //     "段2(最后一枚硬币消耗所有)" —— 若让段1先跑, 最后一枚硬币已被消耗1层,
            //     段2的"消耗所有"就少算1层, 且 `≥2层` 的判定也会被段1削弱。
            //     段2 先跑 → 最后一枚硬币上段2独吞全部层数, 段1因层数归零自然不触发;
            //     层数 <2 时反过来由段1接管。两种情形合计都恰好等于"沉沦强度 += 实际消耗量"。
            { trigger: 'on_before_hit', action: 'consume_status',
              params: { status_id: 'pierce_blade', count_base: 99, count_mode: 'fixed',
                        max_consume: 99, allow_partial: 1 },
              condition: { type: 'all', conds: [_COIN_LAST, _PIERCE(2)] } },
            // 施加紧随消耗之后 (读 context.consumedAmount, 它只由"紧跟其前的那次消耗"写入)
            { trigger: 'on_before_hit', action: 'apply_status',
              params: { status_id: 'sinking', potency_mode: 'consumed_amount', potency_per_stack: 1,
                        potency_max_limit: 99, count_mode: 'fixed' },
              condition: { type: 'all', conds: [_COIN_LAST] } },
            // ---- 段1: 命中前 消耗1层[穿刺之剑] + 目标+1级[沉沦]强度 (基础攻击技能) ----
            //   ⚠ 顺序必须是「先施加、后消耗」: 两条效果各自在执行时判条件, 若先消耗,
            //     当[穿刺之剑]只剩1层时消耗完再判 `>=1` 会判负, 同一枚硬币就不再施加沉沦。
            { trigger: 'on_before_hit', action: 'apply_status',
              params: { status_id: 'sinking', potency_base: 1, potency_mode: 'fixed', count_mode: 'fixed' },
              condition: { type: 'all', conds: [_BASE_ATK, _PIERCE(1)] } },
            { trigger: 'on_before_hit', action: 'consume_status',
              params: { status_id: 'pierce_blade', count_base: 1, count_mode: 'fixed', allow_partial: 1 },
              condition: { type: 'all', conds: [_BASE_ATK, _PIERCE(1)] } },
            // ---- 段3: [泪锋]=3 时, 基础攻击技能最后一枚硬币命中前 → 消耗全部[泪锋] ----
            //   同样「先结算、后消耗」: 沉沦/伤害/标记全部用消耗前的层数判定, 消耗放在最后。
            { trigger: 'on_before_hit', action: 'apply_status',
              params: { status_id: 'sinking', potency_base: 3, potency_mode: 'fixed', count_mode: 'fixed' },
              condition: { type: 'all', conds: [_BASE_ATK, _COIN_LAST, _TEAR3] } },
            { trigger: 'on_before_hit', action: 'apply_status',
              params: { status_id: 'sinking', potency_mode: 'fixed', count_base: 3, count_mode: 'fixed' },
              condition: { type: 'all', conds: [_BASE_ATK, _COIN_LAST, _TEAR3] } },
            { trigger: 'on_before_hit', action: 'mod_coin_dmg',
              params: { value_base: 50, value_mode: 'fixed' },
              condition: { type: 'all', conds: [_BASE_ATK, _COIN_LAST, _TEAR3] } },
            // 「触发该效果时…回合结束时 SP<0 则归0再+30」的承接标记
            { trigger: 'on_before_hit', action: 'gain_status',
              params: { status_id: 'tear_release', count_base: 1, count_mode: 'fixed', potency_mode: 'fixed' },
              condition: { type: 'all', conds: [_BASE_ATK, _COIN_LAST, _TEAR3] } },
            { trigger: 'on_before_hit', action: 'consume_status',
              params: { status_id: 'tear_blade', count_base: 99, count_mode: 'fixed',
                        max_consume: 99, allow_partial: 1 },
              condition: { type: 'all', conds: [_BASE_ATK, _COIN_LAST, _TEAR3] } }
        ];
        const _brk = P.find((p) => p.name === BREAK_NAME);
        if (_brk) { _brk.effects = JSON.parse(JSON.stringify(BREAK_EFFECTS)); touched++; }
        else { P.push({ name: BREAK_NAME, effects: JSON.parse(JSON.stringify(BREAK_EFFECTS)) }); touched++; }
    } else {
        console.warn('[wiki-fix] 未找到罗佳人格，跳过罗佳四条战斗被动校正');
    }
};

// 把旧数据补齐成显式四轴 (只做一次, 之后不再改动)
window.migrateStatusAxes = function() {
    let changed = false;
    (window.customStatusDatabase || []).forEach(s => {
        if (s.dims && s.decay && s.settle) return;
        const rt = window.normalizeStatusDef(s, s.id);
        if (!rt) return;
        s.dims = rt.dims;
        s.decay = rt.decay;
        s.settle = rt.settle;
        if (!s.primary) s.primary = rt.primary;
        if (s.maxPotency === undefined && rt.maxPotency) s.maxPotency = rt.maxPotency;
        if (s.maxCount === undefined && rt.maxCount) s.maxCount = rt.maxCount;
        s.schema = 2;
        changed = true;
    });
    if (changed && window.saveStatusData) window.saveStatusData();
}

// ===============================================
// ★★★ P2 存储分层 + 官方单位隔离 (2026-10-18) ★★★
//   问题: saveData() 原先把**整个** unitDatabase 序列化进 lc_sim_units_v40。导入 201 个官方人格
//   (每个带 4~5 个技能 + 硬币 + 效果) 后体积必超 5MB 配额 → setItem 抛 QuotaExceededError →
//   原实现没有任何 try/catch ⇒ **静默丢失全部存档**(用户改的东西全部回到上一次成功写入的状态)。
//   方案: 拆三个键
//     lc_sim_units_v40               主库 = 只存**非官方**单位 (7 预设 + 用户自建)
//     lc_sim_official_overrides_v1   覆盖层 = 只存**与基线不同的**官方单位 (用户改过/新增)
//     lc_sim_official_hidden_v1      墓碑   = 被用户删掉的官方 officialId
//   基线由 js/units_official.js (P3) 提供 window.OFFICIAL_UNIT_BASELINE; 基线缺失时(P2 阶段)
//   覆盖层退化为"库里所有官方单位" —— 行为仍然正确, 只是体积不最优。
//   写盘一律走 safeSetItem: 配额不足时**报错 + 广播事件**, 绝不静默。
// ===============================================
window.OFFICIAL_STORAGE_KEYS = {
    main: 'lc_sim_units_v40',
    overrides: 'lc_sim_official_overrides_v1',
    hidden: 'lc_sim_official_hidden_v1',
    migrated: 'lc_sim_official_migrated_v1'
};
window.officialHiddenIds = Array.isArray(window.officialHiddenIds) ? window.officialHiddenIds : [];

window.isOfficialUnit = function(u) { return !!(u && u._src === 'official'); };
window.officialUnitId = function(u) {
    if (!u) return null;
    if (u.officialId !== undefined && u.officialId !== null) return String(u.officialId);
    if (u._officialId !== undefined && u._officialId !== null) return String(u._officialId);
    return null;
};
// 官方基线(P3 生成物)；接受 数组 或 {units:[...]} 两种形态
window.officialBaselineList = function() {
    const b = window.OFFICIAL_UNIT_BASELINE;
    if (!b) return null;
    if (Array.isArray(b)) return b;
    if (Array.isArray(b.units)) return b.units;
    return null;
};

// ★ 统一写盘口: 配额不足不再静默
window.safeSetItem = function(key, value, meta) {
    const text = String(value == null ? '' : value);
    try {
        localStorage.setItem(key, text);
        return true;
    } catch (err) {
        const name = err && err.name;
        const code = err && err.code;
        const quota = name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014;
        const info = { key: key, chars: text.length, kb: Math.round(text.length / 1024), quota: !!quota,
                       message: err && err.message, meta: meta || null };
        window.__storageQuotaError = info;
        console.error('[storage] 写入失败 ' + key + '（约 ' + info.kb + ' KB）: ' + (err && err.message) +
                      (quota ? ' —— 已超出 localStorage 配额，请先导出备份' : ''));
        try {
            if (typeof window.dispatchEvent === 'function' && typeof window.CustomEvent === 'function') {
                window.dispatchEvent(new window.CustomEvent('lc-storage-error', { detail: info }));
            }
        } catch { /* 非浏览器环境忽略 */ }
        return false;
    }
};

window.storageGetJSON = function(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        const v = JSON.parse(raw);
        return v == null ? fallback : v;
    } catch { return fallback; }
};

// 把「整库」拆成 主库 / 覆盖层。与基线完全一致(baseline 的 JSON 快照相等)的官方单位不入盘。
window.splitUnitsForStorage = function(units) {
    const list = Array.isArray(units) ? units : [];
    const baseline = window.officialBaselineList();
    const snap = window._officialBaselineSnap;
    const baseSnap = new Map();
    (baseline || []).forEach((b) => {
        const id = window.officialUnitId(b);
        if (id) baseSnap.set(id, JSON.stringify(b));
    });
    const main = [], overrides = [];
    list.forEach((u) => {
        if (!window.isOfficialUnit(u)) { main.push(u); return; }
        const id = window.officialUnitId(u);
        if (!id) { main.push(u); return; }          // 无 id 锚点的官方单位属异常数据, 保守留主库
        const cur = JSON.stringify(u);
        // 优先用"跑过 calculateStats 的基线指纹"(见 snapshotOfficialBaseline), 否则退回原始基线比对
        if (snap && snap.has(id)) { if (snap.get(id) === cur) return; }
        else if (baseSnap.has(id) && baseSnap.get(id) === cur) return;
        overrides.push(u);
    });
    return { main: main, overrides: overrides };
};

window.saveOfficialHidden = function() {
    return window.safeSetItem(window.OFFICIAL_STORAGE_KEYS.hidden,
        JSON.stringify(window.officialHiddenIds || []), { kind: 'hidden' });
};
window.hideOfficialUnit = function(id) {
    if (id === undefined || id === null) return false;
    const key = String(id);
    if (!Array.isArray(window.officialHiddenIds)) window.officialHiddenIds = [];
    if (window.officialHiddenIds.indexOf(key) < 0) window.officialHiddenIds.push(key);
    window.saveOfficialHidden();
    return true;
};

// ★ 幂等迁移: 旧存档(主键里混着官方单位) → 主库剥离 + 覆盖层合并
window.migrateOfficialStorage = function() {
    const keys = window.OFFICIAL_STORAGE_KEYS;
    const raw = window.storageGetJSON(keys.main, null);
    if (!Array.isArray(raw)) return 0;                       // 无存档 / 形态异常 → no-op
    const off = raw.filter((u) => window.isOfficialUnit(u));
    if (!off.length) return 0;                               // 已迁移过 → no-op(不写盘)

    const main = raw.filter((u) => !window.isOfficialUnit(u));
    const ov = window.storageGetJSON(keys.overrides, []);
    const merged = Array.isArray(ov) ? ov.slice() : [];
    const have = new Set(merged.map((u) => window.officialUnitId(u)).filter(Boolean));
    const parts = window.splitUnitsForStorage(off);
    parts.overrides.forEach((u) => {
        const id = window.officialUnitId(u);
        if (!id || have.has(id)) return;
        merged.push(u);
        have.add(id);
    });
    window.safeSetItem(keys.overrides, JSON.stringify(merged), { kind: 'migrate-overrides', units: merged.length });
    window.safeSetItem(keys.main, JSON.stringify(main), { kind: 'migrate-main', units: main.length });
    window.safeSetItem(keys.migrated, String(Date.now()), { kind: 'migrate-flag' });
    console.log('[storage] 迁移完成: 主库剥离官方单位 ' + off.length + ' 个 → 覆盖层新增 ' +
                parts.overrides.length + ' 个（其余与基线一致，由基线重建）');
    return off.length;
};

// ★ 既有 7 预设 ↔ 官方人格 id（P1 取证结论 data/official/maps/link.json，逐条证据见该文件）
//   作用: ① 让 P3 生成时"命中者不再导入"，避免出现两个鸿璐；
//         ② 给预设单位打 officialId 以便对照官方面板（不改手写数据）。
//   只打锚点，**不写面板** —— 鸿璐 10616 的面板差异仍待用户裁决（link.mismatch=true）。
window.PRESET_OFFICIAL_LINKS = [
    { name: '浮士德 黑兽-卯魁首', officialId: 10212 },
    { name: '良秀 黑兽-卯', officialId: 10411 },
    { name: '奥提斯 黑兽-卯', officialId: 11112 },
    { name: '罗佳 泪锋之剑 EGO', officialId: null },
    { name: '默尔索 拇指东部指挥官 IIII', officialId: 10512 },
    // ⚠ 预设名用的是「鸿**路**」（units_honglu.js:34），link.json 写的是「鸿**璐**」——以实际预设名为准
    { name: '鸿路 东部5协会3科 科长', officialId: 10616 },
    { name: '魔女岛的魔女 橘雪莉', officialId: null }
];
// 幂等: 已有 officialId 不覆盖（用户可能手动改过锚点）
window.stampPresetOfficialIds = function(db) {
    const list = db || window.unitDatabase || [];
    let n = 0;
    (window.PRESET_OFFICIAL_LINKS || []).forEach((link) => {
        if (link.officialId === null || link.officialId === undefined) return;
        const u = list.find((x) => x && x.name === link.name && x._src !== 'official');
        if (!u) return;
        if (u.officialId === undefined || u.officialId === null) { u.officialId = link.officialId; n++; }
    });
    return n;
};
// ★ 基线指纹: "与基线一致就不落盘"必须排除 calculateStats 产生的派生字段。
//   calculateStats 会往单位上写 maxHp 等计算值, 若直接和原始基线 JSON 比, 每个官方单位都会"看起来被改过"
//   → 201 个单位全进覆盖层, 分层就白做了。
//   做法: 取一份基线副本, 对它跑同样的 calculateStats, 记下指纹 (officialId → JSON)。
//   每轮 loadData 结束(calculateStats 之后)调用, 幂等、不写盘。
window.snapshotOfficialBaseline = function() {
    const map = new Map();
    (window.officialBaselineList() || []).forEach((b) => {
        const id = window.officialUnitId(b);
        if (!id) return;
        try {
            const probe = JSON.parse(JSON.stringify(b));
            if (window.calculateStats) window.calculateStats(probe);
            map.set(id, JSON.stringify(probe));
        } catch { /* 单条异常不影响其它 */ }
    });
    window._officialBaselineSnap = map;
    return map.size;
};

// ★ 合并: 基线 → 覆盖层 → 剔除墓碑。既有的预设(按 officialId 锚定)优先, 不重复导入。
window.mergeOfficialUnits = function(db) {
    const keys = window.OFFICIAL_STORAGE_KEYS;
    const list = db || window.unitDatabase || [];
    const hidden = window.storageGetJSON(keys.hidden, []);
    window.officialHiddenIds = (Array.isArray(hidden) ? hidden : []).map(String);
    const hiddenSet = new Set(window.officialHiddenIds);

    // 已占用的 officialId(含 5 个手写预设) → 基线不再重复导入
    const taken = new Set();
    list.forEach((u) => { const id = window.officialUnitId(u); if (id) taken.add(id); });

    let added = 0, overridden = 0;
    (window.officialBaselineList() || []).forEach((b) => {
        const id = window.officialUnitId(b);
        if (!id || hiddenSet.has(id) || taken.has(id)) return;
        list.push(JSON.parse(JSON.stringify(b)));
        taken.add(id);
        added++;
    });

    const ov = window.storageGetJSON(keys.overrides, []);
    (Array.isArray(ov) ? ov : []).forEach((o) => {
        const id = window.officialUnitId(o);
        if (!id || hiddenSet.has(id)) return;
        const idx = list.findIndex((u) => window.officialUnitId(u) === id);
        if (idx >= 0) { list[idx] = o; overridden++; }
        else { list.push(o); taken.add(id); added++; }
    });
    if (added || overridden) console.log('[storage] 官方单位合并: 新增 ' + added + ' / 覆盖 ' + overridden +
                                          ' / 墓碑 ' + hiddenSet.size);
    return { added: added, overridden: overridden, hidden: hiddenSet.size };
};

window.saveData = function() {
    const keys = window.OFFICIAL_STORAGE_KEYS;
    const parts = window.splitUnitsForStorage(window.unitDatabase);
    const okMain = window.safeSetItem(keys.main, JSON.stringify(parts.main), { kind: 'main', units: parts.main.length });
    const okOv = window.safeSetItem(keys.overrides, JSON.stringify(parts.overrides), { kind: 'overrides', units: parts.overrides.length });
    const okHidden = window.saveOfficialHidden();
    return okMain && okOv && okHidden;
};

// ★ "恢复默认"必须清掉**全部四个键** —— 只清主库的话, 覆盖层/墓碑会把官方单位再带回来。
window.resetUnitStorage = function() {
    const keys = window.OFFICIAL_STORAGE_KEYS;
    ['main', 'overrides', 'hidden', 'migrated'].forEach((k) => {
        try { localStorage.removeItem(keys[k]); } catch { /* 非浏览器环境忽略 */ }
    });
    window.officialHiddenIds = [];
    return true;
};
window.saveStatusData = function() { localStorage.setItem('lc_sim_status_v40', JSON.stringify(window.customStatusDatabase)); if(window.refreshStatusTypes) window.refreshStatusTypes(); }

window.refreshStatusTypes = function() {
    if(typeof STATUS_TYPES !== 'undefined') {
        window.customStatusDatabase.forEach(s => { 
            STATUS_TYPES[s.id] = {
                id: s.id,
                name: s.name,
                category: s.category || 'status',
                maxCount: s.maxCount, maxPotency: s.maxPotency,
                isTemporary: s.category === 'temporary',
                isCustom: true,
                // ★★★ 四轴: 自定义状态需要携带, 否则行为会退回 category 推导 ★★★
                dims: s.dims, decay: s.decay, settle: s.settle,
                consume: s.consume, primary: s.primary, scope: s.scope,
                description: s.description,
                // ★★★ 身份专属扩展字段 (护盾联动/按强度或层数增伤/抗性覆盖/解除效果) ★★★
                shieldPerCount: s.shieldPerCount, wCorpShieldPerCount: s.wCorpShieldPerCount,
                onShieldLossConsume: s.onShieldLossConsume,
                powerFromPotency: s.powerFromPotency, powerFromCount: s.powerFromCount,
                resOverride: s.resOverride, onExpire: s.onExpire, turnEnd: s.turnEnd,
                // ★★★ Wiki《咒杀【迅捷】》/《咒杀【破】》尾注「带有本效果时层数不会额外获得」★★★
                noExtraGain: s.noExtraGain,
                events: s.events
            };
            // ★★★ 兜底: 上述显式清单之外的字段一律透传 ★★★
            //   否则任何新增的状态字段都会被静默丢弃 (只在本函数被读到、定义处写了却"不生效"),
            //   排查成本极高 —— 本轮的 noExtraGain 就正好踩在这上面。
            Object.keys(s).forEach(k => { if (!(k in STATUS_TYPES[s.id])) STATUS_TYPES[s.id][k] = s[k]; });
        });
    }
}
window.getStatusDef = function(id) {
    if (typeof STATUS_TYPES !== 'undefined' && STATUS_TYPES[id]) return STATUS_TYPES[id];
    return window.customStatusDatabase.find(s => s.id === id);
}
// ★★★ 中文名解析 helper (2026-09-28) ★★★
//   战斗日志与 UI 取名一律走这里 —— 目的是**绝不把英文 id 泄漏给玩家**
//   (原实现到处写 `getStatusDef(x)?.name || x`, 未命中时就把 deep_tear / tiger_bullet
//    这类英文 id 直接打进日志; 状态栏 chip 同理)。
window.statusName = function(id) {
    if (id === undefined || id === null || id === '') return '';
    const d = window.getStatusDef(id);
    return (d && d.name) || '未知状态';
};
// ★ P4: 官方立绘查找（数据来自 js/official-assets.js 的 window.OFFICIAL_ASSETS）
//   5 个手写预设也带 officialId（P2 打的锚点），所以同样能借官方立绘显示，不必各存一份 base64。
//   12 个教程人格（400025..400036）官方素材库里没有立绘 → 返回空串，由调用方回退，不用占位图冒充。
window.officialPortraitOf = function(u) {
    if (!u || !window.OFFICIAL_ASSETS || !window.OFFICIAL_ASSETS.portraits) return '';
    const id = (u.officialId !== undefined && u.officialId !== null) ? String(u.officialId) : null;
    if (!id) return '';
    return window.OFFICIAL_ASSETS.portraits[id] || '';
};
// SD 小人（战斗卡 Q 版形象）：按 officialId 前缀匹配 sd_chibi 键（如 10101_YiSang_BaseAppearance）。
//   懒构建 id→path 索引并缓存（战斗卡每回合重渲染，不能每次扫 821 个键）。
let _sdChibiIndex = null;
window.officialSdOf = function(u) {
    if (!u || !window.OFFICIAL_ASSETS || !window.OFFICIAL_ASSETS.sdChibi) return '';
    const id = (u.officialId !== undefined && u.officialId !== null) ? String(u.officialId) : null;
    if (!id) return '';
    if (!_sdChibiIndex) {
        _sdChibiIndex = {};
        Object.keys(window.OFFICIAL_ASSETS.sdChibi).forEach((k) => {
            const m = /^(\d+)_/.exec(k);
            if (m && !_sdChibiIndex[m[1]]) _sdChibiIndex[m[1]] = window.OFFICIAL_ASSETS.sdChibi[k];
        });
    }
    return _sdChibiIndex[id] || '';
};
window.officialSkillIconOf = function(skillId) {
    if (!window.OFFICIAL_ASSETS || !window.OFFICIAL_ASSETS.skills) return '';
    const id = (skillId !== undefined && skillId !== null) ? String(skillId) : '';
    return id ? (window.OFFICIAL_ASSETS.skills[id] || '') : '';
};
// 罪孽(属性)中文名: 愤怒/色欲/怠惰/暴食/忧郁/傲慢/嫉妒
window.sinName = function(id) {
    if (id === undefined || id === null || id === '') return '';
    return (typeof SIN_TYPES !== 'undefined' && SIN_TYPES[id]) || String(id);
};

// --- 属性计算 ---
window.calculateStats = function(unit) {
    if(!unit) return;
    // ★★★ 通用词条接线: 体力上限提升 (hp_max_up) —— 上限变化时同步调整现存体力, 否则会变成削弱 ★★★
    const _hpUp = window.getStatusPotency(unit, 'hp_max_up') || 0;
    const _newMaxHp = Math.round((Number(unit.baseHp)||80) + ((unit.hpGrowth == null || !Number.isFinite(Number(unit.hpGrowth)) ? 2.2 : Number(unit.hpGrowth)) * (Number(unit.level)||45))) + _hpUp;
    if (unit.hp !== undefined && _newMaxHp > unit.hp) unit.currentHp = (unit.currentHp || 0) + (_newMaxHp - unit.hp);
    else if (unit.hp !== undefined && _newMaxHp < unit.hp && unit.currentHp > _newMaxHp) unit.currentHp = _newMaxHp;
    unit.hp = _newMaxHp;
    if(!unit.resistances) unit.resistances = { slash:1.0, pierce:1.0, blunt:1.0 };
    if (!unit.statuses) unit.statuses = {}; 
    if (!unit.nextTurnStatuses) unit.nextTurnStatuses = {};
    if (unit.thresholdShift === undefined) unit.thresholdShift = 0;
    // ★★★ 恐慌类型默认值 (2026-09-28 用户决定: 默认"无") ★★★
    //   Wiki《理智值》(pageid 472) 原文: 拥有理智槽的单位按**自身恐慌类型**进入士气低落/恐慌;
    //   而每个人格的恐慌类型在 Wiki 上是**固定且逐人格写明**的。引擎原先对未配置单位硬套
    //   'helpless'(无措) 属于**无原文依据的默认**, 会把"本该没有士气低落"的角色变成有。
    //   改为: 异想体/机械类强制 none; 其余单位**留空** = 未配置 → 默认无士气低落。
    //   需要在单位编辑器里显式勾选「拥有士气低落效果」(+ 选恐慌类型) 才生效。
    if (unit.type === 'ABNO') unit.panicType = 'none';

    let baseOffense = (Number(unit.level)||45) + (Number(unit.offenseOffset)||0);
    let baseDefense = (Number(unit.level)||45) + (Number(unit.defenseVar)||0);
    
    let offBonus = window.getStatusVal(unit, "attack_up") - window.getStatusVal(unit, "offense_down");
    let defBonus = window.getStatusVal(unit, "defense_up") - window.getStatusVal(unit, "defense_down");

    const processPassive = (eff) => {
        // ★★★ 「受到来自攻击的体力伤害-X%」的登记 (与 executeAction 同口径) ★★★
        //   ⚠ 本动作**故意不受效果自身 condition 的拦截** —— 它只写"公式 + 运行期条件",
        //     真正的判定发生在 battle_system.applyDamage 挨打那一刻 (条件在那里实时重判)。
        //     若在这里按 condition 拦截登记, 就会出现"[加护]要等 turn_start 才拿到, 而本被动
        //     在战斗开始的 calculateStats 里就登记"→ 登记被条件挡住 → 整条减伤永不生效,
        //     且两条被动之间产生隐式触发顺序依赖。放在最前、无条件登记即可消除该耦合。
        if (eff.trigger === 'passive' && eff.action === 'set_dmg_taken_reduction') {
            if (!unit.flags) unit.flags = {};
            const _dp = eff.params || {};
            const _dc = _dp.value_condition
                || ((eff.condition && eff.condition.type !== 'none') ? eff.condition : null);
            unit.flags.dmgTakenReduction = { params: _dp, condition: _dc };
            return;
        }
        if (eff.trigger === 'passive') {
            if (window.checkCondition(eff.condition, 0, 0, unit, null)) {
                const pVal = eff.params?.value_base !== undefined ? Number(eff.params.value_base) : window.calculateDynamicValue('value', eff.params || {}, unit, null);
                if (eff.action === 'mod_offense_level') offBonus += pVal;
                if (eff.action === 'mod_defense_level') defBonus += pVal;
                // ★★★ 单位标记 (用于被动声明 受伤减免/理智下限/理智减少比例 等) ★★★
                if (eff.action === 'set_unit_flag') {
                    if (!unit.flags) unit.flags = {};
                    unit.flags[eff.params.flag] = pVal;
                }
                if (eff.action === 'set_unit_trait') {
                    if (!unit.traits) unit.traits = [];
                    if (eff.params.trait && !unit.traits.includes(eff.params.trait)) unit.traits.push(eff.params.trait);
                }
            }
        }
    };
    if (unit.statuses) {
        for (let id in unit.statuses) {
            const sd = window.getStatusDef(id);
            if (sd && sd.events) sd.events.forEach(processPassive);
        }
    }
    if (unit.passives) unit.passives.forEach(p => { if (p.effects) p.effects.forEach(processPassive); });

    unit.offenseLevel = baseOffense + offBonus + (unit.tempModifiers?.mod_offense_level || 0);
    unit.defenseLevel = baseDefense + defBonus + (unit.tempModifiers?.mod_defense_level || 0);
    // 震颤-崩坏: 每4级震颤强度 → 防御等级-1
    const tremDecay = window.getStatusVal(unit, 'tremor_decay');
    if (tremDecay > 0) {
        const tremPot = window.getStatusPotency(unit, 'tremor');
        unit.defenseLevel -= Math.floor(tremPot / 4);
    }

    // ★★★ 状态带来的物理抗性覆盖 (如[魔女化-橘雪莉]: 基础物理抗性全部设为0.5) ★★★
    let overrideFromStatus = null;
    for (const sid in (unit.statuses || {})) {
        const sd = window.getStatusDef(sid);
        if (sd && sd.resOverride && unit.statuses[sid].count > 0) { overrideFromStatus = sd.resOverride; break; }
    }
    if (overrideFromStatus) {
        unit.resOverride = Object.assign({}, overrideFromStatus);
        unit._resOverrideFromStatus = true;
    } else if (unit._resOverrideFromStatus && !unit._resOverrideManual) {
        delete unit.resOverride;
        unit._resOverrideFromStatus = false;
    }
    if (unit.flags && unit.flags.resOverride) unit.resOverride = Object.assign({}, unit.flags.resOverride);
    
    const haste = window.getStatusVal(unit, "haste");
    const bind = window.getStatusVal(unit, "bind");
    // ★ 2026-10-12 复核(任务#4): 天退星(我方)/过热(我方) 的速度条款此前从未接线 ——
    //   Wiki《天退星（我方）》:「使自身的最小与最大速度值+1」
    //   Wiki《过热（我方）》:「使自身的最小与最大速度值+2」
    const _hrSpd = (unit.statuses && unit.statuses.heaven_retreat && unit.statuses.heaven_retreat.count > 0) ? 1 : 0;
    const _ohSpd = (unit.statuses && unit.statuses.overheat && unit.statuses.overheat.count > 0) ? 2 : 0;
    // ★★★ 通用词条接线: 速度下限/上限提升 (STATUS_TYPES 里定义了、此前引擎从不读取) ★★★
    const minSpdUp = window.getStatusPotency(unit, "min_speed_up") || 0;
    const maxSpdUp = window.getStatusPotency(unit, "max_speed_up") || 0;
    unit.speedMin = Math.max(1, (Number(unit.speedMinBase)||Number(unit.speedMin)||2) + haste - bind + minSpdUp + _hrSpd + _ohSpd);
    unit.speedMax = Math.max(1, (Number(unit.speedMaxBase)||Number(unit.speedMax)||5) + haste - bind + maxSpdUp + _hrSpd + _ohSpd);
}

window.getStatusVal = (u, id) => {
    if (!u || !u.statuses || !u.statuses[id]) return 0;
    const rt = window.getStatusRuntime ? window.getStatusRuntime(id) : null;
    if (rt) return rt.primary === 'potency' ? (u.statuses[id].potency || 0) : (u.statuses[id].count || 0);
    const def = window.getStatusDef(id);
    // 兜底: 临时增益返回强度, 其余返回层数 (旧行为)
    if (def && def.category === 'temporary') return u.statuses[id].potency || 0;
    return u.statuses[id].count || 0;
};
window.getStatusPotency = (u, id) => (u && u.statuses && u.statuses[id]) ? u.statuses[id].potency : 0;

// ===============================================
// ★★★ 状态四轴归一化 (dims / decay / settle / consume) ★★★
// 四轴是权威定义; category 仅作向后兼容的镜像字段。
// ===============================================
window.normalizeStatusDef = function(def, id) {
    if (!def) return null;
    id = id || def.id;
    const cat = def.category || 'status';
    let dims = def.dims, decay = def.decay, settle = def.settle;

    // 缺省时按 category(模板) 推导, 兼容所有旧存档与旧自定义状态
    if (!dims) {
        if (cat === 'temporary') dims = { potency: { on: true, max: def.maxPotency || 99 }, count: { on: false, max: 0 } };
        else if (cat === 'resource') dims = { potency: { on: false, max: 0 }, count: { on: true, max: def.maxCount || 99 } };
        else dims = { potency: { on: true, max: def.maxPotency || 99 }, count: { on: true, max: def.maxCount || 99 } };
    }
    if (!decay) {
        if (cat === 'temporary') decay = { mode: 'clear_turn_end', timing: 'turn_end', amount: 1 };
        else if (cat === 'resource') decay = { mode: 'none', timing: 'turn_end', amount: 0 };
        else decay = { mode: 'count_per_turn', timing: 'turn_end', amount: 1 };
    }
    if (!settle) {
        if (cat === 'temporary') settle = { trigger: 'flag_only' };
        else if (cat === 'resource') settle = { trigger: 'on_consume' };
        else settle = { trigger: 'on_hit' };
    }

    const potencyOn = !!(dims.potency && dims.potency.on);
    const countOn = !!(dims.count && dims.count.on);
    // primary: 旧 getStatusVal 的返回语义 (temporary→强度, 其余→层数; 仅单向状态取存在的那个)
    const primary = def.primary || (potencyOn && countOn ? (cat === 'temporary' ? 'potency' : 'count')
        : (potencyOn ? 'potency' : 'count'));

    return {
        id: id, name: def.name, category: cat,
        dims: { potency: { on: potencyOn, max: (dims.potency && dims.potency.max) || 99 }, count: { on: countOn, max: (dims.count && dims.count.max) || 99 } },
        decay: { mode: decay.mode || 'none', timing: decay.timing || 'turn_end', amount: decay.amount === undefined ? 1 : decay.amount },
        settle: settle || { trigger: 'flag_only' },
        consume: def.consume || {},
        scope: def.scope || 'unit',
        primary: primary,
        maxPotency: potencyOn ? ((dims.potency.max) || 99) : 0,
        maxCount: countOn ? ((dims.count.max) || 99) : 0,
        // 身份专属扩展字段透传
        shieldPerCount: def.shieldPerCount, wCorpShieldPerCount: def.wCorpShieldPerCount,
        onShieldLossConsume: def.onShieldLossConsume,
        powerFromPotency: def.powerFromPotency, powerFromCount: def.powerFromCount,
        resOverride: def.resOverride, onExpire: def.onExpire, turnEnd: def.turnEnd,
        // ★ 2026-09-28: 内部结算标记 (不进玩家状态栏 / 效果编辑器下拉)
        internal: !!def.internal,
        events: def.events
    };
};

// 显式取强度/层数 (效果词条应始终显式声明, 不再靠 category 猜测)
window.getStatus = function(u, id, kind) {
    if (!u || !u.statuses || !u.statuses[id]) return 0;
    return (kind === 'count') ? (u.statuses[id].count || 0) : (u.statuses[id].potency || 0);
};

window.getStatusRuntime = function(id) {
    const def = window.getStatusDef(id);
    if (!def) return null;
    if (def._rt) return def._rt;
    const rt = window.normalizeStatusDef(def, id);
    try { def._rt = rt; } catch (e) { /* 冻结对象等异常忽略 */ }
    return rt;
};

window.addStatus = function(unit, id, pot, count, previewOnly = false) {
    if (!unit || unit.currentHp <= 0) return; // ★★★ 阵亡单位不受状态影响 ★★★
    if(!unit.statuses) unit.statuses = {};
    if(!unit.statuses[id]) unit.statuses[id] = { potency:0, count:0 };
    
    const rt = window.getStatusRuntime(id);
    const def = window.getStatusDef(id);
    const potencyOn = rt ? rt.dims.potency.on : (def ? def.category !== 'resource' : true);
    const countOn = rt ? rt.dims.count.on : (def ? def.category !== 'temporary' : true);
    const isTemporary = rt ? rt.category === 'temporary' : (def && def.category === 'temporary');

    // ★★★ Wiki《咒杀【迅捷】》(pageid 45064) /《咒杀【破】》(pageid 48807) 共同尾注:
    //   「※带有本效果时，本效果层数不会额外获得」
    //   语义: 该效果已存在(层数>0)时再次施加, 层数不再累加; 首次施加(层数=0)照常写入基础值3。
    //   注: battle_system 中"层数减为1层/减为2层"是直接赋值, 不经过此处, 不受影响。
    const _noExtraGain = !!((rt && rt.noExtraGain) || (def && def.noExtraGain));
    const _skipGain = _noExtraGain && (unit.statuses[id].count || 0) > 0;

    // ★★★ 按 dims 决定写入哪个字段 ★★★
    if (potencyOn && !_skipGain) unit.statuses[id].potency += (Number(pot)||0);
    if (countOn && !_skipGain) unit.statuses[id].count += (Number(count)||0);
    if (!potencyOn) unit.statuses[id].potency = 0;
    if (!countOn) unit.statuses[id].count = 0;

    const maxP = rt ? rt.maxPotency : (def && def.category === 'resource' ? 0 : ((def && def.maxPotency) || 99));
    const maxC = rt ? rt.maxCount : (def && def.category === 'temporary' ? 0 : ((def && def.maxCount) || 99));

    if (unit.statuses[id].potency > maxP) unit.statuses[id].potency = maxP;
    if (unit.statuses[id].count > maxC) unit.statuses[id].count = maxC;
    if (unit.statuses[id].potency < 0) unit.statuses[id].potency = 0;
    if (unit.statuses[id].count < 0) unit.statuses[id].count = 0;

    // 原著: 仅增加强度的词条(如"使目标增加1级烧伤强度")在当回合内应当生效,
    // 状态是否消失由回合结束的层数判定处理(见 decayStatus), 故此处不再立即清零强度。
    if (unit.statuses[id].count <= 0 && rt && !rt.dims.count.on && rt.category === 'resource') {
         unit.statuses[id].potency = 0;
    }

    // Log status change if significant
    if (previewOnly === true) return; // pure preview on private status copies
    if ((count > 0 || pot > 0) && window.log) {
        const parts = [];
        if (potencyOn && Number(pot) > 0) parts.push(`强度+${Math.floor(Number(pot))}`);
        if (countOn && Number(count) > 0) parts.push(`层数+${Math.floor(Number(count))}`);
        const shown = parts.length ? parts.join(' ') : `强度+0`;
        window.log(`${unit.displayName||unit.name} 获得 [${window.statusName(id)}] ${shown}`, 'info');
    }

    // ★★★ 状态自带护盾 (如[充能力场]: 获得(层数×3)护盾, W公司为×5) ★★★
    const gainedCnt = countOn ? (Number(count) || 0) : 0;
    if (rt && rt.shieldPerCount && gainedCnt > 0) {
        const isW = (unit.traits || []).includes('W公司') || (unit.faction === 'W');
        const rate = (isW && rt.wCorpShieldPerCount) ? rt.wCorpShieldPerCount : rt.shieldPerCount;
        const amount = gainedCnt * rate;
        unit.shield = (unit.shield || 0) + amount;
        if (!unit._statusShield) unit._statusShield = {};
        unit._statusShield[id] = (unit._statusShield[id] || 0) + amount;
        if (window.log) window.log(`${unit.displayName||unit.name} 由 [${window.statusName(id)}] 获得护盾 ${amount}`, 'info');
    }
    // 抗性覆盖类状态需要重算属性
    if (rt && rt.resOverride && window.calculateStats) window.calculateStats(unit);

    // ★★★ 获得状态时触发 (供"首次获得X时"类被动; 带重入保护) ★★★
    if (rt && gainedCnt > 0 && !unit._inStatusGain) {
        unit._inStatusGain = true;
        try {
            window.triggerEvents('on_status_gain', unit, null, { status_id: id, count: gainedCnt, gain: gainedCnt, potency: (Number(pot) || 0) });
        } finally { unit._inStatusGain = false; }
    }
}
window.addGlobalResource = function(resourceId, value) {
    if (!window.battleGlobals) return;
    if (resourceId === 'bloodfeast') {
        window.battleGlobals.bloodfeast += (Number(value) || 0);
    } else if ((!window.getBattleRules || window.getBattleRules().affinityResources) && resourceId && window.battleGlobals.sinResources && resourceId in window.battleGlobals.sinResources) {
        window.battleGlobals.sinResources[resourceId] = Math.min(99, Math.max(0, window.battleGlobals.sinResources[resourceId] + (Number(value) || 0)));
    }
};

// 技能使用后根据罪孽属性生成资源
window.generateSinResource = function(skill, sinPool, unit) {
    if (window.getBattleRules && !window.getBattleRules().affinityResources) return;
    if (!sinPool) return;
    if (skill && skill.affinity && sinPool[skill.affinity] !== undefined) {
        // ★★★ 官方: E.G.O资源获取量提升 — 使用技能时获得的资源+{0} ★★★
        const extra = unit ? (window.getStatusPotency(unit, 'sin_gain_up') || 0) : 0;
        sinPool[skill.affinity] = Math.min(99, sinPool[skill.affinity] + 1 + Math.max(0, extra));
    }
};

// ★★★ 检查 EGO 罪孽资源消耗是否足够 ★★★
window.checkSinCost = function(skill, teamSinResources) {
    if (window.getBattleRules && !window.getBattleRules().affinityResources) return true;
    if (!skill || !skill.sinCost) return true; // 无消耗则通过
    if (!teamSinResources) return false;
    for (const [sinId, cost] of Object.entries(skill.sinCost)) {
        if (cost > 0 && (teamSinResources[sinId] || 0) < cost) {
            return false;
        }
    }
    return true;
};

// ★★★ 消耗罪孽资源 ★★★
window.consumeSinCost = function(skill, teamSinResources) {
    if (window.getBattleRules && !window.getBattleRules().affinityResources) return;
    if (!skill || !skill.sinCost || !teamSinResources) return;
    for (const [sinId, cost] of Object.entries(skill.sinCost)) {
        if (cost > 0) {
            teamSinResources[sinId] = Math.max(0, (teamSinResources[sinId] || 0) - cost);
        }
    }
};
window.addStatusNext = function(unit, id, pot, count) {
    if (!unit) return;
    const def = window.getStatusDef(id);
    const isTemporary = def && def.category === 'temporary';
    const isResource = def && def.category === 'resource';
    if(!unit.nextTurnStatuses) unit.nextTurnStatuses = {};
    if(!unit.nextTurnStatuses[id]) unit.nextTurnStatuses[id] = { potency:0, count:0 };
    unit.nextTurnStatuses[id].potency += (isResource ? 0 : (Number(pot)||0));
    unit.nextTurnStatuses[id].count += (isTemporary ? 0 : (Number(count)||0));
    // ★ 监工补日志(09-14): "下回合获得"类效果原先静默 —— 玩家看不到, 也无法确认是否生效
    if (window.log) {
        const nm = window.statusName(id);
        const parts = [];
        if (Number(pot) > 0) parts.push(`${Number(pot)}级`);
        if (Number(count) > 0) parts.push(`${Number(count)}层`);
        window.log(`${unit.displayName||unit.name} 下回合将获得 [${nm}]${parts.length ? '（' + parts.join('/') + '）' : ''}`, 'info');
    }
}
window.adjustSP = function(unit, amount, opts = {}) {
    if (window.getBattleRules && !window.getBattleRules().moraleSystem) return;
    if(!unit || unit.type === 'ABNO' || unit.currentHp <= 0) return; // ★★★ 阵亡/异想体不受SP影响 ★★★
    amount = Math.round(amount);
    if(amount === 0) return;
    const oldSp = unit.currentSp;
    const witch = window.getStatusVal(unit, 'witch_yukari') > 0;   // 魔女化: 理智不会高于0
    let delta = amount;

    if (delta < 0) {
        // 残缺的感知: 受到的理智值减少效果-50% (仅非魔女化, 不含强制更改理智值)
        if (!witch && unit.flags && Number(unit.flags.spLossMult) > 0 && opts.kind !== 'forced') {
            delta = -Math.ceil(Math.abs(delta) * Number(unit.flags.spLossMult));
        }
    } else if (witch && unit.currentSp >= 0 && !opts.kind) {
        // 魔女化时理智不会高于0 (非强制来源)
        return;
    } else {
        // ★★★ 通用词条接线: 理智恢复效率减少 (sp_heal_nerf) ★★★
        //   与体力侧的 heal_nerf 同构 —— 既有实现为 min(5, 强度) × 10%, 最多 -50%。
        //   (Wiki《理智值》只给了词条名与数值, 没有百分比公式; 此处与同类词条保持一致。)
        const _spNerf = Math.min(5, window.getStatusPotency(unit, 'sp_heal_nerf') || 0) * 0.10;
        if (_spNerf > 0 && delta > 0) delta = Math.round(delta * (1 - _spNerf));
    }

    // ★★★ #34 理智变动拦截口 (2026-09-29, 理智值规则编辑能力的引擎侧核心) ★★★
    //   在钳制/落账**前**派发 on_sp_gain / on_sp_loss, 规则可用 mod_sp_delta 动作
    //   修改本次变动 (context._spDelta 读回)。amount=本次变动绝对值, kind=来源标注。
    //   ⚠ _spDispatching 防递归: 规则自身再调 adjustSP(如 lose_sp)时只正常落账, 不再嵌套派发。
    if (!unit._spDispatching) {
        unit._spDispatching = true;
        try {
            const _spCtx = { amount: Math.abs(delta), kind: opts.kind || 'unknown', _spDelta: delta };
            window.triggerEvents(delta > 0 ? 'on_sp_gain' : 'on_sp_loss', unit, null, _spCtx);
            if (typeof _spCtx._spDelta === 'number' && _spCtx._spDelta !== delta) delta = _spCtx._spDelta;
        } finally { unit._spDispatching = false; }
    }

    let newSp = unit.currentSp + delta;
    const upper = witch ? 0 : 45;
    if (newSp > upper) newSp = upper;
    if (newSp < -45) newSp = -45;

    // 理智值下限 (受叛骑士之私语 / 魔女化-橘雪莉: 自身基础技能 / 友方被动 / 状态效果 造成的降低不会低于-40)
    // ★★★ 修正「实现过宽」★★★
    //   Wiki 1091303 原文明确**只对这四类来源**生效:
    //     自身使用的基础技能的失去理智值效果 / 友方单位的支援被动的失去理智值效果 /
    //     [泪锋]的失去理智值效果 / 自身基础理智值减少条件中友方单位阵亡时失去理智值
    //   而原实现 `if (!opts.kind || kinds.includes(opts.kind))` 把**未标注来源**的减少也一并拦下,
    //   而"受到理智伤害"走的正是未标注来源那条 → 罗佳永远到不了 -45, **等于永远不能恐慌**。
    //   现要求来源必须显式标注 (damage / forced 均不在名单内 → 不受下限保护)。
    if (newSp < -40 && unit.flags && unit.flags.spFloor !== undefined && Number(unit.flags.spFloor) > -45) {
        const kinds = ['skill', 'passive', 'status', 'ally', 'death'];
        if (opts.kind && kinds.includes(opts.kind)) newSp = Math.max(newSp, Number(unit.flags.spFloor));
    }
    // ★★★ Wiki 1091303 后半段:「本场战斗中，受到使自身的理智值降至-45点的理智伤害时，
    //   该回合期间使自身的理智值维持为-44点(每场战斗最多1次)」★★★
    //   · 只认**理智伤害**(kind === 'damage'); 「改变理智值 / 使用E.G.O技能消耗理智值」不适用。
    //   · `_spHoldActive` 在每回合开始被清 (见 battle_system.processTurnStart) → 只覆盖"该回合期间"。
    //   · 触发后本回合内任何进一步的理智伤害都被压在 -44, 于是本回合不会因 ≤-45 陷入恐慌。
    if (unit.flags && unit.flags.spHoldAt !== undefined && opts.kind === 'damage') {
        const _hold = Number(unit.flags.spHoldAt);
        if (unit._spHoldActive) {
            if (newSp < _hold) newSp = _hold;
        } else if (!unit._spHoldUsed && newSp <= -45) {
            unit._spHoldUsed = true;
            unit._spHoldActive = true;
            newSp = _hold;
        }
    }

    unit.currentSp = newSp;
    if(window.log && delta !== 0) window.log(`${unit.displayName||unit.name} ${delta>0?'恢复':'失去'} ${Math.abs(delta)} 理智`, delta>0?'ally':'warn');

    // ★★★ 理智值降低时触发 (每降低1点) ★★★
    if (delta < 0) window.triggerEvents('on_sp_decrease', unit, null, { spDelta: -delta, kind: opts.kind || 'unknown' });

    if (unit.currentSp <= -45 && oldSp > -45) {
        window.triggerEvents('on_panic', unit, null);
        window.applyPanicState(unit, 'panic');
    } else if (unit.currentSp <= -20 && oldSp > -20) {
        window.triggerEvents('on_sp_low', unit, null);
        window.applyPanicState(unit, 'low');
    }
    // 理智回升到阈值以上时解除对应的恐慌状态 (Wiki: 士气低落/恐慌随理智变化结束)
    if (unit.statuses && unit.statuses.panic_full && unit.currentSp > -45) delete unit.statuses.panic_full;
    if (unit.statuses && unit.statuses.panic_low && unit.currentSp > -20) delete unit.statuses.panic_low;
}

// ===============================================
// ★★★ 士气低落 / 陷入恐慌 (Wiki《理智值》) ★★★
//   * 拥有理智槽的单位: 理智 ≤ -20 且 ≠ -45 → 士气低落; 理智 = -45 → 陷入恐慌
//   * 两种状态都按单位自身的"恐慌类型"生效, 且**敌人会被赋予 1 层同类型效果**
//   * 异想体 / 机械类敌人不拥有理智槽 → 不参与 (按 type === 'ABNO' 豁免)
//   * 恐慌类型一般固定, 可被 山庄的回响 / 破灭将至 / 破碎痕 / 青沙 改变
//     (2026-09-29: 「固定恐慌 fixedPanic」为 Wiki 未记载的臆造词条, 已按用户裁决删除)
// ===============================================
// Shared registration: reusable by both legacy editor and compatibility profile.
window.customPanicDatabase = window.customPanicDatabase || [];
window.registerCustomPanicTypes = function() {
    if (typeof PANIC_TYPES === 'undefined') return;
    const fxTable = (typeof PANIC_FX !== 'undefined') ? PANIC_FX : null;
    // 首次调用时记下内置类型名, 之后禁止自定义类型覆盖内置 id
    if (!window._builtinPanicKeys) window._builtinPanicKeys = Object.keys(PANIC_TYPES);
    // ★★★ 先撤销上一轮注册的键 ★★★
    //   原实现只做"叠加注册", 于是「改内部ID」与「删除恐慌类型」都会在 PANIC_TYPES / PANIC_FX
    //   里留下幽灵条目 —— 单位编辑器的「恐慌类型」下拉框会继续列出已经删掉的类型。
    for (const k of (window._registeredCustomPanicKeys || [])) {
        if (window._builtinPanicKeys.includes(k)) continue;   // 绝不误删内置类型
        delete PANIC_TYPES[k];
        if (fxTable) delete fxTable[k];
    }
    const keys = [];
    window.customPanicDatabase.forEach((p) => {
        if (!p || !p.id) return;
        if (window._builtinPanicKeys.includes(p.id)) return;  // id 与内置撞名 → 不覆盖, 也不登记
        PANIC_TYPES[p.id] = { name: p.name || p.id, low: p.lowDesc || null, panic: p.panicDesc || null };
        if (fxTable) fxTable[p.id] = {
            low: JSON.parse(JSON.stringify(p.low || {})),
            panic: JSON.parse(JSON.stringify(p.panic || {})),
        };
        keys.push(p.id);
    });
    window._registeredCustomPanicKeys = keys;
};
window.getPanicTypeId = function(unit) {
    if (!unit) return null;
    if (unit.type === 'ABNO') return 'none';          // 异想体/机械类: 无恐慌、无士气低落
    // ★ 2026-09-28: 未配置 → null (不再回落 DEFAULT_PANIC_TYPE) —— 默认无士气低落
    return unit.panicType || null;
};

window.getPanicType = function(unit) {
    const id = window.getPanicTypeId(unit);
    const table = (typeof PANIC_TYPES !== 'undefined') ? PANIC_TYPES : {};
    if (!id) return { id: null, name: '未配置', low: null, panic: null };
    return Object.assign({ id: id }, table[id] || table.none || { name: id, low: null, panic: null });
};

/** 当前档位: 'panic' | 'low' | null */
window.panicLevelOf = function(unit) {
    if (window.getBattleRules && !window.getBattleRules().moraleSystem) return null;
    if (!unit || !unit.statuses) return null;
    if (unit.statuses.panic_full) return 'panic';
    if (unit.statuses.panic_low) return 'low';
    return null;
};
/** 取当前档位对应的机械效果表 (来自 constants.js 的 PANIC_FX) */
window.panicFxOf = function(unit) {
    const lvl = window.panicLevelOf(unit);
    if (!lvl) return null;
    // ⚠ 此处**不再**判 hasLowMorale: marker(panic_low) 是"已进入士气低落"的唯一事实来源,
    //   入口拦截已由 applyPanicState 完成。若在此重复拦截, 会误伤
    //   "手工施加 marker / 状态页直接配置"的场景 (verify-panic-custom ③ 依赖该路径)。
    const id = window.getPanicTypeId(unit);
    const table = (typeof PANIC_FX !== 'undefined') ? PANIC_FX : null;
    const fx = table && id && table[id];
    return fx ? (fx[lvl] || {}) : {};
};
/** 该单位是否被恐慌强制"所有硬币朝向必定是反面"（苍白恐慌 / 噪音恐慌） */
window.panicAllCoinsTails = function(unit) {
    const fx = window.panicFxOf(unit);
    return !!(fx && fx.allCoinsTails);
};
/** 回合开始时执行的恐慌效果（由 processTurnStart 调用） */
window.applyPanicTurnStart = function(unit) {
    const fx = window.panicFxOf(unit);
    if (!fx) return;
    const name = window.getPanicType(unit).name;
    for (const [sid, pot, cnt] of (fx.turnStart || [])) {
        if (window.addStatus) window.addStatus(unit, sid, pot, cnt);
    }
    if (fx.turnStart && fx.turnStart.length && window.log)
        window.log(`${unit.displayName||unit.name} [${name}] 回合开始触发`, 'info');
    if (fx.hpLoss) {
        unit.currentHp = Math.max(0, unit.currentHp - fx.hpLoss);
        if (window.log) window.log(`${unit.displayName||unit.name} [${name}] 失去 ${fx.hpLoss} 点体力`, 'warn');
    }
    if (fx.poiseLoss && window.getStatusVal && window.getStatusVal(unit, 'poise') > 0) {
        const cur = window.getStatusVal(unit, 'poise');
        window.addStatus(unit, 'poise', -Math.min(cur, fx.poiseLoss), 0);
        if (window.log) window.log(`${unit.displayName||unit.name} [${name}] 呼吸法强度 -${Math.min(cur, fx.poiseLoss)}`, 'warn');
    }
    if (fx.allySpLoss) {
        const mates = (window.allyTeam || []).filter((m) => m && m !== unit && m.currentHp > 0 && m.type !== 'ABNO');
        if (mates.length) {
            const pick = mates[Math.floor(Math.random() * mates.length)];
            window.adjustSP(pick, -fx.allySpLoss);
            if (window.log) window.log(`${unit.displayName||unit.name} [${name}] 使友方 ${pick.name} 失去 ${fx.allySpLoss} 点理智`, 'warn');
        }
    }
};
/** 回合结束时执行的恐慌效果（由 processTurnEnd 调用） */
window.applyPanicTurnEnd = function(unit) {
    const fx = window.panicFxOf(unit);
    if (!fx) return;
    for (const [sid, pot, cnt] of (fx.turnEnd || [])) {
        if (window.addStatus) window.addStatus(unit, sid, pot, cnt);
    }
};
window.setPanicType = function(unit, newType) {
    if (!unit || unit.type === 'ABNO') return false;
    const table = (typeof PANIC_TYPES !== 'undefined') ? PANIC_TYPES : {};
    if (!table[newType]) return false;
    // ★ 2026-09-29 用户裁决: 删除「固定恐慌 fixedPanic」—— Wiki 上没有该机制 (臆造词条)。
    unit.panicType = newType;
    return true;
};

/**
 * 施加一个档位的恐慌效果。
 * @param unit  进入恐慌/士气低落的单位
 * @param level 'low' (士气低落, ≤-20) 或 'panic' (陷入恐慌, =-45)
 */
window.applyPanicState = function(unit, level) {
    if (window.getBattleRules && !window.getBattleRules().moraleSystem) return;
    if (!unit || unit.type === 'ABNO') return;                 // 异想体豁免
    const info = (typeof PANIC_LEVELS !== 'undefined') ? PANIC_LEVELS[level] : null;
    if (!info) return;
    const type = window.getPanicType(unit);
    const text = type[level];

    // ★★★ 2026-09-28: 士气低落改为**可选且默认"无"** (用户决定) ★★★
    //   Wiki《理智值》(pageid 472) 只规定"拥有理智槽的单位按自身恐慌类型进入士气低落",
    //   而引擎并不知道每个单位的恐慌类型(逐人格数据) → 未配置就应**不进入**,
    //   而不是硬套 'helpless'。需在单位编辑器勾选「拥有士气低落效果」才生效。
    //   ⚠ 只拦截 low 档; panic(-45) 档保持现状 —— Wiki 的"默认恐慌(无法行动 + 一回合后
    //     解除且理智归 0)"对未配置单位同样成立。
    if (level === 'low') {
        if (unit.hasLowMorale !== true) return;
        // 该类型 low 档"无文本且无机械效果"(如 Wiki 数据里 lowMoraleDescription 为空的类型)
        // → 不产生空壳士气低落: 不施加载体、不写日志、不给对方 1 层。
        const raw = (typeof PANIC_FX !== 'undefined' && type.id && PANIC_FX[type.id])
            ? (PANIC_FX[type.id].low || {}) : {};
        const fxNonEmpty = Object.keys(raw).some((k) => {
            const v = raw[k];
            return Array.isArray(v) ? v.length > 0 : (v !== undefined && v !== null && v !== false && v !== 0);
        });
        if (!text && !fxNonEmpty) return;
    }

    if (window.log) {
        window.log(`${unit.displayName||unit.name} 进入[${info.name}]（恐慌类型：${type.name}）`, 'warn');
        if (text) window.log(`　└ ${text}`, 'info');
    }

    // 1) 自身获得对应档位状态（载体；具体效果按恐慌类型接入）
    if (window.addStatus) window.addStatus(unit, info.id, 0, 1);
    // 陷入恐慌: 记下剩余回合数, 由 processTurnEnd 结算"一回合后解除 + 理智归 0"
    if (level === 'panic') unit._panicTurns = 1;

    // 2) 敌人被赋予 1 层同类型效果 (Wiki 原文)
    const own = window.allyTeam && window.allyTeam.includes(unit);
    const foes = own ? (window.enemyTeam || []) : (window.allyTeam || []);
    for (const foe of foes) {
        if (!foe || foe.currentHp <= 0) continue;
        if (window.addStatus) window.addStatus(foe, info.id, 0, 1);
        if (window.log) window.log(`　└ ${foe.name} 被赋予 1 层[${info.name}]（${type.name}）`, 'info');
    }
};

// ===============================================
// ★★★ 表达式引擎 (Expression Engine) ★★★
// ===============================================

window.evaluateFormula = function(formula, unit, target, context = {}) {
    if (typeof formula !== 'string') return Number(formula) || 0;
    if (!isNaN(Number(formula))) return Number(formula);

    try {
        const env = {
            min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, abs: Math.abs, round: Math.round, random: Math.random,
            self: unit ? {
                hp: unit.currentHp, max_hp: unit.hp, hp_percent: (unit.currentHp/unit.hp)*100,
                sp: unit.currentSp, speed: unit.currentSpeed || 0,
                // ★★★ #34: 等级 —— Wiki《理智值》击杀/友方击杀/友方阵亡条件的「等级不低于自身」门槛用 ★★★
                level: Number(unit.level) || 0,
                // ★★★ 本场战斗累计失去的体力 —— Wiki「每累计失去体力上限10%的体力→+1(最多+6)」用 ★★★
                hp_lost_total: unit._hpLostTotal || 0,
                status: new Proxy({}, { get: (t, k) => ({ count: window.getStatusVal(unit, k), potency: window.getStatusPotency(unit, k) }) })
            } : {},
            target: target ? {
                hp: target.currentHp, max_hp: target.hp, hp_percent: (target.currentHp/target.hp)*100,
                sp: target.currentSp, speed: target.currentSpeed || 0,
                level: Number(target.level) || 0,
                status: new Proxy({}, { get: (t, k) => ({ count: window.getStatusVal(target, k), potency: window.getStatusPotency(target, k) }) })
            } : {},
            context: context || {},
            damage: context.damage || 0,
            // ★★★ 监工新增(09-14·目标轮 57): 表达式可读"本硬币威力" (见 battle_system coinCtx.coin_power)
            coin_power: context.coin_power || 0,
            coin_index: context.coin_index || 0,
            clash_count: context.clash_count || 0,
            self_count: context.self_count || 0,
            self_potency: context.self_potency || 0
        };

        if(unit && target) env.speed_diff = Math.max(0, env.self.speed - env.target.speed);

        const keys = Object.keys(env);
        const values = Object.values(env);
        const func = new Function(...keys, `return ${formula};`);
        return Number(func(...values)) || 0;
    } catch (e) {
        console.warn(`Formula Error [${formula}]:`, e);
        return 0;
    }
}

// ===============================================
// 结构化数值计算 (Structured Calculator)
// ===============================================

window.calculateDynamicValue = function(keyPrefix, params, unit, target, context = {}) {
    const mode = params[`${keyPrefix}_mode`] || 'fixed';
    
    const getU = (who) => (who === 'enemy' || who === 'target') ? target : unit;
    const getStat = (u, stat) => {
        if(!u) return 0;
        if(stat === 'speed') return u.currentSpeed || 0;
        if(stat === 'speed_diff') return unit && target ? (unit.currentSpeed||0) - (target.currentSpeed||0) : 0;
        if(stat === 'hp') return u.currentHp;
        if(stat === 'sp') return u.currentSp;
        if(stat === 'hp_percent') return (u.currentHp/u.hp)*100;
        // ★ 2026-10-22: 补攻防等级与等级差（下拉里早就有 offense/defense，但这里一直没实现 → 恒 0）
        if(stat === 'offense') return Number(u.offenseLevel) || 0;
        if(stat === 'defense') return Number(u.defenseLevel) || 0;
        if(stat === 'level') return Number(u.level) || 0;
        if(stat === 'level_diff') return (Number(unit && unit.level) || 0) - (Number(target && target.level) || 0);
        if(stat === 'level_gap') return (Number(target && target.level) || 0) - (Number(unit && unit.level) || 0);
        return 0;
    };
    const potOf = (who, sid) => window.getStatusPotency(getU(who), sid);
    const cntOf = (who, sid) => window.getStatusVal(getU(who), sid);

    const perStack = Number(params[`${keyPrefix}_per_stack`] || 0) || 1;   // 每N点折算 (除数)
    const multiplier = Number(params[`${keyPrefix}_multiplier`] || 0) || 1; // 倍率 (默认1, 可0.5/2)
    const maxLimit = Number(params[`${keyPrefix}_max_limit`] || 9999);
    // ★ 2026-10-22: 基础值。旧数据没有 value_offset 字段 → 0，行为完全不变。
    //   有了它，"10 + max(0, target.level - self.level) × 10" 这类"基础 + 每级增量"
    //   就能用下拉组合出来，不必让操作者写表达式。
    const offset = Number(params[`${keyPrefix}_offset`] || 0) || 0;

    // 折算: offset + floor(raw / 每N点) × 倍率 → 上限
    const scale = (raw) => {
        let v = offset + Math.floor(raw / perStack) * multiplier;
        if (maxLimit > 0 && maxLimit < 9999) v = Math.min(v, maxLimit);
        return v;
    };

    if (mode === 'fixed') {
        return Number(params[`${keyPrefix}_base`] || 0);
    }
    else if (mode === 'stat_diff') {
        if (unit && target) {
            const statName = params[`${keyPrefix}_stat`];
            let raw;
            if (statName === 'speed_diff') raw = Math.max(0, (unit.currentSpeed||0) - (target.currentSpeed||0));
            else if (statName === 'level_diff') raw = Math.max(0, (Number(unit.level)||0) - (Number(target.level)||0));
            else if (statName === 'level_gap') raw = Math.max(0, (Number(target.level)||0) - (Number(unit.level)||0));
            else raw = Math.max(0, getStat(unit, statName) - getStat(target, statName));
            return scale(raw);
        }
        return 0;
    }
    else if (mode === 'status_potency') {
        return scale(potOf(params[`${keyPrefix}_target`], params[`${keyPrefix}_status_id`]));
    }
    else if (mode === 'status_count') {
        return scale(cntOf(params[`${keyPrefix}_target`], params[`${keyPrefix}_status_id`]));
    }
    else if (mode === 'status_sum') {
        const a = params[`${keyPrefix}_status_id`], b = params[`${keyPrefix}_status_id_b`] || a;
        return scale(potOf('self', a) + potOf('target', b));
    }
    else if (mode === 'status_count_sum') {
        const a = params[`${keyPrefix}_status_id`], b = params[`${keyPrefix}_status_id_b`] || a;
        return scale(cntOf('self', a) + cntOf('target', b));
    }
    else if (mode === 'status_diff') {
        const a = params[`${keyPrefix}_status_id`], b = params[`${keyPrefix}_status_id_b`] || a;
        return scale(potOf('self', a) - potOf('target', b));
    }
    else if (mode === 'status_count_diff') {
        const a = params[`${keyPrefix}_status_id`], b = params[`${keyPrefix}_status_id_b`] || a;
        return scale(cntOf('self', a) - cntOf('target', b));
    }
    else if (mode === 'damage_percent') {
        const dmg = context.damage || 0;
        return dmg * (Number(params[`${keyPrefix}_percent`]) / 100);
    }
    else if (mode === 'res_percent') {
        const t = getU(params[`${keyPrefix}_target`]);
        const stat = params[`${keyPrefix}_stat`]; 
        const val = (stat === 'hp') ? t.hp : (stat === 'sp' ? 45 : 0);
        return val * (Number(params[`${keyPrefix}_factor`]) / 100);
    }
    else if (mode === 'consumed_amount') {
        return scale(context.consumedAmount || 0);
    }
    else if (mode === 'consumed_total') {
        return scale(context.consumedTotal || 0);
    }
    else if (mode === 'remaining_coins') {
        return scale(context.remaining_coins || 0);
    }
    else if (mode === 'skill_consumed') {
        // 该技能累计消耗的指定状态层数 (跨硬币累计)
        const sid = params[`${keyPrefix}_status_id`];
        const total = (unit && unit._perSkillCounters && unit._perSkillCounters['consumed_' + sid]) || 0;
        return scale(total);
    }
    else if (mode === 'coin_index') {
        return scale(context.coin_index || 0);
    }
    else if (mode === 'clash_count') {
        // ★ 2026-10-22: 从第 2 次拼点起算 —— 等价于原表达式 10 + (context.clash_count - 1) × 2
        return scale(Math.max(0, (Number(context.clash_count) || 0) - 1));
    }
    else if (mode === 'skill_coins') {
        return scale(context.coin_count || 0);
    }
    else if (mode === 'coin_toss') {
        // 硬币投掷结果: 正面=1, 反面=0
        const fact = Number(params[`${keyPrefix}_factor`] || 0) || 1;
        return (context.coin_result ? 1 : 0) * fact;
    }
    else if (mode === 'expression') {
        // 表达式模式: 可引用 self/target 的 hp/max_hp/sp/speed/status.xxx.count/.potency
        const f = params[`${keyPrefix}_formula`];
        const v = window.evaluateFormula(f, unit, target, context);
        const mult = Number(params[`${keyPrefix}_multiplier`] || 0) || 1;
        let out = Number(v) || 0;
        if (mult !== 1) out *= mult;
        if (maxLimit > 0 && maxLimit < 9999) out = Math.min(out, maxLimit);
        return out;
    }
    else if (mode === 'multiply') {
        const getVal = (source, stat, statusId) => {
            // ★★★ status_* 默认读**目标**; self_* 读**自身** ★★★
            //   Wiki 里两种都有: 「速度差×目标的破裂强度」(良秀/浮士德三技能)
            //   与「速度差×自身的天究星刀层数」(浮士德二技能)。原先只支持前者。
            if (source === 'self_status_count') return window.getStatusVal(unit, statusId);
            if (source === 'self_status_potency') return window.getStatusPotency(unit, statusId);
            if (!target && source !== 'speed_diff') return 0;
            if (source === 'speed_diff') return Math.max(0, (unit?.currentSpeed||0) - (target?.currentSpeed||0));
            if (source === 'status_count') return window.getStatusVal(target, statusId);
            if (source === 'status_potency') return window.getStatusPotency(target, statusId);
            return 0;
        };
        const valA = getVal(params[`${keyPrefix}_source_a`], params[`${keyPrefix}_stat_a`], params[`${keyPrefix}_status_id_a`]);
        const valB = getVal(params[`${keyPrefix}_source_b`], params[`${keyPrefix}_stat_b`], params[`${keyPrefix}_status_id_b`]);
        const fact = Number(params[`${keyPrefix}_factor`]) || 1;
        let v = Math.floor(valA * valB / fact);
        if (maxLimit > 0 && maxLimit < 9999) v = Math.min(v, maxLimit);
        return v;
    }

    return 0;
};

// ===============================================
// 触发器与执行
// ===============================================

// ★★★ 「正在结算的技能」取值助手 ★★★
//   两种来源, 优先 context (硬币级/技能级触发都带着它):
//     ① context.skill    —— battle_system 的 coinCtx 里塞入的"正在结算的技能"(最可靠);
//     ② unit._currentSkill —— 出手前由 battle_system 设置的"本单位本次使用的技能"。
//   反面场景: 反击/援护防御时单位自身出手用的是别的技能, 此时只有 ① 可信 ——
//   所以"技能属性"类判定一律优先 context。触发源没有 context 时 (如 on_use 的被动)
//   才回落到 _currentSkill, 那一时刻它刚被设好, 是该单位本次出手的技能。
function _currentSkillOf(self, context, predicate) {
    const sk = (context && context.skill) || (self && self._currentSkill);
    if (!sk) return false;
    try { return !!predicate(sk); } catch (e) { return false; }
}
window._currentSkillOf = _currentSkillOf;

window.checkCondition = function(condObj, count, potency, self, target, context) {
    if (!condObj || typeof condObj === 'string') return true; 
    context = context || {};
    const ruleOptions = window.getBattleRules ? window.getBattleRules() : null;
    if (ruleOptions && ruleOptions.hitMode === 'single' &&
        ['coin_is_first','coin_is_last','coin_ammo_used','skill_uses_minus_coin'].includes(condObj.type)) return false;
    if (ruleOptions && !ruleOptions.affinityResources && condObj.type === 'sin_resource') return false;
       let lhs = 0;
    // ★★★ 条件组合 (满足任一/全部) ★★★
    if (condObj.type === 'any') return (condObj.conds || []).some(c => window.checkCondition(c, count, potency, self, target, context));
    if (condObj.type === 'all') return (condObj.conds || []).every(c => window.checkCondition(c, count, potency, self, target, context));

    const subject = (condObj.target === 'target') ? target : self;
    if (!subject && condObj.target) return false;

    switch (condObj.type) {
        case 'stat': 
            if (condObj.stat === 'hp_percent') lhs = (subject.currentHp / subject.hp) * 100;
            else if (condObj.stat === 'sp') lhs = subject.currentSp;
            else if (condObj.stat === 'speed') lhs = subject.currentSpeed;
            else if (condObj.stat === 'speed_diff') lhs = self && target ? (self.currentSpeed||0) - (target.currentSpeed||0) : 0;
            else if (condObj.stat === 'res_count') lhs = count; 
            else if (condObj.stat === 'res_potency') lhs = potency;
            break;
        case 'status_count': lhs = window.getStatusVal(subject, condObj.status_id); break;
        case 'status_raw_count':
            // ★★★ Wiki 的「[X] **层数**」必须能读到 count 原始值 ★★★
            //   status_count / formula 里的 status.X.count 都走 getStatusVal，而 getStatusVal 返回的是
            //   **该状态的 primary 维度** —— 对 primary='potency' 的状态（呼吸法/充能/烧伤…）会读到
            //   **强度**。于是一句「自身的[呼吸法]层数不低于4层」用 status_count 判定就变成了
            //   「强度≥4」，语义错。这里直接读原始 count，两者不再混用。
            //   用法: {type:'status_raw_count', status_id:'poise', op:'>=', value:4}
            lhs = (subject && subject.statuses && subject.statuses[condObj.status_id])
                ? (subject.statuses[condObj.status_id].count || 0) : 0;
            break;
        // ★★★ N14-用户裁决: 罪孽资源条件 (Wiki 《罪孽资源》: E.G.O 发动需消耗罪孽资源)
        //   用法: {type:/x27sin_resource/x27, resource_id:/x27envy/x27, op:/x27>=/x27, value:2}
        //   读取 battleGlobals.sinResources (E.G.O 已有跟踪机制)
        case 'sin_resource':
            lhs = (window.battleGlobals && window.battleGlobals.sinResources && window.battleGlobals.sinResources[condObj.resource_id]) || 0;
            break;
        case 'status_potency': lhs = window.getStatusPotency(subject, condObj.status_id); break;
        // ★ 汉娜标签触发器 (2026-09-29 修复: 原 case 标签被注释行的字面 \n 吞掉 → 死代码;
        //   且字段名用错 —— 引擎的单位标签是 traits (updateUnitTraits), 不是 tags)
        //   用法: {type:'has_tag', tag:'远野汉娜'} —— 目标/来源单位 traits 含该文字即成立
        case 'has_tag':
            lhs = (subject && Array.isArray(subject.traits) && subject.traits.some(t => String(t).includes(condObj.tag))) ? 1 : 0;
            break;
        case 'status_sum':
            // 自身状态A强度 + 目标状态B强度
            lhs = window.getStatusPotency(self, condObj.status_id) + window.getStatusPotency(target, condObj.status_id_b || condObj.status_id);
            break;
        case 'status_count_sum':
            // 自身状态A层数 + 目标状态B层数
            lhs = window.getStatusVal(self, condObj.status_id) + window.getStatusVal(target, condObj.status_id_b || condObj.status_id);
            break;
        case 'status_diff':
            // 自身状态A强度 - 目标状态B强度
            lhs = window.getStatusPotency(self, condObj.status_id) - window.getStatusPotency(target, condObj.status_id_b || condObj.status_id);
            break;
        case 'status_count_diff':
            // 自身状态A层数 - 目标状态B层数
            lhs = window.getStatusVal(self, condObj.status_id) - window.getStatusVal(target, condObj.status_id_b || condObj.status_id);
            break;
        case 'gained_status':
            // 本次事件中"刚获得的状态"是否为指定状态 (用于"首次获得X时")
            lhs = (context && context.status_id === condObj.status_id) ? 1 : 0;
            break;
        case 'trait':
            // ★★★ 单位标签条件 (供"只对某类单位生效"的效果使用) ★★★
            //   condObj.target: 'self' | 'target' (缺省 self)
            //   condObj.trait : 标签名, 如 '鸿璐'
            //   结果同样走 op/value 比较, 因此写法为 { type:'trait', target:'target', trait:'鸿璐', op:'==', value:0 }
            //   亦可通过 op:'==' 配合 value:1 表示"只对带有该标签的单位生效"。
            lhs = (subject && Array.isArray(subject.traits) && subject.traits.includes(condObj.trait)) ? 1 : 0;
            break;
        case 'ammo_used':
            // ★★★ Wiki《默尔索拇指东部指挥官IIII》: 「若本硬币效果消耗了<弹药>，则…」★★★
            //   读的是本枚硬币的消耗结果 (battle_system 的 _coinAmmoUsed), 与"剩余量为0"不同:
            //   剩余为0也可能是这枚硬币刚好用掉最后一发 —— 那也算"消耗了"。
            lhs = (self && self._coinAmmoUsed) ? 1 : 0;
            break;
        case 'coin_is_last':
            // ★★★ Wiki《罗佳 摧毁、撕裂、刺穿》(1091304):
            //   「…**最后一枚硬币命中前**…」的判定口 ★★★
            //   硬币循环里 coinCtx.remaining_coins = activeCoins - i,
            //   因此**最后一枚硬币时它等于 1**(不是 0); 典型写法 op:'==' value:1。
            //   注: 用 `Number(...) === 1` 而不是真值判断 —— "剩2枚"这类中间态必须判负。
            lhs = (context && Number(context.remaining_coins) === 1) ? 1 : 0;
            break;
        case 'coin_is_first':
            // ★★★ 与 coin_is_last 对称: 「自身**基础攻击技能的首枚硬币**命中时」的判定口 ★★★
            //   出处: Wiki《绝望》状态 (pageid 54173) 第 3 条 ——
            //     「自身基础攻击技能的首枚硬币命中时，对目标施加1层[沉沦](每回合最多1次)」
            //   硬币循环里 coinCtx.coin_index 是**绝对硬币下标**(含重复使用的偏移),
            //   所以判"首枚"要用 `skill.coinCount - activeCoins` 得到的**本轮起始下标**,
            //   不能直接写 coin_index === 0 (重复使用第二遍时它会变成 1/2/…)。
            //   引擎在 coinCtx 里另存了 `first_coin_index`, 这里直接读它。
            lhs = (context && Number(context.coin_index) === Number(context.first_coin_index)) ? 1 : 0;
            break;
        case 'skill_type':
            // ★★★ 「仅适用于**基础攻击技能**」的判定口 ★★★
            //   Wiki 里大量词条限定"自身的(基础)攻击技能", 而被动挂在单位上时会
            //   对守备/反击技能一并触发 —— 必须能按技能类型收窄。
            //   ⚠ 取值必须**两种来源都走** (见 _currentSkillOf):
            //     · 硬币级钩子 (on_before_hit / on_coin_toss) 有 context.skill → 用它, 最准;
            //     · 技能级钩子 (on_use / combat_start 之后) 的 context 是空的 —— 只靠 context
            //       会让条件**恒不成立** (深夜踩过: 猛虎标弹分支因此完全失效), 必须回落到
            //       unit._currentSkill (出手前刚被 battle_system 设好)。
            //   技能类型: attack / guard / counter / evade / ego
            lhs = _currentSkillOf(self, context, (sk) => sk.type === condObj.skill_type) ? 1 : 0;
            break;
        case 'rupture_dealt':
            // ★★★ 「造成[破裂]伤害时」(Wiki 浮士德支援被动「快刀」id 1021221) ★★★
            //   读本枚硬币的破裂裁决结果 (battle_system 的 _coinRuptureDealt)。
            //   ⚠ 不能用 `目标[破裂]层数≥1` 代替: applyDamage 里"打出破裂伤害"的同一刻就会
            //     把层数 -1, 于是**只剩1层时最后一击**会被判负 —— 而那恰恰是"造成了破裂伤害"。
            lhs = (self && self._coinRuptureDealt) ? 1 : 0;
            break;
        case 'skill_uses_ammo': {
            // ★★★ 「使用消耗[弹药]的技能时」(Wiki 默尔索支援被动「猛虎暴跃」id 1051221) ★★★
            //   判据: 正在结算的技能带 ammoCost (技能级或任一枚硬币级)。
            //   注: "弹药数为0也算消耗弹药的技能" —— 这是"技能**消耗**弹药"的属性判定,
            //       与"当前还有没有弹药"无关, 因此不看剩余量。
            lhs = _currentSkillOf(self, context, (sk) =>
                Number(sk.ammoCost) > 0 ||
                (Array.isArray(sk.coins) && sk.coins.some((c) => Number(c.ammoCost) > 0))
            ) ? 1 : 0;
            break;
        }
        case 'skill_name':
            // ★★★ 「使"**快刀乱麻**"中的所有硬币转化为[不可摧毁的硬币]」这类**按技能名收窄**的判定口 ★★★
            //   (Wiki 默尔索战斗被动「天退星刀」id 1051201: 虎标弹分支只作用于「快刀乱麻」)
            //   匹配用"包含": 技能名在 DB 里可能带 [加护]/[绝望] 这类模式后缀。
            //   取值同 skill_uses_* —— 优先 context.skill, 回落 unit._currentSkill。
            lhs = _currentSkillOf(self, context,
                (sk) => condObj.skill_name && String(sk.name || '').indexOf(String(condObj.skill_name)) >= 0) ? 1 : 0;
            break;
        case 'coin_ammo_used':
            // ★★★ 「使技能中消耗[虎标弹]的硬币的威力+1(仅在该硬币有剩余弹药可消耗时生效)」★★★
            //   (Wiki 默尔索战斗被动「天退星刀」id 1051201) —— 判定口 = battle_system 在**弹药实际
            //   扣减成功**时置位的 unit._coinAmmoUsed (每枚硬币开头重置)。只有"这枚硬币真的消耗
            //   了弹药"才成立 —— 弹种 fallback 转耗(fierce 顶替 tiger)同样置位。
            lhs = (self && self._coinAmmoUsed) ? 1 : 0;
            break;
        case 'skill_uses_minus_coin': {            // ★★★ 「减算硬币技能」(Wiki 罗佳支援被动「为所有绝望之人…」id 1091321) ★★★
            //   引擎里"减算硬币"是**硬币级**属性 (coin.coinType === 'minus'),
            //   整技减算 = 所有硬币都是 minus (或技能级 coinTypeDefault === 'minus')。
            lhs = _currentSkillOf(self, context, (sk) => {
                if (sk.coinTypeDefault === 'minus') return true;
                const cs = sk.coins;
                return Array.isArray(cs) && cs.length > 0 && cs.every((c) => (c.coinType || 'plus') === 'minus');
            }) ? 1 : 0;
            break;
        }
        case 'ammo_is_last': {
            // ★★★ 「消耗了**最后的**[猛虎标弹]时」的判定口 ★★★
            //   出处: Wiki 默尔索「插翅虎」4阶 desc2 ——
            //     「自身使用基础攻击技能消耗了最后的[猛虎标弹]时，攻击前使该技能的攻击容量+2」
            //   引擎侧: 本技能的弹药总需求 = 技能级 ammoCost + Σ(硬币级 ammoCost);
            //   剩余量"够用但会刚好用尽"(0 < 剩余 ≤ 需求) 即"最后一份"。
            //   注: 在 on_use 判定 —— 那时弹药还没真扣(扣弹药发生在硬币循环里), 看的正是
            //       "将要耗尽的量", 与原文"攻击前"一致。
            lhs = _currentSkillOf(self, context, (sk) => {
                if (!self) return false;
                const ammoType = sk.ammoType || 'ammo';
                const remain = window.getStatusVal(self, ammoType);
                if (remain <= 0) return false;
                let demand = Number(sk.ammoCost) || 0;
                (sk.coins || []).forEach((c) => { demand += Number(c.ammoCost) || 0; });
                return demand > 0 && remain <= demand;
            }) ? 1 : 0;
            break;
        }
        case 'consumed_amount': {
            // ★★★ 「若消耗了N层<状态>」/「每消耗N层<状态>…」的条件入口 ★★★
            //   优先读本次技能上下文; 上下文没有时回退到 unit._perSkillCounters ——
            //   因为 `after_attack` 阶段用的是另一个 context(不是硬币循环里的 coinCtx),
            //   不这样回退的话「攻击后若目标阵亡…」这类条件在攻击后触发点永远为 0。
            //   不写 status_id 时退化为"本次技能累计消耗总量"。
            let _amt = 0;
            if (condObj.status_id) {
                _amt = (context && context.skillConsumedBy && context.skillConsumedBy[condObj.status_id]) || 0;
                if (!_amt) {
                    _amt = (self && self._perSkillCounters
                            && self._perSkillCounters['consumed_' + condObj.status_id]) || 0;
                }
            } else {
                _amt = (context && context.consumedTotal) || 0;
            }
            lhs = _amt;
            break;
        }
        case 'formula': {
            // ★★★ #34 自由表达式条件 (理智值规则等级门槛用) ★★★
            //   例: {type:'formula', formula:'target.level >= self.level'} —— 击杀的敌方等级不低于自身。
            //   变量集同 evaluateFormula (self/target 含 level/sp/status, context, clash_count...)。
            //   写了 value/op 时按比较走 (lhs=0/1); 不写则直接按表达式真值返回。
            lhs = window.evaluateFormula(condObj.formula, self, target, context) ? 1 : 0;
            if (condObj.value === undefined && !condObj.op) return lhs === 1;
            break;
        }
        case 'sp_change_kind': {
            // ★★★ #34 本次理智变动的来源 kind (on_sp_gain/on_sp_loss 的 context.kind) ★★★
            //   例: {type:'sp_change_kind', kind:'hit'} —— 仅对"攻击命中"来源的理智恢复生效。
            //   ⚠ 无 op/value 时必须自行返回 (函数尾部兜底是 return true, 会变恒真)。
            lhs = (context && context.kind === condObj.kind) ? 1 : 0;
            if (condObj.value === undefined && !condObj.op) return lhs === 1;
            break;
        }
        case 'level_compare': {
            // ★★★ 2026-09-29 用户裁决: 等级比较**下拉化** (替代 formula 自由文本框) ★★★
            //   {type:'level_compare', side:'target', op:'>='} → 「[side] 的等级 ≥ 另一方的等级」
            //   side='target' → 比较方=目标, 被比较方=自身 (Wiki《理智值》「等级不低于自身」用)。
            //   op 缺省 '>='; case 内直接返回 (尾部兜底 return true 不适用)。
            const _a = ((condObj.side === 'target') ? target : self);
            const _b = ((condObj.side === 'target') ? self : target);
            const _av = Number(_a && _a.level) || 0;
            const _bv = Number(_b && _b.level) || 0;
            switch (condObj.op || '>=') {
                case '>=': return _av >= _bv;
                case '<=': return _av <= _bv;
                case '>':  return _av > _bv;
                case '<':  return _av < _bv;
                case '==': return _av === _bv;
                default:   return true;
            }
        }
    }

    const rhs = Number(condObj.value || 0);
    let op = condObj.op;
    // 安全兜底: 有条件类型但漏写运算符时, 按"= 给定值"处理 (避免误判为恒真)
    if (!op && condObj.type && condObj.type !== 'none' && condObj.value !== undefined) op = '==';

    if (op === '>=') return lhs >= rhs;
    if (op === '<=') return lhs <= rhs;
    if (op === '>') return lhs > rhs;
    if (op === '<') return lhs < rhs;
    if (op === '==') return lhs === rhs;
    
    return true;
}

const SKILL_UNIT_TRIGGERS = new Set(['turn_start', 'combat_start', 'turn_end', 'on_stagger', 'passive', 'aura']); // 技能级效果可被求值的"单位级事件"白名单
window.triggerEvents = function(trigger, u, t, context = {}) {
    if (!u) return;
    
    const process = (effect) => {
        if (effect.trigger === trigger && window.checkCondition(effect.condition, 0, 0, u, t, context)) {
            window.executeAction(effect, u, t, context);
        }
    };

    // ★★★ 顺序: **先被动, 后状态** ★★★
    //   被动是"授予/移除状态"的一方 (罗佳 1091302 在 turn_start 授予[加护]/[绝望]);
    //   状态是被动授予之后才该生效的一方 ([加护] 的 turn_start 按理智给[守护之剑])。
    //   原先是"状态优先" —— 被动当回合新加的状态在本次事件里**看不到**
    //   (JS 的 for-in 不保证访问枚举期间新增的键), 于是它的自身效果整整晚一回合;
    //   更糟的是这依赖引擎的枚举实现细节, 行为不确定。改成被动优先后是确定行为。
    //   (被动与被动之间仍按数组顺序执行, 既有顺序依赖不受影响。)
    if (u.passives) u.passives.forEach(p => {
        // ★ 2026-09-29 支援被动搁置 (用户裁决): 游戏里支援被动只在角色**不上场、在后台**时生效,
        //   引擎还没有编队功能 → 统一不生效。等实现编队后再移除此跳过。
        if (p.support) return;
        if (p.effects) p.effects.forEach(process);
    });

    // ★★★ #34 单位级理智值规则 (u.spRules, 2026-09-29) ★★★
    //   与技能效果完全同构 {trigger, action, params, condition}, 任何触发器都可用。
    //   基础理智值条件组(拼点胜负/击杀/友方击杀/友方阵亡)按 Wiki《理智值》栏位
    //   逐人格预置在此 (seedSpBaseRules), 用户可在单位编辑器增删改。
    if (u.spRules) u.spRules.forEach(process);

    if (u.statuses) {
        // ★★★ 监工修复(09-14): 状态在**本次事件过程中**被施加时, 它自己的同名事件也要当次结算 ★★★
        //   实例(Wiki《罗佳 泪锋之剑》pageid 53757 +《泪锋》pageid 54176):
        //     回合结束时 [骑士誓约] 先「失去15点理智并获得1层[泪锋]」,
        //     而[泪锋]自己的「回合结束时失去(层数×15)点理智」必须**紧接着同一次结算**生效
        //     → 开一次守备应当是 15 −15 −15 = −15 点理智 (用户口径: 回合结束共掉 30)。
        //   原实现是**单趟 for-in** —— JS 的 for-in 不会访问枚举期间新增的键,
        //   于是过程中新加的[泪锋]**看不到自己的回合结束事件**, 那 15 点理智永远不扣。
        //   (作者已在上方注释里承认过同类问题, 但只修了"被动 vs 状态"的顺序。)
        //   做法: 多趟扫描 + (状态,事件下标) 去重, 保证每个事件恰好执行一次; 最多 4 趟防环。
        const fired = new Set();
        for (let pass = 0; pass < 4; pass++) {
            let progressed = false;
            for (const id in u.statuses) {
                const st = u.statuses[id];
                if (!st || st.count <= 0) continue;
                const sd = window.getStatusDef(id);
                if (!sd || !sd.events) continue;
                sd.events.forEach((e, j) => {
                    const key = id + '#' + j;
                    if (fired.has(key) || e.trigger !== trigger) return;
                    if (!window.checkCondition(e.condition, st.count, st.potency, u, t, context)) return;
                    fired.add(key);
                    progressed = true;
                    window.executeAction(e, u, t, context);
                });
            }
            if (!progressed) break;
        }
    }

    // ★★★ 技能级"单位级事件"（09-14 实测轮·三十五 / 目标轮 70）★★★
    //   为什么需要: Wiki 的「战斗开始」= **每回合的战斗开始阶段**(LC 语义), 而它写在**技能**词条上;
    //   本函数原先只遍历 被动 + 状态 ⇒ 技能级 turn_start/combat_start **永远不被求值**,
    //   作者只能把「战斗开始 → 1层[援护防御]」绕行挂到 on_use_before(使用时) ——
    //   差别是: 该回合**没使用这个技能**就拿不到援护防御(Wiki 应当照给)。
    //   这里只放行"单位级"触发; on_use/on_hit/on_clash_*/after_attack 等由战斗流程负责,
    //   若一并放行会**重复触发**。补此机制时全库技能级单位级事件数 = 0 ⇒ 纯增量能力, 不改既有行为。
    if (u.skills && SKILL_UNIT_TRIGGERS.has(trigger)) {
        u.skills.forEach((s) => { if (s.effects) s.effects.forEach(process); });
    }
}

window.executeAction = function(evt, u, target, context = {}) {
    if (!evt) return;
    const ruleOptions = window.getBattleRules ? window.getBattleRules() : null;
    if (ruleOptions && ruleOptions.hitMode === 'single' &&
        ['on_coin_toss','on_heads_hit','on_tails_hit','on_last_coin','on_reuse_hit'].includes(evt.trigger)) return;
    if (ruleOptions && ruleOptions.hitMode === 'single' &&
        ['mod_coin_power','mod_coin_dmg','set_coin_indestructible','make_all_coins_indestructible','make_all_coins_severed','trigger_reuse_coin','repeat_coin_effects'].includes(evt.action)) return;
    if (ruleOptions && !ruleOptions.affinityResources && evt.action === 'consume_sin_resource') return;
    const p = evt.params || {};

    // ★★★ 通用次数限制: 每回合 / 每技能 (对应"[每回合最多N次]"类词条) ★★★
    //   ⚠ 计数键**必须带触发点**: Wiki 里"每回合最多1次"是按**该条效果**计的,
    //     若只按 `动作|状态` 计, 同一状态下挂在两个不同触发点的效果会**共享**同一个计数器
    //     —— 例: [加护] 的「拼点结束时使目标+2级沉沦」与「受到攻击时使攻击者+2级沉沦」
    //     都写着(每回合最多1次), 但共用一个键会导致先触发的那条把另一条也顶掉。
    const limitKey = `${evt.trigger || ''}|${evt.action}|${p.status_id || ''}|${p.variant || ''}`;
    // ★★★ 监工修复(09-14·目标轮 52): 次数限制参数**双写法兼容** ——
    //   数据里 `per_turn_max` / `per_skill_max` 同样有大量**效果对象级**写法
    //   (魔女 6 处: 充能力场/失去体力/设定层数; core_logic 1 处 per_skill_max),
    //   而原实现只读 `p.*` ⇒ 这些「每回合/每技能最多N次」同样是**空壳**。
    //   统一: 先取 params, 缺省再取效果对象本身。
    const _limit = (k) => (p[k] !== undefined && p[k] !== null && p[k] !== '') ? p[k] : evt[k];
    if (Number(_limit('per_turn_max')) > 0) {
        if (!u._perTurnCounters) u._perTurnCounters = {};
        if ((u._perTurnCounters[limitKey] || 0) >= Number(_limit('per_turn_max'))) return;
    }
    if (Number(_limit('per_skill_max')) > 0 && evt.action !== 'trigger_reuse_coin') {
        if (!u._perSkillCounters) u._perSkillCounters = {};
        if ((u._perSkillCounters[limitKey] || 0) >= Number(_limit('per_skill_max'))) return;
    }
    // ★★★ 每场战斗限制 (可共享 key, 用于"任一条件满足时仅触发一次") ★★★
    //   监工修复(09-14·目标轮 51): 同上一节 —— 数据侧有 14 处把
    //   `per_battle_max/per_battle_key` 写在**效果对象**上 (罗佳 1091301 六处 + 魔女八处),
    //   原实现只读 `p.*` ⇒ 这些"每场战斗最多N次"**全部失效**
    //   (实测: 魔女化条件连触发两次, `_perBattleCounters` 始终为空)。
    const battleKey = _limit('per_battle_key') || limitKey;
    if (Number(_limit('per_battle_max')) > 0) {
        if (!u._perBattleCounters) u._perBattleCounters = {};
        if ((u._perBattleCounters[battleKey] || 0) >= Number(_limit('per_battle_max'))) return;
    }

    const calc = (keyPrefix) => window.calculateDynamicValue(keyPrefix, p, u, target, context);
    // ★★★ 记录"上一个效果"供 repeat_effect 引用 (必须先保存再覆盖, 否则会重复自身) ★★★
    context._prevAction = context._lastAction;
    context._lastAction = evt;

    // 计数提交 (仅在实际执行后)
    const commitLimit = () => {
        if (Number(_limit('per_turn_max')) > 0) {
            if (!u._perTurnCounters) u._perTurnCounters = {};
            u._perTurnCounters[limitKey] = (u._perTurnCounters[limitKey] || 0) + 1;
        }
        if (Number(_limit('per_skill_max')) > 0 && evt.action !== 'trigger_reuse_coin') {
            if (!u._perSkillCounters) u._perSkillCounters = {};
            u._perSkillCounters[limitKey] = (u._perSkillCounters[limitKey] || 0) + 1;
        }
        if (Number(_limit('per_battle_max')) > 0) {
            if (!u._perBattleCounters) u._perBattleCounters = {};
            u._perBattleCounters[battleKey] = (u._perBattleCounters[battleKey] || 0) + 1;
        }
    };

    switch (evt.action) {
        case 'heal_hp': {
            let v = calc('value');
            if (v > 0) {
                // ★★★ 官方: 体力恢复提升/降低 ±{0}0% (每级10%, 降低最多叠加至50%) ★★★
                const boost = window.getStatusPotency(u, 'heal_boost') * 0.10;
                const nerf = Math.min(5, window.getStatusPotency(u, 'heal_nerf')) * 0.10;
                v = v * (1 + boost - nerf);
                if (v > 0) {
                    u.currentHp = Math.min(u.hp, u.currentHp + v);
                    if(window.log) window.log(`${u.displayName||u.name} 恢复 ${Math.floor(v)} 体力`, 'ally');
                }
            }
            break;
        }
        case 'heal_sp': window.adjustSP(u, calc('value'), p.kind ? { kind: p.kind } : {}); break;
        case 'lose_sp': window.adjustSP(u, -Math.abs(calc('value')), p.kind ? { kind: p.kind } : {}); break;
        case 'mod_sp_delta': {
            // ★★★ #34 on_sp_gain/on_sp_loss 拦截器专用: 修改本次尚未落账的理智变动量 ★★★
            //   context._spDelta 由 adjustSP 预置(带符号); 派发结束后 adjustSP 读回。
            //   op: zero=归零(该次变动无效化) / percent=绝对值减少value%(50=减半, 负值=放大) /
            //       abs_add(默认)=绝对值增减value(方向不变; 负值=减少变动)。
            if (!context || typeof context._spDelta !== 'number' || context._spDelta === 0) break;
            const _op = p.op || 'abs_add';
            const _sg = context._spDelta < 0 ? -1 : 1;
            if (_op === 'zero') { context._spDelta = 0; break; }
            const _v = Number(calc('value')) || 0;
            if (_op === 'percent') {
                context._spDelta = Math.round(Math.abs(context._spDelta) * Math.max(0, 1 - _v / 100)) * _sg;
            } else {
                context._spDelta = context._spDelta + Math.abs(_v) * _sg * (_v < 0 ? -1 : 1);
            }
            break;
        }
        case 'gain_shield': {
            const v = calc('value');
            if(v > 0) {
                u.shield = (u.shield||0) + v;
                // ★★★ 增加日志，让用户知道护盾生效了 ★★★
                if(window.log) window.log(`${u.displayName||u.name} 获得护盾 ${Math.floor(v)}`, 'info');
            }
            break;
        }
        case 'take_damage': {
            const dv = Math.abs(calc('value'));
            const floorHp = Number(p.min_hp) || 0;
            u.currentHp -= dv;
            if (floorHp > 0 && u.currentHp < floorHp) u.currentHp = floorHp;
            else if (u.currentHp < 0) u.currentHp = 0;
            break;
        }
        case 'sin_damage': {
            // ★★★ 罪孽伤害: 与 take_damage 唯一的区别是**会乘以承受者对应罪孽抗性的增伤系数** ★★★
            //   抗性换算与 applyDamage 完全同口径: >1 → v-1; >0 → (v-1)×0.5; ≤0 → -0.5
            //   (Wiki《伤害计算》"如果特意提及了追加伤害的伤害类型, 则抗性增伤受到对应抗性的影响")
            const raw = Math.abs(calc('value'));
            const aff = p.affinity || 'gluttony';
            const victim = (p.target === 'target' && target) ? target : u;
            let rv = 1.0;
            if ((!window.getBattleRules || window.getBattleRules().affinityResistance) && victim && victim.sinResistances && victim.sinResistances[aff] !== undefined) rv = victim.sinResistances[aff];
            const mult = rv > 1 ? rv - 1 : (rv > 0 ? (rv - 1) * 0.5 : -0.5);
            let sd = Math.round(raw * (1 + mult));
            if (sd < 0) sd = 0;
            if (victim) {
                victim.currentHp -= sd;
                if (victim.currentHp < 0) victim.currentHp = 0;
                if (window.log) window.log(`[${aff} 罪孽伤害] ${victim.name} -${sd}`, 'warn');
            }
            break;
        }
        case 'set_sp': {
            if (window.getBattleRules && !window.getBattleRules().moraleSystem) break;
            const sv = calc('value');
            const kind = p.kind || 'forced';
            // 直接设定: 绕过调整量的倍率/下限, 但仍遵守上限与-45下限
            const witch = window.getStatusVal(u, 'witch_yukari') > 0;
            let target = Math.round(sv);
            if (witch && target > 0 && kind !== 'forced') target = 0;
            if (target > 45) target = 45;
            if (target < -45) target = -45;
            const before = u.currentSp;
            u.currentSp = target;
            if (window.log) window.log(`${u.displayName||u.name} 理智值被设定为 ${target}`, 'warn');
            if (u.currentSp < before) window.triggerEvents('on_sp_decrease', u, null, { spDelta: before - u.currentSp, kind: 'forced' });
            break;
        }
        case 'apply_status_fastest_enemy': {
            // ★★★ 阵营相对: "速度最高的敌方"以触发者所在阵营为基准 ★★★
            let best = null;
            window.getFoeTeamOf(u).forEach(eu => {
                if (eu && eu.currentHp > 0 && !eu.isStaggered && (!best || (eu.currentSpeed || 0) > (best.currentSpeed || 0))) best = eu;
            });
            if (best) {
                window.addStatus(best, p.status_id, calc('potency'), calc('count'));
                if (best.statuses && best.statuses[p.status_id]) best.statuses[p.status_id].source = u;
                if (window.log) window.log(`${u.displayName||u.name} 对速度最高的敌方 ${best.name} 施加 [${window.statusName(p.status_id)}]`, 'info');
            }
            break;
        }
        case 'apply_status_all_allies': {
            // ★★★ 阵营相对: 只施加给"与触发者同队"的存活单位 ★★★
            window.getTeamOf(u).forEach(function(a){ if (a && a.currentHp > 0) window.addStatus(a, p.status_id, calc('potency'), calc('count')); });
            break;
        }
        case 'redirect_status_gain': {
            // 仅在"刚获得的正是 from 状态"时生效
            if (!context || context.status_id !== p.from) break;
            const gained = Number(context.gain || context.count || 0);
            if (gained <= 0) break;
            if (u.statuses && u.statuses[p.from]) {
                u.statuses[p.from].count = Math.max(0, (u.statuses[p.from].count || 0) - gained);
                if (u.statuses[p.from].count <= 0) u.statuses[p.from].potency = 0;
            }
            const outId = (window.getStatusVal(u, 'witch_yukari') > 0) ? (p.witch_id || p.normal_id) : (p.normal_id || p.witch_id);
            if (outId) {
                window.addStatus(u, outId, 0, gained);
                if (window.log) window.log(`[怪力魔法] ${u.displayName||u.name} 的 [${window.statusName(p.from)}] → [${window.statusName(outId)}] ${gained} 层`, 'info');
            }
            break;
        }
        case 'damage_hp': 
            if(target) { target.currentHp -= Math.abs(calc('value')); if(target.currentHp < 0) target.currentHp = 0; } 
            break;

        case 'mod_coin_power': 
        case 'mod_coin_dmg':
        case 'mod_base_power':
        case 'mod_final_power':
        case 'mod_clash_power':
        case 'mod_damage_mult':
        case 'mod_offense_level':
        case 'mod_defense_level': 
            if(!u.tempModifiers) u.tempModifiers = {};
            const modKey = evt.action; 
            if (modKey === 'mod_coin_dmg' && context.coin_index !== undefined) {
                // 硬币级[暴击命中时/命中时]伤害修正: 作用于当前正在结算的硬币
                u._coinDmgMod = (u._coinDmgMod || 0) + calc('value');
            } else {
                u.tempModifiers[modKey] = (u.tempModifiers[modKey] || 0) + calc('value');
            }
            break;

        case 'gain_status': window.addStatus(u, p.status_id, calc('potency'), calc('count')); break;
        case 'apply_status': {
            // ★★★ Wiki《默尔索 插翅虎》(id 1051202): 弹药不足的那枚硬币
            //   「命中时增加[烧伤]强度与施加[烧伤]层数效果**不会生效**」—— 两种情形都作废烧伤:
            //   · _coinAmmoShort: 无豁免的特殊弹持有者缺弹 (该硬币全部效果跳过, 烧伤随之)
            //   · _coinAmmoBurnVoid: 插翅虎(ammoNoCancel)缺弹 —— 效果照常, **仅烧伤作废** (2026-09-29)
            //   ⚠ 只作废[烧伤]这一项 —— 硬币的震颤/振幅转换等其它效果照常结算。★★★
            if (p.status_id === 'burn' && (u._coinAmmoShort || u._coinAmmoBurnVoid)) break;
            if (target) {
                let _apPot = calc('potency'), _apCnt = calc('count');
                // ★★★ Wiki《心-天退星》(pageid 52920) 原文:
                //   「令技能使敌方单位增加的**震颤强度额外+3级**，施加的**震颤层数额外+1层**」
                //   判据: 施加者持有[心-天退星] + 状态是[震颤] + 目标与施加者不同阵营 (即"使敌方增加")
                if (p.status_id === 'tremor' && u && u.statuses && u.statuses.heart_heaven
                    && window.getFoeTeamOf && window.getFoeTeamOf(u).includes(target)) {
                    _apPot += 3; _apCnt += 1;
                }
                // ★★★ 2026-10-12 复核(任务#4) 接线: Wiki《天退星（我方）》原文 ——
                //   「令自身技能使敌方单位增加的[震颤]强度与对敌方单位施加的[震颤]层数额外+1」
                if (p.status_id === 'tremor' && u && u.statuses && u.statuses.heaven_retreat
                    && window.getFoeTeamOf && window.getFoeTeamOf(u).includes(target)) {
                    _apPot += 1; _apCnt += 1;
                }
        // ★★★ N14②: 猛虎标弹消耗 → 烧伤×2 (Wiki《猛虎标弹》原文) ★★★
        //   ⚠ 2026-09-29 用户实测修复两处:
        //   ① 原误写 `params.status_id`(裸引用, 作用域里是 p) —— 藏在 && 短路后,
        //     只有真实消耗[猛虎标弹]的硬币打出**非烧伤**效果时才求值爆炸 →「回合流程异常」。
        //   ② 原 `p.potency_base *= 2` 改的是**原始参数**, 而 addStatus 用的是已算好的
        //     _apPot/_apCnt → ×2 从未生效; 且原地改 p.base 会永久污染单位数据(每次翻倍)。
        //     现改为直接 ×2 本次结算量。
        if (u._fierceBurnBoost && p.status_id === 'burn') {
            _apPot *= 2; _apCnt *= 2;
            log(u.name + ' [猛虎标弹] 烧伤效果×2!', 'warn');
        }
                window.addStatus(target, p.status_id, _apPot, _apCnt);
            }
            break;
        }
        case 'apply_status_with_source': {
            if (target) {
                window.addStatus(target, p.status_id, calc('potency'), calc('count'));
                if (target.statuses && target.statuses[p.status_id]) target.statuses[p.status_id].source = u;
            }
            break;
        }
        case 'apply_status_ally':
            // ★★★ 阵营相对: 从触发者同队中找"非自身且非当前目标"的友方 ★★★
            {
                const mates = window.getTeamOf(u).filter(a => a && a !== u && a !== target && a.currentHp > 0);
                if (mates.length) window.addStatus(mates[0], p.status_id, calc('potency'), calc('count'));
            }
            break;
        case 'apply_status_all_enemies':
            // ★★★ 阵营相对: 触发者的敌方全体 ★★★
            window.getFoeTeamOf(u).forEach(function(eu){ if (eu && eu.currentHp > 0) window.addStatus(eu, p.status_id, calc('potency'), calc('count')); });
            break;
        case 'field_effect':
            // 全场光环效果 (阵营相对)
            {
                const applyAllies = Number(p.apply_allies) || 0;
                const applyEnemies = Number(p.apply_enemies) || 0;
                if (applyAllies) window.getTeamOf(u).forEach(function(a){ if (a && a.currentHp > 0) window.addStatus(a, p.status_id, calc('potency'), calc('count')); });
                if (applyEnemies) window.getFoeTeamOf(u).forEach(function(e){ if (e && e.currentHp > 0) window.addStatus(e, p.status_id, calc('potency'), calc('count')); });
            }
            break;
        case 'consume_status': {
            const cId = p.status_id;
            const want = Math.max(0, calc('count'));
            const maxConsume = Number(p.max_consume) || 0;
            const available = (u.statuses && u.statuses[cId]) ? u.statuses[cId].count : 0;
            // allow_partial: 有多少消耗多少 (原著"消耗最多N层"); 否则要求足量才消耗
            const allowPartial = Number(p.allow_partial) === 1;
            const need = maxConsume > 0 ? Math.min(want, maxConsume) : want;
            // ★★★ 语义精确化: `context.consumedAmount` 表示"**紧跟其前的那一次**消耗量"。★★★
            //   未消耗时归 0 (而不是保留上一次的值) —— 否则"消耗所有X，并使目标增加相当于消耗量的Y"
            //   这类词条在**本次没消耗**时仍会读到上一枚硬币/上一条词条的旧值, 凭空多施加一次。
            context.consumedAmount = 0;
            if (available > 0 && (allowPartial ? need > 0 : available >= want)) {
                const take = allowPartial ? Math.min(need, available) : Math.min(want, maxConsume > 0 ? maxConsume : want, available);
                if (take > 0) {
                    u.statuses[cId].count -= take;
                    context.consumedAmount = take;
                    context.consumedTotal = (context.consumedTotal || 0) + take;
                    context.consumedStatusId = cId;
                    if (!u._consumedById) u._consumedById = {};
                    u._consumedById[cId] = (u._consumedById[cId] || 0) + take;   // 每场战斗累计消耗
                    if (!context.skillConsumedBy) context.skillConsumedBy = {};
                    context.skillConsumedBy[cId] = (context.skillConsumedBy[cId] || 0) + take;
                    if (u._perSkillCounters) {   // 技能级累计 (跨硬币)
                        u._perSkillCounters['consumed_' + cId] = (u._perSkillCounters['consumed_' + cId] || 0) + take;
                    }
                    if (u.statuses[cId].count <= 0) u.statuses[cId].potency = 0;
                    if(window.log) window.log(`${u.displayName||u.name} 消耗 ${take} [${window.statusName(cId)}]`, 'info');
                    window.triggerEvents('on_consume', u, target, context);
                }
            }
            break;
        }
        case 'consume_status_on_target': {
            const ctId = p.status_id;
            const ctWant = Math.max(0, calc('count'));
            const ctMax = Number(p.max_consume) || 0;
            const ctAvail = (target && target.statuses && target.statuses[ctId]) ? target.statuses[ctId].count : 0;
            const ctPartial = Number(p.allow_partial) === 1;
            const ctNeed = ctMax > 0 ? Math.min(ctWant, ctMax) : ctWant;
            if (ctAvail > 0 && (ctPartial ? ctNeed > 0 : ctAvail >= ctWant)) {
                const ctTake = ctPartial ? Math.min(ctNeed, ctAvail) : Math.min(ctWant, ctMax > 0 ? ctMax : ctWant, ctAvail);
                if (ctTake > 0) {
                    target.statuses[ctId].count -= ctTake;
                    context.consumedAmount = ctTake;
                    context.consumedTotal = (context.consumedTotal || 0) + ctTake;
                    context.consumedStatusId = ctId;
                    if(target.statuses[ctId].count <= 0) target.statuses[ctId].potency = 0;
                    if(window.log) window.log(`${target.displayName||target.name} 消耗 ${ctTake} [${window.statusName(ctId)}]`, 'warn');
                }
            }
            break;
        }
        case 'remove_status':
            const rT = (p.target === 'enemy' || p.target === 'target') ? target : u;
            // 援护防御无法被移除
            if(p.status_id === 'cover_defense') break;
            if(rT && rT.statuses && rT.statuses[p.status_id]) {
                rT.statuses[p.status_id].count = 0;
                rT.statuses[p.status_id].potency = 0;
            }
            break;

        case 'raise_stagger_threshold': {
            // 可作用于自身或目标 (如"使目标的混乱阈值前移10")
            const stTarget = (p.target === 'target' || p.target === 'enemy') ? target : u;
            if (!stTarget) break;
            let shift = calc('value');
            // 残缺的感知: 受到的混乱阈值前移效果-50% (不含来自自身技能的前移)
            const fromSelfSkill = (stTarget === u);
            if (!fromSelfSkill && stTarget.flags && Number(stTarget.flags.staggerShiftMult) > 0) {
                shift = shift * Number(stTarget.flags.staggerShiftMult);
            }
            stTarget.thresholdShift = (stTarget.thresholdShift || 0) + shift;
            if (window.log) window.log(`[混乱阈值前移] ${stTarget.name} +${Math.round(shift)}`, 'warn');
            if (window.checkStaggerThresholds) window.checkStaggerThresholds(stTarget);
            break;
        }
        case 'set_coin_indestructible':
            const coinIdx = Number(p.coin_index) || 0;
            if (u._currentSkill && u._currentSkill.coins && u._currentSkill.coins[coinIdx]) {
                u._currentSkill.coins[coinIdx].isIndestructible = true;
                if(window.log) window.log(`${u.displayName||u.name} 硬币#${coinIdx+1} → 不可摧毁`, 'info');
            }
            break;
        case 'make_all_coins_indestructible':
            if (u._currentSkill && u._currentSkill.coins) {
                u._currentSkill.coins.forEach((c,i) => { c.isIndestructible = true; });
                if(window.log) window.log(`${u.displayName||u.name} 所有硬币 → 不可摧毁`, 'info');
            }
            break;
        case 'make_all_coins_severed':
            if (u._currentSkill && u._currentSkill.coins) {
                u._currentSkill.coins.forEach((c,i) => { c.severed = true; });
                if(window.log) window.log(`${u.displayName||u.name} 所有硬币 → 截除硬币`, 'info');
            }
            break;
        case 'burst_tremor':
            const factor = Number(p.factor) || 1.0;
            if (target && window.triggerTremorBurst) {
                // ★ 监工补日志(09-14): 原先引爆完全静默, 玩家在战斗日志里看不到该效果生效
                if (window.log) window.log(`${u.displayName||u.name} 震颤引爆 → ${target.displayName||target.name}(倍率${factor})`, 'warn');
                window.triggerTremorBurst(target, factor);
            }
            break;
        case 'convert_tremor':
            // 振幅转换: 普通震颤 → 指定变体
            const varId = p.variant;
            const convFactor = Number(p.factor) || 1.0;
            if (target && target.statuses && target.statuses.tremor && varId) {
                const tPot = target.statuses.tremor.potency || 0;
                const tCnt = target.statuses.tremor.count || 0;
                const newPot = Math.floor(tPot * convFactor);
                const newCnt = Math.floor(tCnt * convFactor);
                if (newPot > 0 || newCnt > 0) {
                    window.addStatus(target, varId, newPot, newCnt);
                }
                // ★ 监工补日志(09-14): 振幅转换原先静默
                if (window.log) {
                    const toName = window.statusName(varId);
                    window.log(`${target.displayName||target.name} 的 [震颤] 振幅转换为 [${toName}]（${newPot}强度/${newCnt}层）`, 'info');
                }
                // 清除普通震颤
                target.statuses.tremor.count = 0;
                target.statuses.tremor.potency = 0;
            }
            break;
        case 'trigger_reuse_coin':
            // 原著"重复使用硬币"为条件触发, 无概率概念 → 未填写或填0时视为100%
            const rawChance = p.chance;
            const chance = (rawChance === undefined || rawChance === null || rawChance === '' || Number(rawChance) <= 0) ? 100 : Number(rawChance);
            const maxTimes = Number(p.max_times) || 1;
            const perSkillMax = Number(p.per_skill_max) || 0;
            const perTurnMax = Number(p.per_turn_max) || 0;
            
            // 检查每技能上限
            if (perSkillMax > 0) {
                if (!u._perSkillCounters) u._perSkillCounters = {};
                u._perSkillCounters['reuse'] = (u._perSkillCounters['reuse'] || 0);
                if (u._perSkillCounters['reuse'] >= perSkillMax) break;
            }
            // 检查每回合上限
            if (perTurnMax > 0) {
                if (!u._perTurnCounters) u._perTurnCounters = {};
                u._perTurnCounters['reuse'] = (u._perTurnCounters['reuse'] || 0);
                if (u._perTurnCounters['reuse'] >= perTurnMax) break;
            }
            
            if (Math.random() * 100 < chance) {
                if (!u.currentCoinState) u.currentCoinState = { reusedTimes: 0 };
                if ((u.currentCoinState.reusedTimes||0) < maxTimes) {
                    u.currentCoinState.shouldReuse = true;
                    if (perSkillMax > 0) u._perSkillCounters['reuse']++;
                    if (perTurnMax > 0) u._perTurnCounters['reuse']++;
                    // ★ 监工补日志(09-14): 重复使用原先静默, 玩家无从确认该词条生效
                    if (window.log) window.log(`${u.displayName||u.name} 触发[重复使用硬币]（${chance}%）`, 'info');
                }
            }
            break;
        case 'repeat_effect': {
            // 额外触发次数: 支持动态值(如"每消耗1发加速弹额外触发1次, 最多3次")
            let times;
            if (p.times_mode && p.times_mode !== 'fixed') {
                times = window.calculateDynamicValue('times', p, u, target, context);
            } else {
                times = Number(p.times_base !== undefined ? p.times_base : p.times) || 1;
            }
            const repMax = Number(p.max_limit || p.repeat_max_limit || 0);
            if (repMax > 0) times = Math.min(times, repMax);
            times = Math.max(0, Math.min(Math.floor(times), 99));
            const lastEvt = context._prevAction;
            for(let r = 0; r < times; r++) {
                if (lastEvt) window.executeAction(lastEvt, u, target, context);
            }
            break;
        }
        case 'repeat_coin_effects': {
            // ★★★ Wiki《默尔索拇指东部指挥官IIII》: 「消耗<虎标弹/猛虎标弹>时，额外触发N次**该效果**」★★★
            //   注意"该效果"指的是**本硬币的一整组效果**(振幅转换 + 震颤引爆), 而不是单条 ——
            //   引擎既有的 repeat_effect 只重放"上一条", 表达不了这个语义, 故新增本动作。
            //   同一条链上若既有 repeat_coin_effects 也会被跳过, 避免无限递归。
            //   注意: 与 repeat_effect 一样要兼容两种写法 —— 编辑器给的是普通数字输入框(p.times),
            //   而 calculateDynamicValue 在 mode='fixed' 时读的是 p.times_base。
            const _times = Math.max(0, Math.min(5, Math.round(Number(
                (p.times_mode && p.times_mode !== 'fixed')
                    ? calc('times')
                    : (p.times_base !== undefined ? p.times_base : p.times)
            ) || 0)));
            const _list = context && context.coin_effects;
            if (_times > 0 && Array.isArray(_list)) {
                for (let _r = 0; _r < _times; _r++) {
                    _list.forEach((_e) => {
                        if (!_e || _e === evt || _e.action === 'repeat_coin_effects') return;
                        if (_e.trigger !== evt.trigger) return;
                        if (!window.checkCondition(_e.condition, 0, 0, u, target, context)) return;
                        window.executeAction(_e, u, target, context);
                    });
                }
            }
            break;
        }
        case 'extra_damage': {
            // ★★★ 追加伤害 = 当前硬币造成的伤害 × 追加系数 × 抗性增伤 ★★★
            // 未指定伤害类型时抗性系数为1; 指定时按该类型抗性原样相乘 (不做<1修正)
            if (!target) break;
            const factorPct = calc('value');
            const baseDmg = context.damage || 0;
            let dmg = baseDmg * factorPct / 100;
            if (p.dmg_type && Number(p.use_resist) !== 0) {
                const SIN_KEYS = ['wrath','lust','sloth','gluttony','gloom','pride','envy'];
                let rv = 1.0;
                if (SIN_KEYS.includes(p.dmg_type)) {
                    rv = ((!window.getBattleRules || window.getBattleRules().affinityResistance) && target.sinResistances && target.sinResistances[p.dmg_type] !== undefined) ? target.sinResistances[p.dmg_type] : 1.0;
                } else {
                    rv = ((!window.getBattleRules || window.getBattleRules().physicalResistance) && target.resistances && target.resistances[p.dmg_type] !== undefined) ? target.resistances[p.dmg_type] : 1.0;
                }
                dmg *= rv;
            }
            dmg = Math.round(dmg);
            if (dmg > 0) {
                target.currentHp -= dmg;
                if (target.currentHp < 0) target.currentHp = 0;
                if (window.log) window.log(`[追加伤害] ${target.displayName||target.name} -${dmg}`, 'ally');
                if (target.currentHp <= 0 && window.handleKill) window.handleKill(u, target);
            }
            break;
        }
        case 'fixed_damage': {
            // 固定伤害: 不吃任何加成/减免
            if (!target) break;
            const fv = Math.round(Math.abs(calc('value')));
            if (fv > 0) {
                target.currentHp -= fv;
                if (target.currentHp < 0) target.currentHp = 0;
                if (window.log) window.log(`[固定伤害] ${target.displayName||target.name} -${fv}`, 'warn');
                if (target.currentHp <= 0 && window.handleKill) window.handleKill(u, target);
            }
            break;
        }
        case 'set_status_count': {
            const t = (p.target === 'target') ? target : u;
            if (t) {
                const v = Math.max(0, Math.round(calc('count')));
                if (!t.statuses) t.statuses = {};
                if (!t.statuses[p.status_id]) t.statuses[p.status_id] = { potency: 0, count: 0 };
                t.statuses[p.status_id].count = v;
                if (window.log) window.log(`${t.name} 的 [${window.statusName(p.status_id)}] 层数设为 ${v}`, 'info');
            }
            break;
        }
        case 'convert_status': {
            // 等量转移 (如 力 → 怪力)
            const fromId = p.status_id, toId = p.to_id;
            const mode = Number(p.mode) || 1;   // 1=强度+层数 2=仅层数 3=仅强度
            if (u.statuses && u.statuses[fromId] && u.statuses[fromId].count > 0 || (u.statuses && u.statuses[fromId] && u.statuses[fromId].potency > 0)) {
                const src = u.statuses[fromId];
                const gPot = (mode === 1 || mode === 3) ? (src.potency || 0) : 0;
                const gCnt = (mode === 1 || mode === 2) ? (src.count || 0) : 0;
                if (gPot || gCnt) {
                    if (window.log) window.log(`${u.displayName||u.name} 将 [${window.statusName(fromId)}] 转化为 [${window.statusName(toId)}] (强度${gPot}/层数${gCnt})`, 'info');
                    window.addStatus(u, toId, gPot, gCnt);
                }
                src.count = 0; src.potency = 0;
            }
            break;
        }
        case 'apply_status_next_turn':
            if (target && window.addStatusNext) window.addStatusNext(target, p.status_id, calc('potency'), calc('count'));
            break;
        case 'gain_status_next_turn':
            if (window.addStatusNext) window.addStatusNext(u, p.status_id, calc('potency'), calc('count'));
            break;
        case 'gain_status_next_turn_fastest_ally': {
            // ★★★ Wiki 支援被动常见句式:「回合结束时，使**速度值最高的1名友方单位**下回合获得N层<状态>」★★★
            //   例: 良秀「部分黑兽化修炼」(被动 id 1041121)。
            //   引擎原先没有"选取速度最高的友方"这一能力(apply_status_ally 只取第一个队友), 故新增。
            const _fa = window.getFastestAlly ? window.getFastestAlly(u) : null;
            if (_fa && window.addStatusNext) {
                window.addStatusNext(_fa, p.status_id, calc('potency'), calc('count'));
                if (window.log) window.log(`${u.displayName||u.name} → ${_fa.name} 下回合获得[${window.statusName(p.status_id)}]`, 'info');
            }
            break;
        }
        case 'gain_status_fastest_ally': {
            // ★★★ 同上, 但**立刻**给速度最高的友方 (用于支援被动挂"攻击加成"标记) ★★★
            //   例: 奥提斯「成群之兔」(被动 id 1111221) —— 把标记挂给队友,
            //   之后由**队友自己出手时**的 on_use 事件结算 (状态事件跟随持有者, 天然实现跨单位效果)。
            const _fa2 = window.getFastestAlly ? window.getFastestAlly(u) : null;
            if (_fa2) window.addStatus(_fa2, p.status_id, calc('potency'), calc('count'));
            break;
        }
        case 'gain_status_first_ally': {
            // ★★★ 「战斗开始时，适用于**最先编入的友方单位**」★★★
            //   例: 罗佳「为所有绝望之人…」(支援被动 id 1091321)。
            //   "最先编入" = 该单位所在队伍的第 0 位 (编入顺序), 与速度无关 ——
            //   这是与 gain_status_fastest_ally 的关键区别, 不要混用。
            const _tm = window.getTeamOf(u);
            const _first = (_tm && _tm.length) ? _tm[0] : u;
            if (_first) window.addStatus(_first, p.status_id, calc('potency'), calc('count'));
            break;
        }
        case 'clear_stagger': {
            u.isStaggered = false;
            u.staggerLevel = 0;
            u.thresholdShift = 0;
            u.pendingStagger = false;
            if (window.log) window.log(`${u.displayName||u.name} 清除所有混乱条并解除混乱`, 'info');
            break;
        }
        case 'set_res_override': {
            u.resOverride = {
                slash: Number(p.slash), pierce: Number(p.pierce), blunt: Number(p.blunt)
            };
            u._resOverrideManual = true;
            if (window.log) window.log(`${u.displayName||u.name} 物理抗性覆盖 → 斩${p.slash}/突${p.pierce}/打${p.blunt}`, 'info');
            break;
        }
        case 'use_skill_as_counter': {
            if (window.log) window.log(`${u.displayName||u.name} 改为使用 [${p.skill_name}] 进行反击`, 'info');
            u._forcedCounterSkill = p.skill_name;
            break;
        }
        case 'gain_shield_from_status': {
            const cnt = window.getStatusVal(u, p.status_id);
            if (cnt > 0) {
                const isW = (u.traits || []).includes('W公司') || (u.faction === 'W');
                const rate = (isW && Number(p.w_per) > 0) ? Number(p.w_per) : (Number(p.per) || 0);
                const amount = cnt * rate;
                if (amount > 0) {
                    u.shield = (u.shield || 0) + amount;
                    if (!u._statusShield) u._statusShield = {};
                    u._statusShield[p.status_id] = (u._statusShield[p.status_id] || 0) + amount;
                    if (window.log) window.log(`${u.displayName||u.name} 由 [${window.statusName(p.status_id)}] 获得护盾 ${amount}`, 'info');
                }
            }
            break;
        }
        case 'potency_per_consumed': {
            // 累计消耗每达 N 层 → 增加 X 级强度 (如怪力魔法)
            const thr = Number(p.threshold) || 10;
            const gainPot = Number(p.potency) || 1;
            const ids = (p.status_ids || '').trim() ? String(p.status_ids).split(',').map(s => s.trim()) : null;
            if (!u._consumedById) u._consumedById = {};
            if (!u._consumedMilestone) u._consumedMilestone = {};
            if (!u._statusesTarget) u._statusesTarget = {};
            const counters = u._consumedById;
            // 汇总目标状态
            const targetIds = ids || Object.keys(counters);
            targetIds.forEach(sid => {
                const total = counters[sid] || 0;
                const milestones = Math.floor(total / thr);
                const applied = u._consumedMilestone[sid] || 0;
                if (milestones > applied) {
                    const times = milestones - applied;
                    u._consumedMilestone[sid] = milestones;
                    // 目标状态: 力 或 怪力 → 对应增加强度
                    const outId = p.status_id || sid;
                    window.addStatus(u, outId, gainPot * times, 0);
                    if (window.log) window.log(`[累计消耗] ${u.displayName||u.name} 的 ${window.statusName(outId)} 强度+${gainPot * times}`, 'info');
                }
            });
            break;
        }
        case 'kill_self': {
            u.currentHp = 0;
            if (window.log) window.log(`<span class="log-icon iu2-c-enemy">${window.icon?window.icon('skull'):''}</span><strong>${u.displayName||u.name} 阵亡!</strong>`, 'warn');
            if (window.handleKill) window.handleKill(null, u);
            break;
        }
        case 'set_dmg_taken_reduction': {
            // ★★★ 「受到来自攻击的体力伤害-X%」的通用登记口 ★★★
            //   Wiki《罗佳 脑叶公司E.G.O::泪锋之剑》被动 1091301「正义之魔法少女/绝望骑士」:
            //     「处于[加护]状态时: 受到来自攻击的体力伤害-(自身的理智值/2)%(最多-20%)」
            //   为什么不在触发时刻把百分比算死: 原文是**状态持续判定 + 理智值参与** ——
            //   回合内 SP 会因技能/受击不断变化, 触发时快照会中途失准。
            //   所以这里只把「公式 + 条件」登记到单位上, 由 battle_system 的 applyDamage
            //   在真正挨打的那一刻实时求值 (条件也实时重判)。
            if (!u.flags) u.flags = {};
            // ★★★ 运行期条件的两种写法 ★★★
            //   ① 写在效果自己的 condition 上 (触发时也要求成立) —— 但若登记时机早于状态获得时机
            //      (如 combat_start 登记、[加护]要等 turn_start 才给), 登记就会被条件挡住而永不生效;
            //   ② 写在参数 value_condition 上 —— 只由 applyDamage 在**挨打那一刻**判定,
            //      登记本身无条件。罗佳 1091301 用的是 ②(条件要求[加护], 而[加护]由另一条被动在
            //      turn_start 才施加), 否则两条被动之间会产生隐式的触发顺序依赖。
            //   注意: `{type:'none'}` 等同于"无运行期条件", 不能被当成真条件写进去。
            const _vc = p.value_condition
                || ((evt && evt.condition && evt.condition.type !== 'none') ? evt.condition : null);
            u.flags.dmgTakenReduction = { params: p, condition: _vc };
            break;
        }
        case 'set_unit_flag': {
            if (!u.flags) u.flags = {};
            u.flags[p.flag] = calc('value');
            break;
        }
        case 'mod_attack_weight': {
            // ★★★ 攻击容量 (Wiki pageid 7549) ★★★
            //   「技能的初始攻击容量与最终攻击容量不同，后者代表技能在获得其他效果加成后的最终攻击容量」
            //   → 只对**最终攻击容量**做加法, 记在本单位上; 目标选择在 battle_system.startCombat
            //     读 `attackCapacityOf(unit, skill)` 时消费, 用完即弃 (每次行动前清零)。
            u._finalAttackWeight = (u._finalAttackWeight || 0) + calc('value');
            // ★ 监工补(09-14): 加容量时打一条日志, 否则"攻击容量+N"在战斗日志里完全不可见
            if (window.log) window.log(`${u.displayName||u.name} 攻击容量+${calc('value')}`, 'info');
            break;
        }
        case 'set_unit_trait': {
            if (!u.traits) u.traits = [];
            if (p.trait && !u.traits.includes(p.trait)) u.traits.push(p.trait);
            break;
        }
        case 'add_global_resource':
            window.addGlobalResource(p.resource_id, calc('value'));
            break;
        case 'consume_sin_resource':
            if(window.battleGlobals && window.battleGlobals.sinResources && p.resource_id) {
                window.battleGlobals.sinResources[p.resource_id] = Math.max(0, (window.battleGlobals.sinResources[p.resource_id] || 0) - calc('value'));
            }
            break;
    }

    commitLimit();
};

window.isEnemyRosterUnit = u => !!u && (u.isEnemy === true || (u.isEnemy !== false && (u.type === "ABNO" || u.type === "ENEMY")));

// 默认编队只从已有单位库选取，不创建、保存或篡改单位定义。
window.populateExistingTeams = function(sides = ['ally', 'enemy']) {
    const db = window.unitDatabase || [];
    const usable = db.map((unit, index) => ({unit, index})).filter(({unit}) =>
        unit && !window.isRetiredDemoUnit(unit) && Array.isArray(unit.skills) && unit.skills.length > 0);
    const occupied = () => new Set([...(window.allyTeam || []), ...(window.enemyTeam || [])].map(u => u.name));
    for (const side of sides) {
        const team = side === 'ally' ? window.allyTeam : window.enemyTeam;
        if (team.length) continue;
        const candidates = usable.filter(({unit}) => !occupied().has(unit.name));
        const pick = candidates.find(({unit}) => side === 'enemy' ? window.isEnemyRosterUnit(unit) : !window.isEnemyRosterUnit(unit)) || candidates[0];
        if (pick) window.addToTeam(side, pick.index);
    }
    if (window.saveTeamsState) window.saveTeamsState();
};

window.addToTeam = function(side, idx) {
    const dbUnit = window.unitDatabase[idx];
    if (!dbUnit) return null;
    const unit = JSON.parse(JSON.stringify(dbUnit));
    // ★★★ #34 防御性种子: 单位库若未经 loadData/编辑器路径 (直接建库/第三方注入), 入队时兜底补种 ★★★
    if (window.seedSpBaseRules) window.seedSpBaseRules(unit);
    unit.currentHp = unit.hp || 100;
    unit.currentSp = 0;
    unit.statuses = {};
    unit.isStaggered = false;
    unit.nextTurnStatuses = {};
    unit.tempModifiers = {}; 
    unit.thresholdShift = 0;
    unit.side = side; // 'ally' or 'enemy'
    unit.teamIndex = 0;
    window.calculateStats(unit); 
    unit.currentHp = unit.hp;
    if (window.initUnitState) window.initUnitState(unit);  // 初始化混乱阈值等战斗状态
    
    if (side === 'ally') {
        unit.teamIndex = window.allyTeam.length;
        window.allyTeam.push(unit);
    } else {
        unit.teamIndex = window.enemyTeam.length;
        window.enemyTeam.push(unit);
    }
    if (window.saveTeamsState) window.saveTeamsState();
    return unit;
};

window.removeFromTeam = function(side, teamIndex) {
    const foes = side === 'ally' ? (window.enemyTeam || []) : (window.allyTeam || []);
    const adjusted = value => !Number.isInteger(value) ? null : value === teamIndex ? null : value > teamIndex ? value-1 : value;
    foes.forEach(u => {
        const was = u._selectedTarget;
        u._selectedTarget = adjusted(was);
        if (was === teamIndex) u._selectedTargetSlot = null;
        (u._actionSlots || []).forEach(s => { if(!s)return; if(s.target === teamIndex) s.targetSlot=null; s.target=adjusted(s.target); });
    });
    if (side === 'ally') {
        window.allyTeam.splice(teamIndex, 1);
        window.allyTeam.forEach((u,i) => u.teamIndex = i);
    } else {
        window.enemyTeam.splice(teamIndex, 1);
        window.enemyTeam.forEach((u,i) => u.teamIndex = i);
    }
    if (window.saveTeamsState) window.saveTeamsState();
};

window.clearTeams = function() {
    window.allyTeam = [];
    window.enemyTeam = [];
};

// ===============================================
// ★★★ 阵营相对工具: 以触发者为基准, 而非写死的 allyTeam/enemyTeam ★★★
// (修复: 敌方单位的"全体友方/全体敌方/最快敌人/友方目标"在旧实现中指向错误队伍)
// ===============================================
window.getTeamOf = function(u) {
    if (u && (window.allyTeam || []).includes(u)) return window.allyTeam;
    if (u && (window.enemyTeam || []).includes(u)) return window.enemyTeam;
    return window.allyTeam || [];
};
window.getFoeTeamOf = function(u) {
    if (u && (window.allyTeam || []).includes(u)) return window.enemyTeam || [];
    return window.allyTeam || [];
};
// ★★★ 「速度值最高的1名友方单位」—— Wiki 支援被动反复使用的选取方式 ★★★
//   同速时取队列中靠前的; 不含自己 (原文的"友方单位"指队友)。
window.getFastestAlly = function(u) {
    const mates = (window.getTeamOf(u) || []).filter((a) => a && a !== u && a.currentHp > 0);
    if (!mates.length) return (u && u.currentHp > 0) ? u : null;   // 单人格编队时退回自身, 免得整条被动空转
    let best = mates[0];
    mates.forEach((m) => { if (Number(m.currentSpeed || 0) > Number(best.currentSpeed || 0)) best = m; });
    return best;
};

// ===============================================
// ★★★ 编队持久化 (刷新/重进页面后保留编队与技能/目标选择) ★★★
// ===============================================
window.TEAMS_STORAGE_KEY = 'lc_sim_teams_v40';

// ★ 2026-12-06 v2：存档同时写「稳定 ID（officialId）+ 名称」。
//   背景：人格显示名按 Wiki「称号 + 罪人」排版整理，改名后旧存档若只靠 name 会整队丢失。
//   v2 优先按 officialId 恢复；旧 v1 存档（只有 name）仍按 name / nameAliases 回退。
//   自定义名称和头像优先于默认映射：这里只读不写 unit.name / unit.avatar。
const _idOf = (u) => (u && u.officialId !== undefined && u.officialId !== null) ? String(u.officialId) : null;
const _refOf = (u) => u ? { officialId: _idOf(u), name: u.name || null } : null;

// Battle-only slot configuration: independent plan, max six actions per unit.
window.getUnitActionSlotCount = u => Math.max(1, Math.min(6, Number.isInteger(u?._actionSlotCount) ? u._actionSlotCount : 1));
function slotTargetRef(foes, index) { return Number.isInteger(index) && foes?.[index] ? _refOf(foes[index]) : null; }
window.saveTeamsState = function() {
    try {
        const pack = (team, foeTeam) => (team || []).map(u => ({
            ..._refOf(u),
            manualSpeed: Number.isInteger(u._manualSpeed) ? u._manualSpeed : null,
            outfit: u._outfit || null,
            actionSlotCount: window.getUnitActionSlotCount(u),
            targetSlot: Number.isInteger(u._selectedTargetSlot) ? u._selectedTargetSlot : null,
            targetIndex: Number.isInteger(u._selectedTarget) ? u._selectedTarget : null,
            actionSlots: (u._actionSlots || []).slice(0,5).map(slot => ({
                skill: Number.isInteger(slot?.skill) ? slot.skill : null,
                targetIndex: Number.isInteger(slot?.target) ? slot.target : null,
                target: slotTargetRef(foeTeam, slot?.target),
                targetSlot: Number.isInteger(slot?.targetSlot) ? slot.targetSlot : null
            })),
            skill: (u._selectedSkill === undefined || u._selectedSkill === null) ? null : u._selectedSkill,
            targetName: (u._selectedTarget !== undefined && u._selectedTarget !== null && foeTeam && foeTeam[u._selectedTarget]) ? foeTeam[u._selectedTarget].name : null,
            target: (u._selectedTarget !== undefined && u._selectedTarget !== null && foeTeam && foeTeam[u._selectedTarget])
                ? _refOf(foeTeam[u._selectedTarget]) : null
        }));
        localStorage.setItem(window.TEAMS_STORAGE_KEY, JSON.stringify({
            v: 2,
            ally: pack(window.allyTeam, window.enemyTeam),
            enemy: pack(window.enemyTeam, window.allyTeam)
        }));
    } catch (e) { /* 存储失败不影响战斗 */ }
};

window.loadTeamsState = function() {
    try {
        const raw = localStorage.getItem(window.TEAMS_STORAGE_KEY);
        if (!raw) return false;
        const data = JSON.parse(raw);
        if (!data || (!data.ally && !data.enemy)) return false;
        window.clearTeams();

        // 三级解析：① 稳定 ID ② 当前名称 ③ 旧名称别名（改名时把旧名写进 unit.nameAliases）
        const matchesRef = (u, ref) => {
            if (!u || !ref) return false;
            const oid = _idOf(u);
            if (oid && ref.officialId != null && String(ref.officialId) === oid) return true;
            if (ref.name && u.name === ref.name) return true;
            if (ref.name && Array.isArray(u.nameAliases) && u.nameAliases.indexOf(ref.name) >= 0) return true;
            return false;
        };
        const resolveIdx = (ref) => window.unitDatabase.findIndex(u => matchesRef(u, ref));
        const removedDemoSides = [];
        const restoredEntries = {ally: [], enemy: []};
        const restore = (side, list) => {
            (list || []).forEach(entry => {
                if (!entry) return;
                // v1 存档只有 name，直接当 ref 用；v2 有 officialId 则优先命中
                const ref = (entry.officialId !== undefined || entry.target !== undefined)
                    ? { officialId: entry.officialId, name: entry.name } : { name: entry.name };
                const idx = resolveIdx(ref);
                if (idx < 0) {
                    if (window.isRetiredDemoUnit(entry)) removedDemoSides.push(side);
                    return;
                }
                const unit = window.addToTeam(side, idx);
                if (!unit) return;
                restoredEntries[side].push(entry);
                if (entry.outfit && window.SD_LIBRARY?.some(x=>x.src===entry.outfit)) unit._outfit=entry.outfit;
                if (Number.isInteger(entry.manualSpeed) && entry.manualSpeed >= 1 && entry.manualSpeed <= 999) { unit._manualSpeed = entry.manualSpeed; if (window.getBattleRules?.().manualSpeed) unit.currentSpeed = entry.manualSpeed; }
                unit._selectedSkill = (entry.skill === null || entry.skill === undefined) ? null : entry.skill;
                unit._actionSlotCount = window.getUnitActionSlotCount({_actionSlotCount:entry.actionSlotCount});
                unit._selectedTargetSlot = Number.isInteger(entry.targetSlot) && entry.targetSlot >= 0 && entry.targetSlot < 6 ? entry.targetSlot : null;
            });
        };
        restore('ally', data.ally);
        restore('enemy', data.enemy);
        // 第二遍: 恢复目标指认 (v2 按稳定 ID；v1 按 targetName 旧名回退)
        const applyTargets = (team, foeTeam, list) => {
            (team || []).forEach((u, i) => {
                const entry = (list || [])[i];
                if (!entry) return;
                let ti = -1;
                if (Number.isInteger(entry.targetIndex) && matchesRef(foeTeam[entry.targetIndex], entry.target)) ti = entry.targetIndex;
                if (ti < 0 && entry.target) ti = foeTeam.findIndex(f => matchesRef(f, entry.target));
                if (ti < 0 && entry.targetName) ti = foeTeam.findIndex(f => matchesRef(f, { name: entry.targetName }));
                u._selectedTarget = ti >= 0 ? ti : null;
                u._actionSlots = (Array.isArray(entry.actionSlots) ? entry.actionSlots : []).slice(0,5).map(slot => {
                    const fi = Number.isInteger(slot?.targetIndex) && matchesRef(foeTeam[slot.targetIndex],slot.target) ? slot.targetIndex : foeTeam.findIndex(f=>matchesRef(f,slot?.target));
                    return {skill:Number.isInteger(slot?.skill) && slot.skill >= -1 && slot.skill < (u.skills||[]).length ? slot.skill : null,
                        target:fi >= 0 ? fi : null, targetSlot:Number.isInteger(slot?.targetSlot) && slot.targetSlot>=0 && slot.targetSlot<6 ? slot.targetSlot : null};
                });
            });
        };
        applyTargets(window.allyTeam, window.enemyTeam, restoredEntries.ally);
        applyTargets(window.enemyTeam, window.allyTeam, restoredEntries.enemy);
        // 旧演示占据的空侧才补回已有单位；主动清空的队伍保持原样。
        if (removedDemoSides.length) window.populateExistingTeams([...new Set(removedDemoSides)]);
        else window.saveTeamsState();
        return true;
    } catch (e) { return false; }
};
// 时装只影响显示。旧单位仍保留头像及全部战斗数据。
window.battleOutfit = u => window.getBattleRules?.().outfits && u?._outfit &&
    window.SD_LIBRARY?.some(x=>x.src===u._outfit) ? u._outfit : '';
