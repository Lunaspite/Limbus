# limbussimPro 战斗引擎 · 还原与修复交接文档

> 由一轮多回合的 Wiki 校对工作产出。工作区状态即权威；本文件记录**已改什么、为什么改、还有什么没做**。
> 最后一次全量验证：7 个 JS 文件 `node --check` 全通过；7 预设 × 3 场 = 21 场战斗 **0 异常 / 0 卡死**；
> 恐慌 **11/11**、编辑器 UI **48/48**、心-天退星 **18/18**、咒杀 **17/17**、单位标签 **14/14**、通用状态接线 **15/15**、
> 默尔索 **21/21**、罗佳 **54/54**、浮士德 **35/35**、良秀 **29/29**、奥提斯 **38/38**、鸿璐 **22/22**；
> Wiki 通用增益+减益 **100/100 命中，缺失 0**；编辑器表达力审计 **0 项问题**。

---

## ★ 被动总表已落盘：`tests/wiki-passives.json`

**本轮重要修正**：我之前漏了一大块 —— 只说"良秀/奥提斯的被动做完了"，
但**各人格页的被动段其实一共 7 条**（浮士德 3 / 默尔索 3 / 罗佳 5 / 良秀 2 / 奥提斯 2），
之前只取了良秀 2 条 + 奥提斯 2 条。本轮**一次调用把其余 11 条全部取回**并落盘成 JSON。

取数成品 URL（**11 个 ask 串联在同一次 `expandtemplates` 调用里，实测可行**）：

```
%7B%7Bask%7Cquery%3D_id%40Data%3APersonalitypassives.json%3Bid%3A%3A<ID>%7Cmainlabel%3D-%7C
%3Fname%3Dn%7C%3Fwhere%3Dw%7C%3Ftrigger%3Dt%7C%3Faff1%3Da%7C%3Fnum1%3Dk%7C%3Flevel1%3Dl1%7C
%3Fdesc1%3Dd1%7C%3Flevel2%3Dl2%7C%3Fdesc2%3Dd2%7Climit%3D3%7D%7D
```

### 与引擎逐条比对的结果（**大部分不符**，是本项目目前最大的缺口）

| id | 归属·名称 | 引擎现状 |
|---|---|---|
| 1021201 | 浮士德·天究星 | ❌ **完全不符**。Wiki 是「单位的[咒杀【破】]层数降至0层时，对其施加[崩坏印记]」；引擎写的是「天究星刀≥10→获得迅捷」，疑似早期臆造 |
| 1021202 | 浮士德·黑兽化【卯】 | ⚠ 速度加伤已修为 **+2%/点**（本轮）；仍缺「**友方**触发咒杀时+1层天究星刀(每回合5次)」「自身触发额外+1」「触发援护防御时+5」 |
| 1021221 | 浮士德·快刀(支援) | ⬜ 未实现 |
| 1051201 | 默尔索·天退星刀 | ⚠ 近似：引擎对**所有技能**置「不可摧毁」；Wiki 限定 虎标弹→仅“快刀乱麻”，猛虎标弹→所有基础攻击技能 |
| 1051202 | 默尔索·插翅虎 | ⚠ 只有「战斗开始给12发」；缺「弹药不足时不取消攻击、只让烧伤部分失效」「装填条件」「攻击容量+2」「下回合过热」 |
| 1051221 | 默尔索·猛虎暴跃(支援) | ⬜ 未实现 |
| 1091301 | 罗佳·正义之魔法少女/绝望骑士 | ⬜ 未实现 |
| 1091302 | 罗佳·同步率警告 | ⚠ 引擎只写了「回合开始获得1层迅捷」，与 Wiki 的 加护/绝望 切换、充能→深泪 完全不符 |
| 1091303 | 罗佳·受叛骑士之私语 | ⚠ 引擎只写了「回合开始 sp>=0 则获得守护」，与 Wiki 的**理智下限 -40 / -44 保命**完全不符 |
| 1091304 | 罗佳·摧毁、撕裂、刺穿 | ⬜ 未实现 |
| 1091321 | 罗佳·为所有绝望之人…(支援) | ⬜ 未实现 |

> ✅ **本轮已修**：浮士德 1021202「每高于目标1点，伤害 **+2%**(最多+10%)」——
> 原实现 `value_per_stack:1` 只算 +1%。`verify-faust.mjs` **29 → 35 项**。

> ⚠ **这些是"引擎有、但和 Wiki 不符"的臆造内容**（1021201 / 1091302 / 1091303 最典型），
> 比"缺失"更有害 —— 它们看起来是实现了的。**下一轮优先处理这三条**：
> 替换成 Wiki 原文前，需要先确认它们引用的**新状态**是否存在于引擎
> （如 1021201 的 [崩坏印记]、1091302 的 充能→深泪），不存在的话要一并补。

> ✅ **Wiki 取数通道已恢复**（2026-09-13）：`dsh-fix` 曾在 bsk 被本机防火墙拦截时自动把
> `browserskill` 写进 `dsh-fix disabled` 条目。已移除该禁用（profile: `C:\Users\86135\.dsh\profiles\web\cordis.patch.yml`，
> 快照 `before-reenable-browserskill` 可整档回退）。恢复后 `bsk browsers` 显示两台浏览器在线、SESSIONS=0。
> **加载 `browser-skill` 技能后 `browser_*` 工具才会出现在本会话。**

---

## 一、测试工具（可直接复跑）

```powershell
node tests\battle-run.mjs <场数> [预设号] [verbose]   # 整场对战批量，真实引擎驱动
node tests\clash-probe.mjs                            # 拼点对撞统计（云解显现 vs 超速护卫）
node tests/legacy\verify-panic.mjs                           # 恐慌/士气低落链路回归 11 项
node tests\verify-editor-ui.mjs                       # 角色/技能/状态/恐慌编辑器 UI 回归 27 项
node tests\verify-heart-heaven.mjs                    # 心-天退星两条上下文挂点 18 项
node tests\verify-curse.mjs                           # 咒杀【迅捷】/【破】层数不额外获得 17 项
node tests\verify-trait.mjs                           # ④ 单位标签「只对某类单位生效」14 项
node tests\verify-status-wiring.mjs                   # ③ 通用状态接线 15 项
node tests\diff-status.mjs                            # ③ 状态覆盖度差异（对 Wiki 100 项）
node tests\audit-editor-coverage.mjs                  # 编辑器表达力审计（动作/条件/输入类型）
node tests\render-preview.mjs                         # 生成真实渲染快照页，供浏览器肉眼确认
node tests\dump-units.mjs [序号]                      # 导出引擎侧人格定义，供与 Wiki 人格页逐条比对
node tests\verify-meursault.mjs                       # ⑤ 默尔索人格页校正 21 项
node tests\verify-rodya.mjs                           # ⑤ 罗佳人格页校正 23 项
```

### ⑤ Wiki 人格页逐条比对方法（本轮走通）

1. `api.php?action=query&list=search&srsearch=<关键词>` 找页面 → 拿 pageid
2. `api.php?action=parse&pageid=<id>&prop=wikitext&**format=xml**` 取**原始模板参数**
   —— 人格页的技能表是 `{{技能链接|N技能-4阶技能威力=…|N技能-4阶硬币威力=…|N技能-修正值=…}}` 这种形式，
   **数值全部是原样文本，比渲染 HTML 好读得多**（别用 `prop=text`，会多出几十 KB 导航外壳）
3. `node tests\dump-units.mjs <序号>` 导出引擎侧同名技能，逐条对照

> ✅ **`format=xml` 是关键技巧**：`format=json` 把中文全部转义成 `\uXXXX`，体积约 6 倍；
> `format=xml` 的中文原样输出，一整张 8 技能的罗佳技能表约 22KB 就读完了（json 要 40KB+ 且被截断）。

**`修正值` 的落点**：引擎用**技能级** `sk.offenseOffset`（`battle_system.js` 的
`skillOffense(u,s) = u.offenseLevel + sk.offenseOffset`），**不是**单位级 `u.offenseOffset`。
单位级那个只用于 `calculateStats` 的基础攻守等级。

✅ **⑤ 默尔索 拇指东部指挥官IIII —— 逐条比对完成，6 处不符已修**（`verify-meursault.mjs` 21/21）

| # | Wiki 4阶原文 | 引擎原状 | 处理 |
|---|---|---|---|
| 1 | 令人热血沸腾。 技能威力5 / **硬币威力+4** / 修3 | coinPower 3 | **→4**（当初 4阶文本被截断，沿用了 3阶的 +3） |
| 2 | 「若自身的虎标弹**或**猛虎标弹**数为0**，则使本技能的拼点威力+2」 | 条件写成 `tiger_bullet >= 1` | **条件正好相反** → 改为 `all(虎标弹==0, 猛虎标弹==0)` |
| 3 | 两枚硬币的震颤施加均标「(每回合最多2次)」 | 无上限 | 加 `per_turn_max: 2` |
| 4 | 三连击-爆/快刀乱麻/超绝猛虎：「使其震颤引爆，并使其**震颤层数减为1层**」 | `count--`（5层→4层） | **→ 直接置 1** |
| 5 | 快刀乱麻币3 / 超绝猛虎币5：「**消耗虎标弹时，额外触发2次该效果**」 | 无 | 新增 `ammo_used` 条件 + `repeat_coin_effects` 动作 |
| 6 | （同 #5 的上下文）「若本硬币效果**消耗了**虎标弹，则本硬币伤害+50%」 | 无条件 `on_coin_toss +50%` | 保留原样（该硬币必消耗1发，等价；已记录为已知近似） |

