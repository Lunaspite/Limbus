# limbussimPro 错误红榜（ERROR_LEDGER）

> **本文件是"活"的**：每犯一次错就往下面追加一条（日期 + 证据 + 怎么发现 + 怎么避免 + 怎么验证）。
> **用法**：动手改代码**之前**重读全文；交付**之后**若犯新错就追加。不要静默修掉错误。
> 每条都带**可执行的验证方式**——不要只"记住"，要能跑出证据。

---

## R01 ★★★ 手拼单位库，绕过 `loadData()`（已犯 **4 次**）

**症状**：测试全绿，但 Wiki 校正全部没生效。
**成因**：写了 `window.createDefaultDB().concat(window.EXTRA_DEFAULT_UNITS || [])`。
`createDefaultDB()` 只含 0–4 号预设；鸿璐/橘雪莉与**全部** `applyExtraUnitWikiFixes()` 校正只被 `loadData()` 合并。
**实测代价**（`node .dsh-battle-test/_audit-db-divergence.mjs`）：**98 处差异**——
奥提斯 9（黑兽化[卯] 退回恒为 0 的 `value_per_stack:20`）、罗佳 30、默尔索 55、**状态库完全不填充（32→0）**。
98 处**全部在 `passives`**，`skills` 为 0——所以只在"被动词条"上才会假绿，更隐蔽。
**历史命中**：`battle-run.mjs`、`dump-units.mjs`、`verify-outis.mjs`，以及**至今未修**的 `verify-editor-ui.mjs:45`、`verify-heart-heaven.mjs:122`、`verify-honglu.mjs:35`。
**避免**：任何测试/脚本里**永不出现** `createDefaultDB()`（除注释外）。
**验证**：`grep -rn "createDefaultDB()" .dsh-battle-test/*.mjs` 只能命中注释行。

---

## R02 ★★★ 效果参数写成 `{potency: 2}` → 被静默解析为 0

**成因**：mode 默认 `fixed`，读的是 `<prefix>_base`，**不是** `<prefix>`。
**避免**：一律写全 `{ potency_base, potency_mode:'fixed', count_base, count_mode:'fixed' }`。
**验证**：`node .dsh-battle-test/probe-unit.mjs <预设号>` 看导出清单里参数是否齐；或断言实际数值。

---

## R03 ★★★ temporary 类状态的数值存在 `potency`，不是 `count`

**成因**：`addStatusNext` 对 `category==='temporary'` 强制 `count=0`。
Wiki 写「获得 2 层[迅捷]」→ 必须 `potency_base:2`，写 `count_base:2` 会变成 0。
**验证**：断言该状态的实际 potency。

---

## R04 ★★★ 臆造 Wiki 上不存在的机制（**比缺失更有害**）

**实际案例（都已修，别再犯）**：
- 浮士德「天究星」曾写「天究星刀≥10 → 获得 1 层迅捷」——**Wiki 无此内容**。原文是「单位的[咒杀【破】]层数降至 0 层时，对其施加[崩坏印记]」，现挂在《咒杀【破】》的 `onExpire` 上。
- 罗佳「同步率警告」曾写「回合开始获得 1 层迅捷」——原文是「SP≥0 得[加护]；SP<0 得[绝望]；获得[充能]改为获得[深泪]」。
- 默尔索「不可摧毁」曾被无条件套到**所有技能**——原文限定「快刀乱麻」/「基础攻击技能」。
**避免**：逐条比对**双向**做——既找缺失，也找多余。
**验证**：每条效果都能指到 pageid + 逐字原文。

---

## R05 ★★★ `getStatusVal()` 对[破裂]/[沉沦]返回的是**强度**不是**层数**

**成因**：`constants.js` 的 legacy 表里这两个状态（及呼吸法）写着 `primary:'potency'`。
**症状**：明明 `u.statuses.rupture.count === 1`，`getStatusVal()` 却返回 0。
**避免**：需要层数时读**原始字段** `u.statuses.rupture.count` / `u.statuses.sinking.count`；
`status_count` 条件在这两个状态上同样会读成强度 → 改用 `expression` 或原始字段通道。
**验证**：断言里同时打印 `getStatusVal()` 与 `statuses.X.count` 对照。

---

## R06 ★★★ 技能级钩子的 `context` 是空的

