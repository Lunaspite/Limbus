# LCT 人格自制器 12 节字段 ↔ 本项目 unit 字段对照表

> **对照来源（只读，未改动 LCT）**
> - `E:\LCT终端\LCT终端.exe`（PySide6 / onedir）的解包字符串转储：
>   `reverse/lct/strings/limbus_window_pages_page_editors.txt`（2576 行，10-23 由 `reverse/lct/unpack.py` + `strings.py` 提取）
> - 实机截图：`LCT-REF/lct-editor.png` + `LCT-REF/lct-capture-01..28.png`（10-25 用户亲手操作浏览采集）
> - **未实机启动 LCT**（GUI 程序，启动需过癫痫警告页约 90 秒；字段以转储原文 + 截图为据）
>
> **本项目字段依据**：`js/core_logic.js:411 createDefaultDB()`、`js/core_logic.js:2235-2236`（等级派生公式）、
> `js/units_official.js` 基线、`js/editor_system.js` 编辑器实际读写的字段。
>
> **三列口径**：**有** = 能一一映射；**无** = 项目没有该概念（不硬塞）；**需推断** = 语义相近但非同物，写入前需人工确认。
> 每节末尾附 LCT 原文行号，便于回查。

---

## 01 人格立绘（Identity Portrait）

| LCT 字段名 | 我们的字段路径 | 是否有对应 |
|---|---|---|
| 基础立绘（I / II 破） | `unit.avatar` | 有（单图，无破阶维度） |
| 突破立绘（III / IV 破） | — | 无 |
| 外观皮肤 SKIN（仅换卡面/立绘，不改数值） | — | 无 |
| SD 小人（详情页随档展示） | `unit.avatar`（`sd_picker` 写同一字段） | 有（与头像共用，无独立字段） |
| **当前破阶**（决定卡面用基础图还是突破图） | — | 无（项目无破阶概念） |
| 从官方人格立绘库选用（2582 张） | `js/sd-library.js`（935 张索引） | 有（数量口径不同：935 vs 2582） |

> 操作按钮（非数据字段，不映射）：全分类素材库（按罪人自动匹配）、官方立绘库选皮肤、清除立绘 / 清除小人 / 清除皮肤。
> LCT 原文：`page_editors.txt:518-562`。

## 02 基础信息（Core Data）

| LCT 字段名 | 我们的字段路径 | 是否有对应 |
|---|---|---|
| 人格名称 | `unit.name` | 有 |
| 特性关键词 | `unit.traits` | 有 |
| 所属组织 | `unit.traits`（与标签混存） | 需推断 |
| 罪人 SIN-No | `unit.officialId`（前 2~3 位编码） | 需推断（隐式编码，无独立字段） |
| 稀有度 RARITY | — | 无 |
| 罪孽属性 | `unit.skills[].affinity`（技能级） | 有（技能级，单位级无此字段） |
| 攻击类型 | `unit.skills[].dmgType`（技能级） | 有（技能级） |
| **「自定义」复选框** | — | 无（项目所有单位均可编辑，无该开关） |

> 操作入口（非数据字段）：官方人格参考库（从官方数据填入起点）—— 对应本项目的 `data/official/tables/` + `units_official.js` 基线，属"有"（编辑器从基线读数）。
> LCT 原文：`page_editors.txt:563-589`。

## 03 官方档案补充（Archive Meta）

| LCT 字段名 | 我们的字段路径 | 是否有对应 |
|---|---|---|
| 登场时间 RELEASE | — | 无 |
| 获取方式 OBTAIN | — | 无 |
| 理智值增加条件 | `unit.spRules`（引擎按官方 `mentalConditionInfo` 自动种子） | 有 |
| 理智值减少条件 | `unit.spRules` | 有 |

> LCT 原文：`page_editors.txt:590-603`。

## 04 官方数据字段（Official Fields）