**为 #5 新增的两项引擎能力**（编辑器自动可用，因为动作下拉框由 `EFFECTS` 驱动）：
- **条件 `ammo_used`**：读 `self._coinAmmoUsed`。与"剩余量为0"**不同** —— 用掉最后一发也算消耗了。
  该标志在 `battle_system.js` 每硬币弹药结算处写入，同时把 `ammo_used` / `coin_effects` 放进该硬币的 `coinCtx`。
- **动作 `repeat_coin_effects {times}`**：重放**本硬币的一整组效果**。
  既有的 `repeat_effect` 只能重放"上一条效果"，表达不了 Wiki 的"该效果"（振幅转换 + 震颤引爆这一组）。
  链上遇到自身会跳过，不会无限递归。

> ⚠ **又踩了一次 `_base` 参数名**：`times_mode:'fixed'` 时 `calc('times')` 读的是 `times_base`。
> 新动作已做成两种写法都兼容（`times_mode` 非 fixed 走动态求值；否则优先 `times_base`、回退 `times`）。
> 写新动作时请一律按这个模式处理，否则编辑器里填的数字会被静默忽略。

✅ **⑤ 罗佳 脑叶公司E.G.O::泪锋之剑 —— 逐条比对完成**（`verify-rodya.mjs` 23/23）

Wiki 取数 `pageid=53757`。**最致命的缺口是"深泪获取"整条链完全没实现** ——
四个技能都写着「命中时使自身获得N层深泪」，引擎一个都没有，导致深泪恒为 0，
三技能/强化三技能的"消耗深泪"永远触发不了（等于两条技能的效果全废）。

| 补什么 | Wiki 4阶原文 | 实现 |
|---|---|---|
| 深泪获取 | 骑士的护佑/褪色的信条 +2；以正义之力/以泪锋之剑 +3 | 命中时 `gain_status deep_tear` |
| 深泪成长 | 「自身每带有N层[守护之剑]，额外获得1层深泪(最多M层)」 | `count_mode:'status_count'` + per_stack/max_limit |
| 双剑→拼点 | 骑士的护佑 守护之剑≥3 → +1；以正义之力 每2层+1(最多2)；阿卡纳穿刺 每1层+1(最多5) | `mod_clash_power` + 动态层数 |
| 伤害系数 | 阿卡纳穿刺 每层**×1.5%**；阿卡纳裂泪穿剑 每层**×3%** | 原来是每层 ×1%（上限 30/60 倒是对的，说明当初就没写倍率） |
| 消耗量 | 「消耗**至多**20层深泪」 | 原 `count_base:10` 只消耗一半；且 `consume_status` 默认要求**足量**才消耗（18<20 直接不消耗）→ 补 `count_base:20` + `allow_partial:1` |

**这一轮挖出的最重要 bug —— `checkCondition` 丢了 context**

`battle_system.js` 有 4 处调用 `checkCondition(...)` 时**没有传第 6 个参数 `context`**：
`processSkillEffects` / 硬币级伤害修正 / `on_before_hit` / 命中触发辅助函数。

后果：**一切依赖上下文的技能级条件永远不成立** ——
`consumed_amount`（本次消耗量）、`gained_status`（刚获得的状态）、`ammo_used` 全部失效。
罗佳三技能的「伤害+(消耗的深泪层数×1.5)%」就算补了倍率也照样是 0，根因就在这里。

已全部补上 context。新增条件 **`consumed_amount`**：
读 `context.skillConsumedBy[status_id]`（本次技能累计消耗量），**不写 status_id 则读总消耗量**。
它的存在意义正是"消耗类词条会把层数清零，紧随其后的增伤若仍用 `status_count` 判定必然失效"。

> ⚠ **罗佳剩余唯一缺口**（下一轮）：
> ——（已补齐，见下）

✅ **⑤ 罗佳 泪锋之剑 EGO —— 全部完成**（`verify-rodya.mjs` 47 → **54/54**）

最后一条「**回合结束时**若自身的[泪锋]层数低于3层，则使自身失去15点理智值并使自身获得1层[泪锋](每回合最多1次)」的解法：

引擎**没有技能级 `turn_end` 调用点**——`processSkillEffects` 需要一个"当前技能"，而回合结束时拿不到。
解法是**纯数据**的：使用该技能时挂一个内部标记状态 `knight_oath`，把结算挂在**状态**的 `turn_end` 事件上。

```js
{ id: "knight_oath", name: "骑士誓约(内部结算)", category: "temporary", maxCount: 1,
  decay: { mode: 'clear_turn_end', ... },
  events: [
    { trigger:'turn_end', action:'lose_sp',     params:{value_base:15,...}, condition:{tear_blade < 3} },
    { trigger:'turn_end', action:'gain_status', params:{status_id:'tear_blade', count_base:1}, condition:{tear_blade < 3} }
  ] }
```

**为什么可行**：`processTurnEnd` 里 `triggerAllEvents('turn_end')` 在 `decayStatus()` **之前**执行
（`battle_system.js` 行 1269 vs 1300），所以标记在本回合内有效、回合结束即被 `clear_turn_end` 清掉。
零引擎改动，编辑器也能直接编辑这个状态。

> 💡 **这个套路可复用**：任何"技能级回合结束/回合开始"的词条，都可以用「使用时挂内部标记状态」承接，
> 不必给引擎加技能级触发点。

> ⚠ **注意恐慌会重置理智**：SP 掉到 -45 会触发[陷入恐慌]，而恐慌解除时引擎会把理智**重置为 0**
> （既有行为，不是 bug）。写"扣了多少理智"的断言时要让起始 SP 远离恐慌阈值，
> 否则测到的是 0 而不是扣减量 —— 本轮的测试就在这里踩过一次。

✅ **⑤ 浮士德 黑兽-卯魁首 —— 逐条比对完成**（`verify-faust.mjs` 29/29）

Wiki 取数 `pageid=48431`。**一技能「瞬步」原先就完全正确**（速度差≥3→硬币威力+1 / 目标破裂≥4→+1 /
拼点胜利施加破裂 / 币1 破裂强度+1 / 币2 破裂层数+1 / 速度≥10 重投），其余五条技能有缺口：

| 技能 | Wiki 4阶原文 | 原状 |
|---|---|---|
| 二技能 | 速度差 × **自身的[天究星刀]层数** → 伤害%(最多+50%) | 缺失（`multiply` 只能读**目标**状态） |
| 二技能 | 「**下回合**使自身获得2层[迅捷]」 | 写成了本回合 `gain_status` |
| 二技能 币2 | 目标带[咒杀【迅捷】]或[咒杀【破】] → 本硬币伤害+50% | 缺失 |
| 三/五技能 | 速度差 × **目标的[破裂]强度** → 伤害%(最多+50%) | 缺失 |
| 三/五技能 币3 | 速度≥10 → 本硬币伤害+30% | 缺失 |
| 三/五技能 币3 | 重复使用-命中时 对目标施加[咒杀…] | 缺失 |
| 四技能 | 本场战斗每累计失去体力上限10%的体力 → 攻击等级+1(最多6) | 缺失（引擎没追踪累计失血） |
| 四技能 | 速度高于目标每2点 → 基础威力+1(最多2) | 缺失 |
| 七技能 | 4阶**硬币威力 +10** | 填成了 2 |
| 七技能 | 每累计失去体力上限10% → 防御等级+1(最多6) | 缺失 |
| 三/四/七技能 | 援护防御/守护 的「(每回合最多1次)」 | 缺次数上限 |

**为本轮新增的引擎能力：**

1. **`multiply` 支持读自身状态** —— `getVal` 新增 `self_status_count` / `self_status_potency`。
   原先四个 source 里 `status_count`/`status_potency` 都只读**目标**，所以"速度差×**自身**天究星刀层数"
   这种写法根本表达不出来（Wiki 里良秀/浮士德两种都用了）。
2. **累计失去体力追踪** —— `applyDamage` 里累加 `defender._hpLostTotal`，
   并在表达式求值器的 `env.self` 暴露 `hp_lost_total`。
   于是「每累计失去体力上限10%→+1(最多+6)」可以直接写成
   `min(floor(self.hp_lost_total / (self.max_hp * 0.1)), 6)`，不用再加新 mode。
3. **编辑器补 `multiply` 的来源选择器** —— `source_a`/`source_b`/`status_id_a`/`status_id_b`
   原先在 `renderEffectParams` 里**没有渲染分支**（落到函数末尾的 `return ''`），
   该模式在界面上**根本配不出来**。现补 `MULTIPLY_SOURCE_OPTIONS` 下拉 + 状态下拉。

> 💡 **七技能的「直到本技能结束，自身不会陷入混乱」无需接线** —— 守备技能本来就会置
> `_chaosImmune`（`battle_system.js` 行 135），`applyStagger` 会检查它。查一下再动手，别重复实现。

