# limbussimPro 交接文档（给接手 agent / workbuddy）

> ⚡ **接手前必读**：先看 `SUPERVISOR_NOTICES.md` **顶部「执行者交接栏」**（用户授权的置顶区，含 §EXEC-LOG 改动日志与门禁协议），再回来读本文件。

> 目的：让**另一个 agent** 不依赖本会话上下文，直接读本文件即可接手「功能建设与 Wiki 还原」的剩余工作。
> 上次更新：**2026-09-13（WorkBuddy 会话）**。更早的完整历史过程见 `.dsh-battle-test/HANDOFF.md`（作历史参考；其中部分结论已被本轮的更正覆盖，见 §4）。

---

## 0. 项目是什么

`E:\limbussimPro` 是一个**纯前端 JS** 的《边狱公司/Limbus Company》战斗模拟器。核心目标：**把灰机 Wiki 上每一句机制描述在模拟器里真正生效**，且**所有可实现的东西都能在编辑器里编辑**。以 Wiki 为准，禁止用模型记忆代偿；找不到就说找不到，不臆造。

- 加载顺序（经典全局词法作用域共享）：`constants.js → core_logic.js → units_honglu.js → units_yukari.js → battle_system.js → editor_system.js → main.js`
- 预设人格 ID：0=浮士德 1=良秀 2=奥提斯 3=罗佳 4=默尔索 5=鸿璐 6=魔女岛橘雪莉（**原创角色，不在 Wiki，勿去核对**）
- 鸿璐(`鸿路`/`鸿璐`) 与橘雪莉在 `EXTRA_DEFAULT_UNITS`，只由 `loadData()` 合并。

---

## 1. ★★★ 最关键的坑：测试必须走 `loadData()`

- `createDefaultDB()` 只含 0–4 号预设；鸿璐/橘雪莉与**所有 Wiki 校正**都在 `EXTRA_DEFAULT_UNITS` + `applyExtraUnitWikiFixes()`，**只被 `loadData()` 合并**。
- **任何用 `createDefaultDB().concat(EXTRA…)` 拼名单的测试都会静默绕过所有 Wiki 修复**（已踩过 3 次）。
- 正确写法：`window.loadData()` 后读 `window.unitDatabase`。状态库同理（初始为空数组，只有 `loadData()` 会填）。

---

## 2. 当前状态（如实）

### 验收基线（回归用，2026-09-13 第二轮结束 全绿）
```
syntax 7/7 OK
verify-curse 27  verify-faust 45  verify-ryoshu 29  verify-outis 38
verify-honglu 22  verify-rodya 202  verify-meursault 77  verify-editor-ui 48
verify-heart-heaven 18  verify-trait 14  verify-status-wiring 15  **verify-aoe 18**  **verify-wiki-data 14**
.dsh-panic-check/verify-panic 11
audit-editor-coverage 0 问题  diff-status 缺失 0
battle-run.mjs 7预设×3场：0 未结束/异常
```

### 第二轮（同日）新落地 —— 罗佳机制补全 + 攻击容量
| 项 | 内容 |
|---|---|
| **[加护] 状态补全** | Wiki pageid 54171 有 **5 条**机制，原先只实现了第 5 条。现补齐：①回合开始每8点理智→1层[守护之剑](最多5) ②拼点结束时使目标+2级[沉沦]强度(每回合1次) ③受到攻击时使攻击者+2级[沉沦]强度(每回合1次) ④每20点理智令②③的沉沦强度额外+1级(最多+2) |
| **[绝望] 状态补全** | Wiki pageid 54173 同样 5 条。现补齐：①回合开始每-8点理智→1层[穿刺之剑](最多5) ②拼点结束时对目标施加1层[沉沦](每回合1次) ③基础攻击技能**首枚硬币**命中时施加1层[沉沦](每回合1次) ④每-20点理智令②③的沉沦层数额外+1层(最多+2) |
| **★ 双剑来源** | 守护之剑/穿刺之剑的**唯一来源**就是上面两条 —— 之前没实现 ⇒ 双剑永不自然增长，罗佳整套双剑机制空转 |
| **加算/减算切换判据** | 引擎原先按**实时理智**选技能组；Wiki 人格相关信息第2条明确是「**回合开始时**带有[加护]→加算 / 带有[绝望]→减算」→ 改为按**状态**判定（无状态时回落理智值，向后兼容）；并让[加护]/[绝望]**互斥**（授予一个即移除另一个） |
| **二技能系阈值消耗** | 以正义之力/以泪锋之剑 4阶「使用时 若[深泪]≥15 → 消耗5层 + 伤害+15%/+20%」**原先整条缺失**，已补 |
| **守备技能修正值** | Wiki 技能表的「修正值」对**守备技能**是**防御等级修正** → 应落 `defenseOffset`。原先只有鸿璐「身轻如云」设对，罗佳「骑士的信条」/浮士德「超速护卫」都丢了；并且「身轻如云」被**重复计到攻防两侧**（已修） |
| **★ 攻击容量** | 按 Wiki《攻击容量》(pageid 7549) **实现群体技能**：新增 `attackCapacityOf()`、`mod_attack_weight` 动作、`ammo_is_last` 条件；`battle_system` 对次要目标追加结算（只与主要目标拼点；次要目标用守备技能可应对；按速度从低到高自动选取）。编辑器把「攻击权重」正名为**初始攻击容量**并内嵌 Wiki 定义 |
| **默尔索 1051202 攻击容量+2** | 「自身使用基础攻击技能消耗了最后的[猛虎标弹]时，攻击前使该技能的攻击容量+2」→ 用 `ammo_is_last` + `mod_attack_weight` 落地 |


### 本轮（2026-09-13）新落地
| 项 | 内容 |
|---|---|
| **A1** 罗佳 1091301「正义之魔法少女/绝望骑士」 | [加护]受伤减伤 `min(20,floor(sp/2))%`；[绝望]基础技能增伤 `min(20,floor(-sp/2))%`；4阶强化按守卫/穿刺之剑层数给状态 |
| **A2** 罗佳 1091303「受叛骑士之私语」 | 修掉「-40 下限实现过宽」（原实现让罗佳**永远无法恐慌**）；补齐 -44 保命锚点 |
| **A3** 罗佳 1091304「摧毁、撕裂、刺穿」 | 三段全部实现（穿刺之剑消耗链 + 泪锋3层释放 + 回合末抬理智） |
| **B** 三条支援被动 | 浮士德「快刀」、默尔索「猛虎暴跃」、罗佳「为所有绝望之人…」 |
| **C** 默尔索 1051201/1051202 | 天退星刀按原文收窄、移除臆造项；插翅虎"弹药不足不取消、只作废烧伤"+ 混乱换弹 |

### 本轮新增的**引擎能力**（都已在编辑器可见/可编辑）
- **条件 6 个**（引擎 condition 11 → **17**）：
  `coin_is_last`(本硬币是最后一枚)、`skill_type`(正在结算的技能类型)、`skill_name`(按技能名包含匹配)、
  `rupture_dealt`(本枚硬币实际打出过破裂伤害)、`skill_uses_ammo`(技能消耗弹药)、`skill_uses_minus_coin`(减算硬币技能)
- **动作 2 个**（引擎 action 55 → **57**）：
  `gain_status_first_ally`(给**最先编入**的友方，与速度无关)、`set_dmg_taken_reduction`(登记"受伤-X%"，由 `applyDamage` 挨打那一刻实时求值)
- **单位标记 3 个**：`spHoldAt`、`ammoNoCancel`、`staggeredThisBattle`
- **新状态 4 个**：`tear_release`、`fast_blade`、`fierce_leap`、`despair_oath`

### 本轮修掉的**真 bug**（都不是"缺功能"，而是"写了但静默失效"）
1. **`set_dmg_taken_reduction` 的调用点两处参数位全错**（`battle_system.applyDamage`）：
   `checkCondition(cond, count, potency, self, target, ctx)` 被写成 `checkCondition(cond, defender, attacker, null)`
   → `self`/`target` 为 null，任何 `target:'self'` 条件直接判负；且 `calculateDynamicValue(..., null)`
   让 `expression` 模式抛 TypeError 被 `evaluateFormula` 的 try/catch 吞掉 → **公式恒返回 0**。
   → 该机制此前**从未生效过**，且不报错。
2. **`adjustSP` 里"带[加护]/[绝望]就硬钳 -40"** —— 与 Wiki 1091303 的"只对四类来源生效"冲突，
   使罗佳**永远到不了 -45 → 永远不能恐慌**。已移除，并把下限收窄为**来源白名单**（详见 §6）。
3. **`skill-level 弹药不足 → 整个技能被取消`** 与 Wiki 插翅虎「攻击也不会取消」冲突 → 改为按 `ammoNoCancel` 标记分流。
4. **`context.consumedAmount` 跨硬币残留** —— "消耗所有X，并使目标增加相当于消耗量的Y"这类词条
   在**本枚硬币没消耗**时仍会读到上一枚硬币的旧值，凭空多施加一次。现每枚硬币归零。

---

## 3. ★★★ 剩余任务（按优先级）

### 3.1 鸿璐三条被动（1061601/1061602/1061621）—— **Wiki 侧数据缺失，不是引擎问题**
人格页 76458 的 `===被动===` 段确实引用这三个 id，但 `Data:Personalitypassives.json` **没有行**。
本轮用**可用通道**重新确认了 9 条证据（含 2 次精确匹配空结果、1 次命名空间清单证明**不存在备用被动表**），
详见 `wiki-cache/NOT-FOUND-10616xx.md`。**在 Wiki 补数据前不猜数值**，引擎侧保持 `effects: []`。
→ 已登记在 `wiki-queue.json`，Wiki 同步后一条命令即可重取。

### 3.1c ✅ 第三轮：良秀复核 + R16/R17（2026-09-13）
- **P0 清完**（见 3.1b）。
- **良秀(44770) 逐条双向复核完成**：4 技能 + 3 被动对齐，发现并修 1 处
  （「如镌刻所示」的「速度≥10→施加1层破裂」从技能级挪到**硬币1**——Wiki 原文限定硬币1，技能级会让硬币2 也多施加一次）。
  原文落盘 `wiki-cache/44770-liangxiu.md`；断言见 `verify-ryoshu.mjs` §④（重写）与 §⑧（新增）。
- **R16 记账**：改实现没同步改验证 → §④ 崩溃。已修（重写 §④）。
- **R17 记账 + 修复**：「造成的伤害+X%」类**持有型**被动（良秀 1041101 ×2 / 奥提斯 1111201 / 浮士德 1021202）
  挂在 `on_hit`/`turn_start` 上 → **实战从未生效**（`on_hit` 在 `applyDamage` 之后触发且被下一枚硬币的快照重置；
  `turn_start` 的 target 为 null 使 `speed_diff` 恒 0）。已全部改挂 **`on_before_hit`**，
  并新增端到端断言（真实战斗、单硬币、确定性骰点：基线 88 → 带[脚力] 93，delta 落在 +3~+6 区间）。
- ⚠ 良秀 1041102 在 `Data:Personalitypassives.json` **无此行**（该人格只有 2 条被动）——引擎侧也是 2 条 ✓。
- 基线更新：`verify-ryoshu` 29 → **36**；`verify-editor-ui` 48 → **49**；其余不变，全套 + 7×4 战斗矩阵全绿。

### 3.1b ✅ P0 已清：3 个 verifier 的 loadData() 违规（2026-09-13 第三轮）
| 文件 | 原状 | 处理 |
|---|---|---|
| `verify-editor-ui.mjs:45` | `unitDatabase = createDefaultDB().concat(...)` 且全文无 loadData，状态库手工置空 | 改为 `window.loadData()`；**新增断言**：状态库必须被填充（48→49 项） |
| `verify-heart-heaven.mjs:122` | 已 loadData 但 §③ 又手拼局部 `db` | 删除局部 `db`，改用 `window.unitDatabase` |
| `verify-honglu.mjs:35` | 手拼库声明后从未使用（死代码） | 删除 |
验证：`grep -rn "createDefaultDB()" .dsh-battle-test/*.mjs` 只剩注释 + `_audit-db-divergence.mjs:37`
（后者是**测量 R01 的探针本身**，必须手拼库才能量差异，属对照组不是违规）。

### 3.2 ~~攻击容量~~ → **已实现**（本轮）
`attackCapacityOf()` + `mod_attack_weight` + 群体技能结算（次要目标追加攻击、只与主要目标拼点、
次要目标可用守备技能应对、按速度从低到高自动选取）已在 `battle_system` 落地，`verify-aoe.mjs` 18 项覆盖。
编辑器把「攻击权重」正名为「初始攻击容量」并内嵌 Wiki《攻击容量》(7549) 的定义（初始/最终、群体技能、主要/次要目标）。

### 3.2b ✅ counter 技能的「修正值」归属 —— 已依 Wiki 定案并落地（N04，2026-09-13）
**Wiki 依据**（规则页《技能与拼点》，逐字见 `wiki-cache/技能与拼点-counter修正值.md`）：
> 「{{防御}}、{{闪避}}、{{强化防御}}类型守备技能…受双方技能**防攻等级差值**的修正补点，
>   而{{反击}}和{{强化反击}}类型守备技能的最终点数则**使用双方攻击等级差值**进行修正补点。」
> 「反击技能在进行回击时，其最终威力使用双方的攻击等级差值进行修正补点。」

**结论**：counter 的「修正值」属于**攻击等级**（放 `offenseOffset` 是对的），但引擎在防御方拼点时
用 `skillDefense`（防御等级+`defenseOffset`）算等级差 → 修正值实际丢失。
**修法**：`rollSkill` 的 `levelContrib` 按"正在拼点的技能类型"分流 ——
counter → `skillOffense(unit,skill) − skillOffense(target,…)`（攻对攻）；
guard/evade → `skillDefense(unit,skill) − skillOffense(target,…)`（维持"防攻等级差值"）。
进攻方一侧同理（对方用 counter 拼点时取其攻击等级）。
**断言**：`verify-faust` §⑫ —— 「遵命」作为防御方拼点，计入修正值后等级补点恰好多 1 点（计入=6 不计入=5）。
**相邻新登记（未实现）**：同页还有「**强化反击技能在进行攻击时，最终威力不使用双方攻击等级差值进行修正补点**」
⇒ 本项目全部 counter 都是 `subtype:'enhanced'`，它们**拼点胜利后的攻击**不应再吃 `applyDamage` 的 levelBonus。
属独立改动（影响 5 个 counter 的伤害），待取证后单独做，勿顺手改。

### 3.3 全人格机制逐条比对的状态
- **已完成**：罗佳（逐条对齐 8 技能 + 5 被动，含 [加护]/[绝望] 状态本体）、罗佳的双剑/泪锋/深泪链路、
  **良秀 44770（2026-09-13：4 技能 + 3 被动双向对齐，修「如镌刻所示」硬币1 归属；1041102 数据页无此行）**、
  六人格的**技能数值表**（`verify-wiki-data.mjs` 覆盖浮士德 6 条 + 鸿璐 4 条，罗佳 8 条在 `verify-rodya` ⑭；
  良秀 4 条已并入 `verify-wiki-data.mjs`）。
- **R17 端到端 A/B 已覆盖三条持有型增伤被动**：良秀 1041101（`verify-ryoshu` §⑧）、
  奥提斯 1111201（`verify-outis` §⑧，91→105 = +15% 封顶）、浮士德 1021202（`verify-faust` §⑪，74→81 = +10% 封顶）。
- **已完成（追加）**：默尔索 53414（2026-09-13：4阶数值表 M_FIX 与原文一致；N05 弹药双扣已修——技能级 ammoCost 3→0，
  断言 verify-meursault §⑫；「令人热血沸腾。」弹药为0的「或」语义已修 all→any，断言 §⑬；
  原文落盘 wiki-cache/53414-meursault.md；verify-meursault 61→**77**（2026-10-12 任务#4 复核结案：
  删臆造+10% / 快刀+50%补 ammo_used 条件 / 天退星(我方)三空壳接线 / 过热幽灵 id 补定义+"下回合获得"）。
- **已完成（追加2）**：奥提斯 44769（2026-09-13：4技能+2被动双向对齐，**零缺口无需改码**；数值钉进 verify-wiki-data 14→19；
  原文落盘 wiki-cache/44769-outis.md）。
- **已完成（追加3）**：鸿璐 76458（2026-09-13：4技能 4阶机制层逐条对齐，**零缺口无需改码**——Breath→poise /
  Combustion→burn / 点穴→point_hl / DefenseDown→defense_down 映射齐全；原文落盘 wiki-cache/76458-honglu.md。
  被动 1061601/02/21 维持 effects:[]——Wiki 数据页缺行，见 §3.1）。
- **§3.3 全部完成**：六个预设人格的技能+被动均已逐条对齐。剩余登记项见 §3.5（N06-2 暗算上下文、强化反击攻击阶段等级差）。
  （鸿璐三条被动是 Wiki 数据缺失，见 §3.1）。
  建议做法：`api.php?action=parse&pageid=<44769/53414/76458>&prop=wikitext&format=xml&section=0` 取技能表
  （section=0 体积小得多），被动用 `{{ask}}` 按 id 精确取，
  对着 `node .dsh-battle-test/probe-unit.mjs <预设号>` 导出效果清单逐条核（该探针会打印技能/硬币/被动的
  trigger+action+params+condition，比读源码快得多）。良秀的做法可当范本（`wiki-cache/44770-liangxiu.md`）。

### 3.4 其它仍未实现的（保持登记，不猜）
- 罗佳 1091301 的 4阶强化：**已实现**。
- 默尔索 1051201 desc2 的"伤害+10%"已接；**猛虎标弹分支唯一一句是"不可摧毁"**，勿再加威力/伤害（原为臆造，已移除）。
- 默尔索「超绝猛虎杀击乱斩」同时有 **技能级 ammoCost:3** 与 **3 枚硬币各 ammoCost:1** → 一次使用合计扣 6 发。
  按技能描述（3 枚硬币各消耗 1 发）应为 3 发；**但本轮没有取到该技能的 Wiki 原文**，故未改 —— 待取数后确认。

### 3.5 隐患处置状态（**2026-10-15 任务#11 复查更新**；反例测试见 verify-n06.mjs，现 **14/14**）
- ✅ **N06-1 已统一口径**：`resolveOneSided` 的硬币级伤害修正循环（`battle_system.js:857` `coinData.effects && !attacker._coinAmmoShort`）
  与 `processCoinEffects`（`:950/:956` `coinData && !attacker._coinAmmoShort`）**同受一个门控变量**。
  ⚠ **2026-10-15 更正**：原先断言 verify-n06 ① 是**假断言**（只判 `typeof number` + grep 源码字符串，任何实现都能通过）。
  已改为**真实战斗 A/B/C 三态**：弹药不足=15 / 充足=20（比值 1.333，即 +30% 生效）/ 插翅虎豁免=20（只作废[烧伤]）⇒ 三条均 PASS。
- ✅ **N06-2 已修（2026-10-15 复查，**推翻** 2026-09-13 的"误报"结论）**：
  「恐慌·暗算」的"单方面攻击 +10%"判据 `_oneSidedAction` **确实存在缺陷**，且 **09-13 的"已核实为误报"是错的**。
  - **缺陷**：该标记原先在**行动循环**置位、在 **`rollSkill`** 清除（`battle_system.js:1449`）。但 `rollSkill` 同时被
    **`resolveAttackVsEvade`** 调用 —— 而"攻击 vs 闪避"**仍是单方面攻击**（目标未与攻击者拼点，只是用守备技能应对）
    ⇒ 打闪避时标记被提前清掉，**+10% 静默丢失**。
  - **实证**（一次性探针）：同一攻击者/同速（隔离速度条件），打闪避时掉血 **10**、走 `resolveOneSided` 时掉血 **11** ⇒ 差值 = 那 10%。
  - **修法（源头治理）**：标记改由**结算路径推导**，不再依赖外部一次性置位 ——
    `resolveOneSided` 入口 `attacker._oneSidedAction = (clashCount === 0 && !isCounter)`（单方面攻击/群体次要目标/援护追击=true；
    拼点追击/普通·强化反击=false）；`resolveAttackVsEvade` 入口置 `true`。**移除了 `rollSkill` 的清除**与行动循环里的置位。
  - **断言**（verify-n06 ② 7 条）：三种路径的标记值 + 打闪避后标记仍为 true + 端到端「有暗算=11 vs 无暗算=10」+ 纯函数 delta=0.10。
- ✅ **N06-3 已定性（复核沿用）**：罗佳 SP 停在 -44 **没有别的钳制**——spHoldAt 每场1次/每回合重置，保命用过之后
  再受理智伤害会正常到 -45 并陷入全面恐慌（verify-n06 ③ 实测 sp=-45 + panic_full）。
  镜像战里"看起来停在 -44"只是之后再没有理智伤害来源。
- ✅ **N04（counter 修正值归属）** 已闭环（见 §3.2b）：`rollSkill` N04 块 —— counter 走攻对攻、guard 走防对攻；
  断言 `verify-faust` §⑫。本次未改动。（P2-1 结案。）
- ✅ **强化反击攻击阶段已落地**（2026-09-13）：applyDamage 的 lvlDiff 对 counter/enhanced 置 0
  （《技能与拼点》④）；拼点阶段照吃（rollSkill N04 块）。受影响 5 counter，全套 verifier + 矩阵全绿。

### 3.5a 🆕 门禁可信度修复（2026-10-15，任务#11 附带发现）
- **`sweep-skills` 原先不可复现**：harness 跑**真实战斗**却用**未播种**的 `Math.random` ⇒ 「完全留痕」
  计数在一份**未改动**的代码上连跑 4 次得到 **38 / 38 / 37 / 39**（抖动源 =「瞬步」的 `trigger_reuse_coin`
  依赖硬币朝向命中）。
- **修法**：`sweep-skills.mjs` 装 **mulberry32 确定性 PRNG**（默认 `seed=1`，可用 `--seed=N` 覆盖）。
  实测 seed=1 **连跑 3 次恒为 39/39**；seed 1/7/42/123 → 39/38/37/38（不同硬币序列）。
- **更强口径（未实施，已登记）**：若要证明"某效果在**任何**硬币序列下都不触发"（真正的空壳判定），
  应跑多 seed 取**并集**再判留痕 —— 属 harness 增强，非引擎问题。
- ⚠ 这解释了为何「sweep-skills 39/39」此前被记为"稳定"却偶发 38：**门禁本身非确定性**，不是数据回归。

### 3.5-旧 已发现但未处理的隐患（供下一轮判断）
- ~~`resolveOneSided` 硬币级伤害修正循环不受 `_coinAmmoShort` 门控~~ → **已闭环**（N06-1，断言已由假断言升级为真行为测试）。
- ~~恐慌·暗算"单方面攻击"半边无反例覆盖~~ → **已闭环且抓到真缺陷**（N06-2，见上）。
- ~~罗佳 -44 之后是否还有别的钳制~~ → **已定性**（N06-3）。

---

