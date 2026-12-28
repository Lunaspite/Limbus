# 状态逻辑审计报告（2026-09-15）

> 审计对象：`HANDOFF-2026-09-15.md`（大肥鱼交接）+ 当前引擎状态系统
> 审计方式：**只读**。读取引擎定义 / 运行时探针 / 门禁复跑 / 原文对照。**本轮未修改任何产品代码**。
> 基线复跑：`node --check` 11/11 · verifier **20/20** · 矩阵 **7/7 `未结束=0 异常=0`** · audit 0 · actions 42/42 · skills 39/39 ⇒ **全绿**（与交接文档一致）

---

## 〇、一句话结论

**测试全绿 ≠ 逻辑正确。** 本轮确认 3 类系统性缺陷：**① 震颤衰减/引爆口径自相矛盾 ② 105 个 temporary 增益减益只有"活一回合"的粗粒度语义 ③ 交接文档中 3 处陈述与实测不符**。其中 ① 直接造成"震颤层数莫名其妙"，② 决定了整个增益减益体系的精度上限。

---

## 一、交接文档的 3 处不实陈述（已实测证伪）

| # | 交接文档陈述 | 实测结果 | 位置 |
|---|---|---|---|
| 1 | §五.7「取 Wiki：`api.php?action=parse&page=<名>&prop=text&format=xml`（**页面路由才 403，api 可直连**）」 | **api 路由同样 403**（返回"请稍候…"JS 挑战页）。与 `SUPERVISOR_NOTICES.md §1` 早已记录的结论一致：**必须走 browser-skill** | `HANDOFF-2026-09-15.md:105-106` |
| 2 | §四「状态衰减修正 5 处」把震颤 `decay` 由 `count_per_turn` 改为 `none`，理由「层数由引爆消耗」 | Wiki 震颤页 `{1}` 语义为**「在{1}回合内」**（持续回合），与同表判为"每回合-1 ✅ 正确"的**烧伤「持续{1}回合」是同一语义** ⇒ **同类不同判，自相矛盾** | `wiki-cache/状态层数语义.md:13` vs `:11` |
| 3 | §三 未列出 temporary 类增益减益的任何问题 | 实测：**105 个**状态定义（全部 `temporary` 类）**四轴残缺**（无 decay/settle/primary/dims），运行时统一"回合末全删" | `js/constants.js` + 本报告 §二.2 |

> 交接文档**自身已坦诚**「持续回合 → 每回合-1 是**推断**」（`状态层数语义.md:58`）—— 这一点值得肯定。但推断被写进了"已修正"表格，且与烧伤处理冲突，接手者会误以为有原文依据。

---

## 二、状态系统缺陷清单（按严重度）

### 🔴 缺陷 1：震颤衰减口径自相矛盾（直接影响平衡）

**现状（实测）**

```
tremor:  decay = {mode: 'none'}          ← 永不自然衰减
         settle = {trigger: 'on_hit'}
         potency 5 / count 5 → 触发一次引爆 → count = 4
         decayStatus 一回合 → count 仍 = 4   ← 不衰减
```

**矛盾点**

| 状态 | Wiki `{1}` 语义 | 引擎现 decay | 一致性 |
|---|---|---|---|
| 烧伤 | 持续{1}回合 | `count_per_turn`（每回合-1） | ✅ |
| **震颤** | **在{1}回合内** | **`none`（不衰减）** | ❌ **与烧伤同类不同判** |

**后果链**
1. 震颤层数**只在引爆时 -1**，不引爆则**永久累积**（战斗内无限叠）。
2. 但引擎另有「每次受击自动引爆」(`battle_system.js:1240-1246`，GLM 已标为待裁决 ①)——**该条本身就与 Wiki 冲突**（Wiki 触发条件是「受到**造成[震颤引爆]的攻击**」，非任意受伤）。
3. 两条叠加 ⇒ 层数乱跳，**这正是用户所述"莫名其妙掉层"的机制来源**。

**待裁决/待取原文**（必须先拿到原文再动）
- 震颤是否每回合 -1？（需 `Data_Buff` 库表字段或更高清页面）
- 「受击自动引爆」删还是留？

---

### 🔴 缺陷 2：105 个 temporary 增益减益只有"活一回合"的粗语义

**实测规模**

```
STATUS_TYPES 登记总数            154
其中被数据引用                    49
"四轴残缺"（临时类）             105   ← 68%
```

**残缺项**：`decay` / `settle` / `primary` / `dims` **全部缺失**，运行时由引擎兜底为：

```
dims    → potency.on=true, count.on=false（只写强度）
decay   → clear_turn_end/1 ⇒ 回合末**整个状态对象被 delete**
maxC=0 / maxP=99
```

**实证**

```
施加 haste/attack_up/dmg_up（potency 3/2/5）
→ decayStatus 一回合后：全部 undefined   ← 状态被删除
```