| LCT 字段名 | 我们的字段路径 | 是否有对应 |
|---|---|---|
| 赛季 SEASON | — | 无 |
| 恐慌类型 PANIC | `unit.panicType` | 有（**LCT 原文：罪人默认 9999**，可自由改；项目 `PANIC_TYPES` 无 9999 键，故留空即"未配置"） |
| 拼点速度 DUEL（specialDuelRank） | — | 无 |
| 防御等级修正 defCorrection | `unit.defenseVar` | 有（`baseDefense = level + defenseVar`，`core_logic.js:2236`） |
| 防御技能 ID 表 defenseSkillIDList | `unit.skills[]` 中 `type: guard/evade/counter` 的项 | 有（结构不同：按技能对象，不按 ID 表） |
| 侵蚀补位技能 panicSkillOnErosion | — | 无 |
| 行动槽权重条件 slotWeightConditionList | — | 无（项目无该概念） |
| 技能槽位权重 attributeList | `unit.skills[]` 数组顺序 | 需推断（顺序即权重，无显式字段） |

> LCT 原文：`page_editors.txt:604-637`；其中 608 行明确写「官方 panicType：恐慌类型，罪人默认 9999，可自由改为其它」。

## 05 能力值（Combat Stats）

| LCT 字段名 | 我们的字段路径 | 是否有对应 |
|---|---|---|
| 等级 | `unit.level` | 有 |
| 体力 | `unit.baseHp` + `unit.hpGrowth` | 有 |
| **攻击等级** | `unit.level + unit.offenseOffset`（**顶层**，`core_logic.js:2235`）；技能级另有 `unit.skills[].offenseOffset` | 有（派生值，无独立"攻击等级"字段） |
| **防御等级** | `unit.level + unit.defenseVar`（`core_logic.js:2236`） | 有（派生值；**修正项本身在 04 节**） |
| 速度下限 / 上限 | `unit.speedMinBase` / `unit.speedMaxBase` | 有 |
| 混乱阈值（可多档） | `unit.staggerThresholds`（逗号分隔字符串） | 有 |
| 按体力自动计算 / 锁定为百分比 | 编辑器 `setStaggerAuto` / `_stagLockPct` | 有 |

> 操作按钮：＋ 加一档 / － 减一档 / 官方模板（按 `minSpeedList`/`maxSpeedList` 形态铺开）。
> **注意 LCT 默认模板是体力的 65% / 35% / 15%（灰机数据校对），与具体人格实际占比无关**；本项目 10305 实测为 70% / 40% / 20%。
> LCT 原文：`page_editors.txt:638-665`。

## 06 物理抗性 与 E.G.O资源（Resistance & E.G.O）

| LCT 字段名 | 我们的字段路径 | 是否有对应 |
|---|---|---|
| 抗性（六档：致命2 / 弱点1.5 / 普通1 / 微耐0.75 / 耐性0.5 / 无效0.25） | `unit.resistances.{slash,pierce,blunt}` | 有（三系 × 任意倍率，档位不枚举） |
| E.G.O资源（七罪孽点数，队内资源持有量） | 战斗全局 `battleGlobals.allySinResources / enemySinResources` | 无（**不是单位字段**，是战斗全局） |

> 操作按钮：按技能自动检测、清零 —— 本项目无对应（UI 操作，非数据字段）。
> LCT 原文：`page_editors.txt:666-683`。

## 07 攻击技能（Attack Skills）

| LCT 字段名 | 我们的字段路径 | 是否有对应 |
|---|---|---|
| 技能 1~3（＋ 额外槽 4 及以后） | `unit.skills[]` | 有（数组长度不限） |
| 各阶（I~V）基础技能威力 | `unit.skills[].basePower` | 有（**单阶**，无 I~V 升阶维度；基线取 4 阶值） |
| 各阶硬币威力 | `unit.skills[].coinPower` | 有（单阶） |
| 硬币数 | `unit.skills[].coinCount`（必须 = `coins.length`） | 有 |
| 技能效果（[使用时]/[命中时]/[拼点胜利]…） | `unit.skills[].effects[]` / `coins[].effects[]` | 有（trigger / action / params 积木） |