> ⚠ **写编辑器验证器时注意状态库**：`verify-editor-ui.mjs` **没有调 `loadData()`**，
> `customStatusDatabase` 初始是空数组，所以只有 122 条旧版 `STATUS_TYPES` 可用，
> **自定义状态（天究星刀/咒杀/泪锋等）不在下拉里**。
> 需要在文件里手动 `window.customStatusDatabase = window.createDefaultStatusDB(); window.refreshStatusTypes();`。
>
> 顺带记一条更本质的：**只有 `loadData()` 才会把 `createDefaultStatusDB()` 灌进状态库**。
> 浏览器里 `main.js` 会调它，Node 桩里必须自己调 —— 这条已在前面章节详述。

✅ **⑤ 良秀 黑兽-卯 —— 逐条比对完成**（`verify-ryoshu.mjs` 22/22）

Wiki 取数 `pageid=44770`。**一技能「瞬步」与四技能「脚力。解放。呵。」原本就完全正确**，四条技能的
数值（技能威力/硬币威力/修正值）也全部对得上。只需补 5 处：

| 技能 | Wiki 4阶原文 | 原状 |
|---|---|---|
| 二技能 | 「**下回合**使自身获得2层[迅捷](每回合最多1次)」 | 写成了本回合 `gain_status` |
| 二技能 | 命中时 速度≥10 → 对目标施加1层[破裂] | 缺失 |
| 二技能 币2 | 速度≥10 → 本硬币伤害+30% | 缺失 |
| 三技能 币3 | 速度≥10 → 本硬币伤害+30% | 缺失 |
| 三技能 币3 | 重复使用-命中时 对目标施加[咒杀【迅捷】] | 缺失 |

> ⚠ **别用 `getStatusVal()` 断言"破裂层数"**：破裂在本引擎里的层数结算直接走
> `statuses.rupture.count` 原始字段，`getStatusVal` 对旧版状态不一定返回 count。
> 写"施加了N层破裂"的断言时读原始字段。（本轮踩过一次，`raw count` 才是可靠的。）

> 📌 **已定位但尚未处理**：奥提斯黑兽-卯 `pageid=44769`（下一轮直接用，不必再搜）。

**⑤ 当前进度**：默尔索 ✅ ／ 罗佳 ✅ ／ 浮士德 ✅ ／ 良秀 ✅ ／ 奥提斯 ✅ ／ 鸿路 ⬜ ／ 魔女岛橘雪莉（原创角色，不比对）

✅ **⑤ 奥提斯 黑兽-卯 —— 技能层逐条比对完成**（`verify-outis.mjs` 20/20）

Wiki 取数 `pageid=44769`。**一技能「瞬步」与四技能「部分黑兽化」原本就完全正确**，数值四项全对。

| 技能 | Wiki 4阶原文 | 原状 |
|---|---|---|
| 二技能 刺杀 | **没有**「速度差×目标破裂强度→伤害%」这一条 | 引擎**多塞了**一条（从良秀的同名逻辑串过来的）→ **已移除** |
| 二技能 | 命中时 **下回合**使自身获得1层[迅捷](每回合最多2次) | 写成了本回合且无次数上限 |
| 二技能 币2 | 速度≥10 → 造成的伤害+30% | 缺失 |
| 三技能 币3 | 重复使用-命中时 对目标施加[咒杀【迅捷】] | 缺失 |

> 💡 **这次是"多了"而不是"少了"**：奥提斯的「刺杀」被塞了一条 Wiki 里根本没有的增伤。
> 逐条比对要**双向**看 —— 既要找缺失，也要找多余。建议以后每个技能都按
> 「Wiki 列的每一条 → 引擎有没有」＋「引擎有的每一条 → Wiki 有没有」两个方向各过一遍。

> ⚠ **两个被动（1111201 / 1111221）尚未核对** —— 它们不是独立 Wiki 页面：
> `{{人格被动链接|1111201}}` 只输出 `<div class="personality-passive" data-id="1111201"></div>`，
> 内容由**页面 JS 动态填充**（`action=expandtemplates` 取不到）。要核对得打开渲染页再滚到该 div。
>
> **顺带发现一处可疑数据**：引擎里奥提斯的被动「黑兽化【卯】」写作
> `mod_damage_mult … value_status_id=foot_power_u value_per_stack=20 value_max_limit=15`，
> 而 `foot_power_u` 上限只有 3 层 → `floor(3/20)=0`，**这条被动恒为 0、实际是死的**。
> 由于还没拿到被动原文，**不猜数值**，留到下一轮取到后再改。

✅ **⑤ 鸿璐 Cinq协会东部3科 —— 技能层逐条比对完成**（`verify-honglu.mjs` 22/22）

Wiki 取数 `pageid=76458`（注意：Wiki 用「鸿**璐**」，预设里写的是「鸿**路**」）。
**一技能「发劲」与四技能「身轻如云」的技能效果原本就完全正确**。修了两处：

| 位置 | Wiki 4阶原文 | 原状 |
|---|---|---|
| 二技能 翠炎掌 | 若自身的[呼吸法]**强度**与目标的[**燃烧**]强度之和 ≥6 → 最终威力+1 | `status_sum` 条件**只写了 `status_id:'poise'`** → 退化成"自身呼吸法+目标呼吸法" |
| 三技能 | 同上（改为硬币威力+1） | 同上 |
| 四技能 身轻如云 | 修正值 **+2** | 填成了 0 |

**第二条是个隐蔽的真 bug**：`checkCondition` 的 `status_sum` 在缺 `status_id_b` 时会回退成
"两侧同状态"，于是"自身呼吸法 + 目标**燃烧**"被静默算成了"自身呼吸法 + 目标呼吸法"。
目标身上通常没有呼吸法，所以**条件实际退化为只看自身强度** —— 数值不报错、只是悄悄算错。
验证器里专门加了一条反例断言（目标有呼吸法8、燃烧0 → 必须**不**成立）。

**为此新增了两条工程约定：**

1. **追加人格的校正必须放在 `loadData()` 里** ——
   鸿璐属于 `EXTRA_DEFAULT_UNITS`（`units_honglu.js`），是在 `createDefaultDB()` **之后**
   才并入 `unitDatabase` 的。写在 `createDefaultDB()` 里会 `db[5] === undefined`。
   现统一挂在 `window.applyExtraUnitWikiFixes()`，由 `loadData()` 在合并后调用（幂等）。
2. **校正函数必须"找得到就说、找不到就喊"** —— 第一次实现用 `name.indexOf('鸿璐')` 匹配，
   而单位名是「鸿**路**」，于是**静默什么都没做**，diff 看起来"没变化"却不报错。
   现已改为 `/鸿[璐路]/` 匹配，并在未命中/命中数不符时 `console.warn`。

> ⚠ **`battle-run.mjs` 原先绕过了 `loadData()`**（自己拼 `createDefaultDB().concat(EXTRA...)`），
> 因此**测不到追加人格的校正**。已改为调用 `window.loadData()` 并用 `window.unitDatabase`，
> 这样批量对战跑的就是线上真正那份数据。

**⑤ 进度汇总：六个人格的「技能层」已全部逐条比对完成** ✅✅✅✅✅✅
（默尔索 21 ／ 罗佳 54 ／ 浮士德 29 ／ 良秀 22 ／ 奥提斯 20 ／ 鸿璐 22；魔女岛橘雪莉为原创角色，不比对）

**剩下的唯一一层是「被动」** —— 本轮把它的取数路径探明了：

### 被动数据源（已定位）

```
命名空间 Data = id 3500
Data:Personalitypassives.json     pageid 75931   约 326 KB
  ?action=raw 取原始 JSON
```

**JSON 结构**（记录备用）：

```json
{"dataList":[
  {"id":"1111201","sinner":"奥提斯","picture":"黑兽-卯","name":"…",
   "where":"战斗|支援","trigger":"共鸣|持有|None",
   "aff1":"忧郁","num1":"4","aff2":"None","num2":"None","aff3":"None","num3":"None",
   "level1":1,"desc1":"…(I阶效果)…","level2":4,"desc2":"…(III/IV阶强化)…"}
]}
```

- `id` 前三位是罪人编号（101=李箱 / 104=良秀 / 106=鸿璐 / 111=奥提斯 …），
  第 4-5 位是人格序号，末两位 `01`=战斗被动 / `02`=第二个战斗被动 / `21`=支援被动。
- `level1`/`level2` 是**解锁等级**，`desc2` 是强化后的完整文本（空串表示无强化）。

### ⚠ 两条走不通的路（省得下次再试）

1. **渲染页路线死了**：`{{人格被动链接|…}}` 输出空 div，
   但**页面 JS 在 Agent 浏览器里并没有把它填上** —— 打开渲染页读到的
   `heading "被动"` 下面是空的。所以"等 JS 跑完再读 div"这个方案不成立。
2. **`web_fetch` / `web_source` 仍然 403**（Cloudflare），无法用 offset/find 分段取。
   `browser_inspect html` **只能从偏移 0 读并且head 截断**，而 326KB 一次读不完。

### 可行的取数方案（下一轮）

**决定性发现：SMongo 的查询入口是 `{{ask}}` 模板，且可以用 `action=expandtemplates` 调用，输出极小。**

```
{{ask
  |table  = <数据页名, 如 Passive.tabx>
  |query  = 字段::值; 字段2::值2
  |mainlabel = -
  |?字段   = 显示名
  |limit  = 50
}}
```