**成因**：硬币级钩子有 `context.skill`（最准，反击场景也可靠）；**技能级钩子（`on_use` 等）的 context 为空**。
**症状**：条件**恒不成立**——踩过：默尔索「猛虎标弹」分支完全失效。
**避免**：「技能属性」类条件必须**同时**看 `context.skill` 与 `unit._currentSkill`（见 `_currentSkillOf`）。
**验证**：为该条件写一条**必然成立**的正例，跑通再交付。

---

## R07 ★★ `triggerEvents` 的执行顺序是「先被动、后状态」

**成因**：被动是**授予/移除状态**的一方，状态是被动授予后才该生效的一方。
**症状**：原顺序（状态优先）下，被动当回合新加的状态在本次事件里看不到（依赖 for-in 枚举语义），效果**整整晚一回合**且不确定。
**避免**：改这段时保持"先被动后状态"；新增事件类型时确认顺序语义。

---

## R08 ★★ `per_turn_max` / `per_skill_max` 的计数键**含触发点**

**成因**：键是 `trigger|action|status_id|variant`。
**症状**：同一状态下挂在**两个不同触发点**的「每回合最多 1 次」是**各自计数**的，不是共用一个额度。
**避免**：写"全状态每回合共 N 次"时不要依赖现成计数键，需另做通道。

---

## R09 ★★ 技能的「修正值」落点：守备 → `defenseOffset`；counter 仍存疑

**守备技能**：Wiki 的「修正值」对守备技能是**防御等级修正** → 写 `defenseOffset`。
两个都写 = 同一条修正值被攻防两侧各算一次。
**counter 技能**：引擎 `skillDefense` 只读 `defenseOffset`、`skillOffense` 只读 `offenseOffset`；
而 `type==='counter'` 的技能（浮士德「遵命」、良秀「脚力。解放。呵。」、奥提斯「部分黑兽化」、罗佳「磨灭的自尊」、默尔索「令人热血沸腾。」）目前把修正值放在 `offenseOffset`，
但它们作为**防御方**拼点时读 `defenseOffset` → **这段修正值实际没生效**。
**Wiki 只标了「修正值」一列、未分攻防 → 未擅自决定。** 待查证后再改，别自行"合理"。

---

## R10 ★★ 大 JSON 用 `action=raw` 会被**头尾截断** → 不能当"某 id 不存在"的证据

**实测**：`Data:Personalitypassives.json` 约 326KB，只能看到首尾（尾部是 `1080821`），中段丢失。
**避免**：判"不存在"只能用 `{{ask}}` **精确匹配**的空结果，并附返回体。
**验证**：同时用一个**已知存在**的 id（`1091301` / `1111201`）跑同一语法做**对照组**——对照也空 = 你的方法错了。

---

## R11 ★★ `Data:Personalitypassives.json` 上 `@` 正则与 `>`/`<` 比较运算符**不可用**

**症状**：`@` 正则返回**占位空行**（曾被误读成"有数据"）；`id::>1061599` 返回一堆异想体名字 + 26 行空行（垃圾数据）。
**避免**：该表**只支持精确 `::` 匹配**；必须**不带 `table=`**（带 `table=` 会报 `Lua错误 模块:Query 第26行`）。

---

## R12 ★★ 拿**引擎现有行为**当基准自证

**症状**：`check('...', impl.x === 3)` 里的 `3` 是从实现抄来的，不是 Wiki 写的——测试永远绿，机制可能全错。
**避免**：`check()` 的基准**只能是 Wiki 原文**。写断言前先问：「这个期望值来自原文还是来自当前代码？」
**正确范本**：`.dsh-battle-test/verify-wiki-data.mjs`（把 Wiki 4阶数值硬编码进表逐条断言）。

---

## R13 ★★ 交付前不跑「三件套」；以及把超时误判为失败

**症状**：改了代码没验证就说完成；或 PowerShell 批量跑 verifier 超时（~120s 上限会吃掉 stdout）就以为脚本坏了。
**避免**：每项改动必须跑 `node --check` → 相关 `verify-*.mjs` → `battle-run.mjs` 多预设多场（`未结束:0 异常:0`）。
批量时**分批**跑；Windows 下强制杀进程显示 `[exit code: 1]` 是**中断不是失败**。

---

## R14 ★ 人格名在预设与 Wiki 之间不一致

**症状**：预设写「鸿**路**」，Wiki 写「鸿**璐**」→ 匹配失败会**静默跳过校正**。
**避免**：用 `/鸿[璐路]/` 这类两种都匹配的写法。
**同源事故**：`applyExtraUnitWikiFixes()` 曾在找不到鸿璐时**提前 `return`**，导致排在后面的浮士德/良秀/奥提斯/罗佳校正**全部被跳过**（只留一行 warning）。已改为只跳过鸿璐段并加 `if (honglu) { … }` 包裹——**别再引入"某单位缺失就整体跳过"的写法**。

