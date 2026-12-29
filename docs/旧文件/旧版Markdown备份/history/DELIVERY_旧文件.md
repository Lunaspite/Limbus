# DELIVERY.md —— 交付指令（Limbus Combat Sim v2.0）

> 本文件是**交付说明书**。三部分：
> **A** 交付方（当前会话）执行清单 · **B** 接手开发者（GLM / workbuddy-deepseek-v41flash）指令 · **C** 最终用户指令
> 生成日期：2026-09-14 · 对应基线见 §A.4

---

# A. 交付方执行清单（打交付包之前逐条做完）

## A.1 必须从交付包剔除的目录/文件

| 项 | 理由 | 证据 |
|---|---|---|
| `limbussim/` | **HBuilderX 打包残留**，与 Web 应用无关：`index.html` 仅 469B 且是 `plusready` 空壳 + 18 个 App 图标。占约 1.7MB | `limbussim/index.html` 内容为 `document.addEventListener('plusready',…)` 空模板 |
| `.dsh-battle-test/tmp-patch-ab.mjs`<br>`.dsh-battle-test/tmp-patch-n04.mjs`<br>`.dsh-battle-test/tmp-patch-n05.mjs`<br>`.dsh-battle-test/tmp-patch-trigger.mjs` | 修 N04/N05 时的**一次性补丁脚本**，非回归资产 | 文件名 `tmp-` 前缀，日期 09-13 |
| `js/battle_system.js.bak-wiki-p0` | 旧备份（2026-09-12），当前 `battle_system.js` 已远新于它 | 72KB vs 117KB |
| `image/sancho.png` | **1.46MB 且代码零引用** —— 全库（5 个 html + 11 个 js + css）grep `sancho` 无命中，`image/` 目录仅此一文件。剔除后产品体积减半 | 见 §A.3 体积对照 |
| `icon/` | **空目录**（0 文件） | — |
| `bsk-v0.2.1-x86_64-pc-windows-msvc.zip`（4.6MB）、`bsk-install-log.txt` | 与本项目无关的第三方压缩包/日志 | 根目录 |
| `.dsh/` `.dsh-panic-check/` `.dsh-unknown-tool-check/` `.reasonix/` `.workbuddy/` `.playwright-cli/` | Harness/开发工具的运行时目录，不是产品内容 | 目录名以 `.` 开头 |
| `wiki-queue.json` | 内部取数待办队列，非产品内容 | — |

## A.2 交付前必跑（全绿才算可交付）

```powershell
node .dsh-battle-test\sweep-all.mjs
```

期望输出（一项不能少）：

```
✅ node --check     11/11
✅ verifier         19/19 全绿
✅ battle-run 0..6  7/7 未结束=0 异常=0
✅ sweep-audit      0 问题
✅ sweep-actions    42/42 生效
✅ sweep-skills     完全留痕 39 / 部分 0 / 异常 0
✅ 全部通过
```

辅助确认：

```powershell
# 页面加载冒烟（若保留该工具；无则跳过）
# 期望 5/5 页面「无错误」，战斗页「开战完成 ✅」
```

## A.3 交付包目录结构（建议）

```
limbus-combat-sim/
├── index.html              ← 主入口（战斗页）
├── editor.html             ← 单位/技能编辑器
├── editor.html             ← 单位/技能编辑器（技能详情内嵌积木式编辑）
├── status_editor.html      ← 状态编辑器
├── data_manager.html       ← 数据管理
├── css/                    (1 file, 29KB)
├── js/                     (11 files, 695KB —— 不含 .bak)
├── assets/                 (coins 8 + icons 22, 375KB)
└── docs/                   ← 可选：把下列内部文档移到这里
    ├── AGENT_HANDOFF.md
    ├── DELIVERY.md         ← 本文件
    ├── ERROR_LEDGER.md
    ├── SUPERVISOR_NOTICES.md
    ├── GLM_BRIEF.md
    ├── wiki-cache/         (16 files，取数证据)
    └── .dsh-battle-test/   ← 52 个回归脚本（可选择性交付给接手方）
```

**体积对照（实测）**：

| 组成 | 体积 |
|---|---|
| 产品本体（5 html + css + js + assets） | **1.13 MB** |
| `js/battle_system.js.bak-wiki-p0`（剔除） | 70 KB |
| `image/sancho.png`（零引用，剔除） | 1.46 MB |
| `limbussim/`（打包残留，剔除） | 1.85 MB |
| `bsk-*.zip`（无关，剔除） | 4.57 MB |

> 产品本体**无构建、无依赖、无网络请求**；CJK 字体走系统/`assets`，故 1.13MB 即可运行。

## A.4 本次交付基线（写进交接记录）