调用示例（URL 编码后丢给 `action=expandtemplates&prop=wikitext&format=xml&text=…`）：

```
%7B%7Bask%7Ctable%3DPassive.tabx%7Cquery%3Did%3A%3A1111201%7Cmainlabel%3D-%7C%3Fid%3Did%7C%3Fname%3Dn%7C%3Fdesc1%3Dd1%7C%3Fdesc2%3Dd2%7Climit%3D5%7D%7D
```

**query 语法**（来自 `模块:Query` 源码）：
- `;` 分隔多个条件，`::` 分隔字段与值
- 值前缀：`!` 非 / `+` 任意 / `>` 大于 / `<` 小于 / `@` 正则 / `~` 不存在 / `&` 区间

**⚠ 关键约束**：`table=` 分支会 `mw.title.makeTitle('Data', table)` 然后读
`json['schema']['fields']` 作为字段类型表 —— **数据页必须带 `schema`**。
`Personalitypassives.json` 只有 `dataList`、**没有 schema**，所以直接查它会报
`Lua错误 在模块:Query的第26行：attempt to index field 'schema' (a nil value)`。
**`.tabx` 页面才带 schema。**

### 下一轮的最小步骤

1. **被动取数已打通** —— 用方法 2（**不传 `table=`**）绕开 `schema` 缺失：

```
{{ask|query=_id@Data:<页面名>;<字段>::<值>|mainlabel=-|?字段=标签|limit=N}}
```

可复制的成品 URL 格式（`expandtemplates` + URL 编码），实测**一次串 6 个 ask 也能正常返回**：

```
%7B%7Bask%7Cquery%3D_id%40Data%3APersonalitypassives.json%3Bid%3A%3A<ID>%7Cmainlabel%3D-%7C%3Fname%3Dn%7C%3Fwhere%3Dw%7C%3Ftrigger%3Dt%7C%3Faff1%3Da%7C%3Fnum1%3Dk%7C%3Flevel1%3Dl1%7C%3Fdesc1%3Dd1%7C%3Flevel2%3Dl2%7C%3Fdesc2%3Dd2%7Climit%3D3%7D%7D
```

2. **已取到并已处理的**（奥提斯 战斗被动 `1111201`）：

> 「若自身带有[脚力【卯】]**且目标带有[咒杀【迅捷】]**，则自身每带有1层[脚力【卯】]，使自身造成的伤害+5%(最多+15%)」

3. **已取到但尚未实现的**（支援被动，需要"速度值最高的1名友方单位"这种选取逻辑）：

| id | 归属 | 名称 | 原文 | 状态 |
|---|---|---|---|---|
| 1041121 | 良秀·支援 | 部分黑兽化修炼 | 回合结束时，使速度值最高的1名友方单位下回合获得2层[迅捷] | ✅ **已实现** |
| 1111221 | 奥提斯·支援 | 成群之兔 | 速度值最高的1名友方单位攻击带有[破裂]的目标时，造成的伤害+10%；下回合使该友方单位获得1层[迅捷](每回合最多1次) | ✅ **已实现** |

✅ **两条支援被动均已实现**，用到的两项新能力：

1. **`window.getFastestAlly(u)`** —— 引擎原先只有 `apply_status_ally` 的"取第一个队友"，
   Wiki 支援被动却反复用"**速度值最高的1名友方单位**"。新增后两处都复用它。
2. **`gain_status_fastest_ally` / `gain_status_next_turn_fastest_ally`** 两个动作
   （分别对应"立刻"与"下回合"）。

> 💡 **跨单位效果不必新增全局钩子**：奥提斯「成群之兔」的"友方攻击时伤害+10%"，
> 做法是**把载体状态 `rabbit_swarm` 挂到速度最高的队友身上**，
> 之后由**该队友自己出手时**的 `on_use` 事件结算 —— 状态事件本来就跟随持有者，
> 天然实现了"队友出手时由支援被动加算"。这个套路可以复用到其它支援被动。

> ⚠ **又是同一个坑，第三次**：`verify-*.mjs` 里 `const db = window.createDefaultDB().concat(EXTRA…)`
> **绕过了 `loadData()`**，于是看不到 `applyExtraUnitWikiFixes()` 补进去的内容
> （这次表现为"支援被动明明挂上了却完全不触发"）。
> **五个验证器已全部改为 `window.unitDatabase`。** 写新 harness 时请一律走 `loadData()`。

✅ **「速度值最高的1名友方单位」选取能力已新增**（引擎原先只有 `apply_status_ally` 的"取第一个队友"）

- 新增 `window.getFastestAlly(u)`：从同队存活单位里取速度最高的（同速取靠前；单人格编队时退回自身，免得被动空转）。
- 新增动作 `gain_status_next_turn_fastest_ally`：把状态加给"速度最高的友方"的**下回合**队列。编辑器自动可见（由 `EFFECTS` 驱动）。

> ⚠ **「迅捷」是 `temporary` 类状态，数值存在 `potency` 上，不是 `count`**：
> `addStatusNext` 对 temporary 会把 count **强制归 0**（`core_logic.js` 行 1359）。
> Wiki 写"2层[迅捷]"，引擎侧要写 `potency_base: 2` —— 与既有 `gain_status_next_turn(haste, potency_base)` 的用法一致。
> 本轮就在这里先踩了一次（写成 `count_base: 2`，结果加了 0 层）。

> ✅ **奥提斯的「成群之兔」已实现**（见本文件上方「两条支援被动均已实现」一节）——
> 采用的是"载体状态挂给速度最高的队友、由队友自己的 `on_use` 结算"的套路，**没有**新增全局跨单位钩子。

> ❓ **鸿璐的 3 条被动（1061601/1061602/1061621）—— 结论：wiki 侧数据缺失，不是引擎问题**

**四条路都试过，全部走不通**（避免下次重复浪费时间）：

| 试法 | 结果 |
|---|---|
| `id::1061601` / `::1061602` / `::1061621`（精确） | **0 行** —— 奥提斯 `id::1111201` 同样写法能取到，说明这三个 id 不在表里 |
| `id@10616`（正则） | **该路径根本不回填数据**：拿一条**已知存在**的记录 `id@1111201` 去测，同样只有 `limit` 个空行 |
| `sinner::鸿璐` / `picture::Cinq协会东部3科` | **0 行** —— 这两个字段不在 `module:Query/data` 的 schema 里，既不能输出也不能筛选 |
| `name::东5协会的呼吸法`（引擎里记的被动名） | **0 行** —— 同样不在 schema 里 |

**结论**：人格页 `{{人格被动链接|1061601}}` 引用了这三个 id，但
`Data:Personalitypassives.json` **没有对应行**（该人格是 2025.03 的新内容，数据页未同步）。
引擎里鸿璐目前那 1 个「东5协会的呼吸法」被动 `effects` 为空 —— 在 wiki 补上数据之前，
**没有可信来源可以填**，因此保持不变、不猜数值。

> ⚠ 顺带纠正上一条笔记：之前写的"`id@10616` 正则能匹配到 10 行（说明数据存在）"是**误读**，
> 那 10 行只是 `limit` 的占位空行。正则条件在本表上完全不生效。

✅ **奥提斯 战斗被动「黑兽化[卯]」已按 Wiki 修正**（`verify-outis.mjs` 20 → **29/29**）

Wiki 原文（id 1111201，上面已列）。原实现有**两个**问题：

1. `value_per_stack: 20` —— 脚力【卯】上限只有 3 层，`floor(3/20) = 0`，**这条被动恒为 0、实际是死的**。
   已改为 `per_stack:1 / multiplier:5 / max:15`（每层 +5%，最多 +15%）。
2. **漏掉了"目标带有[咒杀【迅捷】]"这半个条件** —— 原文是 `A 且 B`，原实现只有 A。
   已改为 `all(自身脚力≥1, 目标咒杀≥1)`。

> ⚠ **良秀的同名被动（1041101）不要一起改**：它是**两条各自独立的 +5%**
> （带脚力 +5%；目标带咒杀再 +5%），原实现是对的。
> 两个被动同名「黑兽化[卯]」但文本不同 —— 验证器里专门加了一条断言守住良秀那份。

> ⚠ **`dump-units.mjs` 原先也绕过了 `loadData()`**，导致追加人格的 Wiki 校正看不出来
> （dump 出来还是旧值，一度以为改动没生效）。已改为 `window.loadData()` + `window.unitDatabase`。
> **凡是"按 wiki 校正"的逻辑，harness 都必须走 `loadData()`** —— 这条已在 `battle-run.mjs` 上踩过一次。

> ✅ **顺带完成了一次独立验证**：打开渲染后的奥提斯人格页，其技能表与我上轮的修正**逐字吻合** ——
> 「下回合使自身获得1层(每回合最多2次)」、「若自身的速度值不低于10，造成的伤害+30%」、
> 「[重复使用 - 命中时] 对目标施加咒杀【迅捷】」，且「刺杀」确实**没有**速度差增伤那一条
> （印证了那处"多余效果"的移除是对的）。

✅ **⑤ 罗佳 泪锋之剑 EGO —— 补齐第二批（`verify-rodya.mjs` 23 → 47 项）**