---

## R15 ★ 不许"先放个合理值"占位

**症状**：找不到原文就填个看起来合理的数值，之后没人回头改。
**避免**：取不到就**保持原状**并且登记：
- 证据链写进 `wiki-cache/NOT-FOUND-*.md`（参照 `wiki-cache/NOT-FOUND-10616xx.md` 的写法：列出**全部**尝试路径 + 返回结果 + 对照组）
- 待办写进 `wiki-queue.json`（含可一键重取的 URL）

---

## 红榜自检格式（每次交付前，在回复里逐条回答）

```
[R01] 我只用 loadData()/unitDatabase，没有 createDefaultDB().concat(...)   → 是/否
[R02/R03] 参数都写全了 *_base + *_mode，temporary 用 potency              → 是/否
[R04] 本次改动的每条都能指到 pageid + 逐字原文，没有臆造                  → 是/否
[R05] 破裂/沉沦的层数断言读了原始字段                                     → 是/否（不涉及则写"不涉及"）
[R06/R07/R08] 技能级条件看了 _currentSkill，event 顺序与计数键语义正确    → 是/否
[R10/R11] 取数用了正确语法；说"取不到"前跑过对照组                        → 是/否
[R12] 断言的期望值来自 Wiki 原文，不是从实现抄的                          → 是/否
[R13] 三件套已跑：node --check / verify-*.mjs / battle-run 未结束0异常0    → 证据：
[R15] 找不到的已登记到 wiki-cache/ 与 wiki-queue.json，没有占位值         → 是/否
```

---

## R16 ★★★ 改了实现却没同步改验证 → verifier 直接崩溃

**日期**：2026-09-13
**经过**：把良秀「如镌刻所示」的「速度≥10 → 施加1层破裂」从**技能级**挪到**硬币1**（Wiki pageid 44770
原文限定硬币1：`{{硬币|1}}{{颜色|命中时}}…若自身的速度值不低于10，则对目标施加1层破裂`）。
改完 `core_logic.js` 后**没有同步改** `verify-ryoshu.mjs` §④，也没有跑它——§④ 还在断言"技能级存在该效果"，
`lvl.condition` 直接炸出 `TypeError`，exit 1。
**怎么发现**：用户指出 verify-ryoshu §④（第 94 行）已崩。
**怎么修**：§④ 整段重写为以 Wiki 原文为期望：
① 反例断言「技能级**不再有**这条」（防再挂回去）；
② 正例断言「硬币1 有该效果，`count_base===1`，条件 `speed>=10`」；
③ 正例/反例执行（速度10 → 层数=1；速度9 → 条件不成立 → 不执行 → 层数=0）；
④ 反例：硬币2 全效果执行后层数仍为 0（它的 +1 是**强度**通道）。
**下次怎么防**：**改完 `core_logic.js` 的同一步就必须跑受影响的 verify-*.mjs**，不许"回头补"。
凡是"挪动效果挂点位置"的改动，先 `grep -n "<技能名>" .dsh-battle-test/*.mjs` 找出所有引用它的断言。
**验证**：`node .dsh-battle-test/verify-ryoshu.mjs` → 36/36（含 ④ 的 8 条新断言）。

---

## R17 ★★ 「造成的伤害+X%」类**持有型**被动挂在 `on_hit`/`turn_start` → 实战**从未生效**

**日期**：2026-09-13
**症状**：被动全绿（断言直接 `executeAction` 并传了 target），但真实战斗里增伤恒为 0。
**成因（两条，复合）**：
1. `on_hit` 在 `applyDamage` **之后**触发，加进 `tempModifiers` 的增伤在下一枚硬币开始时
   被 `tempModifiers = Object.assign({}, skillLevelMods)` 重置掉 → 最后一枚硬币上完全丢失。
   实测：单硬币技能，带/不带[脚力【卯】]伤害都是 12 → delta = 0。
2. 浮士德 1021202 挂在 `turn_start`：`processTurnStart(u, null)` 的 **target 是 null** →
   `speed_diff` 条件恒 0 → 从未触发。测试绿是因为测试自己传了 target（R12+R06 复合）。