## 3.7 UI 改造（进行中，素材与原型已定稿）
**已定稿**：`assets/ui-prototype.html`（v5，用户已确认视觉方向）+ `assets/icons/` 22 枚状态图标 + `assets/coins/` 硬币素材
（coin-normal/coin-red基准/coin-severed/coin-tails/coin-shatter-red；**全部 mix-blend-mode:screen 抠深色底 + CSS 滤镜派生变体**：
反面普通=深褐 brightness(.34)+sepia、反面红币/碎红币=暗红 brightness(.34)、碎红币加三道裂纹渐变；**摧毁的硬币直接消失，无碎裂动画**）。
**接下来两步（都不动底层逻辑）**：
1. 硬币条（任务#13）：新增 `js/coin-bar.js`（纯渲染模块，读一个 `window.coinVisualLog` 记录数组）+ 在
   `battle_system` 硬币结算处加**一行**记录调用（additive，模块缺席时零影响）+ index.html 引入。渲染用真实素材图。
2. 积木编辑器（任务#12）：重写 `renderEffectParams`/`renderConditionBuilder` 为句子积木
   （模板表: 动作→中文句式; 来源/状态/轴=嵌套药丸下拉; **数字=内嵌 input[type=number]**; 逻辑文字一律下拉）。
   **数据模型/保存格式/updateXXX 保存函数/executeAction 零改动**——积木只是新皮肤，复用既有 setter。
**验收（B 协议）**：`render-preview.mjs` 静态快照 + 用户截图确认，不许无截图自称已验收。

## 3.8 ★ 积木式编辑器 · 核心设计铁律（用户确认，做之前必读）
1. **语句顺序必须与 Wiki 原文语序完全一致**：
   「⟦命中时⟧ 使 ⟦目标▾⟧ 增加 ⟦2级⟧ 的 ⟦破裂▾ ▪ 强度▾⟧」——
   顺序 = 触发时机 → (若条件子块) → 动作 → 来源 → 数值 → 状态 → 轴。
   模板表（动作→句式）里每个参数槽的位置必须照抄 Wiki 例句的语序，不许按引擎参数顺序排。
2. 逻辑文字**只用下拉/默认填充**；**只有数字**是内嵌 input[type=number]。
3. 来源（自身/目标）与 状态/轴 都是**可嵌套子药丸**（v3 已定稿，见 assets/ui-prototype.html v5）。
4. 硬币条（#13 已实装）：被摧毁的硬币直接消失（无碎裂动画）；红币=不可摧毁基准图，
   变体全走 CSS 滤镜（反面普通=深褐 brightness(.34)+sepia；反面红/碎红=暗红同亮度）。
5. 渲染层重写（renderEffectParams/renderConditionBuilder），数据模型/保存格式/updateXXX/executeAction 零改动。
6. 待办 bug：新恐慌类型 bug + 操作反人类（任务#14，待定位——先查 editor 单位页恐慌类型下拉与 PANIC_FX 接线）。

## 3.9 架构方向（用户建议）：**功能模块多时，宁新建 HTML 页也不要往现有页面里塞 section**
- 本应用是多页结构（index/editor/status_editor/data_manager），每页职责单一——这正是恐慌区 bug 的病根：
  恐慌编辑区被动态 append 进别的页面的容器，造成跨页污染。
- 已做最小修复：panic 区只在 status_editor.html 挂载（页面守卫）。
- **重构候选**：自定义恐慌类型管理可独立成 `panic_editor.html`（它已有独立的列表/表单/存档，天然是个单页模块）。
- 以后新增大型功能模块时，默认**新建 HTML 页**，只在真正内嵌于既有页面的场景才往里加 section。

## 3.10 ★ 页面拆分方案（用户确认方向，替代 §3.7 里"改 editor_system.js 渲染函数"的原路径）
**积木式技能编辑器独立成新页面 `skill_editor.html` + 新 JS `js/skill-blocks.js`**：
- 从零写全新的积木渲染（v5 原型定稿样式：来源/状态/轴嵌套药丸、逻辑全下拉、数字内嵌 input），
  **完全不碰 editor_system.js 的旧渲染函数**——旧函数标 deprecated 暂留，渐进迁移。
- 数据经 localStorage 传递：编辑目标持久化为 `editingTarget = {unitIndex, skillIndex}`
  （editor.html 技能列表点「积木编辑」→ 存 target → 跳 skill_editor.html → 读 target 开始编辑 → 保存回 localStorage）。
- editor.html 保留：单位基础信息 + 技能列表管理 + 恐慌类型选择；恐慌管理后续可再拆 panic_editor.html。
- 铁律不变（§3.8）：语句顺序照 Wiki 语序；逻辑全下拉；数字内嵌 input。
**拆分注意**：
1. editingTarget 跨页持久化（新增 localStorage 键）。
2. 15 个 verifier 中 editor-ui 的断言要跟随迁移（新页面用新断言文件 verify-blocks.mjs）。
3. 每拆一页跑三件套；js/coin-bar.js 已是独立模块可直接复用。
**执行顺序**：新会话从零开始建 skill_editor.html + skill-blocks.js（上下文充足），完成后再动 editor.html 的入口按钮。

## 3.10b ★ 积木编辑器实施（下会话第一步，精确到函数）

**改什么**：editor_system.js 的 renderEffectParams(eff, cIdx, eIdx)（1118 行起）

**怎么改**：
1. 函数开头加模板查询：const tpl = BLOCK_TEMPLATES[eff.action]
2. 有模板 → 走积木渲染路径（Wiki 语序嵌套药丸）
3. 无模板 → 现有逻辑兜底

**BLOCK_TEMPLATES**（放 renderEffectParams 之前）：
每个动作 → 有序槽位数组。槽位类型：
- {txt:'使目标增加'} —— 固定文字
- {pill:'target'} —— 来源下拉（自身/目标）
- {pill:'num', key:'potency_base', suffix:'级'} —— 数字输入
- {pill:'status', key:'status_id'} —— 状态+轴嵌套下拉
- {pill:'mode', key:'potency_mode'} —— 数值模式切换

**先覆盖这 10 个动作**（按使用频率）：
apply_status / gain_status / consume_status / mod_damage_mult / mod_coin_power /
mod_coin_dmg / mod_base_power / mod_final_power / lose_sp / trigger_reuse_coin

**getEffectSentence(eff)**：效果语句预览，放在积木块上方当只读文档。
从 eff.action + eff.params 生成 Wiki 风格中文句子。

**CSS**：css/style.css 末尾的 .param-grid 覆盖保留（已加）。

**注意**：
- 条件子块（renderConditionBuilder 1243 行起）第二轮改
- onchange 复用既有 updateEffectParam/updateConditionVal —— 数据层零改动
- 高级参数（per_turn_max 等）藏「⚙ 高级」折叠区

---

## 3.11 ✅ 任务#6 编辑器覆盖收尾（2026-10-15）

**问题**：`audit-editor-coverage.mjs` 报 **7 项**（原任务书写的是"1 问题"，已过时）——
引擎 25 个 condition 里有 **6 个**没进旧编辑器 `renderConditionBuilder` 的下拉框
（`coin_ammo_used` / `formula` / `has_tag` / `level_compare` / `sin_resource` / `sp_change_kind`，均为后续会话新增），
外加 `mod_sp_delta` 的 `select_sp_op` 参数在 `renderEffectParams` 里**没有渲染分支**（用户配不出"变动方式"）。

**已修**：
- `js/constants.js`：新增 `SP_OP_OPTIONS`（`zero/percent/abs_add`，与 `SP_KIND_OPTIONS` 同处登记；原只写死在 skill-blocks.js）。
- `js/editor_system.js` `renderConditionBuilder`：补齐 **5 个**条件下拉 + 各自参数 UI（`has_tag` 用标签下拉、`sin_resource` 用七宗罪下拉、
  `level_compare` 用比较方下拉、`sp_change_kind` 用来源下拉、`coin_ammo_used` 为"是/否"说明）——
  全部走下拉/数字，**不引入自由文本框**（符合"逻辑只用下拉"铁律）。
- `js/editor_system.js` `renderEffectParams`：补 `select_sp_op` 分支（原先落 `return ''` ⇒ 参数不可见）。
- `eslint.config.cjs`：`SP_OP_OPTIONS` 登记进跨文件 globals（否则 eslint `no-undef` 挡门禁）。
- `audit-editor-coverage.mjs`：新增 `ENGINE_ONLY_CONDS = {'formula'}` **显式排除**——
  `formula` 是引擎内部/高级条件（自由表达式），用户面已被 `level_compare` 下拉取代，
  用户此前明确移除过它的文本框。排除项会打印出来, 不是静默忽略。
- `verify-editor-ui.mjs`：把"条件下拉框含全部条件"的**陈旧硬编码清单**（只有 10 项）扩到 25 项用户面条件，
  并新增 6 条参数 UI 断言（含 `mod_sp_delta`）。**49 → 55/55**。

**验收**：`audit-editor-coverage` **0 项问题**；`sweep-all` 全绿（node --check 11/11 · eslint 0 error · verifier 32/32 ·
矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39）。
⚠ 编辑器 UI 改动按 B 协议**仍需用户截图验收**（本次只做到"参数控件会被渲染出来"的结构化断言 + 审计）。

---

## 3.12 #12 积木编辑器表达力对齐 + #13 硬币条门禁（2026-10-15 续轮）

### #12 · 新积木编辑器 (`js/skill-blocks.js`) 的**表达力审计盲区**（真缺口，已补）
- **发现**：`audit-editor-coverage.mjs` 此前**只审计旧渲染器 `editor_system.js`** —— 用户正在迁移过去的
  新积木编辑器**从未被审计过**。把审计扩到两个渲染器后立刻暴露缺口：
  - **条件缺 3 个**：`has_tag`（单位标签·包含匹配）、`sin_resource`（罪孽资源持有量）、`coin_ammo_used`（本硬币消耗过弹药）
  - **参数类型缺 5 个**：`select_flag` / `select_resource` / `select_trait` / `select_tremor_variant` / `select_status_multi`
    —— 这些是 `renderGeneric`（无模板动作的兜底）里的分支，**未覆盖时只渲染一行死文字，用户根本改不了参数**
- **已修**：`COND_TYPES` 补 3 项 + 各自参数 UI（标签下拉/七宗罪下拉/是·否判定）；`renderGeneric` 补 5 个 input type 分支；
  新增 `traitList()` 供 `trait` 与 `has_tag` 共用候选。
- **审计扩面**：`audit-editor-coverage.mjs` 新增 **②b（skill-blocks 条件覆盖）** 与 **⑤b（skill-blocks input type 覆盖）**，
  两类渲染器一起纳入门禁；并新增 `getTremorVariantOptions` 进 eslint globals。
- **验证器**：`verify-block-mode.mjs` 此前**没有加载 `skill-blocks.js`** —— 现在加载了，并新增 §⑦ 9 条断言
  （3 个条件选项 + 5 个参数控件真实渲染 + 回填已选值）。**17 → 26/26**。
- ⚠ **仍未做**：积木通道**尚未接入「自定义状态」与「自定义恐慌效果」编辑**（现只接技能 + 单位理智规则 `spRules`）——
  即 HANDOFF §3.7(c) 的剩余部分，属下一步。

### #13 · 硬币条（`js/coin-bar.js`）新增回归门禁
- 此前**只有实装、没有门禁**。新增 `verify-coin-bar.mjs`（**17/17**），两层覆盖：
  - **① 渲染层**：正/反面（`.tails` 走 CSS 派生深褐/暗红）、赤红（`.red`）、不可摧毁（`.indestructible` + ✦）、
    碎裂（`.shatter` CSS 裂纹）、**被摧毁的硬币直接消失**（8 枚记录 → 只渲染 7 枚）、无记录时清空、正/反下标。
  - **③ 接线层**：真实 `resolveOneSided` 结算后确实写入 `window.coinVisualLog`，`side` 与引擎实测朝向一致，
    减算硬币（`coinType==='minus'`）被标为 `red`，渲染层确实消费该记录 —— 防"接了根线但从不触发"。
- ⚠ 视觉外观仍按 B 协议**待用户截图确认**（断言只证明 DOM 结构与类名正确）。

### 本轮门禁
`node --check 11/11` · eslint `error=0` · verifier **33/33**（新增 verify-coin-bar）· 矩阵 `7/7` ·
`sweep-audit 0` · `sweep-actions 42/42` · `sweep-skills 39/39`（确定性 seed=1）· `audit-editor-coverage` **0 问题**。

### 取数通道更正（2026-10-15 实测）
- ✅ **`WebFetch` → `api.php` 可用**（本轮实测：search / parse 均通）。
- ❌ **`curl` + Chrome UA 已不通** —— 返回 Cloudflare 「请稍候…」JS 挑战页。HANDOFF §5 旧写「带上 UA 即可直连」
  **已失效**，请改用 `WebFetch`，或等浏览器控制工具接入。
- ❌ 本会话**没有**浏览器自动化能力（`workbuddy-browser-use` 未注册、无浏览器 MCP 工具、`agent-browser` CLI 未安装）
  ⇒ **无法截图**。用户已装 Edge 扩展，但还需在 **设置 → Agent → 浏览器控制** 开启后才会注入工具。

---

## 3.13 官方资源接入（2026-10-18 启动 · 长期分批任务）

**计划文件**：`C:\Users\86135\.workbuddy\plans\swift-aurora-einstein-6wFN3r9J.md`
**★ 本任务已注册为周期性自动化**：`limbussimPro 官方资源接入续跑`
（id `7c61671e-83ec-49cd-941a-87ed0ce8367f`，`FREQ=HOURLY;INTERVAL=2` 即**每 2 小时**，`ACTIVE`，cwd=`E:\limbussimPro`）。
自动化每轮按本 §3.13 的批次表取活、尽可能多推、每批必过门禁；全部标 ✅ 后会自动输出完成标记并建议用户暂停。
**不要重复创建第二条**（会并发改同一批文件）。若发现本表与自动化进度不一致，**以本表为准**并先对齐。
**数据源（只读）**：`F:\各个版本的limbussim\①主程序-免解压版（推荐）\_internal\assets`
**管线说明**：`OFFICIAL_IMPORT.md`（表族统计 / 陷阱 / 覆盖率 / id 锚点）

### 用户已定决策
全量数据 + 全量素材入库；**一次性导入 201 人格**；恐慌积木走**适配层**（句子像 Wiki）。

### 批次进度

| 批 | 内容 | 状态 |
|---|---|---|
| **P5** | #13 硬币条容器修正 + 生产者接线 | ✅ 完成（`2efddc5`，verify-coin-bar 17→**30**） |
| **P0** | 官方数据抽取 + manifest + 混乱阈值取证 | ✅ 完成（`5087c14`，verify-official-manifest **11/11**） |
| **P1** | 名称映射 + link + unresolved 台账 | ✅ 完成（`26b814a`，verify-official-names **22/22**） |
| **P2** | localStorage 分层 + 官方单位隔离 | ✅ 完成（`e95bf1c`，verify-official-storage **40/40**，verifier 35→36） |
| **P7** | #12 通道泛化 + 自定义状态积木 | ✅ 完成（`47506b7`，verify-status-blocks **34/34**，verifier 36→37） |
| **P8** | #12 恐慌适配层 + 积木 UI | ✅ 完成（`5333670`，verify-panic-blocks **41/41**，28 条内置×两档往返 56/56） |
| **P3a-d** | 201 人格分批生成（**实际 B1 49 / B2 47 / B3 52 / B4 48**，5 个 link 已跳过） | ✅ 完成（verify-official-units **37/37**，四批逐批过门禁） |
| **P6** | #13 翻转/碎裂动画 | ✅ 完成（verify-coin-bar 30→**40**） |
| **P4** | 官方素材入库（core 入库 / full 本机） | ✅ 完成（verify-official-assets **47/47**；core 19.9MB / full 192.8MB） |
| **P9a** | 长尾 · EGO catalog（只读目录） | ✅ 完成（verify-official-ego **24/24**，121 条 / 侵蚀 104） |
| **P9b** | 长尾 · script-map 扩容（1366 个脚本名） | ✅ 完成（`9b529be`，verify-official-scriptmap **34/34**，生成 **1507** 条效果） |
| **P9c-a** | 长尾 · 被动台账（202 条 passiveRefs 结构化） | ✅ 完成（`94946c5`，verify-official-passives **24/24**） |
| **P9c-b1** | 长尾 · 被动取证通道 + 李箱/浮士德 78 条 + 4 条效果 | ✅ 完成（verify-passive-effects **11/11**，verify-official-passives **31/31**，verifier 43→**44**） |
| **P9c-b2a** | 长尾 · 良秀(38)+希斯克利夫(43) 取证 + 9 条手写效果 | ✅ 完成（覆盖 78→**159/665**，verify-passive-effects **36/36**） |
| **P9c-b2b** | 长尾 · 默尔索(36) 取证 + 4 条手写效果 | ✅ 完成（覆盖 159→**195/665**，verify-passive-effects **49/49**，台账 17 条） |
| **P9c-b2c** | 长尾 · 罗佳(42)+奥提斯(38) 取证 + 9 条手写效果 | ✅ 完成（覆盖 195→**275/665**，台账 **26** 条，verify-passive-effects **69/69**） |
| **P9c-b2d** | 长尾 · 堂吉诃德(36) 取证 + 3 条手写效果 | ✅ 完成（覆盖 275→**311/665**，台账 **29** 条，verify-passive-effects **82/82**） |
| **P9c-b2e1** | 长尾 · 格里高尔(112)+以实玛利(108) 取证 + 9 条手写 | ✅ 完成（覆盖 311→**389/665**，台账 **38** 条，verify-passive-effects **112/112**） |
| **P9c-b2e2** | 长尾 · 鸿璐(106)+辛克莱(110) 取证 + 7 条手写（**12 罪人取证收口**） | ✅ 完成（覆盖 389→**456/665**，台账 **45** 条，verify-passive-effects **135/135**） |
| **P9d-a** | 长尾 · `needs-authoring` 44 条中的 **24 条**手写（approved +6 / partial +18） | ✅ 完成（台账 45→**69**，verify-passive-effects 135→**161**） |
| **P9d-b** | 长尾 · 余下 **20 条**：7 条手写 + 13 条转 `engine-gap:*` 精确原因码 → **`needs-authoring` 归零** | ✅ 完成（台账 **76** 条：approved 22 / partial 54，verify-passive-effects **182/182**） |
| **P9e-a** | 长尾续 · 技能名**多槽按官方 skillId 对齐**（`slotNumbers` / `skillIds`）+ 解析器支持 N 槽与共享`类型` + 队列标题 `LCE E.G.O` 修正 | ✅ 完成（2026-10-22 晚，基线内命名 35→**36**，verify-official-units 52→**54**） |
| **P9e-b1** | 长尾续 · 多槽页重抓 3/4（10114 已含 / 10211 5 槽 / 10213 6 槽 / 10216 7 槽「强化」段） | ✅ 完成（命名 36→**39**，verify-official-units **56/56**） |
| **P9e-b2** | 长尾续 · 10215 浮士德 蜘蛛巢环指子辈（**9 槽**） | ✅ 完成（2026-10-22 晚，命名 39→**40**，verify-official-units 仍 **56/56**） |
| **P9e-b3** | 长尾续 · 10111 李箱 LCE E.G.O::提灯（4 槽）/ 10116 次元撕裂者（5 槽 1,2,3,5,4） | ✅ 完成（命名 40→**42**，`skill-names.json` 48 人格 / 205 条） |
| **P9f** | 输入控件规范（用户复查："文本框只填数字/名字，其它必须下拉"） | ✅ 完成（`verify-input-norms` **15/15**，verifier 47→**48**；详见 §3.16 ⑫） |
| **P9e-b4** | 长尾续 · **HTML 提炼通道** + 位置对齐；堂吉诃德 8 / 良秀 9 / 默尔索 7 共 24 人格 | ✅ 完成（`4a0d454`，命名 42→**66**，`skill-names.json` 72 人格/307 条，verify-official-units **56/56**） |
| **P9e-b5** | 长尾续 · 默尔索 Cinq西部3科 + 鸿璐黑云会若众 | ✅ 完成（命名 66→**68**，315 条；详见 §3.16 ⑬） |
| **P9e-b6** | 长尾续 · 默尔索六协会南部6科 + 鸿璐 W公司/吊钩/Dieci | ✅ 完成（`4aea2a2`，命名 68→**72**，`skill-names.json` 78 人格 / 331 条） |
| **P9e-b9** | 长尾续 · **4 槽批量清盘**（HTML 提炼 62 页：鸿璐4/希斯克利夫6/以实玛利7/罗佳6/辛克莱7/奥提斯9/格里高尔15/默尔索等） | ✅ 完成（命名 78→**141**，`skill-names.json` **147 人格 / 607 条**，verify-official-units **56/56**；4 槽待办 76→**3**） |
| **P9e-b10** | 长尾续 · 多槽起始（10508 默尔索剑契组头领 5 槽：页内 1,2,3,强化4=1050805,4=1050804；10306 因 4 名 vs 5 槽不入库） | ✅ 完成（命名 141→**142**，`skill-names.json` **148 人格 / 612 条**） |
| **P9e-b11** | 长尾续 · **5 槽批 + 「Wiki 只记录 n−1 个」的 partial 命名**（5 槽待办 15 → **5**） | ✅ 完成（命名 142→**148** 全量 + **4** 部分命名；`skill-names.json` **158 人格 / 658 条**，`verify-official-units` 56→**57**） |
| **P9e-b12** | 长尾续 · **5 槽清盘**（10816 / 10910 / 11011 全量 5/5；10902 / 11015 partial 3/5）→ **5 槽待办归零** | ✅ 完成（第二十七轮）命名 152→**157/196**（151 全量 + 6 部分），`skill-names.json` **163 人格 / 679 条** |
| **P9e-b13** | 长尾续 · **6 槽批**（11213 全量 6/6；10412 / 10710 partial 5/6） | ✅ 完成（第二十七轮）命名 157→**160/196**（152 全量 + 8 部分），`skill-names.json` **166 人格 / 695 条** |
| **P9e-b14** | 长尾续 · **6 槽批二**（10414 全量 6/6；10416 partial 5/6） | ✅ 完成（第二十七轮）命名 160→**162/196（82.7%）**，`skill-names.json` **168 人格 / 706 条**，待取证 **33** |
| **P9e-b15** | 长尾续 · **6 槽清盘 5 个**（10711/10716/10915/10917 全量；11012 partial 4/6）→ **6 槽待办归零** | ✅ 完成（第二十八轮）命名 162→**167/196（85.2%）**，`skill-names.json` **173 人格 / 734 条**，可取证待办 **15**（7 槽 5 / 8 槽 6 / 11 槽 1 / 4 槽 3）+ 无页面 13 |
| **P9e-b16** | 长尾续 · **7 槽清盘 5 个**（10312/10613/10815 全量 7/7；10715 partial 5/7、11216 partial 6/7）→ **7 槽待办归零** | ✅ 完成（第二十八轮）命名 167→**172/196（87.8%）**，`skill-names.json` **178 人格 / 766 条**，可取证待办 **10**（8 槽 6 / 4 槽 3 / 11 槽 1） |
| **P9e-b17** | 长尾续 · **8 槽批一**（10314 堂吉诃德食指代行者 8/8、10415 良秀蜘蛛巢之刃 8/8，均含 2–3 个「强化」段） | ✅ 完成（第二十八轮）命名 172→**174/196（88.8%）**，`skill-names.json` **180 人格 / 782 条**，可取证待办 **8**（8 槽 4 / 4 槽 3 / 11 槽 1） |