| 补什么 | Wiki 4阶原文 | 实现 |
|---|---|---|
| 第二次深泪成长 | 褪色的信条/以泪锋之剑「**战斗开始时**自身每带有N层[穿刺之剑]，额外获得1层[深泪](最多M层)」 | `on_use` + `count_mode:'status_count'`（技能语境的"战斗开始时"即技能开始结算） |
| 击倒返泪 | 三技能/强化三技能「**攻击后**若目标阵亡，使自身获得相当于本技能消耗的[深泪]层数一半的[深泪]」 | 新增 `after_attack` 用法 + `skill_consumed` 动态量 + `hp_percent<=0` 判定 |
| 币3 增伤 | 三技能「若自身带有[泪锋]…则使本硬币造成的伤害+20%」 | 币级 `on_coin_toss` `mod_coin_dmg` + 泪锋层数条件 |
| 币3 转沉沦 | 三技能「使目标增加相当于自身[守护之剑]层数的[沉沦]强度(最多5级)」 | `apply_status` 的 potency 走 `status_count` 动态模式 |
| 4技能 双剑 | 骑士的信条 每2层守护之剑→硬币威力+1(最多2)；磨灭的自尊 每2层穿刺之剑→最终威力+1(最多2) | `mod_coin_power` / `mod_final_power` |
| 4技能 护盾 | 骑士的信条「获得体力上限(自身理智值/3)%的护盾(每回合最多1次)」 | `gain_shield` + `value_formula:'max(0, floor(self.max_hp * (self.sp / 3) / 100))'` + `per_turn_max:1` |
| 4技能 深泪 | 两个技能的「使用时获得5层[深泪](每回合最多2次)」 | `gain_status` + `per_turn_max:2` |

> 💡 表达式求值器的可用变量（`core_logic.js:1181`）：
> `self.{hp, max_hp, hp_percent, sp, speed, status.X.count|potency}`、`target.*`、`context.*`、
> 以及 `min/max/floor/ceil/abs/round/random`。护盾/伤害这类"按比例换算"的词条都能直接写公式。

> ⚠ **`consumed_amount` 条件现在有回退**：先读 `context.skillConsumedBy`，取不到再回退
> `unit._perSkillCounters['consumed_<id>']`。原因是 `after_attack` 阶段用的是**另一个** context
> （不是硬币循环里的 `coinCtx`），不这样回退的话「攻击后若目标阵亡…」永远为 0。
> `_perSkillCounters` 在**每次技能使用前**清零（`battle_system.js:93`），所以它是可靠的"本技能累计"。

### 编辑器表达力：一条判断规则（用户 2026-09-13 确认）

**不要机械地把所有非数字项都做成下拉框。** 按字段的语义分三类：

| 语义 | 控件 | 例子 |
|---|---|---|
| **枚举值**（游戏定死的有限取值） | `<select>` 下拉框 | 罪孽、伤害类型、状态、单位标记、弹药类型、震颤变体、E.G.O资源 |
| **引用已有对象**（但用户可能还没建好它） | `<input list>` + `<datalist>`：有下拉候选，也能手打 | 技能名（反击用哪个技能 / 替换成哪个技能） |
| **定义新东西**（用户自由命名） | 自由文本 | 技能名、单位名、状态名、恐慌名、**单位标签** |

单位标签是第三种：在**角色页定义**标签时手打（`updateUnitTraits`），
在**条件的「单位标签」**里引用时是下拉框（候选来自单位库现有标签）—— 定义与引用分开处理。

✅ **编辑器表达力：52/52 动作 + 9/9 条件 + 全部参数可编辑**（`audit-editor-coverage.mjs` 0 问题，`verify-editor-ui.mjs` 45/45）

审计发现的**三类真实缺口**（都已修）：

1. **参数被静默吞掉**：`renderEffectParams` 对未识别的 `type` 直接 `return ''` ——
   `sin_damage.affinity`、`set_unit_flag.flag`、`set_unit_trait.trait`、`convert_tremor.variant`、
   `extra_damage.dmg_type`、`set_sp.kind`、`potency_per_consumed.status_ids`、`use_skill_as_counter.skill_name`
   这 8 个参数在界面上**完全不显示**（看得见效果名，填不了参数）。
2. **`select_resource` 是自由文本**：名字叫 select，实际渲染成 `<input type="text" placeholder="资源ID">`，得手打 `wrath` 之类。
3. **条件缺 `gained_status`**：引擎 `checkCondition` 支持 9 种条件，下拉框只有 8 种；「首次获得X时」这类被动画不出来。

新增的下拉数据源（`constants.js`）：`DMG_TYPE_OPTIONS` / `SP_KIND_OPTIONS` / `UNIT_FLAG_OPTIONS` / `AMMO_TYPE_OPTIONS` / `BOOL_OPTIONS`；
动态来源（`editor_system.js`）：`getAllTraitOptions()` / `getAllSkillOptions()` / `getAllAmmoOptions()` / `getTremorVariantOptions()`
—— 全部从实时数据取，新增角色/状态后选项自动出现，不用改代码。

勾选框也按"选项用下拉"统一改成了 `<select>`：硬币「不可摧毁」、恐慌「所有硬币朝向」「每次拼点」。

**浏览器实测**（`render-preview.mjs` → `preview.html` / `preview-panic.html`）：把真实渲染函数产出的 HTML 写成静态页，
在 Chromium 里逐项肉眼确认 —— 七宗罪/状态/标签下拉均正确回填，多选框正常，恐慌编辑器 15 个字段齐全。

> ⚠ **浏览器点击的坑**：`browser_interact` 对 **`<div onclick>` 卡片**定位不准（点击落在错误的 y 坐标，无任何 JS 报错）；
> 对**真正的 `<button>`** 则正常。要在浏览器里验证"点开某个详情面板"，优先找真按钮，
> 或用 `render-preview.mjs` 的思路直接把渲染结果导成静态页看 —— 比反复点更可靠。

> ⚠ 别把多个验证器塞进同一条 pwsh 命令里跑 —— 合计耗时贴近 120s 上限，超时会被 kill 且
> **缓冲的 stdout 全部丢弃**（表现为"完全没有输出"），很容易误判成脚本卡死。分开跑。

✅ **② 自定义状态编辑器：扩展属性 0 → 13 个字段**（`verify-editor-ui.mjs` 27/27）

`status_editor.html` 此前只暴露 名称/ID/分类模板/四轴(dims·decay·settle)/上限/描述/事件，
但引擎 `getStatusRuntime` + `refreshStatusTypes` 支持的**成长与联动字段一个都编辑不了**。
现已补上「扩展属性 (引擎已接线)」区块：

| 字段 | 界面控件 | 引擎读取处 |
|---|---|---|
| `powerFromPotency {per,mult,cap}` | 每N点强度 / 倍率% / 上限% | `battle_system.js:786` 伤害随强度成长 |
| `powerFromCount {per,mult,cap}` | 每N点层数 / 倍率% / 上限% | `battle_system.js:790` 伤害随层数成长（泪锋用的就是这条） |
| `resOverride {slash,pierce,blunt}` | 三个 0.1 步进数值 | `battle_system.js:755` 抗性覆盖 |
| `shieldPerCount` / `wCorpShieldPerCount` / `onShieldLossConsume` | 三个数值 | `core_logic.js:761` 护盾联动 |
| `noExtraGain` | 复选框 | `addStatus` 已持有时不额外获得层数 |

写入器 `updateStatusExt` 支持扁平键与 `"组.字段"` 两种写法；子字段为 0 时**删除该子字段**，
整组清空则**移除整组**（不残留空对象），并主动 `delete def._rt` 使运行时缓存失效。
`verify-editor-ui.mjs` 里驱动验证了全部形状，含「`resOverride: 0.5` 不被当成空值」这类边界。

✅ **② 自定义恐慌编辑器：效果字段 6 → 15 全量对齐**

引擎 `PANIC_FX` 共 **17 个效果字段，全部已接线**（逐条核对过调用点）：
`turnStart` / `turnEnd` / `allCoinsTails` / `clashHpCost` / `hpLoss` / `allySpLoss` / `poiseLoss` /
`clashPowerFlat` / `clashPenaltyOnTails` / `clashVsBleed` / `onClashWinDmgUp` / `onClashWinUp` /
`onClashLoseDefUp` / `onClashLoseTargetSpLoss` / `dmgVsSlower` / `dmgVsNonHonglu` / `healOnHitFromBleed`

但编辑器此前只暴露 6 个 —— **引擎支持、界面表达不出**，自定义恐慌因此画不出
「暗算 / 贾丘 / 憎恶 / 血戏 / 忧郁 / 暗腕 / 荆棘 / 不洁 / 安息」。现已全部暴露，
并按「拼点修正 / 伤害修正」分组；数值框复用 `updatePanicFlag`（0=不启用，负数可存，如 `clashPowerFlat:-1`）。

> 排查提示：`PANIC_FX` 的字段是**扁平放在 `low`/`panic` 对象上**的
> （如 `{ panic: { clashPowerFlat: -1 } }`），不是 `{ panic: { fx: {...} } }`。
> 写新字段时直接加键即可，`applyPanicTurnStart` / `panicFxOf` 会自动读到。

预设号：0=浮士德黑兽-卯魁首 1=良秀黑兽-卯 2=奥提斯黑兽-卯 3=罗佳泪锋之剑EGO 4=默尔索拇指东部指挥官 5=鸿路东部5协会3科 6=魔女岛橘雪莉