**涉及**：良秀 1041101（2 条）、奥提斯 1111201（1 条）、浮士德 1021202（1 条）——共 4 条增伤全部失效。
**怎么发现**：逐条复核良秀被动时起疑 → 写 `probe-passive-dmg.mjs` 做**真实战斗** A/B
（带/不带[脚力]，单硬币技能，确定性骰点）→ delta = 0 实锤。
**怎么修**：这四条全部改挂 **`on_before_hit`**（有真实 target、发生在 `applyDamage` 之前、每枚硬币各判一次）。
**Wiki 依据**（逐字，见 `wiki-cache/44770-liangxiu.md`）：三条被动都是 `trigger=持有`，
原文「使自身造成的伤害+5% / +2%」——是**持续增伤**，不是"命中时"才结算。
**下次怎么防**：**凡「造成的伤害+X%」类被动/效果，一律用伤害时点触发（`on_before_hit`）**，
并且**必须**配一条端到端断言：真实 `startCombat` 里对比带/不带条件的伤害增量
（落在 base×X% 的取整区间内）。只在断言里直接 `executeAction` 是自证（R12）。
**验证**：`node .dsh-battle-test/verify-ryoshu.mjs` §⑧ → 36/36
（端到端：基线 88，带[脚力] 93，delta = 5 落在 +3~+6 区间）。

---

## R18 ★★★ 交付门禁：`SUPERVISOR_NOTICES.md` 有 OPEN 条目就**不算完成**

**日期**：2026-09-13（监工机制上线）
**规则**：`SUPERVISOR_NOTICES.md` 是监工单方面下发的**缺陷通告板**（你对它**只读**）。
只要它的 §1 还有 `OPEN` 条目，**即使 13 个 verifier 全绿、战斗矩阵全净，也不得声明完成**。
**每轮回复开头**必须输出该文件的 OPEN 清单；**交付前**必须逐条给「已闭环+可跑证据」或「未闭环+原因」。
**闭环只能由监工核验后在 §2 标记**——你自己说"已修"不算。
**违反判据**：回复里没有 `[监工通告] OPEN: …` 这一行 → 视为**没读**通告板；没读就动手 = 违规。
**为什么单独立一条**：前 17 条都是"你犯过的错"，但**没有一条能阻止你在有未闭环缺陷时宣布完工**——
R18 补的就是这个缺口。它把"监工发现的问题"变成**交付的必要条件**，而不是一句可读可不读的建议。
**验证**：`Select-String -Path SUPERVISOR_NOTICES.md -Pattern 'OPEN'` 与你的回复开头逐条对得上。

---

## R19 ★★★ 严禁用 PowerShell `Get-Content | Set-Content` 往返改项目文件（会毁掉 UTF-8 中文）

**日期**：2026-09-13（监工亲历事故）
**经过**：监工为自测变更探针，往 `.dsh-battle-test/verify-trait.mjs` 尾行追加一句注释，
随后用下面这行「还原」：
```powershell
$c = Get-Content 文件 ; $c[0..($c.Count-2)] | Set-Content 文件
```
`Set-Content` 在本沙箱下**按非 UTF-8 编码写回** → 中文全部变成乱码、部分字节被替换为 `?`（0x3F）→
**有损损坏，不可逆**：文件不再是合法 UTF-8（`read` 工具直接拒绝），node 解析失败
（`SyntaxError: missing ) after argument list`，因为被毁字符吃掉了字符串的收尾引号）。
**后果**：`verify-trait`（14 项断言，覆盖目标 ④ 标签判定）**整个失效**，共享验收基线从 13/13 掉到 12/13。
无 git、无备份、`dsh_rollback` 只管 DSH profile 配置 → 常规回溯路径全断。
最终按**未损坏的 JS 骨架 + 上下文复原的中文**重建，跑回 **14/14**（注：重建≠逐字节还原，
原始 sha1 `22999ba4ce3a` / 6455B 未能命中）。
**怎么发现**：自测后立刻 `node --check` 发现；`monitor/scan-encoding.mjs` 全库扫描确认**仅此 1 个文件**受损。
**避免（硬规则）**：
1. **要改项目文件，只用 `edit` / `write` 工具**，绝不用 PowerShell 文本往返（读-改-写）。
2. **绝不为了"自测工具"去改动项目里的真实文件**——用临时目录或直接跳过自测。
3. 大范围改动前先确认**存在可回滚点**（本仓无 git，所以"改坏了就回滚"根本不成立）。
**验证**：任何改动后用 `node --check` + 对应 `verify-*.mjs` 复测；并做一次
「非法 UTF-8 全库扫描」（`buf.toString('utf8')` 后数 `\uFFFD`）确认为 0。