**门禁现状（2026-10-23 第二十八轮 P9e-b17 后）**：`node --check 15/15` · eslint `0 error / 74 warning` ·
verifier **48/48** · 矩阵 `7/7`（未结束 0 / 异常 0，**#3 有 flaky，见第二十七轮续**）· `audit 0` ·
`actions 42/42` · `skills 39/39`；`verify-official-units` **57/57**。
技能名覆盖率：**174/196（88.8%）**= **162 全量 + 12 部分**，`skill-names.json` **180 人格 / 782 条**，
可取证待办 **8**（8 槽 4 / 4 槽 3 / 11 槽 1），另 **13** 项无页面（无中文名 / 序章剧情形态）。
**下一批入口 = P9e-b18**：8 槽剩 4 个 —— 10611 鸿璐句点事务所代表 / 10614 鸿璐蜘蛛巢环指父辈 /
10913 罗佳脑叶公司E.G.O::泪锋之剑 / 10916 罗佳蜘蛛巢拇指父辈（wikitext + `N技能-图标`，**单轮 2–3 页**）。

**门禁现状（2026-10-22 第二十六轮 P9e-b11 后）**：`node --check 15/15` · eslint `0 error / 74 warning` ·
verifier **48/48** · 矩阵 `7/7`（未结束 0 / 异常 0）· `audit 0` · `actions 42/42` · `skills 39/39`；
`verify-official-units` **57/57**（新增一条：部分命名人格数 = 混合状态人格数）。
技能名覆盖率：`skill-names.json` **158 人格 / 658 条**，基线内全量命名 **148** + **4** 部分命名（**152/196，77.6%**），
待取证 **43**（4 槽 3 / 5 槽 5 / 6 槽 10 / 7 槽 5 / 8 槽 6 / 11 槽 1 / 本地无槽 13）。

**门禁现状（2026-10-22 第二十五轮 P9e-b9/b10 后）**：`node --check 15/15` · eslint `0 error / 74 warning` ·
verifier **48/48** · 矩阵 `7/7`（未结束 0 / 异常 0）· `audit 0` · `actions 42/42` · `skills 39/39`；
`verify-official-units` **56/56**（`inBase = applied + skipped + mismatch` 恒等成立）。
技能名覆盖率：`skill-names.json` **148 人格 / 612 条**，基线内已命名 **142/196**（72.4%），
待取证 **53**（4 槽 3 / 5 槽 15 / 6 槽 10 / 7 槽 5 / 8 槽 6 / 11 槽 1 / 本地无槽 13）。

**门禁现状（P9d-b 后 · 全批完成）**：`node --check 14/14` · eslint `0 error` · verifier **44/44** · 矩阵 `7/7` · `audit 0` · `actions 42/42` · `skills 39/39`。
**门禁现状（P9e-a 后 · 2026-10-22 22:xx）**：verifier 已随会话外提交增至 **46/46**（+`verify-unit-editor-page`、+`verify-dynamic-value-modes`），
`verify-official-units` **54/54**。P9e 系列属「技能名取证」长尾（§3.16），不计入原 P5–P9 判定。
（单文件断言数：`verify-passive-effects` **182/182**，`verify-official-passives` 31/31。）

**后续确认轮（无改动）**：2026-10-21 第九 / 第十轮、**2026-10-22 第十一 / 第十二 / 第十三 / 第十四轮** —— 每轮只跑一次 `sweep-all` 确认全绿，
未改任何代码 / 数据文件。台账终态复核：`passive-effects.json` counts = `total 665 / approved 22 / partial 54 /
deferred 589 / withEffects 76`，**`needs-authoring` 恒为 0**。本表已无待做批次 ⇒ 已第 **7** 次输出完成标记并建议
**暂停本自动化**（每 2 小时空跑只剩确认价值）。
第十三轮补充：`sweep-all` = check 14/14 · eslint 0 error/74 warning · verifier 44/44 · 矩阵 7/7（未结束 0 / 异常 0）·
audit 0 · actions 42/42 · skills 39/39。唯一待用户裁决项未变：106 鸿璐面板 `mismatch:true`
（项目 74/2.5/0/4-7 vs 官方 82/2.82/2/3-7）。
第十四轮（2026-10-22）：同上全绿，台账逐条扫描 `needs-authoring` = 0。**并更正一条旧记录**：计划文件
`swift-aurora-einstein-6wFN3r9J.md` 实际**仍在磁盘**（15805 字节，2026-10-18 21:34），前两轮"已不在磁盘"是误判；
本表仍是唯一进度依据。

**第十五轮（2026-10-22 13:29）· 确认轮 + 协议冲突上报（本轮不新增确认轮噪音）**

- 门禁：`check 14/14` · eslint `0 error / 74 warning` · verifier `44/44` · 矩阵 `7/7`（未结束 0 / 异常 0）·
  `audit 0` · `actions 42/42` · `skills 39/39`；台账 `total 665 / approved 22 / partial 54 / deferred 589 /
  withEffects 76`，逐条扫描 `needs-authoring` = **0**。批次表无待做项。
- **新增外部接手文档 `BLOCKERS_HANDOFF.md`（本轮首次入库）**，其 §0/§4 判定本自动化已进入 L3 空转，
  并指出一处**必须由用户裁决的协议冲突**：
  - `ERROR_LEDGER.md` **R18**：`SUPERVISOR_NOTICES.md` §1 尚有 OPEN（**N14 ① / ④**，另有 §五 3 项）⇒ 不得声明完成；
  - 本表 §3.13：P5→P9d 全部 ✅ 且 `needs-authoring=0` ⇒ 已达成完成判定。
  - 二者互斥。监工正文停更于 2026-09-14，OPEN 只能由监工关闭 ⇒ 按 R18 该状态永远不会满足。
  - **裁决项（等用户答）**：① 以 §3.13 为准宣布收口；② 以 R18 为准，则下一步是用户逐项裁定 N14 ①/④ 与 §五 3 项；
    ③ 另起引擎扩展批（37 条 `engine-gap` + 158 条 `status-missing`），但那已不是"官方资源接入"范畴。
- 此后每轮**只跑一次 `sweep-all` 确认**，不再单独提交"确认轮"记录（除非门禁转红或用户下新指令）。

**第十六轮（2026-10-22 13:35）· 确认轮（未改代码/数据）**

- 门禁复跑：`check 14/14` · eslint `0 error / 74 warning` · verifier `44/44` · 矩阵 `7/7` · `audit 0` ·
  `actions 42/42` · `skills 39/39`；台账逐条扫描 `needs-authoring` = **0**（665 = 22 approved + 54 partial + 589 deferred）。
- 仍**无待做批次**。本轮只做一件事：把两个挂着的裁决项补上决定性证据，让用户一次答完即可。
- **裁决项 A（协议）**：`ERROR_LEDGER` R18 vs 本表完成判定，互斥，详见第十五轮。三选项未变。
- **裁决项 B（106 鸿璐面板）补证**：`js/units_honglu.js` 文件头注释原文写着
  「原文未给出 HP/速度/混乱阈值/抗性, 此处按同级人格常规值**假定**(可在编辑器中修改)」
  ⇒ 现有 `74 / 2.5 / "179, 90"` 是**占位估值，不是取证结论**；官方 10616 给的是 `82 / 2.82 / 2 / 3-7`、
  `breakSection [70,40,20] → 176/100/50`。改 = 把占位换成权威值，风险仅限于「预设强度变化」，
  会命中 `verify-official-units` / `verify-*honglu*` 相关断言（需同步），**但仍须用户点头**，本轮不动。
- 环境：本轮 `node .dsh-battle-test/sweep-all.mjs` 耗时 1m48s，退出码 0。

**第十七轮（2026-10-22 14:35）· 确认轮（未改代码/数据）**

- 批次表逐条核对：**全部 ✅，无待做行、无活「下一批入口」**；台账 `needs-authoring` = **0**。
- 门禁：`check 14/14` · eslint `0 error / 74 warning` · verifier `44/44` · 矩阵 `7/7`（未结束 0 / 异常 0）·
  `audit 0` · `actions 42/42` · `skills 39/39`；耗时 1m18s，退出码 0；进轮前工作区 clean（HEAD `f3dd263`）。
- 改动仅本段 + 当日 memory，一次 `chore(auto)` 提交。**第 10 次输出完成标记**。
- 请求：本自动化已连续 9 轮纯确认，**建议暂停调度**，待裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）答复后再恢复。

**第十八轮（2026-10-22 15:35）· 确认轮（未改代码/数据）**

- 批次表逐条核对：**全部 ✅，无待做行、无活「下一批入口」**；台账 `data/official/maps/passive-effects.json`
  逐条扫描 = `total 665 / approved 22 / partial 54 / deferred 589 / withEffects 76`，`needs-authoring` = **0**。
- 门禁：`check 14/14` · eslint `0 error / 74 warning` · verifier `44/44` · 矩阵 `7/7`（未结束 0 / 异常 0）·
  `audit 0` · `actions 42/42` · `skills 39/39`；退出码 0。
- **顺手修一处仓库卫生**：上一轮（第十七轮）提交 `64656ff` 漏带
  `.workbuddy/memory/automations/7c61671e-…/memory.md`，留下 8 行未提交（仅日志，无功能影响），本轮一并入库。
- 改动仅本段 + 当日 memory + 那份漏提交日志。**第 11 次输出完成标记**。
- 待裁决项 A（R18 协议冲突）/ B（106 鸿璐面板 74/2.5/0/4-7 → 82/2.82/2/3-7）仍挂起，未动。
- 结论不变：本自动化的边际价值已归零，**建议直接暂停调度**；恢复条件 = 用户答复 A 或 B，或下达新的引擎扩展批。

**第十九轮（2026-10-22 16:40）· 确认轮（未改代码/数据）**

- 批次表逐条核对：**全部 ✅（P5→P9d-b），无待做行、无活「下一批入口」**；
  台账 `data/official/maps/passive-effects.json` = `total 665 / approved 22 / partial 54 / deferred 589 / withEffects 76`，
  递归扫描 `status === 'needs-authoring'` = **0**。
- 门禁：`node --check 14/14` · eslint `error=0 / warning=74` · verifier `44/44` · 矩阵 `7/7`（未结束 0 / 异常 0）·
  `audit 0` · `actions 42/42` · `skills 39/39`（完全留痕 39 / 部分 0 / 异常 0）；耗时 1m12s，退出码 0，末行「✅ 全部通过」。
- 进轮前工作区 clean（HEAD `597a757`）；本轮临时 `sweep-out.log` 已删除，工作区仍 clean。
- 改动仅本段 + 当日 memory，一次 `chore(auto)` 提交。**第 12 次输出完成标记**。
- 待裁决项 A（R18 协议冲突）/ B（106 鸿璐面板 74/2.5/0/4-7 → 82/2.82/2/3-7）**仍挂起，未动**。
- 结论不变：连续 11 轮纯确认，本自动化边际价值为 0，**强烈建议暂停调度**。

**第二十轮（2026-10-22 17:42）· 确认轮（未改代码/数据）**

- 批次表逐条核对：**P5→P9d-b 全部 ✅，无待做行、无活「下一批入口」**；
  台账 `data/official/maps/passive-effects.json` = `total 665 / approved 22 / partial 54 / deferred 589 / withEffects 76`，
  逐条 `status === 'needs-authoring'` 计数 = **0**。
- 门禁：`node --check 14/14` · eslint `error=0 / warning=74` · verifier **45/45** · 矩阵 `7/7`（未结束 0 / 异常 0）·
  `audit 0` · `actions 42/42` · `skills 39/39`；耗时 1m12s，退出码 0，末行「✅ 全部通过」。
- **口径更新（本轮唯一实质信息）**：verifier 由 44 → **45**，增量是会话外提交
  `721425c`「人物编辑独立成页 + 序章剧情人格默认隐藏」新增的 `verify-unit-editor-page.mjs`（10/10），
  非本自动化产物；`node --check` 仍 14/14（新增验证器不在 `--check` 名单）。§3.13 的「门禁现状 44/44」
  以本行为准读作 **45/45**。
- 进轮前工作区 clean（HEAD `42985b5`）；本轮临时 `sweep-out.log` 只落 `%TEMP%`，未进仓库。
- 改动仅本段 + 当日 memory，一次 `chore(auto)` 提交。**第 13 次输出完成标记**。

**第二十一轮（2026-10-22 18:45）· 确认轮（未改代码/数据）**

- 批次表逐条核对：**P5→P9d-b 全部 ✅，无待做行、无活「下一批入口」**；台账 `needs-authoring` = **0**。
- 门禁：`node --check 14/14` · eslint `error=0 / warning=74` · verifier **45/45** · 矩阵 `7/7`（未结束 0 / 异常 0）·
  `audit 0` · `actions 42/42` · `skills 39/39`；退出码 0，末行「✅ 全部通过」。
- 进轮前工作区 clean（HEAD `5693c1a`）；改动仅本段 + 当日 memory。
- **第 14 次输出完成标记**。连续 **13 轮**纯确认、零代码改动 ⇒ 本自动化边际价值为 0，**强烈建议暂停调度**。
- 待裁决项仍挂起未动：**A**（`ERROR_LEDGER` R18 vs 本表完成判定，详见第十五轮）/ **B**（106 鸿璐面板
  `74/2.5/0/4-7` 是否换官方 `82/2.82/2/3-7`）。恢复调度的条件 = 用户答复 A 或 B，或下达新的引擎扩展批。

**第二十二轮（2026-10-22 19:48）· 恢复实质推进（P9e-a · 技能名多槽对齐）**

- 进轮发现会话外新增 3 个提交（`b9c33c3` 技能名取证通道 / `474a41c` 第二批 / `75e814f` 数值参数控件化），
  原 P5→P9d 仍全部 ✅，但 §3.16 ⑧ 末尾明确留着「下一轮先做这件事：多技能槽 slotOrder」。
  本轮不再做第 15 次纯确认，直接把这条做完。
- 门禁（改前基线）：check 14/14 · eslint 0/74 · verifier **46/46** · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39。
- **P9e-a 成果**：多槽不靠手写 `slotOrder`，而是**按槽号对齐**（`officialSkillId % 100`）；
  ingest 支持 N 槽 + 守备块共享 `类型` 回填 + `names.auto` 反查标题（补录通道）；
  队列标题修正 `LCEE.G.O`→`LCE E.G.O`。10114 五槽全命名，基线内命名 35→**36**，
  `verify-official-units` **52→54**。详见 §3.16 ⑩。
- 门禁（改后）：check 14/14 · eslint 0/74 · verifier **46/46** · 矩阵 7/7（未结束 0 / 异常 0）· audit 0 ·
  actions 42/42 · skills 39/39；`sweep-all` 1m15s，退出码 0。
- 顺带仓库卫生：`.dsh-battle-test/tmp/` 进 `.gitignore`；抓取证据落 `wiki-cache/skill-names/*.psv`。
- **P9e-b1 同轮续推**：删 4 条残缺多槽记录 → 逐页重抓 10211 / 10213 / 10216（3/4），
  基线内命名 36→**39**，`verify-official-units` 54→**56**；发现 `*-图标` 才是 join 主键（详见 §3.16 ⑩）。
  10215（9 槽）页过大，留下一轮 —— 不硬塞。
- **下一批入口 = P9e-b2**（仅 10215 + 143 条 pending），步骤见 §3.16 ⑩。
- 裁决项 A（R18 协议冲突）/ B（106 鸿璐面板）仍挂起。

**第二十三轮（2026-10-22 21:0x）· 用户中途复查：输入控件规范（P9f）**

- 用户原话：「我之前要求过文本框里只能填数字（触发是名字），其它必须下拉。你做到了没有」⇒ 暂停批次推进，先核查。
- 全量扫描 **83 个 `<input>`**：效果参数（14 种 `input.type`）/ 积木 / 条件 / 状态编辑**早已合规**，
  真漏 **2 处**，都在单位面板，本轮已修（`js/editor_system.js`）：
  - 混乱阈值 `"60, 30"` 逗号自由文本 → 最多 **4 个 number 框** + `window.setStaggerAt(idx,v)`
    （写回仍走 `updateUnitKV('staggerThresholds')` 的解析+降序，旧存档格式零变化）；
  - 标签 `"鸿璐, H公司"` 逗号自由文本 → **多选 `<select multiple>`** + `list=datalist` 新增入口
    （`window.addUnitTrait`），`window.updateUnitTraits(逗号串)` 契约**原样保留**（`verify-trait.mjs` 直接调）。
- 保留 4 类例外：头像 URL / 名称·内部ID / 数值公式框（**全局仅 1 处**）/ 描述文案。
- 新增 `verify-input-norms.mjs` **15/15**（白名单 14 条带用途注释；公式框断言"全局只能 1 处"；
  注册表 14 种 `input.type` 必须在两个渲染器都有分支，防"参数静默变死文字"）。
- 门禁：`check 15/15` · eslint `0/74` · verifier **48/48** · 矩阵 `7/7` · `audit 0` · `actions 42/42` · `skills 39/39`。
- **同轮续推 2 批（技能名长尾，不加新验证器）**：
  - **P9e-b2**：10215 浮士德 蜘蛛巢环指子辈 **9 槽** 全命名（页内顺序 1,强化1,2,强化2,3,5,4,7,6；
    图标 1021501..1021509 全覆盖）。新踩一处 Wiki 笔误 **`7技能类型=守备` 缺连字符** → 按标准字段名录入、值逐字取原文。
  - **P9e-b3**：10111 李箱 LCE E.G.O::提灯（4 槽，名字是 Wiki 长句）+ 10116 次元撕裂者（5 槽 1,2,3,5,4）。
  - 命名 **39 → 40 → 42** 人格；`skill-names.json` **48 人格 / 205 条**；`pending` 实际剩 **140**。
- 下一批入口 = **P9e-b4**：`10115 李箱蜘蛛巢食指父辈`（超长页，单独一抓）→ `10305 堂吉诃德Cinq协会南部5科科长`。
- 裁决项 A/B 仍挂起。

**第二十五轮（2026-10-22 23:2x）· 实质推进 P9e-b9（4 槽批量清盘 · +69 人格）**

- 开场基线：`sweep-all` 全绿（check 15/15 · verifier 48/48 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39）。
- **本批只做「4 槽页」**：`probe-skill-slots --slots=4` 排班 72 个待办，其中 62 个走 HTML 提炼（单页 ≈30 token），
  5 个末位漏读页用「只问第 4 个技能块 + 只问前 3 个技能块」两次定向补读。
- **成果**：基线内已命名 72 → **141/196（71.9%）**；`skill-names.json` 78 → **147 人格 / 607 条**；
  4 槽待办 76 → **3**（10505 / 10514 读取不稳定、10903 Wiki 名称是占位「技能1/2/3」）。
- **修掉一处工具漏洞（真 bug，不是数据）**：`build-units::applySkillNames` 的 counter 分支原先只接受
  Wiki 类型「攻击」或攻击属性，导致 **Wiki 类型栏直接写「反击」的技能被整条丢弃**
  （10615/11014/11111 实测命中）。已放行 `t === '反击'`。修复后同一批数据命名数 108 → 116。
- 新增调试开关 `--verbose-mismatch`（默认仍只打印前 3 条，不改门禁输出格式）。
- **页序陷阱（新增，写进 §3.16 ⑭）**：HTML 通道读到的「第 3/第 4 个技能」有 3 类不可靠 ——
  ①守备块插在中间（11008 Cinq科长：页面 3=防守闪避、4=反攻，本地槽序 3=攻击、4=闪避）；
  ②同一页三次读取给出三种顺序（11111 拉·曼却领理发师）；③同一页两次读取第 3 名不同（10705 狐雨）。
  处置：前两类改字段名格式 + wikitext 证据（11008 已按 wikitext 精确入库），
  11111 第 4 技能类型栏只有「+0」→ 按 Wiki 未标注记 `-`（跳过校验）入库；
  10705 以两次一致的第 3/4（警告→开！）为准。
- 门禁（改后）：check 15/15 · eslint 0 error/74 warning · verifier 48/48 · 矩阵 7/7（未结束 0 / 异常 0）·
  audit 0 · actions 42/42 · skills 39/39；`sweep-all` 1m21s，退出码 0。
- **下一批入口 = P9e-b11（多槽剩余 37 个：5 槽 15 / 6 槽 10 / 7 槽 5 / 8 槽 6 / 11 槽 1）**：
  必须走 `wikitext + N技能-图标`（页内顺序 ≠ 1..n）。注意 wikitext **原样透传**单页 4–6KB，
  单轮只排 **4–6 页**（`probe-skill-slots --slots=5 --limit=4`），每页取 `N技能-名称/类型/图标` 三字段即可。
- **同轮续推 P9e-b10（多槽首例）**：10508 默尔索剑契组头领 5 槽全命名。该页是本类页的教科书样本 ——
  页内顺序 `1,2,3,强化4技能攻击(=骨断, 图标 1050805),4技能(=弑主, 图标 1050804)`，
  **只靠位置必错**，必须写 `N技能-图标` 让 build 按 skillId 对齐；`强化N技能` 前缀的 N 不可信。
  10306 堂吉诃德中指幼妹：Wiki 只列 4 个技能，本地 5 槽 → 数量不符，未入库（不猜第 5 槽）。
- wikitext 通道成本实测：**单页 4–6KB 全量透传，prompt 怎么写都拦不住** → 每轮预算按 4–6 页算，
  不要在同一轮排满 15 个 5 槽页。
- 裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）**仍挂起，本轮未动**。

**第二十六轮（2026-10-22 晚 → 10-23 00:5x）· 实质推进 P9e-b11（5 槽批 + partial 命名通道）**

- 开场基线：`sweep-all` 全绿（check 15/15 · verifier 48/48 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39）；
  工作区 clean（HEAD `8cfeef6`）。
- **本批最大的产出不是数据，而是「Wiki 只记录 n−1 个技能」这个长期堵点的解法**：
  5 槽页里有 4 个页面（10306 / 10712 / 10812 / 10814）Wiki 只写到第 4 个技能，官方表却有第 5 槽。
  旧规则「names 长度必须 === 本地槽数」把这类页永久挡在外面（它们连"已取证"计数都不算）。
  新增 **partial 命名**（`build-units::applySkillNames`）：
  - 仅两种入口 —— ① `skillIds`（`N技能-图标`）齐全时按 id 逐个认领；
    ② 「页面只记录 1..n 前缀、无数字图标」时按**槽号**认领（`officialSkillId % 100`）；
  - **缺原文的槽保持「技能 #id」占位**，不补、不猜、不按位置错填；
  - 前缀 partial 会**强制关掉位置对齐**（本地可能是 1,2,3,5,4，页面是 1..4，位置法必错位）；
  - 计数新增 `META.skillNames.partial`，恒等式升级为 **`inBase = applied + partial + skipped + mismatch`**。
- 新验证器断言（`verify-official-units` 56→**57**）：**部分命名人格数 = 混合状态人格数**
  （既有 `nameSource==='wiki'` 又有「技能 #id」占位），用独立重算防止把"整体失败"记成 partial。