### ⚠ 写测试前必读：`calc()` 的参数名约定

`executeAction` 里 `calc('potency')` → `calculateDynamicValue('potency', p, ...)`，而该函数的
`mode = p.potency_mode || 'fixed'`，`'fixed'` 分支返回的是 **`p.potency_base`**——

> **手写效果参数时必须用 `{ potency_base, potency_mode:'fixed', count_base, count_mode:'fixed' }`。**
> 写成 `{ potency: 2, count: 1 }` 会被静默解析为 **0/0**（不报错、不告警）。

真实 DB 全部遵循此写法（见 `core_logic.js:223`、`units_honglu.js:14`）。第一次写
`verify-heart-heaven.mjs` 时正是踩了这个坑，误判"挂点没生效"，实际是测试传错了键名。

### ⚠ 更隐蔽的一条：桩环境必须调用 `window.loadData()`

`window.customStatusDatabase` 的**初始值是空数组**（`core_logic.js:7`），只有 `loadData()`
才会用 `createDefaultStatusDB()` 填充它、再经 `refreshStatusTypes()` 并入 `STATUS_TYPES`。

> 不调用 `loadData()` 时，`getStatusDef('curse_haste')` 返回 `undefined`，
> `addStatus` 会退回 `def ? … : true` 的兜底分支 —— **读不到 dims / maxCount / noExtraGain**，
> 于是"定义处明明写了、行为就是不对"。`burn`/`tremor` 这类旧状态因为命中 122 条旧版
> `STATUS_TYPES` 而不受影响，**所以只有新加的状态会出问题**，极具迷惑性。
>
> **写任何新状态验证器时，`vm.runInThisContext(...)` 之后立刻 `window.loadData();`**

### ⚠ `refreshStatusTypes()` 的白名单会静默丢字段（已加兜底）

`refreshStatusTypes()` 把自定义状态搬进 `STATUS_TYPES` 时走的是**显式字段清单**，
清单外的键会被直接丢掉。本轮新增的 `noExtraGain` 就正好落在这个坑里。

已在清单末尾补 `noExtraGain: s.noExtraGain`，并加了一段**通用透传兜底**：

```js
Object.keys(s).forEach(k => { if (!(k in STATUS_TYPES[s.id])) STATUS_TYPES[s.id][k] = s[k]; });
```

以后给状态定义加新字段（如 `noExtraGain`）不必再改这个函数。



引擎桩的**两个关键点**（踩过坑）：
- `sleep` 必须在加载后打桩成 `() => Promise.resolve()`，否则每轮拼点真实等 50ms，800 场要十几分钟
- `window.clashPanelEnd` 会被引擎在加载时**覆盖**，桩必须放在 `vm.runInThisContext` **之后**

回滚点：`js\battle_system.js.bak-wiki-p0`（P0 修改前的原始版本）

---

## 二、已修复清单

### A. 规则类（以灰机 Wiki 原文为准）

| # | 位置 | 问题 | 修法 |
|---|---|---|---|
| 1 | `battle_system.js` `rollSkill` 等级补点 | 加的是攻击等级差**原值**且对低方倒扣 | 改 `Math.max(0, Math.floor(lvDiff/3))`（Wiki《攻击等级》：差值÷3 向下取整，仅高方获得） |
| 2 | `rollSkill` / `applyDamage` 减算硬币 | 反面 `+威力`（回弹） | 反面一律不计入；只保留"正面按负值计入 + 最低 0"（Wiki：最终威力=基础+正面数×硬币威力） |
| 3 | `rollSkill` 拼点概率 | 缺 `mod_heads_prob`（伤害路径有） | 两条路径统一 `50 + SP + mod_heads_prob` |
| 4 | `physicalDamageValue` 混乱分支 | 缺"加算增伤"项 | 补 `+ _res_add/100`（Wiki《伤害计算》） |
| 5 | `processTurnEnd` | `on_stagger_recover` / `on_stagger_end` **从不 fire** | 混乱解除时补 fire |
| 6 | `resolveClash` 两处 | 拼点失败给 `-2` 理智 | **移除**——Wiki「基础理智值减少条件」只有"友方单位阵亡"一条；这条凭空机制是镜像战雪崩的根因 |
| 7 | `processTurnEnd` | 恐慌无时限 → 单位永久无法行动 | 默认恐慌**一回合后解除 + 理智重置为 0**（Wiki《理智值》E.G.O 侵蚀章节） |
| 8 | `constants.js` `TRIGGERS` | `on_skill_cancel` 被 fire 但未登记，编辑器选不到 | 补登记 |
| 9 | `resolveClash` | `on_clash_lose` **从不 fire** | 胜负确定后补 fire |

核对**通过、无需改动**的：拼点胜利回理智 `10+2(n-1)`（Wiki：基础 10，第二次起每次 +20%）；击杀 +10；暴击倍率 1.2；暴击伤害走第二乘区；物理抗性增伤三档；伤害等级项 `d/(|d|+25)`；最低伤害 `max(1,硬币值×5%)`；四舍五入；混乱 ×2/×2.5/×3；护盾回合末清零；SP 上下限 ±45。

### B. 预设人格数值（系统性填表错误）

`core_logic.js` 里 4 个预设把 Wiki 表头的「**修正值**（攻击等级修正）」填进了 `coinPower`，导致硬币威力偏小。已按 Wiki 4 阶校正（同时补 `offenseOffset`）：

| 预设 | 技能 → 硬币威力（修） |
|---|---|
| 浮士德黑兽-卯魁首 | 瞬步 4(1) / 我将开拓道路 6(2) / 目不能追 4(3) / 云解显现 4(4) / 遵命 4(2) |
| 良秀黑兽-卯 | 瞬步 4(1) / 如镌刻所示 6(2) / 以镌刻诅咒之剑刺穿吧 4(4) / 脚力。解放。呵。 8(1) |
| 奥提斯黑兽-卯 | 瞬步 3(2) / 刺杀 6(3) / 刻咒杀剑 4(5) / 部分黑兽化 7(0) |
| 罗佳泪锋之剑EGO | 骑士的护佑 4(1) / 以正义之力 4(2) / 阿卡纳穿刺 4(3) / 骑士的信条 **10(1)** / 磨灭的自尊 4(2) / 褪色的信条 4(3) / 以泪锋之剑 4(4) / 阿卡纳裂泪穿剑 5(5) —— **8 个全修完** |
| 默尔索拇指东部指挥官IIII | 二连斩-爆 4(3) / 三连击-爆 4(4) / 快刀乱麻 **4(5)** / 超绝猛虎杀击乱斩 **3(6)** / 令人热血沸腾。 3(3) —— **5 个全修完**（后两个技能原值恰等于修正值故本就正确） |

> 系统性数值错误的完整名单：**浮士德 / 良秀 / 奥提斯 / 罗佳 / 默尔索 五个预设**都把「修正值」填进了 `coinPower`。
> **鸿路（`units_honglu.js`）与橘雪莉（`units_yukari.js`）不在其列**。
> ✅ **鸿路已对 Wiki《鸿璐Cinq协会东部3科》4 阶逐条核验通过**：发劲 6+(7)×1 修2 ／ 翠炎掌 6+(5)×2 修2 ／ 到最后一招为止都请好好接下哦？ 5+(4)×3 修3 —— 与原数据**完全一致，无需修改**。
> （另注：Wiki 页名用「鸿**璐**」，代码里写的是「鸿**路**」，仅命名差异，不影响引擎）

修复效果的可观测证据：罗佳镜像战从 **28 回合**降到 **16 回合**，回到其他预设的 8–15 区间。

### C. 其它接线 bug

| 位置 | 问题 | 修法 |
|---|---|---|
| `core_logic.js` 默尔索反击 | `condition:{stat:'tiger_bullet'}` —— `checkCondition` 不认该 stat，左侧恒 0 → **条件恒真** | 改 `status_count tiger_bullet >= 1`（与其被动同构） |
| `battle_system.js` `decayStatus` | `normalizeStatusDef` 不透传 `isGlobal` → 血宴被当空壳删除 | 消费端回落到原始 `getStatusDef(id).isGlobal` |

### D. 恐慌系统（新增）

- `constants.js`：`PANIC_TYPES`（38 类型，含 Wiki 原文效果文本）、`PANIC_LEVELS`、`DEFAULT_PANIC_TYPE='helpless'`（无措=罪人默认，陷入恐慌时"本回合内无法行动"）、`STATUS_TYPES['panic_low'/'panic_full']`、`PANIC_FX`（25 类型的结构化效果）
- `core_logic.js`：`getPanicTypeId/getPanicType/setPanicType`（含 `固定恐慌` 被动不可改）、`panicLevelOf/panicFxOf/panicAllCoinsTails`、`applyPanicState`（**自身获状态 + 敌人被赋 1 层**，Wiki 原文）、`applyPanicTurnStart/TurnEnd`
- `battle_system.js` 挂钩：`processTurnStart` / `processTurnEnd` / `rollSkill` 概率（苍白·噪音：所有硬币必反面）/ `handleClashWin`（荆棘、憎恶胜侧）/ 拼点胜负处（憎恶败侧）/ `secondMultBonus`（贾丘）/ `checkStaggerSkip`（无措：无法行动）
- 异想体（`type==='ABNO'`）全程豁免：不获得恐慌类型、不进入士气低落/恐慌

