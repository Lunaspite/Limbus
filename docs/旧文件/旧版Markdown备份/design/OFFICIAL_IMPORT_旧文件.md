# 官方数据接入（OFFICIAL_IMPORT）

> 数据来源：`F:\各个版本的limbussim\①主程序-免解压版（推荐）\_internal\assets`
> 该目录是「边狱巴士 · 人格 & E.G.O 自制站 v28.2」的资源目录（Python 3.14 + PySide6 打包）。
> **本项目只读它，绝不写入。**

---

## 1. 一次性抽取

```bash
node tools/official/extract.mjs --dry-run     # 先看统计，不写盘
node tools/official/extract.mjs               # 写入 data/official/
node tools/official/extract.mjs --verify      # 只校验不写
node .dsh-battle-test/verify-official-manifest.mjs
```

幂等：`manifest.json` 记 `sourceHash`；源未变时再次运行直接退出 0。`--force` 强制重抽。
只读保证：脚本启动即断言输出路径不在源目录内，源只做 `readdir/readFile`。

---

## 2. 产物

```
data/official/
├─ manifest.json          562KB，2205 张表的 sha256 / 字节数 / BOM / CRLF / 顶层形态 / 表族
└─ tables/                41MB，11 个表族
   ├─ personality.json            389 条（含 cg-thumbnail/voice 等非人格表，真实人格 201 条）
   ├─ personality-skill.json      922 条（唯一 skillId 922 个）
   ├─ personality-passive.json    202 条
   ├─ passive.json               2666 条
   ├─ ego.json / ego-skill.json   125 / 228 条
   ├─ ego-gift.json               736 条
   ├─ buff.json                  2071 条（97 个文件）
   ├─ panic-buff.json             121 条（30 个文件）
   ├─ battle-effect.json          253 条
   └─ misc.json                 44661 条（1840 个文件：rpg-* 关卡/公告/商店等）
```

每条记录都带 `_file` / `_index`，字段原样保留（**不做任何猜测性映射**）。

---

## 3. ★ 混乱阈值取证（P0 门禁，已通过）

**结论：官方 `breakSection.sectionList` 是「最大 HP 的百分比」，不是绝对值。**

证据链：

| 人格 id | 名称 | hp | maxHp(60级) | `sectionList` | 换算绝对值 | 项目现有值 |
|---|---|---|---|---|---|---|
| **10512** | 默尔索 拇指东部指挥官 IIII | 82 + 2.82×60 | **251** | `[65]` | **163** | **`"163"`** ✅ 完全吻合 |
| 10212 | 浮士德 黑兽-卯魁首 | 76 + 3.19×60 | 267 | `[50]` | 134 | `"134"` ✅ |
| 11112 | 奥提斯 黑兽-卯 | 69 + 2.34×60 | 209 | `[70,40,20]` | 146 / 84 / 42 | `"147, 84, 42"`（差 1，取整口径） |
| 10411 | 良秀 黑兽-卯 | 69 + 2.34×60 | 212 | `[65,35]` | 138 / 74 | `"136, 73"`（差 2） |
| 10616 | 鸿璐 Cinq协会东部3科 | 82 + 2.82×60 | 251 | `[70,40,20]` | 176 / 100 / 50 | `"179, 90"` ⚠ 不一致 |

**因此生成规则可用**：

```js
maxHp = Math.round(baseHp + hpGrowth * 60);
staggerThresholds = sectionList.map(p => Math.round(maxHp * p / 100)).sort((a,b)=>b-a).join(', ');
```

特殊值：`sectionList:[0]`（12 个人格）→ 表示**没有混乱阈值**，生成空数组，不要写 `"0"`。

**⚠ 遗留差异（已登记，待 P1 处理）**：
- 鸿璐 10616 的项目面板 `baseHp 74 / hpGrowth 2.5 / defenseVar 0 / speed 4-7` 与官方 `82 / 2.82 / 2 / 3-7` **整体不符**，且阈值 `"179, 90"` 与官方 `176/100/50` 也对不上 → 高度疑似人工估值的旧数据。
- 良秀 10411 / 奥提斯 11112 的阈值差 1–2，属 maxHp 取整口径差异（项目可能用了 `Math.ceil` 或不同等级）。

---

## 4. 陷阱清单（实测）

| 陷阱 | 事实 | 处理 |
|---|---|---|
| **`.png` 后缀不可信** | 11424 张里 **10470 张实际是 WebP**，只有 954 张真 PNG | 按 magic bytes 判真实格式；**不转码**（转 PNG 体积涨 5–10 倍） |
| **BOM** | 42 个文件带 UTF-8 BOM | 读时 `replace(/^\uFEFF/,'')` / `utf-8-sig` |
| **空表** | 169 个 `{"list":[]}`、24 个 `{}`、90 个非 `list` 顶层 | 全部保留并登记，不丢表 |
| **技能成长** | 同一 skill 内重复出现 `gaksungLevel` 1/2/3/4，后者只覆写 `defaultValue`/`coinList` | merge：高阶为准，低阶只补缺失键，**不反向覆盖** |
| **无本地化文本** | 2205 张表里只有 2 张含中文，**没有 name/desc 表** | 技能名/被动名不可自动生成 → 占位 + `unresolved` |
| **被动无效果体** | `personality-passive-*` 只有 `passiveID`；`passive.txt` 只有触发条件 | 被动效果 **0% 可自动**，只入 `passiveRefs` |
| **`panicType` 不可直映** | 取值只有 `9999`(200) 与 `9994`(1)，不是 `PANIC_TYPES` 语义 | 留空 + `unresolved` |

---

## 5. 覆盖率现实（不许过度承诺）

| 字段 | 可自动化 |
|---|---|
| 中文名 | 188/201（来自 `wiki-cache/sp-Data-Personalities.json`） |
| 面板（HP/成长/防御修正/速度/抗性） | **100%** |
| 技能壳（威力/硬币/容量/类型） | **100%**（922 技能） |
| 硬币效果 | 约 55–65%（591 个 scriptName，前 4 个占 67.9%） |
| 被动效果 | **0%** |
| 技能名 / 被动名 | 技能名 **35/196 人格（140 条 / 887）已 Wiki 取证**，另 11 个人格取证但未生效（5 个多技能槽待对齐 + 1 个 Wiki 与官方表类型互相矛盾）；余 142 人格在 `data/official/queue/skill-names-queue.json`（见 AGENT_HANDOFF §3.16）；被动名仍 0% |

---

## 6. 已知 id 锚点（供 P1 建 link.json）

| 项目预设 | 官方 id | 名称 | 面板核对 |
|---|---|---|---|
| 浮士德 黑兽-卯魁首 | **10212** | 浮士德 · 黑兽-卯 魁首 | 76/3.19/3/3-7 |
| 良秀 黑兽-卯 | **10411** | 良秀 · 黑兽-卯 | 69/2.34/-2/3-7 |
| 奥提斯 黑兽-卯 | **11112** | 奥提斯 · 黑兽-卯 | 69/2.34/-3/3-7 |
| 默尔索 拇指东部指挥官 IIII | **10512** | 默尔索 · 拇指 东部/指挥官IIII | 82/2.82/2/3-6 ✅ |
| 鸿璐 东部5协会3科 | **10616** | 鸿璐 · Cinq协会/东部3科 | ⚠ 面板不一致 |
| 罗佳 泪锋之剑 | 无（E.G.O，非 personality） | — | — |
| 橘雪莉 | 无（mod 原创） | — | — |