- **同时修掉验证器的口径分叉（真 bug）**：`nameFor()` 原先只有「skillIds → 槽号」两条，
  没有「位置」这条 —— 走 HTML 通道的记录（无 skillIds / 无 slotNumbers）会被验证器按槽号比，
  于是 **build 写对了、验证器反而报 phantom**（11009 / 11215 实测）。已把三条优先级补齐成与 build 完全一致。
- **本批入库 8 个人格**（5 槽待办 15 → **5**）：

| id | 人格 | 通道 | 结果 |
|---|---|---|---|
| 10513 | 默尔索 拉·曼却领王子 | wikitext+图标 | ✅ 5/5（页内 1,2,3,5,4；5=开幕 是 3 技能条件替换） |
| 10714 | 希斯克利夫 黑兽-酉魁首 | wikitext+图标 | ✅ 5/5（4=有猎物么 反击） |
| 10813 | 以实玛利 定事务所代表 | wikitext+图标 | ✅ 5/5（4=花札洗切 反击） |
| 10911 | 罗佳 拉·曼却领公主 | HTML + 按 N 号重排 | ✅ 5/5（4=反击 阳伞 / 5=奥义落幕，类型互证后落 slotNumbers） |
| 11215 | 格里高尔 LCE E.G.O::AEDD | HTML（末位守备） | ✅ 5/5（位置对齐，类型序列 斩斩斩斩守 一致） |
| 11009 | 辛克莱 黎明事务所收尾人 | HTML（末位守备） | ✅ 5/5（唯一守备槽 → 可判别） |
| 10712 | 希斯克利夫 黑云会若众 | wikitext+图标 | ⚠️ partial 4/5（第 5 槽 1071205 Wiki 无原文） |
| 10812 | 以实玛利 家主候选人 | wikitext+图标 | ⚠️ partial 4/5（4=秀回 守备/闪避；第 5 槽无原文） |
| 10814 | 以实玛利 蜘蛛巢中指子辈 | wikitext+图标 | ⚠️ partial 4/5（4=给我等着 反击） |
| 10306 | 堂吉诃德 中指幼妹 | wikitext（图标是模板名） | ⚠️ partial 4/5（1..n 前缀按槽号认领） |

- **本轮新踩到、必须记住的两个坑**：
  1. **两个守备/两个反击槽时，HTML 位置法会静默互换**，而且类型校验抓不到（守备↔闪避都吃「守备」、
     反击↔反击都吃攻击属性）。实例：11015 辛克莱蜘蛛巢小指子辈（本地 04守/05闪，页面 4=守 5=回）
     → **弃用、不猜**，留待 wikitext；10902 罗佳黑云会若众（04反/05反）同理。
  2. **10816 以实玛利高级定制::红派精品店**：HTML 首读给出 3=反击 / 4=突刺，与本地 03刺/04反 冲突
     → 页面顺序不可信，**弃用**，下一轮改 wikitext。
- **10902 的另一类风险**：页面 `4技能-名称` 原文写的就是「反击」两个字（占位名），
  与 10903 的「技能1/技能2」同类 → **按占位处理，不入库**。
- `probe-skill-slots` 现状：待取证 **43**（4 槽 3 / 5 槽 5 / 6 槽 10 / 7 槽 5 / 8 槽 6 / 11 槽 1 / 本地无槽 13），
  已完成 158，Wiki 页不存在 13。
- 门禁（改后）：check 15/15 · eslint `0 error / 74 warning` · verifier **48/48** · 矩阵 7/7（未结束 0 / 异常 0）·
  audit 0 · actions 42/42 · skills 39/39；`verify-official-units` **57/57**。
- **下一批入口 = 5 槽收尾（剩 5 个：10816 / 10902 / 10910 / 11011 / 11015）**：
  这 5 个**全部必须走 wikitext + `N技能-图标`**（两个守备/两个反击槽 + 页面顺序已实测不可信），
  单轮 3–4 页；然后转 **6 槽（10 个）**，同样 wikitext，每轮 2–3 页。
- 裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）**仍挂起，本轮未动**。

**第二十七轮（2026-10-23）· 实质推进 P9e-b12（5 槽清盘 · 5 → 0）**

- 开场基线：`sweep-all` 全绿（check 15/15 · verifier 48/48 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39）；工作区 clean。
- 上一轮留的 5 个 5 槽页**全部走 wikitext + `N技能-图标`**，本批清盘：

| id | 人格 | 通道 | 结果 |
|---|---|---|---|
| 10816 | 以实玛利高级定制::红派精品店 | wikitext 图标 | ✅ 5/5（7技能无类型字段 → 记 `-` 跳过校验） |
| 10910 | 罗佳Девять协会北部3科 | wikitext 图标 | ✅ 5/5（`6技能-图标=1091005` → 第 5 槽） |
| 11011 | 辛克莱Девять协会北部3科 | wikitext 图标 | ✅ 5/5（同上，6技能→第 5 槽） |
| 10902 | 罗佳黑云会若众 | wikitext 前缀 | ⚠️ partial 3/5（4技能名原文「反击」= 占位） |
| 11015 | 辛克莱蜘蛛巢小指子辈 | wikitext 前缀 | ⚠️ partial 3/5（4技能「守」/ 7技能「回」= 类型缩写占位） |

- **新坑（写进 §3.16 后续录入必看）**：
  1. **Wiki 页标题可能是双冒号**：「以实玛利高级定制`::`红派精品店」（API 编码 `%3A%3A`）。
     `ingest` 的标题归一化只把全角 `：` 换成半角 `:`，**单冒号会「标题对不上队列」而整页静默跳过**
     （本轮实测：写完 psv 后 `新增 0`、只在「标题对不上队列」里出现一次）。**照抄 `probe-skill-slots` 输出的标题**。
  2. **守备/闪避块的 `N技能-名称` 常被写成类型缩写**：「守」「回」「反击」。
     与 10903 的「技能1/技能2」同属**占位名** ⇒ 只认领其余真名槽走 partial，不把缩写当技能名（不猜）。
  3. 6 槽页的「6技能」在 Wiki 上是**条件替换技能**，图标 id 直接等于本地第 5 槽（1091005 / 1101105），
     按图标 join 命中，**不需要 slotNumbers**。
- **覆盖率**：基线内命名 152 → **157/196（80.1%）** = **151 全量 + 6 部分**；
  `skill-names.json` **163 人格 / 679 条**；`probe-skill-slots` 待取证 43 → **38**
  （6 槽 10 / 7 槽 5 / 8 槽 6 / 11 槽 1 / 4 槽 3 / 本地无槽 13）。
- **下一批入口 = P9e-b13（6 槽批）**：10412 良秀N公司E.G.O::轻蔑，敬畏 / 10414 良秀脑叶公司E.G.O::余香·孤独 /
  10416 良秀高级定制::黑派制鞋馆 / 10710 希斯克利夫狂猎 / 10711 句点事务所收尾人 / 10716 蜘蛛巢拇指子辈 /
  10915 罗佳环指野兽派讲解员 / 10917 罗佳高级定制::改衣室 / 11012 辛克莱中指幼弟 / 11213 格里高尔夜锥组队长。
  **每页 4–6KB 全量透传，单轮 3–4 页**；先 `probe-skill-slots --slots=6 --limit=6` 核对本地类型序列。
- 裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）**仍挂起，本轮未动**。

**第二十七轮续 · P9e-b13（6 槽批第一批 · 10 → 7）**

- 6 槽页全部 wikitext + `N技能-图标`，本轮 3 页：

| id | 人格 | 结果 |
|---|---|---|
| 11213 | 格里高尔夜锥组队长 | ✅ 6/6（`强化1技能-图标=1121305` 正好是本地第 5 槽；4=险境 守备） |
| 10412 | 良秀N公司E.G.O::轻蔑，敬畏 | ⚠️ partial 5/6（Wiki 无第 6 槽原文） |
| 10710 | 希斯克利夫狂猎 | ⚠️ partial 5/6（同上） |

- **★ 新坑（最危险的一类）**：10412 的页里有 `强化3技能2-图标=1011303` —— **这是别人的技能 id**
  （本地第 6 槽是 1041206，且名字「开火/ 无论何时」明显属于另一个技能）。
  若把该段一起写进 psv，`skillIds` 会有一项对不上任何本地槽 → **整条 mismatch 整页丢弃**。
  处置口径：**遇到图标 id 不属于本人格前缀（≠ `officialId*100+n`）的段，整段剔除**，其余段落照常走 partial。
- 覆盖率：命名 157 → **160/196（152 全量 + 8 部分）**；`skill-names.json` **166 人格 / 695 条**；待取证 38 → **35**。
- 门禁：check 15/15 · eslint 0/74 · verifier 48/48 · 矩阵 7/7（未结束 0 / 异常 0）· audit 0 · actions 42/42 · skills 39/39。

**第二十七轮续 · P9e-b14（6 槽批第二批）+ ⚠️ 矩阵 #3 首次定性为 flaky**

- 入库 2 个人格：
  - 10414 良秀脑叶公司E.G.O::余香·孤独 ✅ **6/6**（`强化1技能-图标=1041405` → 本地第 5 槽；4=艺·观·时 守备/闪避）
  - 10416 良秀高级定制::黑派制鞋馆 ⚠️ partial 5/6（Wiki 无第 6 槽 1041606；4=混账顾客… 是 counter，Wiki 类型写打击）
- 命名 160 → **162/196（153 全量 + 9 部分，82.7%）**；`skill-names.json` **168 人格 / 706 条**；待取证 **33**（6 槽 5 个）。
- **⚠️ 门禁口径新事实（重要，影响后续每轮判定）**：本轮连跑 3 次 `sweep-all` = **红 / 红 / 绿**，
  两次红都是 `battle-run 0..6 #3(未结束=1)`。定位结论：
  1. `battle-run.mjs` 的随机来自引擎的 `Math.random()`，**没有确定性种子**；
  2. 预设 **#3 =「罗佳 泪锋之剑 EGO」**（8 技能、加护/绝望双形态），镜像战常打到 **29–40 回合**，
     顶到 `maxTurns=40` 上限即记「未结束=1」；
  3. 同期单跑 `node .dsh-battle-test/battle-run.mjs 3 3` **4 次全 0 未结束**（turns 29/34/35/39/40），
     说明是**概率性边界**，与 P9e-b12..b14 的数据改动无关（#3 是预设，官方单位不进预设）。
  ⇒ 以后遇到「矩阵红但只有 #3」**先按 flaky 处理**：直接重跑 1–2 次；连续 3 次仍红才当回归排查。
- **新增裁决项 C（需用户授权，本轮未动）**：是否给镜像战加确定性种子 / 或把 #3 的 `maxTurns` 从 40 放宽
  （改测试口径属越权，必须用户点头）。
- 门禁（第 3 次）：check 15/15 · eslint 0/74 · verifier 48/48 · 矩阵 7/7（未结束 0 / 异常 0）· audit 0 ·
  actions 42/42 · skills 39/39；`verify-official-units` 57/57。

**第二十八轮续 · P9e-b15（6 槽清盘 · 5 → 0）**

- 5 个 6 槽页全部 wikitext + `N技能-图标`，本批清盘：

| id | 人格 | 结果 | 备注 |
|---|---|---|---|
| 10711 | 希斯克利夫句点事务所收尾人 | ✅ 6/6 | 页内 1,2,3,4,5,**7**（7技能=掩护→第 6 槽 1071106）；4=战斗呼吸 走共享 `类型=守备`（本地 evade） |
| 10716 | 希斯克利夫蜘蛛巢拇指子辈 | ✅ 6/6 | 页内 1,2,3,**5**,4,**7**：5技能=解鹿 图标 1071606（第 6 槽）、7技能=我将守护。图标 1071605（第 5 槽） |
| 10915 | 罗佳环指野兽派讲解员 | ✅ 6/6 | 页内 1,2,3,5,4,6；4=处理素材 / 6=批评 都是可拼点反击，Wiki 类型栏写打击（counter 分支放行） |
| 10917 | 罗佳高级定制::改衣室 | ✅ 6/6 | 双冒号页名；两个「强化」段 1091705 / 1091706 = 本地第 5/6 槽 |
| 11012 | 辛克莱中指幼弟 | ⚠️ partial 4/6 | Wiki 只记录 1~4，本地另有 1101205/1101206 两个反击槽无原文 |

- **★ 新坑（`类型=` 共享字段会被回填到「第一个缺类型的段」）**：10716 的模板里 `|类型=攻击` 属于 4 技能（反击块），
  但 4 技能已单列 `4技能-类型=斩击`，于是"缺类型"落在 7 技能上 → 若不处理，「我将守护。」会被错标成**攻击**，
  而它实际是守备技能。处置口径：**Wiki 未标注类型的段，显式写 `N技能-类型=-`**（`-` 在 build 里是"跳过校验"的既有哨兵），
  不要让共享字段替它作证。10711 的 7 技能同理。
- **工具修复**：`probe-skill-slots.mjs` 遇到队列里 `{id, reason}` 形态的项（无 `page`）会 `page.replace` 抛 TypeError
  直接崩掉整个排班器。现改为**单列「无页面/不可取证 N」并跳过**。口径随之变清楚：
  「待取证 28」实际是 **可取证 15 + 无页面 13**（无中文名 1 + 序章剧情形态 12）。
- **覆盖率**：命名 162 → **167/196（85.2%）** = **157 全量 + 10 部分**；
  `skill-names.json` **173 人格 / 734 条**；可取证待办 33 → **15**（7 槽 5 / 8 槽 6 / 11 槽 1 / 4 槽 3）。
- **下一批入口 = P9e-b16（7 槽 5 个，全部 wikitext）**：10312 堂吉诃德脑叶公司E.G.O::以爱与憎之名（1..7，4=守）/
  10613 鸿璐鸿园的君主（4=反、7=守）/ 10715 希斯克利夫中指幼兄（4=反、6=反）/ 10815 以实玛利LCD现场推理小队（4=守、7=守）/
  11216 格里高尔黎明事务所代表（4=反、6=反、7=反）。**每页 4–6KB 全量透传，单轮 3–5 页**。
- 裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）/ C（矩阵 #3 flaky 是否加种子）**仍挂起，本轮未动**。

**第二十八轮续 · P9e-b16（7 槽清盘 · 5 → 0）**

- 5 个 7 槽页全部 wikitext + `N技能-图标`，本批清盘：

| id | 人格 | 结果 | 备注 |
|---|---|---|---|
| 10312 | 堂吉诃德脑叶公司E.G.O::以爱与憎之名 | ✅ 7/7 | 页内 1,强化1,2,强化2,3,5,4；强化1=1031205 / 强化2=1031206 → 第 5/6 槽；4=高速咏唱 走共享 `类型=守备` |
| 10613 | 鸿璐鸿园的君主 | ✅ 7/7 | 强化3技能2-图标=1061306 → 第 6 槽；7技能=护卫 的类型写在 `类型2=守备`（非标准字段名）→ 记 `-` |
| 10715 | 希斯克利夫中指幼兄 | ⚠️ partial 5/7 | Wiki 只有 1,2,3,5,4；第 6/7 槽 1071506 / 1071507 无原文 |
| 10815 | 以实玛利LCD现场推理小队 | ✅ 7/7 | 强化2技能-图标=1081505 → 第 5 槽；4=照亮前路 走共享 `类型=守备` |
| 11216 | 格里高尔黎明事务所代表 | ⚠️ partial 6/7 | Wiki 只有 1,2,3,5,4,6；第 7 槽 1121607 反击无原文 |

- **新坑**：模板里守备块的类型字段有**三种写法** —— ① `N技能-类型=守备`；② 共享 `|类型=守备`；
  ③ **`|类型2=守备`**（10613 的 7 技能「护卫」就这么写，字段名带 2）。`ingest` 只认 `kv['类型']`，
  所以 ① ② 能吃到、③ 会落空。**处置口径：明确写 `N技能-类型=-` 走"跳过校验"哨兵**，
  既不让 4 技能块的 `|类型=攻击` 被误回填，也不擅自把 `类型2` 搬成 `类型`（那是改写原文）。
- **覆盖率**：命名 167 → **172/196（87.8%）** = **160 全量 + 12 部分**；
  `skill-names.json` **178 人格 / 766 条**；可取证待办 15 → **10**（8 槽 6 / 4 槽 3 / 11 槽 1）。
- **下一批入口 = P9e-b17（8 槽 6 个，全部 wikitext）**：10314 / 10415 / 10611 / 10614 / 10913 / 10916。
  8 槽页普遍带 1~2 个「强化」段（图标 id 指向第 5/6 槽），**每页 4–6KB 全量透传，单轮 3 页**。
- 裁决项 A / B / C **仍挂起，本轮未动**。

**第二十八轮续 · P9e-b17（8 槽批一 · 6 → 4）**

- 入库 2 个人格（都全量 8/8）：
  - **10314 堂吉诃德食指代行者-绽放E.G.O::代行**：页内 1,强化1,2,强化2,3,5,4,6；强化1=1031405 / 强化2=1031406 → 第 5/6 槽；
    6技能「强制解放」是可拼点反击 → 本地第 8 槽（counter 分支放行 Wiki 的斩击写法）。
  - **10415 良秀蜘蛛巢之刃**：页内 1,强化1,2,强化2,3,5,强化3技能2,4；强化1/2/3技能2 = 1041505/1041506/1041508 → 第 5/6/8 槽；
    4=残像步 走共享 `|类型=守备`（本地 slot4=evade）。
- **★ 新坑（会让人白抓一次）：Wiki 有重定向页。** `queue` 里 10314 的页名写作单冒号
  `堂吉诃德食指代行者-绽放E.G.O:代行`，而实际页是**双冒号** `…E.G.O::代行`；按 queue 名去抓只会拿到
  `#重定向 [[…]]` 一行。⇒ **抓取用实际页名，写进 raw 的第一段标题必须用 queue 的写法**（ingest 按 queue 匹配标题，
  双冒号反而会被判「标题对不上队列」）。两个名字并存不是矛盾，是"抓取键"与"入库键"不同。
- **覆盖率**：命名 172 → **174/196（88.8%）** = **162 全量 + 12 部分**；
  `skill-names.json` **180 人格 / 782 条**；可取证待办 10 → **8**（8 槽 4 / 4 槽 3 / 11 槽 1）。
- **下一批入口 = P9e-b18（8 槽剩 4 个）**：10611 鸿璐句点事务所代表（4=闪）/ 10614 鸿璐蜘蛛巢环指父辈（4=闪、7=反）/
  10913 罗佳脑叶公司E.G.O::泪锋之剑（4=守、8=反）/ 10916 罗佳蜘蛛巢拇指父辈（4=反、8=闪）。
- 裁决项 A / B / C **仍挂起，本轮未动**。


### P2 已完成（2026-10-18）：存储分层 + 官方单位隔离

**键位**（`window.OFFICIAL_STORAGE_KEYS`）
```
lc_sim_units_v40               主库 = 只存**非官方**单位（7 预设 + 用户自建）
lc_sim_official_overrides_v1   覆盖层 = 只存**与基线不同的**官方单位
lc_sim_official_hidden_v1      墓碑 = 被用户删掉的官方 officialId
lc_sim_official_migrated_v1    迁移时间戳（仅记录，不参与判定）
```

- `saveData()` 已拆分并返回布尔；写盘统一走 `safeSetItem()` —— `QuotaExceededError` 被捕获后
  **console.error + `__storageQuotaError` + `lc-storage-error` 自定义事件**，不再静默丢档。
- `migrateOfficialStorage()`：`loadData()` 开头调用，把旧存档主键里混入的官方单位剥离到覆盖层，
  **无官方单位时直接 return 0 不写盘**（幂等已断言）。
- `mergeOfficialUnits()`：基线 → 覆盖层 → 剔除墓碑；**已被预设占用的 officialId 不再导入**
  （靠 `PRESET_OFFICIAL_LINKS` 给 5 个预设打锚点，注意鸿璐预设实际叫「鸿**路** 东部5协会3科 科长」）。
- `snapshotOfficialBaseline()`：**关键细节** —— `calculateStats()` 会给单位写 `maxHp` 等派生字段，
  若直接拿原始基线 JSON 比对，**每个官方单位都会"看起来被改过"**、201 个全进覆盖层。
  改为对基线副本跑同样的 `calculateStats` 后拍指纹，`splitUnitsForStorage()` 优先用指纹比对。
- 隔离：`applyExtraUnitWikiFixes()` 的 `list` 改为 `filter(u => u._src !== 'official')`；
  `seedSpBaseRules()` 对官方直接 `return false`（官方 SP 规则将由 `mentalConditionInfo` 生成）。
  ⚠ 5 个预设虽带 `officialId`，但 `_src` 不是 official ⇒ 现有 Wiki 校正**不受影响**（已断言）。
- `deleteUnit()`（editor_system）对官方单位写墓碑；`resetUnitStorage()` 清**四个键**，
  index.html「默认」按钮与 data_manager 的「恢复默认」都已改用它。
- 门禁：`verify-official-storage` **40/40**；`sweep-all` 全绿（verifier 35→**36**）。

### 下一批入口（P7）

1. `js/skill-blocks.js`：`_target` + `_spUnit` 二元结构 → 通用 `_channel {kind:'skill'|'sp'|'status'|'panic'}`，
   `getEffArr` / `renderAll` 判定统一；17 处硬编码 `window.saveData()` → `saveChannel()`。
2. 状态通道：`renderStatusInto()` + `status_editor.html` 加 `#status-blocks-host`；旧表单保留 fallback。
3. 新增 `verify-status-blocks.mjs`；`verify-block-mode` 现有 26 条必须继续全绿。

### P7 已完成（2026-10-18）：积木编辑器通道泛化 + 自定义状态积木

- **通道模型**：`_target` + `_spUnit` 两个布尔式开关 → `_channel = {kind, index}`；
  `channelKind()` / `channel()` / `clearChannel()` / `saveChannel()` 全部导出。
  `saveChannel()` 按通道落键：`skill|sp → saveData()`、`status → saveStatusData()`（`panic` 位已预留，P8 接）。
  `renderAll()` 分派顺序：sp → status → 技能（**无通道时仍读 `editingTarget` 落 `#blocks-host`**，
  `verify-block-mode` §⑦ 依赖这点）。
- **★ 修掉一个真 bug**：`renderBlock`/`renderCondPart` 把通道参数直接拼进 onclick ——
  数值通道是 `-1/0/1`（正常），但字符串通道会生成 `SkillBlocks.setTrigger(sp,0,...)`，
  **浏览器里点一下就 ReferenceError**。新增 `wArg(where)`（数字裸写、字符串带引号），
  17 处拼接全部改过。SP 规则积木此前"能看不能点"，现已可交互。
- **状态通道**：`renderStatus(statusIdx)` 渲染 `status.events`（与技能效果同形），
  `status_editor.html` 新增 `#status-blocks-host`，**旧表单整体移进 `<details>` 作 fallback**
  （两套 UI 改同一个数组）。`renderStatusEvents()` 末尾调 `SkillBlocks.renderStatus(editingStatusIndex)`。
- **跨通道守卫**：`setMeta` / `setCoinAmmo` 只在 `kind==='skill'` 时生效 ——
  否则状态模式下 `getSkill()` 仍按 `editingTarget` 命中某个技能，改动会写进单位库。