---

## 三、未完成 / 待决

1. ~~罗佳剩余 4 技能取数~~ ✅ **已完成**（`阿卡纳穿刺` 3→4、`骑士的信条` 1→**10**、`磨灭的自尊` 2→4、`阿卡纳裂泪穿剑` 5 原值即正确）
2. **默尔索 / 鸿路 对 Wiki 复核**（两者硬币威力是 3/4/5/6 与 7/5/4/10 的量级，不属于"填成修正值"的形态，大概率本来就对）
3. **`超绝猛虎杀击乱斩` 技能级 `ammoCost` 缺失**（仅 3 枚硬币各带 `ammoCost:1`）
4. **恐慌剩余项（已收窄到 1 项半实现）**：
   - ✅ 暗算 → 已在 `secondMultBonus` 消费「速度高于目标 +10%」（**"单方面攻击时"那半个条件未覆盖**，需要调用方把上下文传进来）
   - ✅ 呈血的拼点半边 → 已在 `rollSkill` 消费「目标带流血 +2 / 不带 −2」
   - ⬜ **呈血的"攻击命中时按目标流血强度回血"** —— 需要改动命中流程（`resolveOneSided` / `processCoinEffects` / `applyDamage` 的签名或调用点），是本次唯一剩下的半实现
   - ✅ **2025 收官状态：上述半实现已全部闭环** —— 呈血回血挂到 `resolveOneSided` 的 `applyDamage` 调用点之后（`healOnHitFromBleed`）；暗算的"单方面攻击"半边用一次性标记 `_oneSidedAction`（`startCombat` 置位 / `rollSkill` 清除）实现；分裂的拼点扣血与不洁的拼点失败扣理智都在 `resolveClash` 内落地。**现在没有任何已知的半实现。**
   - 效果字段总数 **17 种**：`turnStart`/`turnEnd`/`hpLoss`/`allySpLoss`/`poiseLoss`/`allCoinsTails`/`clashPowerFlat`/`clashPenaltyOnTails`/`clashVsBleed`/`clashHpCost`/`healOnHitFromBleed`/`dmgVsSlower`/`dmgVsNonHonglu`/`onClashWinDmgUp`/`onClashWinUp`/`onClashLoseDefUp`/`onClashLoseTargetSpLoss`
   - 未接入的类型都是**剧情/敌人专属**，其效果引用的是模拟器里不存在的目标（如「指令崩坏的危机」只对"指令目标"加成、「破损至无可挽回的身体」绑定以斯拉与韦斯帕、「贾丘」只对除鸿璐以外目标、「糖果」为活动特例），需要对应 NPC 单位才有意义
   - 覆盖率：`PANIC_FX` 共 27 个类型有被执行器消费的效果（`turnStart`/`turnEnd`/`hpLoss`/`allySpLoss`/`poiseLoss`/`allCoinsTails`/`clashPowerFlat`/`clashPenaltyOnTails`/`clashVsBleed`/`dmgVsSlower`/`dmgVsNonHonglu`/`onClashWinDmgUp`/`onClashWinUp`/`onClashLoseDefUp`）
5. ~~⚠ 需人工裁决：拼点特殊硬币取向~~ ✅ **已定案（作者确认）——「碎币模型」**
   不可摧毁 / 截除硬币在拼点中被"拼掉"后变成**碎币**，硬币威力固定为 **1**：
   - **拼点口径**：算作已消耗（`c1--`/`c2--`），拼点照常推进到一方硬币耗尽；**全部变碎币 = 该方拼点失败**
   - **伤害阶段**：碎币**仍会打出**（不会少一枚硬币的伤害），效果保留，威力按 1 计 —— 由 `getEffectiveCoins()` 把碎币加回来
   - 因此**删除了原先"本轮没摧毁硬币就立刻结束拼点"的提前收工**，也**不再有 99 轮空转**
   - 拼点与伤害是**两次独立骰点**（拼点全正面 ≠ 伤害阶段全正面；碎币在伤害阶段掷出反面时其 1 点威力同样不计）
   - 实测（`clash-probe.mjs`，N=300）：云解显现 vs 超速护卫 → 攻方 99.3%/99.7%/97.0%/100%（SP 0/−20/−45/+30）
   - 另修：`isAtk` 原本把 `subtype:'enhanced'` 也算作主动方，导致**强化守备技能会主动发起拼点**；已收紧为只认技能类型 `attack`/`ego`（守备技能不主动拼点，强化防御只在其为主要攻击目标时自动参战）

6. ⬜ **仍存疑（待作者/ Wiki 进一步确认）**：Wiki 原文是「带有{{不可摧毁的硬币}}与{{截除硬币}}的攻击技能在拼点失败**若未被摧毁则可进行攻击**」。按碎币模型，硬币确实还在（只是碎币），是否应当"拼点失败的攻击技能仍进入伤害阶段"？作者倾向于"能正常继续造成伤害"，但与那句"若未被摧毁"的读法存在歧义。当前引擎行为：**只有拼点胜方进入伤害阶段**。

---

## 四、Wiki 取数方法（下次直接用）

- Wiki 对非浏览器请求返回 Cloudflare 交互挑战，**必须走 `browser_*` 工具**
- 原始 wikitext：`https://limbuscompany.huijiwiki.com/index.php?title=<页名>&action=raw`
- 大页面的分节读取：`api.php?action=parse&page=<页名>&prop=text&section=<n>&format=json`
- 找页名（省 token）：`api.php?action=query&list=search&srsearch=intitle:<关键词>&srlimit=10&srprop=size&format=json`
- 身份页技能表字段：`N技能-4阶技能威力` / `N技能-4阶硬币威力` / `N技能-修正值`（**硬币威力才是 `coinPower`，修正值是 `offenseOffset`**——本项目的系统性错误正源于此）

---

## 五、功能建设阶段（当前进行中）

### 已完成
1. **角色面板**：新增「恐慌类型」下拉（38 个预置类型 + 自定义类型）与「标签」输入框 —— 浏览器实测通过
2. **自定义恐慌效果**：状态页新增「恐慌类型 · 自定义恐慌效果」区块（可编辑名称/ID/两档效果文字、回合开始/结束施加状态、强制反面、拼点扣血、失去体力、友方失去理智），保存后经 `registerCustomPanicTypes()` 合并进 `PANIC_TYPES` / `PANIC_FX` 立即生效 —— **全链路实测**（状态页新建 → 单位页下拉可选）
3. **技能编辑器补齐字段**：`subtype`（强化守备/反击必需）、`offenseOffset` / `defenseOffset`、`ammoType`、`coinTypeDefault`（联动改写每枚硬币）、`replacePerTurnMax`、`cancelCondition`、`indiscriminateCondition` —— 由 `verify-editor-ui.mjs`（15/15）断言验证
4. **僵尸状态接线（已接 11 个通用词条）**：
   - `base_power_up/down` → 拼点与伤害的**基础威力**
   - `coin_power_up/down` → 拼点与伤害的**硬币威力**
   - `slash/pierce/blunt_res_down` → `physicalDamageValue`
   - `wrath/gloom/envy_res_down` 及 `*_res_up` / `*_res_add` → `sinDamageValue`（Wiki：罪孽抗性增伤逻辑同物理）
   - `hp_max_up` → `calculateStats`（上限变化同步调整现存体力）
   - `min_speed_up` / `max_speed_up` → `calculateStats` 速度上下限
   - `sp_heal_nerf` → `adjustSP` 正向回复（与体力侧 `heal_nerf` 同构：`min(5,强度)×10%`）
   - `aggro_up` / `aggro_down` → `getUnitTarget` 目标排序（1 点攻击欲望 ≈ 1 点速度权重）

### ④ 单位标签（已完成）
- **数据**：`unit.traits`（自定义角色页的「标签」输入框写入；引擎效果 `set_unit_trait` 也写同一字段）
- **条件**：`checkCondition` 新增 `case 'trait'` —— 写法
  `{ type:'trait', target:'target'|'self', trait:'鸿璐', op:'==', value:0 }`
  （`lhs` 用 1/0 表示是否带该标签，复用既有 op/value 比较；`value:0` 即"只对**不**带该标签的单位生效"）
- **编辑器**：效果条件构建器的类型下拉新增「单位标签」项 + 标签名输入框
- **首个使用者**：贾丘恐慌的「对除鸿璐以外的目标造成的伤害+20%」已改为**标签优先、名称兜底**
  （给目标打上 `鸿璐` 标签即精确生效；未打标签时回落到老的名称包含判断，向后兼容）

### 测试命令
```powershell
node tests\verify-editor-ui.mjs      # 编辑器模板断言 15 项
node tests\battle-run.mjs <场数> [预设号] [verbose]
node tests\clash-probe.mjs
node tests/legacy\verify-panic.mjs          # 恐慌回归 11 项
```