> 操作按钮：＋ 添加技能、清空该槽、＋ 添加额外技能槽 —— 编辑器有增删技能入口。
> LCT 原文：`page_editors.txt:684-700`。

## 08 防御技能（Defense Skill）

| LCT 字段名 | 我们的字段路径 | 是否有对应 |
|---|---|---|
| 防御 / 可拼点防御 / 闪避 / 反击 / 可拼点反击（5 种） | `unit.skills[].type: guard / evade / counter` | 有（3 种；「可拼点」细分无独立字段） |
| ＋ 添加防御技能 | `unit.skills[]` 中新增一项 | 有 |

> LCT 原文：`page_editors.txt:702-706`。

## 09 战斗被动（Combat Passive）

| LCT 字段名 | 我们的字段路径 | 是否有对应 |
|---|---|---|
| 战斗被动（场上生效） | `unit.passives[]` | 有 |

> LCT 原文：`page_editors.txt:707-710`。

## 10 支援被动（Support Passive）

| LCT 字段名 | 我们的字段路径 | 是否有对应 |
|---|---|---|
| 支援被动（替补席生效） | — | 无（项目无替补席机制） |

> LCT 原文：`page_editors.txt:712-715`。

## 11 人格自定义代码（Personality Custom Code）

| LCT 字段名 | 我们的字段路径 | 是否有对应 |
|---|---|---|
| Python 自定义代码 + `@custom_trigger` | — | 无（本项目为 JSON 效果积木，无代码沙箱） |

> LCT 原文：`page_editors.txt:717-756`。

## 12 恐慌状态（Panic Type）

| LCT 字段名 | 我们的字段路径 | 是否有对应 |
|---|---|---|
| 恐慌类型（官方预设，可自定义类型名） | `unit.panicType` | 有 |
| 「（未设置 / 不显示恐慌状态）」选项 | `unit.panicType` 留空（`''`） | 有 |
| 士气低落效果（**LCT 口径：理智 ≤ -30**） | `unit.hasLowMorale` + 引擎默认；**本项目阈值按 Wiki 为 -20** | 需推断（口径不同：LCT -30 / 本项目 -20） |
| 恐慌效果（理智 ≤ -45） | 引擎默认 panic(-45) 档 | 有（走默认，无逐单位自定义字段） |

> LCT 原文：`page_editors.txt:758-768`。

---

## 汇总

- **有**：人格名称 / 标签 / 头像 / SD、等级 / 体力 / 速度 / 混乱阈值 / 抗性、攻击·防御等级（派生）、
  防御等级修正、技能（攻击 / 防御 / 被动）及效果积木、恐慌类型、理智值规则 —— **20 项**
- **需推断**：所属组织、罪人编号、技能槽位权重、士气低落阈值口径 —— **4 项**
- **无**（项目没有的概念，不硬塞）：突破立绘、外观皮肤、当前破阶、「自定义」开关、稀有度、
  登场时间 / 获取方式、赛季、拼点速度、侵蚀补位技能、行动槽权重条件、E.G.O 资源（单位级）、
  支援被动、人格自定义代码 —— **13 项**

## 本次修订记录（2026-11-09 复核）

1. **修正 05「攻击等级」**：原误写为技能级 `skills[].offenseOffset`，实为顶层 `unit.offenseOffset` + `level` 派生。
2. **修正 05「防御等级」**：原与 04「防御等级修正」同映射到 `defenseVar`，实为 `level + defenseVar` 派生，两者是不同字段。
3. **补漏**：01「当前破阶」、02「自定义」复选框与官方人格参考库、06「按技能自动检测/清零」、07「清空该槽」、12「（未设置/不显示恐慌状态）」。
4. **补出处**：每节附 LCT 原文行号；04 节补 LCT 对 `panicType` 的原文说明「罪人默认 9999」。
5. 按钮类与数据字段分列，避免把 UI 操作硬塞进字段映射。