- **页面隔离**：`renderStatus()` 在没有 `#status-blocks-host` 的页面直接返回 null 且**不切通道**
  （防止跨页把保存路径污染成状态库）。SP 通道不设此守卫（sp/skill 同键，无写错库风险，
  且 `verify-sp-rules` 依赖"未渲染也能 addEffect('sp')"）。
- 门禁：`verify-status-blocks` **34/34**；`verify-block-mode` 26/26；`verify-sp-rules` 30/30；
  `audit-editor-coverage` 0 问题；`sweep-all` 全绿（verifier 36→**37**）。

### P8 已完成（2026-10-18）：恐慌效果适配层 + 积木 UI

- 新增 **`js/panic-blocks.js`**（适配层，不改引擎）：把 `PANIC_FX` 的三种形状
  （状态数组 `turnStart/turnEnd`、15 个标量/布尔字段）映射成 **16 个合成动作**，
  一块一个动作、一块一句中文，**双向无损**：`toBlocks()` / `fromBlocks(blocks, base)`。
  `fromBlocks` 会**保留未知键**（未来新增字段不会被静默丢掉），这一点由断言钉住。
- `describePanic(typeId)` → `{low:[句子], panic:[句子]}`；状态名走 `window.statusName`（与状态栏同一口径）。
- UI：`startEditPanic` 在 `#panic-edit-area` **顶部插入 `#panic-blocks-host`**，
  **15 个原始字段整体收进 `<details>`** 作 fallback —— `verify-editor-ui` 的 `'allCoinsTails'` 等字符串断言照旧通过。
- 样式走运行时注入的 `<style id="pb-style">`；`verify-styles` 已把 `js/panic-blocks.js` 纳入
  **DYNAMIC_BUDGET = 0**（新文件不留行内样式余量，总数仍是 14）。
- `eslint.config.cjs` 登记 `editingPanicIndex`（跨 `<script>` 的全局词法绑定）。
- 门禁：`verify-panic-blocks` **41/41**（28 条内置 × 两档往返 **56/56**）；`verify-styles` 94/94；
  `verify-editor-ui` 55/55；`verify-panic-custom` 22/22；`sweep-all` 全绿（verifier 37→**38**）。

### P3 已完成（2026-10-18）：201 人格分批生成

- **`tools/official/build-index.mjs`**：`tables/` → `index/skills.merged.json`(921 技能) +
  `index/personalities.normalized.json`(201)。
  合并规则 = `gaksungLevel` 升序**浅覆盖**（高阶为准、数组整体替换、低阶只补缺失键）。
  实证锚点：1061604「身轻如云」1 阶 `{dv:3, coins:[10], corr:2}` + 4 阶 `{dv:4}` → 合并后 `dv=4` 且 `coins` 保留。
- **`tools/official/build-units.mjs`** → `js/units_official.js`（380KB，196 单位，`--through=1..4` 累积）。
  面板/技能壳 100%；**effects 一律为空**（官方无本地化描述，脚本→效果无取证 → 1338 个 scriptName
  进 `unresolved.json.scripts`，按频次降序，P9 消化）。
- **踩到并修掉的映射坑**：
  1. `defType` 实际取值是 **`GUARD`**（不是 `DEFEND`）—— 漏映射会把 **95 个守备技能变成普通攻击**；
  2. `attributeList[].number` 是**倒序**（`skillId …01 → number 3`），按它排序会技能乱序 → 改按 skillId 升序；
  3. `atkType: NONE`（148 个）不能映射成任何伤害类型 → 省略 `dmgType`；`attributeType: NEUTRAL`(9) → 省略 `affinity`。
- 修正值归属沿用 §6：guard/evade → `defenseOffset`，attack/counter → `offenseOffset`（锚点 1010104 = -2）。
- **分批实际分布**（计划里的 58/47/49/47 是估值，官方表实测）：B1 49 · B2 47 · B3 52 · B4 48 = 196
  （201 − 5 个 link 已锚定）。四批**逐批** `build → verify --batch=N → sweep-all` 全绿。
- `js/units_official.js` 已接入 4 个页面（index/editor/status_editor/data_manager）——
  原第 5 个页面 `skill_editor.html` **已于 2026-10-18 合并删除**（见 §3.14），
  但**不加入任何 verifier 的 bundle**（保持 39 技能矩阵不变）。
- 门禁：`verify-official-units` **37/37**；`sweep-all` 全绿（verifier 38→**39**，`node --check` 13/13）。

### P6 已完成（2026-10-18）：硬币翻转 / 碎裂动画

- `js/coin-bar.js` 的 CSS 模板串新增 `@keyframes cb-flip` / `cb-flip-tails`（反面从 -180° 翻起）/
  `cb-shatter-in`（碎裂纹路淡入），`prefers-reduced-motion: reduce` 时全部关闭。
- **错峰延迟只用 `.cb-group .cb-coin:nth-child(2..8) img { animation-delay }` 写死 7 条**
  —— coin-bar 的行内样式预算是 0，`style="animation-delay:..."` 一律不允许。
- `verify-coin-bar` **30 → 40/40**（新增：3 个 keyframes、3 条绑定、7 条错峰、无障碍、零行内、单层结构）。
- ⚠ 视觉仍需用户截图验收（B 协议；本轮无浏览器自动化能力）。

### P4 已完成（2026-10-18）：官方素材入库 + 立绘接入

- **`tools/official/import-assets.mjs`**（零依赖、只读源、magic bytes 判格式、**不转码**）
  - `--profile=core` → `assets/official/core`：**1338 个文件 / 19.9MB**
    （portrait 189 · skill 873 · status 207 · frame 63 · type 6；另有 9 个同 sha256 别名）
  - `--profile=full` → `assets/official/full`：**10653 个文件 / 192.8MB**（本机副本，gitignore 忽略）
  - **core 与 full 写各自的 manifest**（`manifest.json` / `manifest.full.json`）——
    共用一份会把 `profile=core / portrait=189` 的断言打红。
- **magic bytes 结论**：`personality_art` 的 `.png` 几乎全是 **WebP**（core 里 1062 个被改名 `.webp`），
  只有 276 个真 PNG。扩展名一律按内容修正，代码只认 manifest 路径。
- `js/official-assets.js`：`window.OFFICIAL_ASSETS = {portraits, skills, statuses, frames, types}`；
  **去重别名也展开进去**（否则 UI 按 officialId 取立绘会命中空值）。
- UI 接入（零风险版）：`core_logic.officialPortraitOf(unit)` / `officialSkillIconOf(id)`；
  `renderUnitList` 在单位没有自定义头像时回退官方立绘。5 个页面均引入 `js/official-assets.js`。
- **不猜**：`unresolved.portraitMissing` = **12 个教程人格（400025..400036）** 官方素材库里就没有立绘 →
  返回空串回退，**不会拿占位图冒充**。
- 门禁：`verify-official-assets` **47/47**（全量重算 1338 个文件的 sha256/bytes、magic 三处一致、
  无孤儿、别名一致、js 索引与 manifest 一致、不引用 full、只读源守卫、UI 接入真实调用）。
  `sweep-all` 全绿（verifier 39→**40**，`node --check` 14/14）。

### P9a 已完成（2026-10-18）：EGO 只读目录

- **`tools/official/build-ego-catalog.mjs`** → `data/official/index/ego.catalog.json`（156KB）
  - **121 条有效 EGO**（原始 125 − 4 条 `ego-empty-a1c10p1.txt` 空壳占位；空壳登记 `unresolved.emptyRecords`，不静默丢）
  - 类型分布 ZAYIN 27 / TETH 34 / HE 40 / WAW 20
  - 每条：`characterId` / `egoType` / 9 项属性抗性 / 所需罪孽资源 / 侵蚀区间 / 觉醒技能壳（威力/硬币/容量/理智消耗/修正值）
  - **侵蚀技能 104 条**：官方表里**没有**反向字段 → 只能按 skillId 前 5 位对齐 egoId，
    **每条显式标 `inferred:true`**（verifier 断言该标记），绝不伪装成事实。
  - 5 条（`ego-a1c9p3` 联动）官方本身缺 `attributeResistList` → 保留空对象 + 登记 `unresolved.incompleteResist`，
    **不补值**。
- 只读目录：**不导入为可战斗单位**（引擎没有 EGO 槽），断言 `_src:'ego'` 在 js 里零出现、EGO id 与人格 id 无重叠。
- 门禁：`verify-official-ego` **24/24**；`sweep-all` 全绿（verifier 40→**41**）。

### P9b 已完成（2026-10-19）：script-map 台账 + 1507 条效果

- **`tools/official/build-script-map.mjs`**（零依赖）→ `data/official/maps/script-map.json`(480KB) +
  `buff-keywords.json`(93KB)。1366 个脚本名 / 5003 次引用全部结构化，**无一个静默丢弃**。
- **★ 数值维度取证（反直觉，必须记住）**：官方 `buffData` 的 **`stack` = 强度(级)**、
  **`turn` = 层数(count)**。三处 Wiki 原文锚点（`wiki-cache/76458-honglu.md`）：
  | 单位 | Wiki 原文 | 官方字段 |
  |---|---|---|
  | 1061604 身轻如云 | 战斗开始 **+3层**Breath | `GiveBuffOnBattleStart{Breath, stack:0, turn:3, turnLimit:1}` |
  | 1061601 | 使用 **+3层**Breath / 硬币1 **+1级**Combustion | `{Breath,0,3}` / `{Combustion,1,0}` |
  | 1061603 | 拼点胜利 **+5级**Breath / 硬币3 **1层**Combustion | `{Breath,5,0}` / `{Combustion,0,1}` |
  ⇒ `potency = stack`、`count = turn`。**不要再按字段名直觉反过来。**
- **文法白名单 12 个 approved**：`GiveBuffOn{SucceedAttack, SucceedAttackHead, SucceedAttackTail,
  SuccessCriticalAttack, WinDuel, LoseDuel, SucceedEvade, BattleStart, Use, EndAttack, EndSkill, KillTarget}`。
  **必须整词命中** —— `SucceedAttackIfHasStack_Combustion6` / `UseByAccumulatedXxx` 这类名字里带条件的，
  句子结构已不是"何时→施加什么"，一律 pending。
- **buffKeyword 223 → 52 落地**：对齐 `wiki-cache/Data-Buff.tabx.full.json`（211/223 有 Wiki 行），
  名字归一（去括注）+ 38 条人工别名（每条带 Wiki 行证据）。未落地的 171 个多为**人格专属 buff**
  （孢子/符咒/染血的剪刃…），项目没有对应状态 → 不猜、不新建。
- **逐出现判定**（不是按名字一刀切）：同名脚本在同一技能里挂不同 buff/目标很常见。
  每条 occurrence 各自校验；跳过原因进 `skipHistogram`（88 类）。
  覆盖率：**2045 条已过文法的出现里 1567 条可生成 = 76.6%**；占全部 5003 次的 **31.3%**。
- **生成 1507 条 effects**（196 单位的技能级 + 硬币级），`units_official.js` 380KB→646KB。
  不可表达的（`activeRound>0` 延迟到下一回合 190 条、`turnLimit` 每回合限次 57 条、
  `EveryAlly/LowestHpRatioAlly` 等目标选择器 19 条）→ 留空并记账。
- **verify-official-units ⑦ 策略升级**：从「effects 必须为空」改为「每条效果必须溯源到
  approved 文法 + 已落地 status id + 与官方 stack/turn 逐个相等」→ **43/43**。
- 新增 **`verify-official-scriptmap.mjs` 34/34**：台账可重算（`--check`）、223 关键字出处、
  别名 id 真实存在、**三处数值锚点逐条重算**、pending 全带 reason、逐出现判定的反例、
  units ↔ 官方原始数据的 potency/count/trigger/action 对账。
- 门禁：`sweep-all` 全绿（verifier 41→**42**）。

### P9c-a 已完成（2026-10-19）：被动台账

- **`tools/official/build-passive-index.mjs`** → `data/official/maps/passive-index.json`：
  **202 人格 / 920 条引用（战斗 689 · 支援 231）/ 665 个唯一被动**。
- 官方确实**没有效果体**：`personality-passive` 只有 passiveID + 解锁等级；
  `passive.txt` 只有 `CheckAwakenLevel{2,3,4}`（499 个）+ 七罪孽资源条件（351 个）。
- 每条台账自带**可用的取数 URL**（§4.2 的 `action=expandtemplates` + 精确 `id::`），
  下一轮直接照着取，不用再拼参数。
- **不预填**：665 条全 `status:'needs-wiki'`、`effects/evidence` 全 null；单位库 `passives` 仍全空（已断言）。
- 如实记录两处官方数据瑕疵：**孤儿人格 400005**（personality-passive 有、personality 表没有）、
  **passive.txt 重复 id 3 个**（113502 / 9006102 / 9100904）。
- 门禁：`verify-official-passives` **24/24**；`sweep-all` 全绿（verifier 42→**43**）。

### P9c-b1 已完成（2026-10-21）：被动取证通道 + 首批 4 条

- **取数通道的硬事实**：`curl`（带完整浏览器头）与 `node fetch` 一律 **403 + Cloudflare 挑战页**，
  **只有 `WebFetch` 能取到 `api.php`**，且它对 `format=xml` 的响应是**原样透传**（不会按 prompt 转 JSON）。
  ⇒ 不能脚本批量取数，必须"人工搬运 + 机器校验"。
- **落盘链路**：`wiki-cache/passives/raw/<file>.psv`（`¦` U+00A6 分隔，因为 desc 里有 `{{状态2|X}}` 的竖线）
  → `tools/official/import-passive-evidence.mjs`（8 列断言 / id 唯一 / where·trigger·level 取值校验）
  → `wiki-cache/passives/<file>.json`。**desc 原样保存**，归一化只在 `build-passive-effects.mjs` 的
  `normalizeDesc()` 里做（`{{状态2|X}}`→`[X]`、`<br>`→`\n`、`[[a|b]]`→`b`）。
- **本批取证**：李箱 39（原有）+ **浮士德 41** = **78/665**，`102-faust.psv` 转录时 `1021601` 的 desc2
  在 Wiki 返回里被截断（止于「或」），已在元信息 `truncated=1021601` 如实记录。
- **★ 三个必须记住的坑**：
  1. **引擎能力提取的锚点**：`'window.executeAction = function'` 会命中参数默认值 `context = {}` 的 `{}`，
     大括号配对当场结束 → **actions=0**。锚点必须是 `'switch (evt.action)'` / `'switch (condObj.type)'`。
  2. **`status_count` 读的是"主值"不是层数**：`getStatusVal()` 返回 **primary 维度**；呼吸法 primary=potency
     ⇒ 判的是强度。Wiki 写「[呼吸法]**层数**不低于4层」时必须用**新增的 `status_raw_count`**（直读 `statuses[id].count`）。
     条件类型 25 → **26**（改引擎，矩阵已重跑）。
  3. **写进"关闭维度"的值会被静默丢弃**：**迅捷(haste) `dims.count.on === false`**，只有 potency。
     按「2层[迅捷]」写 `count_base:2` → 台账有值、实战零效果。`verify-passive-effects ⑥` 按真实 dims 逐条对账。
- **落地 4 条**（`data/official/maps/passive-authored.json`，唯一允许写 effects 的地方）：
  | passiveId | 内容 | 状态 |
  |---|---|---|
  | 1020301 觉悟 | turn_start + `status_raw_count(poise)>=4` → haste **potency 2** | approved |
  | 1010701（李箱） | on_crit_hit → bleed potency +2，`per_turn_max:6` | approved |
  | 1010301（李箱） | on_clash_win → poise count +1 | partial（每5层币威力+1 无动态通道） |
  | 1020201 自行充能 | after_attack → charge count +1 | partial（"随机1名友方"无选择器） |
- **验证器**：
  - `verify-official-passives` ⑧ 从"passives 必须全空"升级为 **"单位库 = 台账 approved/partial 逐字一致 + deferred 零泄漏 + action/condition 必须在引擎 switch 里"** → **24 → 31 条**。
  - **新增 `verify-passive-effects.mjs` 11/11**：直接 load core_logic，拿单位库**真实挂载**的 passives 跑
    `triggerEvents` —— 正例/反例成对（poise=4 触发、=3 不触发；暴击 7 次只生效 6 次；support:true 不生效；维度对账）。
- `build-units.mjs` 已接线：读 `passive-effects.json`，只有 effects 非空的条目会挂到 `unit.passives`（`support` 位保留，
  引擎按用户裁决跳过支援被动）。
- 门禁：`sweep-all` 全绿（verifier 43→**44**，矩阵 7/7）。

### P9c-b2a 已完成（2026-10-21）：良秀 + 希斯克利夫取证 + 9 条手写

- **取证量**：良秀 104（台账 56 → Wiki 返回 **38**）+ 希斯克利夫 107（57 → **43**）= 覆盖 **78 → 159/665**。
  缺的 18/14 个 id 尾号多为 `x11/x31`（觉醒/二阶被动位），Wiki 侧无行 → 终态 `not-on-wiki`，**不猜**。
- **截断**：`1041201` / `1041502` / `1041421` / `1071602` / `1071101` 的 desc 在 WebFetch 返回里被字节截断，
  已写 psv 首行 `truncated=`，原样保留、未补写。
- **新落 9 条**（approved 5 / partial 4；台账共 13 条）：
  | passiveId | 内容 | 终态 |
  |---|---|---|
  | 1040101 万般皆艺 | turn_start `mod_damage_mult 25` + combat_start `set_unit_flag dmgTakenMult=1.25` | approved |
  | 1040201 刀·断 | turn_start → `slash_dmg_up` potency 10 | approved |
  | 1040501 次元魔刃 | on_kill → `charge` count 3，`per_turn_max:3` | approved |
  | 1010901 课题评估 | on_hit + `status_potency(bleed,target)>=4` → `heal_sp 2`，`per_turn_max:4` | partial |
  | 1040601 烟·休 | turn_end + `status_potency(poise)>=7` → `heal_sp 8` | partial |
  | 1070501 泪雨 | combat_start `lose_sp`(动态 sinking 强度) + `consume_status sinking 1` | partial |
  | 1070901 型号L37充能 | turn_end 双档（充能≥2 / ≥3）→ 下回合 `haste` / `clash_power_up` | partial |
  | 1071102 精确瞄准 | turn_end → 下回合 `haste` = `floor(poise/10)` 封顶 2 | partial |
  | 1071301 防御目的充能 | turn_start → `defense_up` = `charge` 强度封顶 6 | partial |
- **★★ 新坑（务必记住）**：`consume_status` 把 count 扣到 0 时**会把该状态的 potency 一起清零**
  （`{potency:5,count:1}` → `{potency:0,count:0}`）。⇒ 「消耗 N 层，并按 [X] **强度** …」必须
  **先读强度、再消耗**；反过来会静默取到 0（台账有值、实战零效果）。
- **动态数值已可用**（本轮才用上）：`value_mode/potency_mode = status_potency|status_count|stat_diff`，
  配 `*_per_stack`（折算除数）/ `*_multiplier` / `*_max_limit`，可实现 `floor(充能/10)`、封顶 6 这类换算。
  ⇒ b1 记的「硬币威力按层数换算无通道」可以改写成 `mod_coin_power` + `status_count` 动态值。
- **新工具** `tools/official/probe-status-dims.mjs`：手写前查 dims。`STATUS_TYPES` 是 `constants.js` 的顶层 `let`，
  要 `vm.runInThisContext('Object.keys(STATUS_TYPES)')` 取（`window.STATUS_DEFS` 不存在）。
- **验证器**：`verify-passive-effects` **11 → 36**（⑦~⑭ 正反例成对：`per_turn_max` 拦截、动态折算、封顶、
  反例不触发；⑮ 把「动态数值写进关闭维度」纳入对账）。
- 门禁：`sweep-all` 全绿（verifier **44/44**，`node --check 14/14`）。

### P9c-b2b 已完成（2026-10-21）：默尔索取证 + 4 条手写

- 取证：默尔索 105（台账 49 → Wiki 返回 **36**；`1051201` / `1051402` 被截断，已写 `truncated=`）。覆盖 **159 → 195/665**。
- 新落 4 条（台账共 **17 条**：approved 6 / partial 11）：
  | passiveId | 内容 | 终态 |
  |---|---|---|
  | 1050101 觉悟 | combat_start + `stat hp_percent<=50` → `protection` potency 1 | approved |
  | 1050301 坚韧不拔 | on_clash_lose → `charge` count 1，`per_battle_max:6` | partial（「受到攻击时」无触发点） |
  | 1050401 执念之锤 | combat_start + HP≤50% → `power_up` 1 + `protection` 3 | partial（解除负面 / 狂信缺能力） |
  | 1051101 决斗直播 | turn_end → 下回合 `haste` = `floor(poise/3)` 封顶 2 | partial（集中攻击未落地） |
- **新发现的边界**：`max_speed_up`（速度上限提升）在 `STATUS_TYPES` 里、**但不在 LANDED 白名单** ⇒
  `1050601 rrR-#4`（最大速度+2）写不了。这属「引擎有状态、词表未落地」，
  要写这类效果得先把 keyword 补进 `buff-keywords.json` 的 approved 集（`build-script-map.mjs`）。
- 验证器：`verify-passive-effects` **36 → 49**（⑯~⑲：HP 50% 边界、`per_battle_max` 拦截、封顶 2）。
- 门禁：`sweep-all` 全绿（verifier **44/44**）。

### P9c-b2c 已完成（2026-10-21）：罗佳 + 奥提斯取证 + 9 条手写

- 取证：罗佳 109（台账 52 → Wiki 返回 **42**）+ 奥提斯 111（48 → **38**）= 覆盖 **195 → 275/665**。
  缺号集中在 `x11/x31`（觉醒/二阶被动位），Wiki 无行 → `not-on-wiki`，不猜。
- 新落 **9 条**（台账共 **26 条**：approved **8** / partial **18**）：
  | passiveId | 内容 | 终态 |
  |---|---|---|
  | 1110101 处决 | on_before_hit + `stat sp(target)<0` → `mod_coin_dmg` 10 | approved |
  | 1110201 冷静 | on_before_hit + `stat hp_percent(target)<=25` → `mod_coin_dmg` 20 | approved |
  | 1090401 处刑的欢喜 | on_kill → 下回合 `haste` 1 + `dmg_up` 1，per_turn_max 1 | partial（任意敌方阵亡/狂信/跨状态计数） |
  | 1090801 炽热激情 | on_before_hit → `mod_coin_dmg = floor(烧伤强度/6)×10` 封顶 30 | partial（共鸣数分支） |
  | 1090901 黄金时间-对抗 | turn_end + HP 16~20% → `clear_stagger` + `heal_hp` 60% 上限，per_battle 1 | partial（时间延付两句） |
  | 1110601 卸力 | on_evade_success → 下回合 `haste` 1 + `raise_stagger_threshold` 5，per_battle 3 | partial（「最多3层」是层数封顶） |
  | 1110701 神射手的烟斗 | on_before_hit + `defense_down>=4` → `gain_status poise` = 目标烧伤强度（封顶20） | partial（整回合 20 级累计上限） |
  | 1111301 黄金时间-共振 | turn_end + HP 10~20% → `clear_stagger` + `heal_hp` 80% 上限，per_battle 1 | partial（时间租赁） |
  | 1111401 先锋队 | turn_start → `mod_damage_mult = 守护层数×5` 封顶 15 | partial（瓦吉特之眼未落地） |