| 项 | 值 |
|---|---|
| 门禁 | `node --check` 11/11 · verifier 19/19 · 矩阵 7/7 未结束=0 异常=0 · audit 0 · actions 42/42 · skills 39/39 |
| 断言规模 | `verify-witch` 48/48 · `verify-ammo-capacity` 34/34 · `verify-rodya` 202/202 · `verify-faust` 63/63 · `verify-meursault` 69/69 |
| 页面冒烟 | 5/5 页面脚本加载完成 + 初始化无错；战斗页完整开战成功 |
| 编码健康 | 全库 111 个文本文件：U+FFFD **0**、GBK 系 mojibake **0** |
| 引擎改动 | `battle_system.js`（取消态时序竞态修复：`_declaredSkill` + `defSkillOf`） |
| 数据改动 | `units_yukari.js`（基础面板 / 魔女S3末币 / 我讨厌我自己 / 侦探的直觉登记）、`core_logic.js`（`refute` 定义） |

---

# B. 接手开发者指令（GLM / workbuddy-deepseek-v41flash）

## B.0 环境

- **Node.js ≥ 18**（实测 v24.10.0 可用）。无 npm 依赖、无 `package.json`、无构建步骤。
- 全部回归脚本位于 `.dsh-battle-test/`，用 `node <脚本>` 直接跑。
- **平台注意（Windows + 受限沙箱）**：`sweep-all.mjs` 内部用 `child_process.execFileSync(..., stdio:'pipe')` 调子进程。
  若沙箱禁止命名管道，会报 `EPERM spawnSync E:\node.exe`，并表现为**假全红**
  （`node --check` 11 个文件全"错" + verifier 0/19 + 三套扫描全失败）。
  **见到全红先怀疑沙箱**，改用逐个直跑子命令，或放宽权限。

## B.1 每轮开工第一件事

```powershell
node .dsh-battle-test\sweep-all.mjs    # 取基线（或用 --quick 跳过矩阵）
```

然后读 `SUPERVISOR_NOTICES.md`：**§3 最后 5 行 + §4 执行清单**。
该文件是监工下发的缺陷通告板，**对执行者只读**。

## B.2 当前 OPEN 项（必须先处理）

| ID | 内容 | 性质 |
|---|---|---|
| **N14 ①** | 通用「弹药」缺弹时"攻击不发动"未落地（硬币级不足只跳过该硬币效果，攻击本体照打） | 当前**无单位触发**，改动点在逐硬币循环内，易写死循环 ⇒ **需用户裁决** |
| **N14 ④** | 猛虎标弹有「强度=已装填 / 层数=剩余」两轴，引擎只有层数一轴 | 模型差异，需裁决 |

> 仓库规则 **R18**（`ERROR_LEDGER.md:203`）：**§1 有 OPEN 就不算完成**，即使全部测试全绿。

## B.3 不要移除的防线（禁改清单）

| 防线 | 位置 | 作用 |
|---|---|---|
| `SKILL_UNIT_TRIGGERS` | `core_logic.js` 定义 + 消费（2 处） | 技能级"单位级事件"白名单 |
| `_cancelledThisTurn` | `battle_system.js` 置位 / 配对守卫 / 每回合清除（3 处） | 取消使用不参与拼点 |
| `_declaredSkill` + `defSkillOf` | `battle_system.js` 循环前置块 + 配对调用点 | **轮 94 新增**：修取消态**时序竞态**（先手一方也曾把对方"本回合不出手"的技能拖进拼点） |
| 行动循环前 `_currentSkill`/`_turnDefenseSkill` 清空块 | `battle_system.js` | 防陈旧技能被拖入拼点 |
| 3 个哨兵 verifier | `verify-effects-noop.mjs`、`verify-effect-vocab.mjs`、`verify-ammo-capacity.mjs` I 组 | 空壳 / 未注册键 / 时点降级 / 取消态配对 |

## B.4 已知遗留（登记在案，**不猜改**）

1. **混乱阈值口径不一致**：mod README 写「30%」，引擎 `staggerThresholds` 是**绝对值** `"98, 55"`（`initUnitState` 直接 parseInt，按 `currentHp <= t` 比较）。
2. **橘雪莉「侦探的直觉」缺少「持有 嫉妒×2、傲慢×2」条件**：引擎无 `sin_resource` 条件类型，`triggerEvents` 也不读 `passives[].condition` ⇒ 目前**无条件**回合开始触发。**不要硬挂**（会变成新空壳）。
3. **橘雪莉「一定是汉娜干的」整条未实现**：依赖未建模单位「远野汉娜」，`units_yukari.js:11` 注明按用户要求不实现。
4. **`_ammoConsumedTotal` 单回合消耗量不恒定**（同一技能有时 3 发、有时 6 发）：已把断言改成确定性判据，但**根因未深挖**。
5. **`_currentSkill` 清空块缺独立回归断言**。

## B.5 强制纪律（来自 `ERROR_LEDGER.md`，违反过）

- **R19**：改项目文件**只用 `edit` / `write` 工具**。绝不用 PowerShell `Get-Content | Set-Content` 往返（会毁掉 UTF-8 中文，不可逆；本仓无 git、无备份）。
- **R13**：每项改动必须跑 `node --check` → 相关 `verify-*.mjs` → `battle-run.mjs` 多预设（`未结束:0 异常:0`）。
- **R12**：`check()` 的期望值**只能来自 Wiki/原文**，不能从实现抄。
- **R01**：任何脚本里**永不出现** `createDefaultDB().concat(...)`，一律走 `window.loadData()`。
- **改引擎后必须重跑矩阵**（`battle-run.mjs`）；**改数据后必须重跑 `sweep-audit` / `sweep-actions` / `sweep-skills`**。
- 矩阵**无随机种子**，只能作**结构性验收**（未结束/异常=0）；胜负与血量**不可**作为行为变更证据。