### 待办：预设人格专属状态（需要 Wiki 规则）
✅ **已完成（Wiki 原文确认并接线）**：
- `foot_power_u`（脚力【卯】，pageid 45063）：最大值 3；回合结束时**下回合使自身获得 5 层迅捷**；回合结束时**层数减为 1 层** —— 用状态自身 `events` 实现
- `curse_haste`（咒杀【迅捷】，pageid 45064）：基础值 3；因受**速度≥10** 的目标攻击触发自身破裂时**层数减为 1** 并对自身施加 1 层破裂；**层数归零时**受相当于自身破裂强度的暴食伤害并解除
- `curse_break`（咒杀【破】，pageid 48807）：基础值 3；触发自身破裂时**层数减为 1** 并在下回合施加 1 层束缚；**若下回合束缚将 ≥3 层则不施加束缚、改为层数减为 2**；层数归零时受暴食伤害
  → 咒杀两者的"归零暴食伤害"用状态自带 `onExpire` 事件实现；触发逻辑挂在 `applyDamage` 的破裂结算块内

✅ **`heart_heaven`（心-天退星，pageid 52920）4/4 条全部落地**：
  ✅ 回合开始时每失去 15% 体力给 1 层[伤害强化]+1 层[威力提升]（各最多 5 层）
  ✅ 速度高于目标 ≥3 点时伤害 +(速度差×5)%（最多 +20%）
  ✅ **令技能使敌方增加的震颤强度 +3 级、层数 +1 层** —— 在 `executeAction` 的 `apply_status` 分支里引入**施加者上下文**（判据：施加者持心-天退星 + 状态为震颤 + 目标属敌方阵营）
  ✅ **"二连斩-爆"/"三连击-爆" 的最后一枚硬币转为不可摧毁** —— `checkIndestructible(skill, idx, unit)` 新增**单位上下文第三参数**（两处调用点已补齐）
  ↳ 原 description 写的是"速度+3 / max40% / 震颤额外+2"，与 Wiki 不符，**已按 Wiki 更正**。

  **行为验证已完成**（`verify-heart-heaven.mjs`，18/18）——不再只是"语法过"：
  - ① 持状态→敌方：强度 2→**5**、层数 1→**2**；无状态对照 2/1 原样
  - ① 边界：持状态→**友方**不生效（原文限定"使**敌方**增加"）；持状态→敌方**流血**不生效（仅震颤）
  - ② 末枚硬币：二连斩-爆末枚/三连击-爆末枚 → 不可摧毁；首枚、次枚 → 可摧毁；无状态末枚 → 可摧毁；不相关技能末枚 → 可摧毁
  - ② 回归：硬币自带 `isIndestructible` 标记仍生效；`checkIndestructible(skill, idx)` 两参调用不报错（向后兼容）
  - ③ 端到端：**真实预设「默尔索 拇指东部指挥官 IIII」**的 `二连斩-爆` 首枚硬币效果，1/0 → **4/1**（+3/+1 精确命中），且该技能末枚硬币在持状态时判定为不可摧毁
- ✅ **咒杀【迅捷】(pageid 45064) / 咒杀【破】(pageid 48807) 尾注「※带有本效果时，本效果层数不会额外获得」** ——
  此前**完全没实现**（`addStatus` 照常累加，3 层能被反复叠到 6、7 层）。
  现在两个定义都带 `noExtraGain: true`，`addStatus` 在**已持有(层数>0)** 时跳过累加；层数归零解除后重新施加可恢复基础值 3。
  引擎自身的"层数减为1层/减为2层"是**直接赋值**，不经过 `addStatus`，不受此规则阻挡 —— 已验证。
  两条 description 也补上了 ※ 句与 pageid。
  ↳ 行为验证 `verify-curse.mjs` 17/17：含"已持有1层时再施加不涨回3""解除后恢复3""脚力【卯】等无标记状态仍正常累加"。
- ✅ `overheat`（过热，pageid 52916）：**最大值 5**；回合开始时对自身施加层数相当于本效果层数的[拼点威力降低]与[易损]；回合结束时解除。
  ↳ 原 description 写的是"速度+2 / 拼点威力-总消耗/2"，与 Wiki 不符，**已按 Wiki 更正**。

✅ **③ Wiki 通用增益 / 通用减益 —— 覆盖度 100/100，缺失 0**（`diff-status.mjs`）

取数：`api.php?action=query&prop=links&titles=状态效果/通用增益状态效果|状态效果/通用减益状态效果`
（pageid 56103 / 56104，`plnamespace=0`，剔除导航链接）→ 存入 `tests/wiki-status-index.json`。

引擎侧 147 条状态，逐条比对后**只找出 4 处差异，且全部是命名问题、非功能缺失**：
| Wiki 名称 | 引擎原状 | 处理 |
|---|---|---|
| 强壮 | `power_up` = 「威力提升(强壮)」 | 别名，无需改 |
| 虚弱 | `power_down` = 「威力降低(虚弱)」 | 别名，无需改 |
| E.G.O资源获取量提升（pageid 2241） | `sin_gain_up` = **「罪孽碎片获取提升」** | **已改名逐字对齐**；接线点 `generateSinResource()` 原本就在，只是名字对不上导致 diff 报缺 |
| 理智值恢复效率减少 | `sp_heal_nerf` = 「理智恢复效率减少」（少一个「值」） | **已改名逐字对齐** |

> 结论：引擎的状态**功能**覆盖本来就是满的，之前的"缺口"是**命名与 Wiki 不完全一致**。
> 改完后 `diff-status.mjs` 报告 增益 48/48、减益 53/53、**缺失 0**。
> 行为验证见 `verify-status-wiring.mjs`（15/15）：E.G.O资源 0层→+1 / 2层→+3 / 5层→+6 / 池上限99；
> 理智回复 2层打8折、5层打5折、且只影响回复不影响扣减。

✅ **④ 单位标签支撑「只对某类单位生效」—— 端到端可用**（`verify-trait.mjs` 14/14）

三处已全部就位并交叉验证：
- 引擎条件入口 `checkCondition` 的 `case 'trait'`（`core_logic.js:1224`）：`{type:'trait', target:'target', trait:'鸿璐', op:'==', value:1}`
- 效果写入 `set_unit_trait`（`calculateStats` 内，幂等去重）
- 编辑器「标签」字段 `updateUnitTraits`（`editor_system.js:475`，识别英文逗号 / 中文逗号 / 空格）
- 端到端：带门控条件的被动经 `triggerEvents('on_use', …)` 只对带标签目标施加状态，无标签目标完全不触发

✅ **罗佳三件套（Wiki 原文确认并接线）**：
- `guard_blade`（守护之剑，pageid 54172）：正面/无法解除/**最大5**；回合开始时每层给 1 层[防御等级提升]（最多5）；回合开始时使**最左侧行动槽挑衅值 +(层数×3)(最多+15)**；回合结束时解除
- `pierce_blade`（穿刺之剑，pageid 54174）：正面/无法解除/**最大5**；回合开始时每层给 1 层[攻击等级提升]（最多5）；所有行动槽**挑衅值 −(层数×0.15)(最多−0.75)**；回合结束时解除
- `tear_blade`（泪锋，pageid 54176）：正面/无法解除；回合开始获得 5 层[深泪]（**3 层时额外 +5**）；回合结束失去 **(层数×15) 点理智**；基础攻击伤害 **+(层数×10)%(最多+30%)**（走引擎既有 `powerFromCount` 通道）；带[加护]时回合开始获得等层[拼点威力提升]，带[绝望]时改为等层[突刺威力提升]

**⚠️ 两点精度说明（已如实标注在代码注释里）**：
1. **挑衅值**：游戏内是 0~1 的概率权重，本引擎的目标排序用"离散权重 ≈ 速度点数"近似。
   守护之剑的 `+层数×3 / 最多+15` 是按 Wiki 数值直接映射的；穿刺之剑的 `−层数×0.15 / 最多−0.75` 因量纲不同，取了"每层降 1 点权重、最多 5 点"的同向近似。
2. ✅ **咒杀的暴食伤害已修正**：新增引擎动作 `sin_damage`（按指定罪孽抗性折算的伤害，抗性换算与 `applyDamage` 同口径），
   两条咒杀的 `onExpire` 已由 `take_damage` 改为 `sin_damage` + `affinity:'gluttony'`，暴食抗性正式参与结算。

**⚠️ 已知精度缺口**：咒杀的"暴食伤害"目前用 `take_damage` 结算，**没有过暴食罪孽抗性**。
要完全对齐需新增一个引擎动作 `sin_damage`（按对应罪孽抗性折算的伤害），列入 ③ 的后续项。

**取数方法（已验证有效）**：
`api.php?action=parse&page=<页名>&prop=text&format=json&disablelimitreport=1&disableeditsection=1`
—— **只返回正文 HTML，避开 49KB 导航壳**。比 `action=raw` 有效，因为状态页 raw 只是 `{{状态页面|{{PAGENAME}}}}` 空壳。
查页名：`api.php?action=query&list=search&srsearch=intitle:<关键词>&srlimit=10&srprop=size&format=json`

### 附：一条重要旁证（关于拼点失败掉理智）
活动战数据页显示部分单位有**专属**的理智规则：
> 「拼点失败时，根据拼点次数按比例减少（减少量：基础值为 5 / 3，从第二次拼点起，每次拼点增加 10%）」

即"拼点失败掉理智"是**特定单位的特殊机制**，不是全局规则 —— 印证了此前移除全局 `-2/轮` 是正确处置（可作为"每单位专属理智机制"功能的实现依据）。