- **★★ 新坑（务必记住）**：**同一触发点的多条效果会逐条重判条件**。
  1090901 若先写 `heal_hp` 再写 `clear_stagger`，回血会把 HP 推出 16~20% 区间 ⇒ 第二条**永不成立**
  （首跑时 `verify-passive-effects ㉒` 就是这样红的）。⇒ **先「解状态/清标记」、后「改数值」**，
  或把两条拆成互不依赖的条件。
- **★ 引擎空壳登记**：`use_skill_as_counter` 只写 `u._forcedCounterSkill`，**全库零读取点**
  ⇒ 罗佳 1090201「黑云刀」写不了。这不是数据缺失，是 engine-gap；要落地必须先补消费点（反击时读该标记）。
- `build-passive-effects.mjs` 的条件白名单补 **`any` / `all`**：它们在 `checkCondition` 头部**提前 return**，
  `case` 提取拿不到；与 `verify-official-passives ⑧`（原本就已放行）同口径。
- 验证器：`verify-passive-effects` **49 → 69**（⑳~㉔：处决/冷静/HP 区间**上下限**/守护动态封顶/烧伤分档封顶）。
- 门禁：`sweep-all` 全绿（verifier **44/44**，矩阵 7/7）。

### P9c-b2e1 已完成（2026-10-21）：格里高尔 + 以实玛利取证 + 9 条手写

- 取证：格里高尔 112（台账 52 → Wiki **41**）+ 以实玛利 108（49 → **37**）= 覆盖 **311 → 389/665**。
  两份 psv（`112-gregorgor.psv` / `108-ishmael.psv`）逐行照抄，**无截断**。
- 新落 **9 条**（台账 29 → **38 条**：approved 12 / partial 26）：
  | passiveId | 内容 | 终态 |
  |---|---|---|
  | 1120101 求死不得 | combat_start → `heal_hp` 5 | approved |
  | 1120401 打包肉派 | combat_start → `heal_hp` 8 | approved |
  | 1120301 应急食粮 | on_clash_win + HP≤25% → `heal_hp` 5% 上限 | approved |
  | 1080701 粉碎螃蟹 | on_hit + 目标带[震颤] → `apply_status` sinking **count** 1 | approved |
  | 1080201 脑波集束 | combat_start → `lose_sp` 15 | partial（升阶共鸣数/未造成伤害标记） |
  | 1120901 无尽噩梦 | on_before_hit → `mod_coin_dmg` = 目标沉沦强度×2%，封顶40 | partial（SP 差分档缺） |
  | 1120801 黑云刀 | on_clash_win → bleed potency+1，per_turn_max 3 | partial（「最多3级」是累计上限） |
  | 1120601 战斗盾牌 | combat_start + HP≤50% → `defense_up` 3 | partial（「被2个技能指定」无计数） |
  | 1081001 冲击抵消巨剑 | combat_start → `defense_up` = 自身震颤层数，封顶5 | partial（[防御姿态]×2 未落地） |
- **★ 维度速查（本轮实测）**：`tremor` / `charge` 的 primary = **count**；`sinking` / `bleed` / `burn` / `poise` /
  `defense_up` = **potency**。⇒ 「按[震颤]层数取值」可直接 `*_mode:'status_count'`。
- `heal_hp` 的 `res_percent` 读**最大体力**（`t.hp`）而非损失量。`lose_sp` 在 combat_start 可把 SP 压到负值（0→-15）。
- 验证器：`verify-passive-effects` **82 → 112/112**（㉘~㊱ 九组、正反例成对）；`verify-official-passives` 31/31。
- 门禁：`sweep-all` 全绿（verifier **44/44**，矩阵 7/7）。

### P9c-b2e2 已完成（2026-10-21）：鸿璐 + 辛克莱取证 + 7 条手写 → **取证收口**

- 取证：鸿璐 106（台账 47 → Wiki **35**）+ 辛克莱 110（44 → **35**）= 覆盖 **389 → 456/665**。
  **12 个罪人全部取完**；余 **209 条 `not-on-wiki`**（Wiki 侧确实无行，多为 `x11/x31` 觉醒/二阶位）
  ⇒ **被动取证阶段到此收口**，再往下不是"没取"而是"Wiki 没有"。
- 新落 **7 条**（台账 38 → **45 条**：approved 16 / partial 29）：
  | passiveId | 内容 | 终态 |
  |---|---|---|
  | 1060601 清扫业务娴熟 | combat_start + 充能层数≥5 → 下回合 haste 2；≥10 → 额外 +1 | approved |
  | 1060701 锈蚀吊钩 | on_kill → 下回合 `power_up` 1，per_turn_max 1 | approved |
  | 1101001 开始保护任务 | combat_start → `defense_up` = 自身震颤层数，封顶 5 | approved |
  | 1100101 觉悟（辛克莱） | **on_ally_death** → 下回合 `power_up` 1 | approved |
  | 1061001 愉快的狩猎 | on_hit + 自身带[流血] → 目标[破裂]强度+3，per_turn_max 2 | partial（血魔/血袋标签缺） |
  | 1060201 黑云刀 | on_hit + `coin_is_last` → 流血强度+3 | partial（「连锁末尾」无通道） |
  | 1100201 杀手 | on_before_hit + `coin_is_last` → `mod_coin_dmg` 20 | partial（同上 + 50% 概率回呼吸法） |
- **★★ 两个新坑**：
  1. **`coin_is_last` 必须显式写 `op:'==', value:1`**。只写 `{type:'coin_is_last'}` 时比较口拿不到 op/value，
     判定形同失效 —— 实测 1060201 在「剩 2 枚」时也会触发（残留 3 级流血）。
  2. **`mod_coin_dmg` 只在 `context.coin_index !== undefined` 时写 `u._coinDmgMod`**，否则落到 `tempModifiers`。
     裸探针不传 `coin_index` 会读到 0，不是"效果没挂"。
- 验证器：`verify-passive-effects` **112 → 135/135**（㊲~㊸ 七组、正反例成对）；`verify-official-passives` 31/31。
- 门禁：`sweep-all` 全绿（verifier **44/44**，矩阵 7/7）。

### P9d-a 已完成（2026-10-21）：`needs-authoring` 前 24 条手写

- 台账 45 → **69 条**（approved 16→22 / partial 29→47），`needs-authoring` 44 → **20**。
  覆盖仍是 456/665（本轮不新增取证，只把已有原文变成效果）。
- **24 条落地**（按状态维度选键，全部写 `potency_base`/`count_base` + `_mode:'fixed'`）：
  | 类 | passiveId |
  |---|---|
  | 条件增伤（mod_coin_dmg） | 1040301 流血 / 1070101 体力上限（formula）/ 1080601 烧伤分档 / 1020101 负面状态枚举 / 1081301 恐慌目标 |
  | 拼点威力（mod_clash_power） | 1080101 HP≤25% / 1050901 破裂（+1、≥5层 +2） |
  | 回合内增伤（dmg_up 1 = +10%） | 1030101 / 1070201 |
  | 施加状态 | 1120201 **第三枚硬币起**（`formula: coin_index >= 2`）/ 1120501 / 1100701 / 1080401 / 1040701 / 1050201 |
  | 下回合 / 友方 | 1070401 / 1030801（`on_status_gain`+`gained_status`）/ 1100301 / 1020501 / 1110301 |
  | 其它 | 1060101 / 1050501 / 1081201 / 1081301 反面回理智 / 1061101 `ammoNoCancel` |
- **★ 本轮摸清的可复用通道**（都已在真实验证器里成对断言，正反例各一）：
  1. **`formula` 条件能读 `coin_index`**（`battle_system` 的 `coinCtx.coin_index`，0 基）⇒「第三枚及之后硬币」这类原文终于可表达（1120201）。
  2. **`formula` 条件能读 `target.max_hp / self.max_hp`** ⇒「体力上限不低于自身」不必等新条件类型（1070101）。
  3. **`value_mode:'expression'` + `(self.max_hp - self.hp)/self.max_hp*100`** ⇒「每失去 1% 体力伤害 +1%」（1070701）。
  4. **`on_status_gain` + `gained_status`** ⇒「自身获得[呼吸法]时…」这类"获得时"被动（1030801）。
     注意 `addStatus` 只在 **count>0** 时派发该事件（`gainedCnt>0` 门控）—— 只加 potency 不派发。
  5. **`on_tails_hit` / `on_heads_hit`** 是真实触发点（`hitTrigger = isHeads ? 'on_heads_hit' : 'on_tails_hit'`）。
  6. **`dmg_up` 强度 1 = +10% 伤害**（`secondMultBonus` 里 `fam()` 求和后 /10）⇒ 回合内百分比增伤用它最稳，
     不必碰 `mod_damage_mult`（后者会被每枚硬币的 `skillLevelMods` 快照覆盖）。
  7. **`apply_status_fastest_enemy` 支持 potency/count**，可用于「随机 1 名敌方」的近似（1050201）。
- **★ 仍不可表达（已写进各条 missing，下批转 engine-gap 原因码）**：
  `mod_clash_power` 只能改自身（**降对手拼点威力无通道**）· 无「施加状态时追加层数」钩子（多条 partial 的根因）·
  无「按阵营标签统计友方数量」· 无位置选择器（两侧）· 无随机选择器 · 无「按伤害类型限定增伤」条件 ·
  无 `spGainMult`（理智恢复 -50%）· 无延迟一回合的 `heal_sp` 队列。
- 验证器：`verify-passive-effects` **135 → 161/161**（㊹~51 八组，全部正反例成对；
  含 `ammoNoCancel` 标记、`per_turn_max` 拦截、`coin_index` 边界、队友施加路径）。
- ⚠ 踩到并修掉的**假通过**：1030801 首跑用 `addStatus(u,'poise',2,0)` → count=0 ⇒ 事件根本不派发，
  断言看似"通过"其实什么都没测。反例同理（`bleed 1,0`）。**凡依赖 `on_status_gain` 的断言，必须给 count>0。**

### P9 状态总览（2026-10-21）
| 子批 | 内容 | 状态 |
|---|---|---|
| P9a | EGO 只读目录（121 条 / 侵蚀 104） | ✅ |
| P9b | script-map（1366 脚本名 / 1507 条效果 / 文法 12 个） | ✅ |
| P9c-a | 被动台账（202 人格 / 920 引用 / 665 唯一被动） | ✅ |
| P9c-b1~b2e2 | **12 罪人取证 456/665 + 45 条效果落地** | ✅ 取证收口 |
| P9d-a | needs-authoring 前 24 条手写（台账 **69** 条：approved 22 / partial 47） | ✅ |
| P9d-b | 余 20 条：7 条手写 + 13 条转 `engine-gap` → **台账 76 条 / needs-authoring 归零** | ✅ |
| **P9 全组** | 665 条被动**全部有终态**（无一条悬着"待手写"） | ✅ |

**覆盖结构（665 = 456 + 209）**：
- 456 有 Wiki 原文 → **76 条已落地**（approved 22 / partial 54），其余按 `reason` 分类：
  `status-missing` 158 / `supporter` 183（用户裁决不生效）/ engine-gap 各档（P9d 已把最后一档 `needs-authoring` 清零）
- 209 `not-on-wiki` → **不可推进**（Wiki 无行，不猜）

### P9d-b 已完成（2026-10-21）：needs-authoring 归零 → **P9 收口**

- **7 条手写**（台账 69 → **76**：approved 22 / partial 54）：
  1030101 正义惩戒（拼点胜利 → [伤害强化]1）· 1060401 真火热呢（理智≥30 命中 → [烧伤]层数+1）·
  1080301 垂死挣扎（HP<50% → 自身[呼吸法]强度+1）· 1100901 烙印工造（命中 → [烧伤]强度+1/层数+1，每回合6次）·
  1080802 狩猎时间（目标带 `<大湖生物>` 标签 → +10%）· 1121403 E.G.O手册（友方阵亡 → 下回合 2 层[突刺伤害强化]）·
  1061401 大师的批评（命中回 4 理智×3 + 满理智 → 下回合[斩击伤害强化]）
- **13 条转精确 `engine-gap:*`**（`build-passive-effects.mjs` 的 GAPS 表新增 12 个 tag，
  每条都在注释里写清"引擎缺的是哪个通道"，不是改个名糊过去）：
  `target-clash-power`（mod_clash_power 只写自身）×1 · `resistance-tier`（无抗性档次条件）×3 ·
  `multi-target-count`（无"本次技能目标数"条件）×1 · `random-chance`（p.chance 只服务 trigger_reuse_coin）×1 ·
  `skill-use-limit`（无技能使用次数）×1 · `sp-gain-modifier`（无 spGainMult）×1 ·
  `faction-member-count`（无阵营标签计数，被 sp-gain 抢先命中 1100501）×1 形态 · `target-defense-skill`（`_turnDefenseSkill` 仅供内部）×1 ·
  `counter-skill-override`（`use_skill_as_counter` 空壳）×1 · `random-debuff-pick`（无随机挑状态）×1 ·
  `status-not-landed`（max_speed_up 在 STATUS_TYPES 但不在 LANDED）×1 · `apply-time-bonus`（无施加时钩子）×1
- **★ 又两个必须记住的坑**：
  1. **`apply_status` 作用于目标，`gain_status` 才作用于自身**。1080301 首跑写成 apply_status →
     状态挂到敌方身上，断言读到自身 potency=0。
  2. **同触发点效果必须按原文语序排**：1061401「若理智为最大值 → 给下回合[斩击伤害强化]」必须排在「回 4 理智」之前，
     否则回血把 SP 顶满，反例（SP=44）也会成立（与 §3.13 b2c 的 1090901 同一个坑）。
- 验证器：`verify-passive-effects` **161 → 182/182**（52~58 七组，均含反例）。
- **P9 终态**：665 条 = `approved 22` + `partial 54`（76 条有真实效果）+ `deferred 589`
  （not-on-wiki 209 / supporter 183 / status-missing 158 / engine-gap 各档 / target-selector 2）。
  **`needs-authoring` = 0**，即没有任何一条停在"等手写"。

### P9 之后仍开口的（非本自动化批次，需用户裁决或单独取证）

1. **106 鸿璐面板 `mismatch:true`**（`link.json`）：项目 `74/2.5/0/4-7` vs 官方 `82/2.82/2/3-7`，
   阈值 `"179, 90"` vs 官方 `176/100/50`。P9 全程未动 —— **是否需要按官方数据修正面板，等用户拍板**。
2. `status-missing` 158 条：卡在项目没有对应状态（需先落状态本体）。
3. `supporter` 183 条：用户已裁决支援被动不生效。
4. `not-on-wiki` 209 条：Wiki 确实无行，不可推进。

### P9c-b2d 已完成（2026-10-21）：堂吉诃德取证 + 3 条手写

- 取证：堂吉诃德 103（台账 52 → Wiki 返回 **36**）= 覆盖 **275 → 311/665**。
  `1031403` / `1031404` 的 desc 在 WebFetch 返回里被**字节截断**（分别止于「若本回合自身未执行…，」
  与「…理智值不低于25点，」），已写 psv 首行 `truncated=1031403,1031404`，原样保留、未补写。
- 新落 **3 条**（台账 **29 条**：approved 8 / partial 21）：
  | passiveId | 内容 | 终态 |
  |---|---|---|
  | 1030501 崇高决斗 | on_before_hit → `mod_coin_dmg = 速度差×6%` 封顶 30 | partial（团队级条件 + 最低速敌方选择器） |
  | 1030901 黄金时间-收取 | turn_end + HP 10~20% → `clear_stagger` + `heal_hp` 80% 上限，per_battle 1 | partial（时间租赁/挑衅值/行动槽） |
  | 1031101 翠炎玉器 | turn_end → 下回合 `haste = floor(呼吸法强度/3)` 封顶 2 | partial（点穴状态 + 暴击按目标烧伤动态） |
- 验证器：`verify-passive-effects` **69 → 82**（㉕~㉗：速度差阶梯/封顶、10~20% 区间、呼吸法分档）。
- 门禁：`sweep-all` 全绿（verifier **44/44**，矩阵 7/7）。

### P0 关键结论（★ 已取证，不要再重新怀疑）

**官方 `breakSection.sectionList` = 最大 HP 百分比。**
决定性证据：`10512 默尔索 拇指` → hp `82 + 2.82×60 = 251`，`sectionList:[65]` → `251×65% ≈ 163`，
与项目现有 `staggerThresholds: "163"` **完全吻合**。另核 10212→134 ✓ / 11112→146,84,42（项目 147,84,42）/ 10411→138,74（项目 136,73）。

```js
maxHp = Math.round(baseHp + hpGrowth * 60);
thresholds = sectionList.map(p => Math.round(maxHp * p / 100)).sort((a,b)=>b-a).join(', ');
// sectionList:[0] → 无混乱阈值（12 个人格）
```

### ⚠ 已登记的数据差异（P2/P3 时处理）

**鸿璐 10616 面板与官方不符**：项目 `74 / 2.5 / 0 / 4-7` vs 官方 `82 / 2.82 / 2 / 3-7`；
阈值项目 `"179, 90"` vs 官方 `[70,40,20] → 176/100/50`。高度疑似人工估值旧数据。
已写入 `data/official/maps/link.json` 的 `mismatch:true`，**未擅自改动引擎数据**。

### 产物与命令

```bash
node tools/official/extract.mjs --dry-run|--verify|--force   # 数据抽取（幂等 sourceHash）
node tools/official/build-names.mjs [--check]                # 名称映射 + unresolved
node tools/official/import-passive-evidence.mjs [--check]    # P9c-b: raw/*.psv → 证据 json
node tools/official/build-passive-effects.mjs [--check]      # P9c-b: 证据 + 手写 → 台账
node tools/official/probe-status-dims.mjs [关键词…]           # 查状态 dims（手写效果前必跑）
node tools/official/build-units.mjs --through=1..4           # 生成 units_official.js（含已挂被动）
node .dsh-battle-test/verify-official-passives.mjs           # 31/31
node .dsh-battle-test/verify-passive-effects.mjs             # 82/82（真实行为）
node .dsh-battle-test/verify-official-manifest.mjs           # 11/11
node .dsh-battle-test/verify-official-names.mjs              # 22/22
```

- `data/official/tables/`：11 表族（personality 389 / personality-skill 922 / personality-passive 202 /
  passive 2666 / ego 125 / ego-skill 228 / ego-gift 736 / buff 2071 / panic-buff 121 / battle-effect 253 / misc 44661）
- `data/official/maps/`：`names.auto.json`(188) / `names.manual.json`(13 缺口) / `link.json`(7 预设，5 命中)
- `data/official/unresolved.json`：技能无名 922 / 被动无效果体 665 / panicType 仅 9999,9994

### 下一批入口（P2）

1. `core_logic.js:1876 saveData()` 拆三份：主库（非官方）/ `lc_sim_official_overrides_v1` / `lc_sim_official_hidden_v1`，
   `safeSet` 捕获 `QuotaExceededError` 并告警。
2. `applyExtraUnitWikiFixes()`（`:1338`）与 `seedSpBaseRules()` 开头过滤 `_src === 'official'` ——
   否则 `/罗佳/`、`/鸿[璐路]/` 会把预设专属接线注入到 201 个官方人格。
3. `migrateOfficialStorage()` 幂等迁移 + `deleteUnit` 写墓碑。
4. 新增 `.dsh-battle-test/verify-official-storage.mjs`；**现有 35 个 verifier 必须全绿**。

### 教训（本轮新增）
- **不要用「面板数值巧合」当 id 映射证据**：我一开始把 `10606` 当成默尔索（其实是鸿璐 W公司），
  真正的默尔索拇指是 `10512`。映射必须靠"名称 + 面板 + 阈值"三重核对。
- `static_data` 的 `.png` 后缀不可信（11424 张里 10470 张实际是 WebP），P4 必须按 magic bytes 判格式。

---

## 3.14 skill_editor.html 合并进 editor.html（2026-10-18）

**背景（用户提出）**：`skill_editor.html` 直开是空页（靠 `localStorage.editingTarget` 定目标），
入口又藏在「积木模式」开关后面（默认关），而 `editor.html` 自己也加载了 `skill-blocks.js` —— 独立页显得"意义不明"。
**决策：合并进单位编辑器，删除独立页。**

**改动**：
- `js/skill-blocks.js`：新增 `focusSkill(unitIndex, skillIndex)` —— 清 `_channel/_spUnit/_statusObj`（防面板粘住）→
  写 `editingTarget` → `renderAll()`。**不能叫 `setTarget`**（该名字已被"条件的 自身/目标"下拉占用）。
- `js/editor_system.js`：
  - `editSkillDetail` 末尾插入 `<details id="blocks-section">` + `#blocks-host` + `#coins-host`，
    并在 `editor.scrollIntoView` 前调 `SkillBlocks.focusSkill(editingUnitIndex, sIdx)`。
  - `openBlockEditor` **不再 `location.href` 跳页**：改为设 `editingUnitIndex` → `editSkillDetail` → 展开 `#blocks-section` → 滚动。
- 删除 `skill_editor.html`；`index.html` / `editor.html` / `status_editor.html` 导航去掉「积木」项（4 个页面：战斗/单位/状态/数据）。
- `css/page-utils.css`：清掉 13 条只服务该页的死规则（`iu-sb-*` / `iu-card-*`）。
- `verify-styles.mjs` PAGES → 4 个页面；`verify-official-assets.mjs` 的页面清单改为**动态发现**（原硬编码 5 个会 ENOENT）；
  `audit-style-attr-conflicts` / `audit-visual-equivalence` / `build-js-classes` / `build-page-utils` 的引用一并清理。

**验收**：`verifier 41/41`（`verify-official-assets` 47/47、`verify-styles` 86/86、`verify-block-mode` 26/26）·
矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39。

**注意**：
- **积木模式开关仍然保留**（默认关），但它现在只控制 `<details>` 是否默认展开，**不再是进入积木的唯一门槛**。
- 旧书签指向 `skill_editor.html` 会 404；如需要可后续加一个 `location.replace('editor.html')` 的空壳重定向。

---

## 3.15 无名称官方人格处置 + 人物编辑分页（2026-10-22 · 用户直接指令）

### ① 「一堆没名字的官方人格」的真相

用户反馈：编辑器列表里有很多没有名称的官方人格。逐层核对后，**没有任何一条 `name` 为空**，问题出在 **13 个占位名**：

| id | 实体 | 数据事实 |
|---|---|---|
| 400025–400036（12 条） | **序章剧情里「小孩形态」的 12 罪人** | `appearance=*_KidAppearance`、`season:0`、`rank:1`、`associationList=X1P1C1_ASSO_*`（X1P1C1 = 序章脚本号）、**无被动**、Wiki `Data:Personalities` 无该 id |
| 10315 | 堂吉诃德 **Le Noir 船长**（第 8 赛季新人格，真人格） | `charId:3`、`season:8`、`rank:3`、`associationList=LE_NOIR/SISYPHE`；Wiki 数据页尚未同步 |

12 条 `officialId` 连号排列，一屏里能连着看到 12 个「官方人格 #4000xx」——视觉上就是"很多没名字的人格"。
生成器按「无原文不猜」写占位名，是**正确行为**，问题在于**剧情形态混进了可玩人格列表**。