**语义缺陷列表**

| 问题 | 说明 | 影响面 |
|---|---|---|
| **持续时长不可表达** | Wiki 常写「持续{N}回合」；引擎只能"1 回合"或"永久" | 全部 105 个 |
| **强度不可持续** | 「伤害+20%（持续3回合）」写不出来 | dmg_up / fragile / endurance 等 |
| **无层数轴** | `count.on=false` ⇒ 无法表达"层数=可消耗次数" | haste / attack_up 等 6 个被引用的 |
| **不可与衰减策略交互** | 堆叠、刷新、独立计时都做不到 | 全体 |

**被引用（影响实际战斗）的 temporary 状态共 41 处引用**，其中高频：

```
haste 6 · attack_up 3 · clash_power_up 3 · dmg_up 3 · fragile 3 · defense_down 2 · endurance 1 · envy_dmg_up 1
```

> ⚠ 这不是"少写几个字段"，而是**数据模型缺一个维度**：当前只有 `resource`（长驻资源）与 `temporary`（一回合）两种，缺"持续 N 回合的增益减益"这一类。

---

### 🟠 缺陷 3：`paralyze` 改用 `clear_turn_end` 存疑

```
paralyze: maxC=99, primary=count, decay=clear_turn_end/1, settle=on_hit
```
Wiki 原文（`状态层数语义.md:17`）：「**本回合内**使{0}枚硬币的变动值固定为0」——`{0}` 是**强度**位。
引擎已有按次消耗（`battle_system.js:760` / `:1400` 每次影响硬币 `count--`）。
⇒ 「本回合内」+「按枚消耗」**同时成立**与烧伤情形同类 ⇒ 改 `clear_turn_end` 可能与震颤犯了**同方向的错**（把"回合内"读成"回合末全清"）。**待原文裁定**。

---

### 🟠 缺陷 4：震颤变体状态定义不一致

```
tremor          settle=on_hit    decay=none
tremor_reverb   settle=on_hit    decay=none    refs=0   ← 从未被引用
tremor_decay    settle=on_hit    decay=none    refs=0
tremor_fracture settle=on_hit    decay=none    refs=0
tremor_sear     settle=on_hit    decay=none    refs=0
tremor_chain    **四轴残缺**（走 temporary 兜底）      refs=0
```
- 4 个变体**全部零引用**（引擎里 `convert_tremor` 会转换到它们，但没有任何数据施加）。
- `tremor_chain`（震颤转化）定义残缺，却与其余 4 个变体**语义重叠**。
- ⇒ 变体体系需要**收敛与对齐**（是否保留 5 个？各自语义？）。

---

### 🟡 缺陷 5：定义库死重与疑似占位

```
未被任何数据引用的定义    105 个
其中纯死重（无衰减+无引用） 全部临时类
maxCount = maxPotency = 999  的：bloodfeast（血宴）  ← 疑似占位而非实测值
```
> 另有 `cover_attack`(99) / `point_hl`(99) / `ammo`(99) 等大上限值，需逐条对原文确认是否"无上限"还是占位。

---

## 三、非状态类问题（用户本次指示的另两项）

### 3.1 样式分散（要求：统统存到 css）

| 位置 | 量 |
|---|---|
| HTML 内联 `<style>` 块 | **18.2 KB**（`index.html` 独占 16.5KB） |
| HTML `style=` 属性 | **82 处 / 4.7 KB** |
| **JS 模板内动态 `style=` 串** | **185 处**（`editor_system.js` 166 / `skill-blocks.js` 11 / `battle_system.js` 7 / `core_logic.js` 1） |
| 现有 `css/style.css` | 566 行 / 185 条规则 / 28.5 KB |

**重构口径**：HTML 侧 22.9KB 可**直接外提**；JS 侧 185 处需**先改 class 名再交由 CSS**（不能整段搬，因为含动态值——需拆成「静态部分走 class + 动态值走 CSS 变量/自定义属性」）。

### 3.2 JS 体量与脆弱性（要求：可考虑更好的组件/引擎）

```
core_logic.js      258.9 KB / 3437 行   ← 状态库+单位库+效果引擎+条件引擎 全在一个文件
battle_system.js   117.7 KB / 1838 行
editor_system.js   109.3 KB / 1595 行
skill-blocks.js     49.2 KB /  849 行
constants.js        49.8 KB /  559 行   ← STATUS_TYPES 154 条定义
units_yukari.js     32.6 KB /  381 行
units_honglu.js     11.8 KB /  175 行
────────────────────────────────────
合计 ≈ 8000+ 行，**无模块系统**（全部靠 `vm.runInThisContext` 拼接 + 全局 window 挂载）
```