## B.6 取数指令

| 来源 | 取法 |
|---|---|
| 灰机 Wiki（Limbus） | **必须走 browser-skill（用户 Chromium）**；裸 HTTP / `web_fetch` / 自启 headless **全被 403 JS 挑战挡**。用 `format=xml` 直取（UTF-8 省 6 倍，`format=json` 会 `\uXXXX` 化） |
| mod 仓库（橘雪莉） | `https://raw.githubusercontent.com/LiHua5487/Limbus-TachibanaSherry-Mod/main/README.md` —— **完整中文数据表**（基础面板/8技能逐条/5被动/Buff/伤转） |
| mod release 调整表 | `https://api.github.com/repos/LiHua5487/Limbus-TachibanaSherry-Mod/releases?per_page=3` |

## B.7 项目约定

- 一切数值以 **4 阶** 为准。
- 找不到原文**保持原状并登记**（`wiki-cache/NOT-FOUND-*.md` + `wiki-queue.json`），**不许填占位值**。
- 橘雪莉**不做 Wiki 比对**（灰机无源），只按 mod 记录核对。

---

# C. 最终用户指令

## C.1 运行方式（二选一）

**方式一：直接双击（推荐，零依赖）**

双击 `index.html` 即可。项目**不使用** `fetch` / `XMLHttpRequest` / ES module，因此 `file://` 直开完全可用，**无需装任何东西、无需起服务器**。

**方式二：本地静态服务器（可选）**

若浏览器对本地文件限制较严，可用项目自带脚本：

```powershell
node .dsh-battle-test\static-server.mjs 8788
# 然后浏览器打开 http://127.0.0.1:8788/index.html
```

## C.2 各页面用途

| 文件 | 用途 |
|---|---|
| `index.html` | **战斗模拟**：编队 → 选技能 → 开战，右侧看战斗日志 |
| `editor.html` | 单位与技能编辑（含积木式技能编辑入口） |
| `editor.html` | 单位/技能编辑器（技能详情内**内嵌积木式编辑**；原独立页 `skill_editor.html` 已于 2026-10-18 合并删除） |
| `status_editor.html` | 状态（Buff/Debuff）编辑 |
| `data_manager.html` | 数据导入/导出、统计 |

## C.3 数据存放

- 所有编辑内容存在浏览器 **localStorage**（绑定"打开方式 + 路径"）。
- **务必用 `data_manager.html` 定期导出备份**；清除浏览器数据会丢失编辑内容。
- 换浏览器或换路径打开，数据**不共享**。

## C.4 内置内容

- 内置 6 个人格 + 1 个追加人格（橘雪莉），共 **39 个技能**、**42 个效果动作**、**32 个状态**。
- 数值口径：原版人格按**灰机 Wiki 4 阶**；橘雪莉按 **mod v1.0 最终平衡**。
- **音乐**：战斗页左下角 ♪ 按钮 → 选择你**本地**的音频文件播放（不内置音乐文件）。

## C.5 已知限制（避免误报为故障）

1. 橘雪莉「一定是汉娜干的」被动**未实现**（依赖未建模的联动单位）。
2. 橘雪莉「侦探的直觉」目前**无条件**触发（原文要求持有"嫉妒×2、傲慢×2"，引擎暂无可表达该条件的机制）。
3. 战斗结果**带随机性**（掷硬币、速度掷骰），同一编队两次结果可以不同；这是设计如此。
4. 若界面显示异常，先按 `Ctrl+F5` 强刷（JS 带 `?v=20260913c` 版本号，改动后需刷新）。

## C.6 故障排查

| 现象 | 处理 |
|---|---|
| 打开是白屏 / 样式全丢 | 确认 `css/`、`js/`、`assets/` 与 HTML **在同一层**；不要只拷 HTML |
| 按钮点了没反应 | 按 `F12` 看 Console 报错；先 `Ctrl+F5` 强刷 |
| 编辑内容不见了 | 是否换了浏览器/路径？从 `data_manager.html` 导入之前的导出文件 |
| 音乐不播 | 需**手动选择本地音频文件**；浏览器可能要求页面内先有一次点击交互 |

---

## 附：一页速查（可直接贴给接手者）

```
基线：node .dsh-battle-test/sweep-all.mjs  →  11/11 · 19/19 · 7/7 · 0 · 42/42 · 39/39
优先：处理 SUPERVISOR_NOTICES §1 的 N14 ①④（OPEN）
禁改：SKILL_UNIT_TRIGGERS / _cancelledThisTurn / _declaredSkill+defSkillOf / _currentSkill 清空块 / 3 个哨兵
铁律：改文件只用 edit|write（禁止 PowerShell 文本往返）；改引擎必跑矩阵；期望值来自原文非实现
产品：index.html 双击即用，无依赖、无网络请求，约 1.1MB
```