### ② 处置：标记不删除（规模仍 196）

- `tools/official/build-units.mjs` 新增 `isStoryKid()` 判定（**三条数据事实，零误伤，不写 id 白名单**）：
  `officialId >= 400000 && rank === 1 && associationList 含 X1P1C1_*`
  → 命中恰好 12 条（400025–400036），给它们打 `_nonPlayable: true` + `_nonPlayableReason`。
- `META.nonPlayable = { count:12, ids:[…], judge, note }`，供前端 / 验证器读取。
- **为什么不直接删**：删了就要改 `verify-official-units` 里 196/分批计数一共 5 处断言，且丢掉证据；
  标记法对既有门禁零破坏，且 `loadData()` 后标记仍在（已实测 12/12 保留）。
- `js/editor_system.js` `renderUnitList()`：默认过滤 `_nonPlayable`，列表底部加一张说明卡
  「已隐藏 12 个序章剧情形态」+「显示/隐藏」按钮（复用 `unit-list-card` 样式，**零新增 CSS**）。
- 10315 试过改名「堂吉诃德 · 未收录人格 10315」（sinner 由 characterId 推），被
  `verify-official-names` 的「缺口用「官方人格 #id」占位（不猜中文名）」断言拦下 → **已回滚**，
  保持 `官方人格 #10315`，只在 `names.manual.json` 的 reason 里补了 appearance/characterId 线索。
  这条断言的立场是对的：sinner 不能由 id 段推断，宁可留空。

### ③ 人物编辑分页（回应"编辑人物另外开一个页面，没必要合并"）

原状：`editor.html` 同时装「单位列表 + 完整编辑表单」，点「编辑」只是 `scrollIntoView` 往下滚。

改法（不改 §3.14 的积木合并成果，只拆"列表 / 表单"）：

- 新增 **`unit_editor.html`**：只有 `#editor-area`，**没有** `#unit-list-container`；
  导航 4 项保留，「单位」指回 `editor.html`。
- `js/main.js` 路由新增一支：`#editor-area` 存在且无列表容器 → `initUnitEditorPage()`。
- `js/editor_system.js`：
  - `startEditUnit(idx)`：**有** `#unit-list-container` → `location.href='unit_editor.html?idx='+idx` 后 return；
    **没有** → 原地渲染（`uploadAvatar` 回调重绘也走这条，不会绕圈跳转）。
  - `initUnitEditorPage()`：解析 `?idx=N` → `startEditUnit(N)`；越界显示「找不到该单位」+ 返回链接。
  - `exitUnitEditor()`：「返回」按钮改为调它 —— 列表页内联清空 / 编辑页回 `editor.html`。
- 页面清单从 4 → 5：`verify-styles`、`audit-style-attr-conflicts`、`build-page-utils`、`build-js-classes`
  各加 `unit_editor.html`（`audit-visual-equivalence` 的基线对照**不加**，新页无历史基线）。
- **两个验证器的 harness 需同步**：`verify-editor-ui` / `verify-trait` 原本对任意 id 都返回元素，
  于是 `startEditUnit` 误判为列表页 → 跳转分支 → `location is not defined`。
  改为对 `unit-list-container` 返回 `null`（模拟编辑页）并补 `location` 桩。
  **这不是迁就实现**：架构已变成"表单只在编辑页"，测试环境本就该模拟编辑页。

### ④ 门禁（本轮收口）

`node --check 14/14` · eslint `0 error / 74 warning` · **verifier 45/45**（新增 `verify-unit-editor-page` 10/10）·
矩阵 `7/7`（未结束 0 / 异常 0）· `audit 0` · `actions 42/42` · `skills 39/39` · `verify-styles` 86→**94/94** ·
`verify-official-units` 37→**44/44**（新增 ①b 非可玩标记 7 条断言）。

### ⑤ 教训

- **"没名字"先查 `name` 字段，不要凭感觉**：196 条全部有值，真正的问题是"占位名 + 不该出现在该列表里的实体"。
- **改数据口径优先用"标记 + 默认隐藏"，不要删**：删除会把 5 处规模断言和证据链一起带走。
- 给占位名"补一个看起来合理的中文名"会被自己的门禁拦住——**这条门禁设计得对**，别绕过它。
- 页面拆分最先炸的不是业务代码，是**验证器 harness 的 DOM 桩件**（`getElementById` 对任意 id 都返回元素）。

---

## 3.16 技能中文名取证（2026-10-22 · 用户："没有就上 wiki 找找"）

### ① 先确认官方表里确实没有

`data/official/tables/personality-skill.json`（922 条）全部字段：
`_file/_index/id/skillType/skillTier/requireIDList/skillData/isHiddenForUI/textID/isSupportSkill/_raw`。
**没有 name/desc。** 922 条里只有 **11 条**带 `textID`，且值（1030603、1041605…）是**别人的技能 id**，不是文本引用。
游戏目录 `_internal/assets` 是模拟器本体（PySide6），不含本地化包。⇒ **名字只能来自 Wiki。**

### ② Wiki 侧三条通道，只有第三条能用

| 通道 | 结果 |
|---|---|
| `Data:Skill.tabx` | **只有 1 行示例数据**（1110401 奥提斯七协会六科·预测分析），2438 字节，不是全表 |
| `Data:Personalityskills.json` 之类汇总表 | **不存在**（`Data:P` 段只有 `Personalitypassives.json`） |
| **人格页 `{{技能链接}}` 模板** | ✅ 唯一来源，字段 `N技能-图标` / `N技能-名称` / `N技能-类型` |

`Category:人格` 的 `categorymembers` 给出 **187 个页面**（标题形如「奥提斯LCB罪人」「浮士德黑兽-卯魁首」）。

### ③ ★ 抓取通道的两个致命坑（别再踩）

1. **API 返回 JSON 时 WebFetch 会"透传"，不会提炼**。`action=query&prop=revisions&rvprop=content&format=json`
   不管 prompt 怎么写，都把原文（含 `\uXXXX`）整段吐回来 → 一次 5 页就 20KB，187 页根本扛不住。
   `format=jsonfm` 同样不稳定（同 URL 两次，一次提炼、一次透传）。
2. **普通页面 HTML（`/wiki/页面名`）能被正常提炼，但会"串行"**：让模型输出「名称(类型)」时，
   默尔索第 1 技能原文是「 一，二」，它输出成「直拳猛击」（把第 2 个复制上去）；
   奥提斯黑兽-卯的 3/4 技能顺序也被读反（守备技能在视觉上另起一块）。
   **改成"逐字照抄每行技能名、不写类型"后 3/3 全对**（默尔索/堂吉诃德/鸿璐均与 wikitext 核对一致）。

结论：**要准就别用提炼，直接取 wikitext 原文自己解析**；一次 4–5 页（`rvsection=0`）体积可控。

### ④ 落盘与接线

- 新表 `data/official/maps/skill-names.json`：`byPersonality[officialId] = { page, names[4], types[4] }`，
  带 `channel` / `rule` / `note`（说清 5 号替换技能、7 号守护技能**不导入**）。
- `tools/official/build-units.mjs` 新增 `applySkillNames()`：
  - 对齐规则：`skills[] = skillSlots 升序 + defenseSkillIdList`，**长度必须等于 names 长度**；
  - 逐条类型校验：斩击/突刺/打击 ↔ `dmgType`；第 4 位「守备」↔ `guard|evade`；第 4 位写攻击属性 ↔ `counter`；
  - **任一条不符 → 整条丢弃**（保持占位名），并在 `META.skillNames.skipped/mismatch` 计数。
- `META.skillNames = { applied, source, rule, skipped, mismatch }`，供验证器比对。
- 新增 `tools/official/build-skill-name-queue.mjs` → `data/official/queue/skill-names-queue.json`：
  候选标题 = `sinner + title` 去空格（实测 4 例全中），**171 待取证 / 17 已取证 / 13 无页面**。

### ⑤ 本轮成果（覆盖率）

| 项 | 数值 |
|---|---|
| 已取证人格 | **17**（12 个 LCB 初始 + 5 个预设对应人格） |
| 已取证技能名 | **52 条**（每题 4 个） |
| 基线内实际生效 | **12 个人格 / 48 条技能**（另 5 个是预设锚定，不进基线） |
| 仍是占位 | **839 条 / 887**（94.6%） |
| 待取证 | **171 个人格**（≈684 条） |

`verify-official-units` 加 3 条断言（52/52）：技能名只允许「Wiki 取证」或「技能 #id 占位」两种、
基线内命名数 = `META.skillNames.applied`、未取证人格必须仍是占位（**不能凭空命名**）。

### ⑥ 门禁

`node --check 14/14` · eslint `0 error / 74 warning` · verifier **45/45** · 矩阵 `7/7` ·
`audit 0` · `actions 42/42` · `skills 39/39`。

### ⑦ 下一批怎么接（写给下一个 agent）

1. 读 `data/official/queue/skill-names-queue.json` 的 `pending`，按 4–5 个一组；
2. 用 `action=query&prop=revisions&rvprop=content&rvsection=0&format=json&pageids=A|B|C|D|E`
   一次取多页（原文会透传，正常），**自己从 `N技能-名称` / `N技能-类型` 解析**，不要让模型提炼；
3. 追加进 `skill-names.json`，重跑 `build-units.mjs --through=4` + `verify-official-units` + `sweep-all`；
4. 每轮 40–60 个人格为宜（≈4 轮收完），**不要为了"抓完"牺牲类型校验**。

### ⑧ 第二轮补录（2026-10-22 晚 · 浮士德/堂吉诃德全清）

**进度**：取证 **46 人格 / 184 条**；基线内生效 **35 人格 / 140 条**（887 条里 15.8%，上轮 48 条）；
队列 `pending` 剩 **142**，`skipped 13`（10315 + 12 个 Kid，Wiki 无页面）。

**本轮清完**：李箱 1–4 号（含 LCEE.G.O 两页）+ 浮士德 14 页 + 堂吉诃德前 3 页。

**新增工具 `tools/official/ingest-skill-names.mjs`**：抓取文本 → 结构化入库。
支持两种行格式（带字段名的 9 段式 / 提炼的 `标题|名/类型|…`），标题按「去空格 + `：`→`:`」归一化匹配队列，
任何 MISSING 整页跳过并打印。默认读 `.dsh-battle-test/tmp/skill-raw/*.txt`。**抓完必须先跑它，再跑 build-units**。

**通道实测（比上轮更细）**：
- `rvslots=main` **不可省**；只写 `rvprop=content` 会只回 `pages` 元信息，正文全丢。
- 一次 **2–3 页最稳**；4 页以上实测两种退化：① `[...]` 中间截断（3/4 技能丢失）② 模型干脆输出
  `{"query":{"pages":{...}}}` 的标题摘要。**内容超长的页（如蜘蛛巢食指父辈）1 页就可能吃掉整个配额**。
- 提炼 prompt（`标题|名/类型|…`）能成功时成本只要原样输出的 1/10；失败就退回"原样输出、自己解析"。
- 同一 URL 会被 WebFetch 缓存 15 分钟，重试必须换参数（`&x=N`）或换页序。

**多技能槽（本轮最大发现，未解决）**：本地 `skills[]` 顺序是
`1, 2, 3, 5(替换技能), 4(守备)[, 6(特殊), 7(守护)]`，**而 Wiki 人格页的序号是 1,2,3,4,5**。
所以本地 5 槽的人格，第 4 个槽装的是 Wiki 的 5 号技能。5 个人格因此长度不符被跳过（保持占位）：

| id | 人格 | 本地槽数 | Wiki 名字数 |
|---|---|---|---|
| 10114 | 李箱 黑兽-午魁首 | 5 | 5 |
| 10211 | 浮士德 LCE E.G.O::红艳煞 | 5 | 5 |
| 10213 | 浮士德 し协会东部3科 | 6 | 6 |
| 10215 | 浮士德 蜘蛛巢环指子辈 | 9 | 9 |
| 10216 | 浮士德 黎明事务所收尾人 | 7 | 7 |

**下一轮先做这件事**：给 `skill-names.json` 加 `slotOrder`（默认 `[1,2,3,4]`，多槽页写 `[1,2,3,5,4]` 等），
`applySkillNames` 按它重排后再校验。10114 的 5 技能名已从原文取到（黑风马蹄月斩），可当第一个用例。

**类型冲突（登记，不猜）**：10102 李箱 Seven协会南部6科 #2 —— Wiki 写「格挡回击/突刺」，官方表是 `blunt`；
且 #3「划圆斩」Wiki 写打击、官方表是 `pierce`。**两处正好互换**，怀疑是 Wiki 页 2/3 号写反或官方 `skillSlots` 排序不同。
按规则整条丢弃，该人格仍是占位名。需要人工核对 Wiki 页历史版本再定。

**标题坑**：Wiki 真名是「李箱LCE **E.G.O**::提灯」（`LCE` 后有空格），队列生成器拼成了「LCEE.G.O::提灯」→ API 返回 missing。
`build-skill-name-queue.mjs` 的候选标题规则需要加 `LCEE.G.O` → `LCE E.G.O` 的修正。

**验证器修正**：`verify-official-units` 原断言「基线内命名数 === META.applied」在出现"长度跳过/类型丢弃"后必然失败，
已改成恒等式 **`inBase === applied + skipped + mismatch`**（41 = 35 + 5 + 1），仍是 52/52。

### ⑨ 数值参数全面控件化（2026-10-22 晚 · 用户："本来只应该填数字+下拉框的却要改成这种形式"）

**痛点**：`10 + max(0, target.level - self.level) * 10` 这类「基础值 + 每级增量」，编辑器里只能靠
`value_mode: 'expression'` 手写公式。操作者配一个效果要记语法，很难受。

**根因有三条，全部修掉**：

1. **换算模式缺「基础值」**。`calculateDynamicValue` 的 `scale()` 原来是
   `floor(raw/per_stack) × multiplier`，没有加数项，所以「10 + …」只能写公式。
   → `VALUE_MODES` 的 13 个换算模式全部增加 `offset` 参数（`value_offset`），
   `scale()` 改为 **`offset + floor(raw/per_stack) × multiplier`**，再取上限。
   旧数据没有 `value_offset` 字段 → 0，**行为完全不变**。
2. **下拉里没有「等级」**。`STAT_OPTIONS` 只有 speed/hp/sp/攻防等级。
   → 补 `level`（等级）、`level_diff`（等级差 自身-目标）、`level_gap`（等级差 **目标-自身**，负值取 0）。
   现在 `10 + max(0, 目标等级-自身等级)×10` = [等级差(目标-自身)] + 基础10 + 每1级×10。
3. **`offense` / `defense` 是死选项**。下拉里早就有，但 `getStat()` 从没实现 → 永远返回 0。
   → 已接 `unit.offenseLevel` / `unit.defenseLevel`。

**顺带补的两个洞**：

- `clash_count` 模式（「拼点次数，从第 2 次起」= `max(0, n-1)`）。
  原 `10 + (context.clash_count - 1) * 2` 与 `5 + (context.clash_count - 1) * 0.5` 都能下拉化了。
- **表达式框此前根本没有渲染分支**：下拉能选到「表达式」，界面上却没地方填公式。
  已在 `renderEffectParams` 补 `formula` 输入框（兜底用，placeholder 写明"能用下拉组合出来就别写公式"）。

**已迁移的内置效果（3 条，逐值等价）**：

| 位置 | 原表达式 | 现配置 |
|---|---|---|
| on_clash_win / heal_sp | `10 + (context.clash_count - 1) * 2` | `clash_count` + offset10 ×2 |
| on_ally_death / lose_sp | `10 + max(0, target.level - self.level) * 10` | `stat_diff:level_gap` + offset10 ×10 |
| 罗佳·泪锋之剑 on_clash_lose | `5 + (context.clash_count - 1) * 0.5` | `clash_count` + offset5 ×0.5 |

**边界**：`context.clash_count` 缺失时，旧公式会算出 8 / 4.5（负数增量），新配置取 `max(0, n-1)` 退回基础值 10 / 5。
实际触发点 `clash_count` 必 ≥1，不会走到；新行为更合理（不产生负增量）。

**验证器**：新增 `.dsh-battle-test/verify-dynamic-value-modes.mjs`（15/15），覆盖
等级差双向、offset 不影响旧数据、攻防等级生效、上限夹在基础值之后、拼点次数与旧公式逐值比对、模式表完整性。

**剩余**：`core_logic.js` 还有 **28 处** `expression`。多数是真实组合公式（`min(floor(self.status.x.count/5),10)`、
跨状态求和等），继续迁的前提是先补对应模式；**不要为了好看硬拆**，每一处都要有等价性用例。

### ⑩ 多技能槽按「槽号」对齐（2026-10-22 晚 · 解决了 ⑧ 里挂着的多槽问题）

**上一轮的错误假设**：以为 Wiki 页序号是 1,2,3,4,5、本地是 1,2,3,5,4，所以要手工写 `slotOrder` 重排。
**实际不是**。抓 10114 李箱黑兽-午魁首 的 `action=parse&prop=wikitext&section=0` 原文，模板里字段出现顺序是：

```
|1技能-名称=伏于斩下   |1技能-类型=斩击
|2技能-名称=月刀击     |2技能-类型=斩击
|3技能-名称=破阵先锋   |3技能-类型=斩击
|5技能-名称=黑风马蹄月斩|5技能-类型=斩击      ← 替换技能，页内排在 4 之前
|4技能-名称=突击前，须准备周全。|类型=守备    ← 守备块用**共享字段「类型」**，没有 4技能-类型
```

即 Wiki 页顺序本身就是 **1,2,3,5,4**，和本地 `skills[]`（skillSlots 按 skillId 升序 + defenseSkillIdList）**完全一致**。
真正卡住的两个原因：

1. **旧的 ingest 固定读 `1..4技能-名称`**，5 号替换技能被直接丢掉 → 存进去的是「1,2,3,4(守备)」这种残缺记录，
   却被标记为 `fetched`，于是"已存在不覆盖"永久挡住了补录。
2. **守备块的类型字段名不同**（`|类型=守备`），旧解析器在 4 槽页恰好兜住了，多槽页就对不上。

**修法（三处，全在工具层，运行时零改动）**：

- `ingest-skill-names.mjs`：动态收集所有 `^\d+技能-名称$`（不再假定 4 槽）；类型按同名规则取
  `N技能-类型`，**恰好一段缺类型且存在 `类型` 时回填**（多段缺就判缺字段、不猜）；
  写出 `slotNumbers`（等于页内槽号序列，仅在不是 1..n 时才落盘）；`byTitle` 补上 `names.auto.json`
  反推的标题，否则已取证 id 永远 match 不上、无法补录。
- `build-units.mjs::applySkillNames`：**按官方 skillId 精确对齐**。优先级
  ① `skillIds`（Wiki 模板的 `*-图标` 就是官方 skillId，最硬）→ ② 槽号 `officialSkillId % 100`。
  映射不到 / 重复 → 整条丢弃。类型校验按"这一槽自己的类型"判，不再用"是不是最后一个"猜守备；
  **反击接受 Wiki 的「攻击」标注**（这条漏了会让 5 个反击人格从已命名掉回占位）；
  `types[i] === '-'` 表示 **Wiki 未标注类型**（如 10213 的 7 号守护技能整段没有类型字段），
  导入时跳过该槽的类型交叉校验——名字照取，不猜类型。
- `build-skill-name-queue.mjs`：标题归一化后把 `LCEE.G.O` 还原成 `LCE E.G.O`（Wiki 真名 `LCE` 后有空格）。

**成果**：10114 全 5 槽命名成功（槽 5 = 黑风马蹄月斩、槽 4 = 突击前，须准备周全。/守备），
基线内已命名 **35 → 36** 人格。

**P9e-b1 补录（同日 21:xx，3 个多槽页重抓）**：把 10211 / 10213 / 10215 / 10216 的**旧残缺记录全删**后逐页重抓，
其中 3 页成功、1 页留下一轮：

| id | 人格 | 槽数 | 页内顺序 | join 结果 |
|---|---|---|---|---|
| 10114 | 李箱 黑兽-午魁首 | 5 | 1,2,3,5,4 | ✅ 槽号 `[1,2,3,5,4]` |
| 10211 | 浮士德 LCE E.G.O::红艳煞 | 5 | 1,2,3,4,5 | ✅ slotNumbers 缺省 |
| 10213 | 浮士德 し协会东部3科 | 6 | 1,2,3,5,4,7 | ✅ skillIds（**7 号图标=1021306**，序号≠槽号） |
| 10216 | 浮士德 黎明事务所收尾人 | 7 | 1,强化1,2,3,5,4,强化4 | ✅ skillIds（`强化1技能`/`强化4技能攻击` 两种前缀） |
| 10215 | 浮士德 蜘蛛巢环指子辈 | 9 | — | ⏳ 页太大，留下一轮 |

**⑩ 追加的两条硬结论（比 slotOrder 更重要）**：
1. **`*-图标` 才是 join 主键**，不是序号、也不是 `%100`。10213 的「7技能」图标是 `1021306`；
   10216 的 `强化1技能`/`强化4技能攻击` 两段连"序号"都没有。所以 ingest 改为按 `*-名称` 动态收集，
   图标 id 一并落 `skillIds`；`slotNumbers` 降级为兜底。
2. **优先级必须两边一致**：`build-units` 与 `verify-official-units` 都走
   「`skillIds` → 槽号 → 丢」同一顺序。验证器原先按下标比名字，会把 10216 的「联合」当成 2 技能，
   已改成同一个 `nameFor()` 口径 —— 否则"验证器绿了但生成器错"这种最坏情况会出现。

**基线内已命名：36 → 39 人格**（163 条技能名落进基线，占位 724 条）；`verify-official-units` **54 → 56**。

**下一批（P9e-b3）怎么接**：只剩 **10215 浮士德 蜘蛛巢环指子辈（9 槽）**，
`action=parse&page=浮士德蜘蛛巢环指子辈&prop=wikitext&section=0&format=json` 一页一次（别合并），
按 ⑩ 的格式写成一行丢进 `.dsh-battle-test/tmp/skill-raw/`，跑 `ingest` → `build-units --through=4` →
`verify-official-units` → `sweep-all`。之后 143 条 pending 照 ⑦ 的节奏继续，2–3 页一组。

**P9e-b2/b3 已完成（2026-10-22 晚 · 3 页补录，页大不再卡）**：

| id | 人格 | 槽数 | 页内顺序 | 结果 |
|---|---|---|---|---|
| 10215 | 浮士德 蜘蛛巢环指子辈 | 9 | 1,强化1,2,强化2,3,5,4,7,6 | ✅ 9 槽全命名（图标 1021501..1021509 全覆盖） |
| 10111 | 李箱 LCE E.G.O::提灯 | 4 | 1,2,3,4 | ✅ 名字是 Wiki 长句（「E.G.O虽被称为制式装备，」等），逐字录入 |
| 10116 | 李箱 LCE E.G.O::次元撕裂者 | 5 | 1,2,3,5,4 | ✅ 5 号「四次角歪曲时间序列撕裂」= 替换技能 |

**新增两处 Wiki 笔误/变体（工具不用改，录入时归一）**：
1. **`7技能类型=守备`（缺连字符）** —— 10215 的 7 号守护技能类型字段少了 `-`。仍按标准 `7技能-类型` 录入，
   值逐字取自原文；psv 注释里保留原始写法。