**脆弱性证据（本轮亲历）**
- 交接文档 §五.5 自述：「中文正则/模板串写入易被转义破坏：多次踩坑」——本轮我写探针时**同样踩到**（模板串被中文标点截断）。
- 无 bundler / 无 import：11 个 JS 靠 `<script>` 顺序 + 全局变量通信，**加载顺序即隐式依赖**。
- 顶层 `const` 不挂 `window`（`STATUS_TYPES`）与 `window.xxx =` 混用 ⇒ 探针/审计脚本反复踩坑。

---

## 四、修复路线图（建议分 4 阶段，按风险递增）

> 原则：**先取证、再定模型、后改数据、最后动架构**。每阶段独立可验收，任一阶段可停。

### P0 · 取证（阻塞后续，必须先做）
1. 取震颤/烧伤/麻痹的 `Data_Buff` 库表字段（**browser-skill**，非 api 直连）。
2. 裁定 3 个待裁决项：震颤是否每回合-1 / 「受击自动引爆」去留 / `paralyze` 是否 `clear_turn_end`。
3. 产出 `wiki-cache/状态层数语义.md` 的**逐字修订版**（标出哪些是原文、哪些是推断）。

### P1 · 震颤链路修复（高收益、影响平衡）
4. 按 P0 裁定统一震颤衰减口径（与烧伤对齐或给出原文差异依据）。
5. 处理「受击自动引爆」，或改为「仅在带引爆效果的攻击下触发」。
6. 收敛 5 个震颤变体（保留必要项、删除死重、修 `tremor_chain` 残缺定义）。
7. 补断言：`verify-tremor.mjs`（引爆减层 / 混乱阈值前移 / 衰减口径 / 变体转换）。

### P2 · 增益减益数据模型升级（工作量最大、收益最广）
8. 为 `temporary` 类引入**持续回合维度**（`decay: count_per_turn` + `dims.count.on` 或新增 `duration` 轴）。
9. 回填 105 个残缺定义的四轴（**逐条对原文**，无原文者登记不猜）。
10. 修 R03 陷阱的收口：`temporary` 用 potency、可消耗类用 count，**在 schema 层显式声明**并加 lint。
11. 补断言：`verify-status-model.mjs`（每个状态的四轴完整性 + 衰减行为 + 读值轴正确性）。

### P3 · 前端重构（用户明确要求，风险中）
12. **样式外提**：HTML 内联 22.9KB → `css/`；82 处 `style=` 属性 → class；JS 185 处 → class + CSS 变量。
13. **模块化**（可选但建议）：把 `core_logic.js` 拆为 `data/units/*.js` + `engine/effects.js` + `engine/conditions.js` + `data/statuses.js`，用 ES module 或轻量 bundler（Vite）。**须先建立回归网**（现 20 个 verifier 是安全网）。
14. **组件化**（可选）：编辑器/战斗 UI 若继续加复杂交互，可评估轻量框架（Preact/Lit）替代字符串拼 HTML——但**建议放在 12/13 之后**，避免同时动两处。

---

## 五、风险与纪律

| 项 | 说明 |
|---|---|
| **平衡性** | P1/P2 会改变实际战力。当前矩阵**无随机种子**，只能验"未结束/异常=0"，**不能证明平衡**。需在 P1 后跑 N 局胜率对照（改动前/后各 30 局）。 |
| **回归网** | 现有 20 个 verifier + 3 套 sweep 是唯一安全网。**P3 动架构前必须保证它能在新结构下继续跑**。 |
| **无 git** | 本仓无版本控制、`dsh_rollback` 只管 DSH profile ⇒ 每次改动前需手工留副本。 |
| **文件编码** | 只用 `edit`/`write`；禁止 PowerShell `Get-Content|Set-Content` 往返（R19，历史上毁过文件）。 |
| **不猜原则** | 105 个残缺定义中，**凡取不到原文的一律登记**（`wiki-queue.json` + `NOT-FOUND-*.md`），不得填"看起来合理"的值（R15）。 |
| **交接文档纠错** | 上文 §一 的 3 处需回写交接文档，避免接手者再被误导。 |

---

## 六、本轮审计的边界

- ✅ 已验：状态定义全景（154 条四轴）、运行时语义（potency/count 写入轴、回合末行为）、震颤引爆链路、样式分布、JS 体量、门禁复跑。
- ⚠ **未验**：Wiki 逐字原文（api 403，本轮 browser-* 工具未注入 ⇒ 无法取数）。**因此本报告对"震颤该不该每回合-1"只做矛盾指出，不做结论**——那需要 P0 取证。
- ⚠ **未验**：`Data_Buff` 库表字段、UI 真实渲染效果（需真人浏览器验收）。

---

## 附：供立项的目标描述（可直接引用）

> **长期目标**：修复并完善 limbussimPro 的全部状态与增益减益逻辑 —— 统一震颤/引爆/衰减口径，为 temporary 类补全持续回合维度并回填 105 个残缺定义，样式全部外提至 CSS，并在保持 20 个 verifier 全绿的前提下评估 JS 模块化/组件化。