2. `4技能-罪恶2=`（10215 守备块）—— 与 10216 的 `强化4技能攻击` 同属"前缀不规整"，但 `*-图标` 仍能 join，无影响。

**当前覆盖率**：`skill-names.json` **48 人格 / 205 条技能名**，基线内已命名 **42 人格 / 175 条**，
`pending` 实际剩余 **140**（队列文件不自动消项，143 − 已取证的 3 个）。

**下一批入口 = P9e-b4**：`10115 李箱蜘蛛巢食指父辈`（**内容超长，单独一页一抓**，别和别的页合并）
→ `10305 堂吉诃德Cinq协会南部5科科长` → 之后按队列顺序 2–3 页一组，每轮 40–60 个。

### ⑪ 状态元数据录入与缺口台账（2026-10-22 晚 · 用户："状态那些你有逐个录入吗"）

**先给结论：没有。** 改造前 `STATUS_TYPES` 的 123 条只有「名字 + 数值轴 + 衰减 + 结算」，
`desc` / `icon` / Wiki 出处 / 正负极性 **全是 0 条** —— 状态能算，但没人知道它在 Wiki 上是什么意思。

**数据源早就落盘了，只是没用起来**：
`wiki-cache/Data-Buff.tabx.full.json` = 灰机 `Data:Buff.tabx` 全量 **1424 行 / 去重 1117 个中文名**，
每行带 `0 名称 | 3 图标 | 6 可否解除 | 7 描述 | 9 分类 | 11 wiki 链接 | 12 正面/负面`。

**本轮产出（`tools/official/build-status-meta.mjs`）**：

| 产物 | 内容 |
|---|---|
| `data/official/maps/status-meta.json` | 123 条的匹配结果 + 11 条无对应行清单 |
| `js/status-meta.js`（38KB 生成物） | 运行时版本，挂 `window.STATUS_META`；5 个页面已在 constants.js 之后引入 |
| `data/official/queue/status-queue.json` | 159 条待建状态 + 12 条 Wiki 未同步 |

**匹配结果**：123 → **112 命中**（描述全非空）/ **11 条无对应 Wiki 行**。

那 11 条不是漏录，是**引擎内部状态**，Wiki 本来就没有对应 Buff 条目：
硬币威力提升/降低、速度上限/下限提升、攻击欲望提升/降低、基础威力降低、震颤转化、士气提升/低落、陷入恐慌。
（后三个在 Wiki 上是「自残（士气低落）」这种"情绪名（状态名）"结构。）**下轮别再拿这 11 条去 Wiki 找。**

**缺口台账 159 条**（技能实际引用、项目没有本体）：
- **159/159 都带 Wiki 描述**，`buff-keywords.json` 已取好，不用重新联网；
- **106 条能抽到「最大值：N」**（`maxFromDesc`），余 53 条要读描述人工定上限；
- 按 `refs` 降序：撕裂的回忆(20)、尖钉（我方）(19)、所解真知(18)、炎蝶之棺（一阶段）(17)；
- 另有 **12 条连中文名都没有**（`NoirNailDonQuixote`、`VibrationFocusing`、`AmberResistDown` 等，
  第 8 赛季新机制，Wiki 未同步）→ `noWikiName`。

**展示层**：`renderStatusList`（`editor_system.js`）的卡片新增一行 Wiki 描述
（清洗 `<br>`、`[[链接]]`、`{0}`→`N`），title 放全文。**只读展示，不参与结算。**

**下一轮怎么落本体（不要跳步）**：
1. 从 `status-queue.json` 按 `refs` 从高到低取，一次 5–8 个；
2. 每个状态定四件事：`id`（英文）、`primary`（potency/count）、`dims.max`（优先 `maxFromDesc`，
   没有就按描述推并留证据）、`decay`（描述写"回合结束时"才动；**无原文不猜**）；
3. 落进 `constants.js` 的 `STATUS_TYPES`，重跑 `build-status-meta.mjs` + `verify-status-meta` + `sweep-all`；
4. 状态本体上线后，`passive-effects.json` 里 **158 条卡在 `status-missing` 的被动效果**才能解锁
   —— 这才是"状态录入"的真正收益点。

### ⑫ 输入控件规范（2026-10-22 用户复查："文本框里只能填数字（触发是名字），其它必须下拉"）
**规范落地口径**：`<input>` 只允许三种身份 —— ①数值（`type="number"`）、②开关/文件（checkbox/file）、
③名字（带 `list=` 的 datalist，可从候选里挑也可手打新名字）。**其余参数一律 `<select>`**。

**核查结论（83 个 input 全量扫描）**：

| 区域 | 状态 |
|---|---|
| 效果参数（`renderEffectParams`，14 种 `input.type`） | ✅ 早已全下拉/数字，无自由文本；注释原文「其余一切非数字参数一律用下拉框」 |
| 积木编辑器（`skill-blocks.js`，触发/动作/状态/目标/来源） | ✅ 全 `sellOptions()` 下拉；技能名走 datalist |
| 条件编辑器（26 种 `COND_TYPES`） | ✅ 类型/状态/属性/标签/罪孽/技能类型全下拉，阈值是 number |
| 状态编辑（`status_editor.html`） | ✅ 除「显示名称 / 内部ID」外全 number/checkbox/select |
| **单位面板「混乱阈值」** | ❌ 原是 `"60, 30"` 逗号自由文本 → **本轮改掉** |
| **单位面板「标签」** | ❌ 原是 `"鸿璐, H公司"` 逗号自由文本 → **本轮改掉** |

**本轮改动（`js/editor_system.js`）**：
- 混乱阈值 → 最多 **4 个 `type="number"` 框**（Limbus 最多 4 段），留空=该段不存在，
  写回统一交 `window.setStaggerAt(idx, v)` → 复用 `updateUnitKV('staggerThresholds')` 的
  **解析 + 降序**口径，数据格式与旧存档完全一致（`"144, 77, 33"`）。
- 标签 → 多选 `<select multiple>`（候选 = 全库现有 traits + 本单位 traits，点选即生效），
  另留一个 `list="dl_unit_traits"` 的「＋ 新增标签」入口（新标签名属"名字"类，符合规范），
  走 `window.addUnitTrait(v)` 后重绘。**`window.updateUnitTraits(逗号串)` 契约原样保留**
  —— `verify-trait.mjs` L116-125 直接调用它，改 UI 不能改函数。

**仍保留的 4 类例外（都是"数字"或"名字"，不是参数）**：
1. 头像 URL（资源路径，旁边已有文件上传）；
2. 名称 / 内部ID（名字、标识符）；
3. **数值公式框（全局仅 1 处**，`value_mode:'expression'` 时才出现，title 写明"能用下拉组合出来就别写公式"）；
4. 恐慌/状态描述文案（Wiki 句子，非参数）。

**新验证器 `.dsh-battle-test/verify-input-norms.mjs`（15/15）**：纯静态扫描 83 个 input →
① 无参数型自由文本（白名单 14 条，逐条带用途注释）；①b 数值处必须是 number；
①c **公式框全局只能 1 处**（防止被复制成通用文本框）；③ 阈值/标签不得回到逗号文本；
③b/③c 阈值 4 框 + 写回链路；④b/④c/④d 标签多选 + 新增 + 函数契约；
⑤ 注册表 14 种 `input.type` **两个渲染器都覆盖**（防"参数静默变死文字"）。

**门禁**：`node --check 15/15` · eslint `0 error / 74 warning` · verifier **48/48** ·
矩阵 `7/7`（未结束 0 / 异常 0）· `audit 0` · `actions 42/42` · `skills 39/39`。

### ⑬ 技能名第三条通道：HTML 页面提炼 + 位置对齐（2026-10-22 第二十四轮）

**为什么换通道**：`action=parse&prop=wikitext` 的内容**无论 prompt 怎么写都会原样透传**（实测 10115 单页 6KB、
10306 4KB），140 个待办人格按 4KB 算就是 ~560KB，扛不住。改抓**普通页面 HTML**（`/wiki/页面名`），
WebFetch 会先转 markdown 再按 prompt 提炼，单页输出只要 **4–9 行、≈40 token**，便宜两个数量级。

**通道分工（本轮的硬规则）**：

| 页型 | 通道 | 理由 |
|---|---|---|
| **4 槽页**（99 个待办的绝大多数） | HTML 提炼 | 页面顺序就是 1,2,3,4，守备/闪避/反击在末位，类型序列能逐位校验 |
| **>4 槽页**（38 个） | wikitext + `N技能-图标` | 页内顺序不是 1..n，且末尾常有两段「强化」/多枚反击，位置法会错位 |

**HTML 通道的两个坑（务必按此写法）**：

1. **必须写「只读第一个技能等级档位」**。不写这句时，模型会把 1/2/3/4 阶四档全部读进来，
   输出 14 行重复（10305 实测：延续进攻/飞刺/防守闪避 循环 3 遍 + 向您致敬！）。
2. **末位技能经常漏读**（约一半的 4 槽页只回 3 行：10502/10514/10515/10603/10604 全中）。
   守备块在视觉上自成一块，模型读到攻击块就收工。补读提示要写「该人格共 4 个技能，第 4 个常为守备/闪避/反击」；
   若补读把「类型」读成**罪孽属性**（10508 出现 色欲/暴怒/暴食、10509 出现 攻击×4），**整条作废改走 wikitext**，
   不要拿两次读的结果拼一条（10509 是唯一例外：名称与类型来自同一次首读、补读只补了一个漏掉的名字）。

**对齐规则改造（工具层，运行时零改动）**：

- `ingest-skill-names.mjs` 的提炼分支原来**硬编码 4 槽**（`[0,1,2,3]`），5 槽页第 5 个名字被静默丢掉；
  已改成**动态收集 N 段**，并支持 `title|1:名/类型|5:名/类型` 这种显式槽号；无槽号时不写 `slotNumbers`、
  改记 `order:'page'`。
- `build-units.mjs::applySkillNames` 新增**位置对齐**分支：无 `skillIds`、无 `slotNumbers` 时
  `skills[i] ← names[i]`（依据：Wiki 页内顺序 === 本地 `skills[]` = skillSlots 升序 + defenseSkillIdList）。
  类型校验、整条丢弃、`META.skillNames.rule` 文案同步更新。

**本轮覆盖率**：`skill-names.json` 48 → **74 人格 / 315 条**；基线内已命名 42 → **68**；
4 槽待办 **78**、多槽待办 **38**。`verify-official-units` **56/56**（`inBase = applied + skipped + mismatch` 仍成立）。

**下一批（P9e-b6）怎么接**：
1. `node tools/official/probe-skill-slots.mjs --slots=4 --limit=6` —— 新提交的排班器，直接给出待办 id、页面 URL、
   **本地槽位类型序列**与建议通道（`--id=10502` 查单个）。取证时**先核对类型序列再写 psv**，
   守备/闪避/反击一律排到末位；
2. 6 个一组抓 HTML → 写 psv（`.dsh-battle-test/tmp/skill-raw/*.txt`）→ `ingest` → `build-units --through=4`
   → `verify-official-units` → `sweep-all`；
3. 本轮已确认「HTML 只回 3 行」的 10502 / 10505 / 10514 / 10515 / 10603 / 10604 直接走 wikitext，别再重试 HTML。

---

### ⑭ 4 槽清盘 + 三条新陷阱（2026-10-22 第二十五轮 P9e-b9）

**结果**：4 槽待办 76 → 3；基线内命名 72 → 141/196。`skill-names.json` 147 人格 / 607 条。

**工具修了一处真 bug**：`build-units::applySkillNames` 的 counter 分支原先写
`ok = t === '攻击' || Boolean(DMG_OF_WIKI[t])`，而 Wiki 模板**类型栏可以直接写「反击」**
（10615 套上捕绳 / 11014 鸡穷则杀 / 11111 等），这类技能会被整条丢弃。已改为
`ok = t === '攻击' || t === '反击' || Boolean(DMG_OF_WIKI[t])`。
判据不变：只在本地 `sk.type === 'counter'` 时才放宽，不会把守备技能误收。

**新增三条「HTML 页序不可信」的形态**（本轮各踩一次）：

| 形态 | 实例 | 表现 | 处置 |
|---|---|---|---|
| 守备块插在中间 | 11008 辛克莱Cinq科长 | 页面 3=防守闪避、4=反攻；本地槽序 3=攻击、4=闪避 | wikitext 取 `N技能-名称/类型`，**不要用位置对齐** |
| 同页多次读取三种顺序 | 11111 拉·曼却领理发师 | 三次分别给出 3=给你做条新裙子/3=真是无礼 | 取多数一致的那次；仍矛盾则整条不入库 |
| 同页两次读取第 3 名不同 | 10705 希斯克利夫狐雨 | 一次 3=警告 4=开！，一次 3=开！ 4=警告 | 定向两次问「3/4 是什么」，两次一致才采信 |

**「末位漏读」的定向补读法（成本最低，已验证 5 页全中）**：
分两次问同一页 —— ①「只输出第 4 个技能块（防御槽），类型栏原文」；②「只输出前 3 个攻击技能块」。
比 wikitext（4–6KB 透传）便宜两个数量级。只有补读把类型读成**罪孽属性**（色欲/暴怒/暴食）时才必须改 wikitext。

**仍挂着的 3 个 4 槽**：
- 10505 默尔索玫瑰扳手工坊收尾人：两次读取出现「强制休息」既是第 2 又是第 4，序不可信 → 未入库；
- 10514 默尔索黄蜂【变调】：三技能名可信（威慑射击 / E.G.O变调-霰弹 / 临床试验-粉尘灼热），
  但类型栏只给「罪孽-等级」无攻击类型 → 需要 wikitext 才敢落位置；
- 10903 罗佳LCCB系长：Wiki 技能名是占位「技能1/技能2/技能3/守备技能」→ **按原文缺失处理，不猜**。

---


## 4. ⭐ Wiki 取数速查（**本轮有重大更正**）

### 4.1 通道可用性（2026-09-13 实测）
| 通道 | 结果 |
|---|---|
| `WebFetch` → `api.php?action=expandtemplates…&format=xml` | ✅ **可用**（本轮用它复核了 1091301/1091303 等原文） |
| `WebFetch` → `api.php?action=parse&pageid=…&prop=wikitext&format=xml` | ✅ **可用**（取到 76458 整页） |
| `WebFetch` → `api.php?action=query&list=allpages…` | ✅ 可用 |
| `WebFetch` → `index.php?title=…&action=raw`（大 JSON） | ⚠ **会被头尾截断**（326KB 只看到首尾）→ **不可用于"确认某 id 不存在"** |
| `workbuddy_sites_deploy` | ❌ 只能部署**自己工作区**的项目，不能访问任意网页 |
| `browser_page` / `browser_inspect` 等 | ❌ 本轮会话**未注入**（来自 browser-skill 插件） |
| `curl` / `node fetch` → `api.php`（带完整浏览器头也一样） | ❌ **403 + "请稍候…" Cloudflare 挑战页**（2026-10-21 实测）→ **只能走 WebFetch** |

> **更正旧结论**：旧文档写的"灰机对 `web_fetch` 一律 403"只对**页面路由**成立；
> **`api.php` 这条 API 通道在 WorkBuddy 环境下是可用的**。取到就用，取不到再登记。

### 4.2 取数语法（照抄）
```
# 模板 / SMongo（推荐，体积最小）
https://limbuscompany.huijiwiki.com/api.php?action=expandtemplates&prop=wikitext&format=xml&text=<urlencoded>
   text = {{ask|query=_id@Data:Personalitypassives.json;id::1091301|mainlabel=-|?name=n|?desc1=d1|limit=3}}
   · 多个 {{ask}} 可串在同一次调用（用换行分隔，已实测 3 连可用；用 node -e 拼 encodeURIComponent 最省事）

# 页面原文
https://limbuscompany.huijiwiki.com/api.php?action=parse&pageid=<ID>&prop=wikitext&format=xml&disablelimitreport=1
```
**硬约束**
- 用 `format=xml`（**不是 json**）：中文不被转义、体积小 ~6×。不要 `prop=text`（多 49KB 导航壳）。
- `Data:Personalitypassives.json` **没有 schema** → 必须走**方法 2**：**不带 `table=`**，只用 `_id@Data:<页名>;<字段>::<值>`。
- 该表上：**`@` 正则不可用**（返回占位空行）；**`>`/`<` 比较运算符也不可用**（实测 `id::>1061599` 返回一堆异想体名字 + 26 行空行）。
  → **只能做精确 `::` 匹配**。别再把"空行"误读成"有数据"，也别再把"运算符没生效"当成"没找到"。

常用 pageid：
| 内容 | pageid |
|---|---|
| 浮士德黑兽-卯魁首 | 48431 |
| 良秀黑兽-卯 | 44770 |
| 奥提斯黑兽-卯 | 44769 |
| 鸿璐 Cinq协会东部3科 | 76458 |
| 罗佳 E.G.O::泪锋之剑 | 53757 |
| 默尔索拇指东部指挥官IIII | 53414 |
| Data:Personalitypassives.json | 75931 |
| 通用增益状态 | 56103（48 项） |
| 通用减益状态 | 56104（53 项） |
| 咒杀【迅捷】 | 45064 |
| 咒杀【破】 | 48807 |
| Data:Buff.tabx | 351 |

命名空间：Data=3500，Module=828，Template=10，Gadget=2300，Html=274。
离线缓存与排队清单：`wiki-cache/`（原文/证据）、`wiki-queue.json`（需原文但取不到）。

---

## 5. 每项改动的验收三件套

1. `node --check` 受影响的 js 文件（7 个全过）。
2. 相关验证脚本：`node .dsh-battle-test\verify-<人格>.mjs`（faust/ryoshu/outis/honglu/rodya/meursault/curse/trait/heart-heaven/status-wiring/editor-ui），恐慌 `node .dsh-panic-check\verify-panic.mjs`，`audit-editor-coverage.mjs`（应 0 问题），`diff-status.mjs`（应缺失 0）。
3. 批量战斗：`node .dsh-battle-test\battle-run.mjs <场数> [预设号] [verbose]`，**0 未结束/异常**；7 预设 × N 场全绿。
- PowerShell 超时会把 stdout 吃掉（~120s 上限），别把很多 verifier 塞一条命令；`Select-Object -Last` 取尾行判断。
- 单条 `for` 循环跑全量 verifier 是可行的（本轮实测 ~30s 跑完 12 个）。

## 6. 常见陷阱速查
- ★ **`getStatusVal()` 对 `破裂`/`沉沦` 返回的是「强度」不是「层数」**：这两个状态在 `constants.js`
  的 legacy 表里显式写着 `primary:'potency'`（呼吸法同理），而 `层数` 要走原始字段
  `u.statuses.rupture.count` / `u.statuses.sinking.count`。写"施加了N层"的断言时**必须读原始字段**，
  否则会看到"明明有 count:1 却返回 0"。`status_count` 条件在这两个状态上同样会读成强度 —— 需要层数时
  改用 `expression`/原始字段，或显式写成 `status_count` 以外的通道。
- ★ **`triggerEvents` 的执行顺序是「先被动、后状态」**（本轮改的，原为状态优先）：
  被动是"授予/移除状态"的一方，状态是被动授予后才该生效的一方。原顺序下被动当回合新加的状态
  在本次事件里看不到（依赖 for-in 枚举语义），效果会整整晚一回合且不确定。
- ★ **`per_turn_max`/`per_skill_max` 的计数键含触发点**（`trigger|action|status_id|variant`）：
  同一状态下挂在两个不同触发点的"每回合最多1次"是**各自计数**的，别写成只按 `动作|状态` 计。
- ★ **守备技能的「修正值」→ `defenseOffset`**（防御等级修正），不是 `offenseOffset`；
  两个都写等于同一条修正值被攻防两侧各算一次。
- ★ **「技能属性」类条件必须同时看 `context.skill` 与 `unit._currentSkill`**（见 `_currentSkillOf`）：
  硬币级钩子有 `context.skill`（最准，反击场景也可靠）；**技能级钩子（on_use 等）的 context 是空的**，
  只读 context 会让条件**恒不成立**（本轮踩过：猛虎标弹分支完全失效）。
- ★ **一个被动里多条效果的条件各自在执行时重判**：
  "消耗N层并施加"→**先施加后消耗**；"消耗所有→按消耗量施加"→**先消耗后施加**。
  `context.consumedAmount` 每枚硬币归零。
- **攻击容量**：`attackCapacityOf(unit, skill)` = `skill.attackWeight`(初始) + `unit._finalAttackWeight`(本次行动加成)。
  `_finalAttackWeight` 在每次行动开始时清零，所以 `mod_attack_weight` 只在**当次行动**有效。
- temporary 类状态数值存 **potency** 不是 count（`addStatusNext` 对 temporary 强制 count=0）。Wiki 的「2层[迅捷]」→ `potency_base:2`。
- 条件类型（引擎 **21** 个）：stat / status_count / status_potency / status_sum / status_count_sum / status_diff / status_count_diff / gained_status / trait / ammo_used / consumed_amount / coin_is_last / **coin_is_first** / skill_type / skill_name / rupture_dealt / skill_uses_ammo / skill_uses_minus_coin / **ammo_is_last** / + 编辑器中 `none`。
- 动作（**59** 个）：引擎 59 个，编辑器 `EFFECTS` 同步 59 个（audit 0 问题）。`mod_damage_mult` 是**百分比**，`mod_final_power`/`mod_coin_power`/`mod_attack_weight` 是**点数**。
- `tempModifiers` 每回合在 `startCombat()` 里清空、每枚硬币从 `skillLevelMods` 快照恢复 —— 技能级临时修正是安全的。
- 动作（57 个）：见 `EFFECTS`。`repeat_effect` 只重放"上一条"；重放"本硬币整组"要用 `repeat_coin_effects`。
- 恐慌：`PANIC_TYPES` 38、`PANIC_FX` 17 字段全接线；`type==='ABNO'` 豁免；恐慌结算后 SP 归 0。
- 表达式环境：`self.{hp,max_hp,hp_percent,sp,speed,hp_lost_total,status.X.count|potency}`、`target.*`、`context.*`、`min/max/floor/ceil/abs/round/random`；参数名 `*_formula`；负数写 `(0 - x)`。
- `flags.spFloor` 的**来源白名单**：只有 `skill / passive / status / ally / death` 会被拦；
  **`damage`(理智伤害) 与 `forced` 不受下限保护**；未标注来源也不受保护。
  [沉沦]造成的是理智伤害 → `battle_system` 里已标 `{kind:'damage'}`。
- `applyExtraUnitWikiFixes` **不再因鸿璐缺失而提前 return**——但鸿璐校正段被 `if(honglu)` 包裹，改那段时保持括号配平。

## 7. 工作流纪律（沿袭）
- 以 Wiki 为准；不臆造；**逐条比对要双向看**（既找缺失，也找多余 —— 已抓出多处"引擎有、Wiki 没有"的臆造效果）。
- 每项改动落到验证脚本新增断言，再跑全套回归，**不得留卡死/异常**。
- 找不到就登记在 `wiki-cache/` / `wiki-queue.json` / 本文件，**不要猜**。
- 用户正在玩本作游戏时降载跑矩阵、别长期占用浏览器会话。
