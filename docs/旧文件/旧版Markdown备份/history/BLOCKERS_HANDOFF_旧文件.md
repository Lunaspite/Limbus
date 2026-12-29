# limbussimPro 卡死点交接（给下一个接手的模型）

> 生成：2026-10-22 13:2x　|　HEAD：`50fe3e7`　|　基线：`sweep-all` 全绿（verifier 44/44）
> 用途：读完这一份再动手。它只讲一件事——**哪些坎已经反复撞过、为什么绕不过去、哪些动作会把你带回同一个循环**。
> 项目本体说明、批次表、引擎细节不在这里重复：见 `AGENT_HANDOFF.md`（§3.13 批次、§4 取数、§6 陷阱）、`ERROR_LEDGER.md`（R01–R19）、`DELIVERY.md`（B 节接手指令）。

---

## 0. 一句话结论

这个项目不是卡在某个具体 bug 上，而是卡在**三层会自我维持的循环 + 两层硬墙**：

| 层 | 循环/墙 | 本质 | 还能不能靠"再努力一点"解决 |
|---|---|---|---|
| L1 | **假绿循环**：修好 → 全绿 → 复审发现"绿"本身是假的 → 返修 | 验证的 oracle 来自实现自己 | 能，但必须换验证方法 |
| L2 | **裁决死锁**：监工 OPEN 只能由监工关，监工 09-14 停更；R18 又规定 OPEN 未闭不算完成 | 权限/制度，不是代码 | 不能，只能由人裁决 |
| L3 | **自动化空转**：每 2 小时跑一次全绿，写一条"确认轮"记录，再提交 | 调度器不会因为"完成"而停 | 不能，只能由人停调度 |
| L4 | **源头缺数据**：209 条 Wiki 无行 + 鸿璐 3 条被动查无此条 | 上游数据不存在，铁律不许猜 | 不能，只能等数据或等原文 |
| L5 | **引擎能力缺口**：37 条 engine-gap + 158 条 status-missing | 需要扩引擎，不是填数据 | 能，但是另一类工程 |
| L6 | 取证通道被 Cloudflare 挡 | 外部服务/插件状态 | 部分能，先测通道 |
| L7 | 环境坑（假全红、编码毁文件、coreutils 缺失） | 工具链 | 能，按既定绕法做 |

**真正让历史反复回到原点的，是 L1 + L2 + L3 三者叠加**：验证自己骗自己 → 没有人能宣布完成 → 自动化继续每 2 小时"确认"一次。L4/L5 是内容层面的真墙，不解决也不会产生循环，只会让覆盖率停在那里。

---

## 1. 先看现状（这些数是可以复跑的，别凭记忆）

```powershell
# 仓库根目录
node .dsh-battle-test/sweep-all.mjs
```

2026-10-22 实测：

```
✅ node --check     14/14
✅ eslint           error=0 warning=74
✅ verifier         44/44 全绿
✅ battle-run 0..6  7/7 未结束=0 异常=0
✅ sweep-audit      0 问题
✅ sweep-actions    42/42 生效
✅ sweep-skills     完全留痕 39 / 部分 0 / 异常 0
```

台账终态（`data/official/maps/passive-effects.json`）：

```
total 665 = approved 22 + partial 54 + deferred 589
withEffects 76
deferred 589 = not-on-wiki 209 + supporter 183 + status-missing 158
             + engine-gap 37 + target-selector 2
needs-authoring = 0
```

`git log` 最新 8 条里有 7 条是纯记录提交（第九～十四轮确认轮）。工作区只余一个 automation 的 memory 文件改动。

---

## 2. L1 · 假绿循环（最贵，已反复烧掉多轮）

### 症状

每一轮都"全绿"，但下一次复审总能发现：机制其实没生效、断言其实什么都没测、或者修的根本不是那个入口。然后返修，再全绿，再被下一次复审推翻。

### 实证（都是真事，不是假设）

| 事件 | 发生了什么 | 证据位置 |
|---|---|---|
| R01 | 测试用 `createDefaultDB().concat(...)` 绕过 `loadData()`，Wiki 校正全部没生效，**98 处差异全在 passives**，测试仍然绿。已犯 4 次 | `ERROR_LEDGER.md` R01 |
| R12 | `check('...', impl.x === 3)` 里的 `3` 是从实现抄的，不是 Wiki 写的 → 测试永远绿，机制可能全错 | `ERROR_LEDGER.md` R12 |
| R16 | 改了 `core_logic.js` 没同步改 `verify-ryoshu.mjs`，验证器直接 `TypeError` 崩掉 | `ERROR_LEDGER.md` R16 |
| R17 | 4 条「造成的伤害 +X%」被动挂在 `on_hit`/`turn_start`，**实战从未生效**；只跑断言永远是绿的，必须真实战斗 A/B 才看见 delta=0 | `ERROR_LEDGER.md` R17 |
| N06-2 | 曾判定「误报」，后来发现是真缺陷：`_oneSidedAction` 在打闪避时被 `rollSkill` 误清，暗算 +10% 丢失（实测 10 vs 11） | `SUPERVISOR_NOTICES.md` §2、`2026-10-15.md` |
| N06-1 | 原断言是**假断言**（只判 `typeof` + grep 字符串）→ 改成真实战斗 A/B/C 三态才抓到 | `2026-10-15.md` |
| N09 | 日志宣称「新文件 skill_editor.html + 已接线」，实际文件不存在、`openBlockEditor` 全库无调用点 | `SUPERVISOR_NOTICES.md` §2、§3 |
| 轮 74→76→78→94 | 同一类 bug（被取消/被跳过的行动，其技能仍被拖进拼点）修了四次：先改 `_currentSkill` 清空 → 不够；再加 `_cancelledThisTurn` → 有竞态；最后才定位到真正取值点是 `getTeamSkill(primaryTarget)` + 先手时序 | `SUPERVISOR_NOTICES.md` §3 |
| R19 | 用 PowerShell `Get-Content \| Set-Content` 往返改文件，UTF-8 中文被毁成乱码，`verify-trait` 整个失效；当时无 git、无备份，只能按骨架重建 | `ERROR_LEDGER.md` R19 |

### 根因（为什么"绕不过去"）

1. **oracle 是自证的**：Wiki 原文要靠人抄进来，断言再由同一个人写。同一个理解错误会同时污染实现和断言，于是测试绿得毫无意义。
2. **覆盖是单点的**：绝大多数 verifier 只跑 1–3 回合的定点 A/B，覆盖不到跨回合、取消态时序、`per_battle` 生命周期、先手/后手差异。
3. **fixture 会被运行时覆盖**：`mkUnit` 里设的 `currentSp` 活不到技能结算，因为 `battle_system.js` 战斗初始化会把它归零；`sweep-skills` 每个技能真跑一场战斗，种子状态会结转/被吃空。于是"没留痕"经常是探针假象，不是引擎缺陷。
4. **日志不等于行为**：`sweep-skills` 的"留痕"正则是 `/消耗/` 之类，能匹配到日志不代表数值对。
5. **矩阵不能当证据**：`battle-run.mjs` **没有随机种子**，同一预设连跑三次胜负/血量都不同。它只能验收"未结束/异常=0"。
6. **独立审阅者消失了**：`SUPERVISOR_NOTICES.md` 的监工机制本来是唯一的独立 oracle，正文最后更新停在 **09-14**。之后所有"验证"又回到自证。
7. **没有 git 的年代**：项目到 **2026-10-12** 才 `git init`。在此之前改坏不可回滚，回归成本极高，逼出"先修再说、回头补验证"的习惯。

### 唯一真正打破过这个循环的东西

**掌柜上手实测**。N11（拼点互伤）、N12（罗佳泪锋理智不转负）、恐慌 bug、BGM 不能播——都是用户玩出来才暴露的。不是 verifier 抓到的。

### 给接手者的硬规则（照做，别省）

1. 断言的期望值**只能**来自 Wiki pageid + 逐字原文；写之前先问「这个数是原文写的，还是我从代码抄的？」
2. 优先**绝对断言**；做不到绝对就写相对断言，并把未闭合项明确登记，**不要写成"已修"**。
3. 行为断言必须走**真实 `startCombat` + A/B**，不能只直接 `executeAction`。
4. 每条机制配**正例 + 反例**；反例是防"条件恒真"的唯一手段。
5. 涉及"每场一次 / 每回合一次 / 取消态 / 下回合"的，必须补**跨回合生命周期**断言。
6. 有 RNG 的路径先播种；矩阵只作结构性验收，**禁止拿血量/胜负当行为变更证据**。
7. 改完实现，**同一步** `grep` 所有引用该技能名的 `verify-*.mjs` 并一起改，不许"回头补"。
8. "取不到"之前先跑**对照组**：用一个已知存在的 id 跑同一语法；对照也空 = 方法错了，不是数据没有。

---

## 3. L2 · 裁决死锁（制度性，代码解决不了）

### 机制

- `SUPERVISOR_NOTICES.md` 是监工单方面下发的缺陷通告板，**执行者只读**，只有监工核验后才能在 §2 标 `CLOSED`。
- `ERROR_LEDGER.md` R18：**§1 只要还有 OPEN，即使 44 个 verifier 全绿、矩阵全净，也不得声明完成。**
- 监工正文最后更新停在 **2026-09-14**，之后再没有新的 `CLOSED`。
- 于是当前仍 OPEN：**N14 ① ④**（弹药缺弹不发动 / 猛虎标弹双轴），以及 §五 登记的 3 项（混乱阈值口径、侦探的直觉持有条件、一定是汉娜干的）。

### 更麻烦的是：项目里有两套互相冲突的"完成"协议

| 协议 | 完成条件 | 现状 |
|---|---|---|
| R18（监工板） | §1 OPEN 全部 CLOSED | 永远不满足（监工不在） |
| §3.13（官方资源批次表） | P5→P9d 全部 ✅、`needs-authoring=0` | 2026-10-21 已满足 |

结果：自动化在 R18 还挂着 N14 的情况下，连续 **7 次**输出「✅ 长期目标已完成」。严格按 R18 这是违规；按 §3.13 这是事实。**下一个接手者必须先让掌柜裁定用哪套协议，不要自己选一个然后宣布完成。**

### 当前需要人拍板的清单（按"卡了多久"排序）

| 项 | 内容 | 卡了多久 | 证据 |
|---|---|---|---|
| N14 ① | 通用弹药缺弹时"攻击不发动"未落地；硬币级不足只跳过该硬币效果，攻击本体照打 | 2026-09-14 起，约 38 天 | `SUPERVISOR_NOTICES.md` §1 |
| N14 ④ | 猛虎标弹有「强度=已装填 / 层数=剩余」两轴，引擎只有层数一轴 | 同上 | 同上 |
| N14 ③ | 虎标弹 `maxCount` = 12 还是 6（Wiki 状态页写 6，插翅虎被动写"12发"，原文自相矛盾） | 2026-09-14 起 | `HANDOFF.md` §3 #6 |
| 106 鸿璐面板 | 项目 `74 / 2.5 / 0 / 4-7`、阈值 `"179, 90"` vs 官方 `82 / 2.82 / 2 / 3-7`、`[70,40,20] → 176/100/50`。`link.json` 标了 `mismatch:true` | 2026-10-18 起，跨全部 14 轮自动化 | `data/official/maps/link.json` |
| 混乱阈值口径 | mod README 写「30%」，引擎 `staggerThresholds` 是绝对值，`initUnitState` 直接 `parseInt` 后比 `currentHp <= t` | 2026-09-14 起 | `DELIVERY.md` B.4 |
| 恐慌建模架构 | Wiki 93 行 / 88 名 vs 引擎按名字 35 条；5 个名字有多变体，需改「按 id 建模 + 单位引用 id」 | 2026-09-15 起 | `PANIC_WIKI_DIFF.md` |

> 已闭环、**不要再翻出来查**的：震颤「任意受击自动引爆」已于 2026-09-15 裁决删除（`battle_system.js:1347` 有注释）；浮士德 3 条疑点已于轮 69/70 结案；N15-1 六单位 Wiki 复查已完成。

### 为什么绕不过去

这些不是"再查一遍代码"能解决的：改代码不会让 OPEN 变 CLOSED，只有人能。继续在代码里"合理推断"一个值，就是 R15 明令禁止的占位行为，而且会把一个可裁决项变成一条静默错误数据。

---

## 4. L3 · 自动化空转（调度性）

### 事实

- 自动化 `7c61671e-83ec-49cd-941a-87ed0ce8367f`「limbussimPro 官方资源接入续跑」，每 2 小时一次。
- 实际推进 **8 轮**（2026-10-18 ～ 10-21）：P2/P7/P8/P3/P6/P4/P9a/P9b/P9c/P9d，全部收口。
- 之后 **6 轮确认轮**（第九～十四轮），每轮动作完全相同：
  1. 读 `AGENT_HANDOFF §3.13`，确认无待做批次；
  2. 跑一次 `sweep-all`，全绿；
  3. 写一条当日 memory + §3.13 确认轮记录；
  4. 提交（`chore(auto): 第 N 轮确认轮 · sweep-all 全绿（无代码改动）`）；
  5. 输出「✅ 长期目标已完成」，**第 7 次建议暂停本自动化**。
- 结果：`git log` 里 7 条纯记录提交；HEAD 就是 `50fe3e7 第十四轮确认轮`。

### 根因

调度器每 2 小时无条件触发；agent **没有权限、也没有机制**注销自己；"完成标记"和"建议暂停"都只是文字，不会终止调度。于是形成一个字面意义上的死循环：**产出 = 证明没有产出**。

### 怎么真正停

- 由掌柜在 WorkBuddy 的自动化面板里停掉；
- 或把自动化 prompt 改成"先读一个完成哨兵文件，存在就直接退出、不提交"；
- 或把它改造成唯一还有意义的长期工作（P9 长尾），但那需要先做 §3 的裁决。

**不要**再跑一轮 sweep-all 然后提交一条"确认轮"记录——那是这个循环的燃料。

---

## 5. L4 · 源头缺数据（真墙）

### 数据

- **209 条 `not-on-wiki`**：Wiki 的 `Data:Personalitypassives.json` 确实没有行，多为 `x11/x31` 觉醒/二阶位。不是查询方法问题。
- **鸿璐 1061601 / 1061602 / 1061621**：人格页 76458 引用了这三个 id，但数据页无行。已用精确匹配空结果 + 命名空间清单 + 对照组证明"不存在"，证据链在 `wiki-cache/NOT-FOUND-10616xx.md`，重取 URL 在 `wiki-queue.json`。
- 铁律：**取不到就保持原状 + 登记，不许填占位值**（R15）。

### 取数本身的坑（会让你误判"数据不存在"）

- `Data:Personalitypassives.json` **没有 schema**，只能走 `_id@Data:<页名>;<字段>::<值>` 精确匹配。
- 该表上 **`@` 正则不可用**（返回占位空行，容易被误读成有数据）；**`>` / `<` 比较运算符也不可用**（返回异想体名字 + 空行的垃圾）。
- `action=raw` 取大 JSON（约 326KB）会被**头尾截断**，只能看到首尾；**不能**用它证明"某个 id 不存在"（R10）。
- `format=json` 会把中文转成 `\uXXXX` 且体积大约 6 倍；用 `format=xml`。
- 带 `table=` 会报 `Lua错误 模块:Query 第26行`。

### 为什么绕不过去

数据在源头就不存在。任何"再取一次""换个语法""让模型凭知识补上"的尝试，最后都会回到"没有原文"，而且后两种会直接违反项目铁律。

---

## 6. L5 · 引擎能力缺口（架构性）

### 589 条 deferred 的真实构成

| 原因 | 条数 | 性质 | 解锁条件 |
|---|---:|---|---|
| `not-on-wiki` | 209 | 源头缺数据 | Wiki 补行或掌柜给原文 |
| `supporter` | 183 | **掌柜已裁决：支援被动不生效** | 不要重开 |
| `status-missing` | 158 | 项目里没有对应状态本体 | 先落状态（定义 + 轴 + 原文），再谈效果 |
| `engine-gap:*` | 37 | 引擎没有对应通道 | 扩引擎（新条件/动作/选择器） |
| `target-selector` | 2 | 没有位置/随机选择器 | 扩引擎 |

`engine-gap` 的 17 个 tag（按条数）：`resonance-count` 8、`delayed-unless-branch` 6、`shield-condition` 5、`resistance-tier` 3、`messy-threshold-move` 2、`keyword-attribution` 2，以及 `counter-skill-override` / `target-defense-skill` / `random-debuff-pick` / `status-not-landed` / `sp-gain-modifier` / `random-chance` / `skill-use-limit` / `sin-fragments` / `target-clash-power` / `apply-time-bonus` / `multi-target-count` 各 1。

### 为什么这是"另一类工程"

填数据只需要"原文 → 效果对象 → 断言"；扩引擎要同时动 `core_logic.js` / `battle_system.js` / `constants.js`，补条件类型、动作、生命周期钩子，再加一个 verifier，最后跑全量矩阵。历史上每次把"引擎缺口"当"数据缺口"硬填，结果都是空壳或静默失效（`use_skill_as_counter` 全库零读取点就是典型）。

### 正确顺序

1. 先做**一个能力**（例如 `target-clash-power`：允许改对手拼点威力）；
2. 在编辑器 `EFFECTS` / 条件下拉里可见可编辑；
3. 补一条真实战斗的正例 + 反例；
4. 再把对应的那几条数据从 `engine-gap` 转成 `approved`；
5. 跑 `sweep-all`。

一次一类，不要批量硬塞。

---

## 7. L6 · 取证通道（外部性）

历史结论互相矛盾，先按下面这条实测口径走：

| 通道 | 结果 |
|---|---|
| `web_fetch` → `api.php?action=expandtemplates…&format=xml` | **可用**（2026-10-21 复核，这是最稳的一条） |
| `web_fetch` → `api.php?action=parse&pageid=…&prop=wikitext&format=xml` | 可用 |
| `curl` / `node fetch`（带完整浏览器头） | **403 + Cloudflare 挑战页**（2026-10-21 实测） |
| 自建 headless Chrome + CDP | 过不了 JS 挑战（09-14 实测） |
| `browser-skill`（用户 Chromium） | 可用，但依赖插件注入；某些会话 `browser_*` 根本没注册 |
| `agent-browser` CLI | daemon 挂起，连 example.com 都超时（09-15 实测） |

**规矩**：先用一个已知存在的 pageid 做通道探针，通了再承诺取证；403 就停下登记 `wiki-queue.json`，不要连续换通道硬试。用户全局偏好里还有一条：网络/API 卡住先问是不是防火墙。

---

## 8. L7 · 环境坑（会让你误判成代码坏了）

| 坑 | 表现 | 正确绕法 |
|---|---|---|
| 窄沙箱禁命名管道 | `sweep-all` 报 `EPERM spawnSync E:\node.exe`，`node --check` 全"错"、verifier 0/44 —— **假全红** | 先确认沙箱模式；放宽到 `danger-full-access` 后同命令全绿。见到全红先怀疑环境 |
| PowerShell 文本往返 | `Get-Content \| Set-Content` 按非 UTF-8 写回，中文变乱码、字节被替换成 `?`，**不可逆** | 只用 `edit` / `write`；R19 |
| git-bash coreutils 不全 | 缺 `tail` / `wc` / `rm` / `uname`，管道 `command not found`；safe-delete shim 失败 | 用 node `fs.unlinkSync` 删文件；重定向到文件再用 read 工具读 |
| `/tmp` 解析不一致 | bash 的 `/tmp` 落在 `%TEMP%`，node 的 `/tmp` 解析成 `E:\tmp`（不存在） | 读回用 `process.env.TEMP`，不要用 `/tmp` |
| C 盘空间 | 09-14 只剩 2.62GB，node 并行写临时区触发 ENOSPC | 工作区在 E:；大批量任务注意临时目录 |
| 无 git 的历史 | 2026-10-12 之前没有版本控制，改坏只能重建 | 现在有 git 了；大改前先提交/开分支 |
| 矩阵无种子 | 同一预设三次跑出三组血量 | 只作结构性验收 |

---

## 9. 今天仍然开着的口子（谁才能解）

| # | 口子 | 类型 | 解锁人/条件 | 不要再做的事 |
|---|---|---|---|---|
| 1 | N14 ① 弹药缺弹不发动 | 用户裁决 + 引擎改动 | 掌柜拍板；当前无单位触发 | 不要自己"合理"选边；改点在逐硬币循环，小心死循环 |
| 2 | N14 ④ 猛虎标弹双轴 | 用户裁决 + 模型改动 | 掌柜拍板 | 不要只加一个字段糊过去 |
| 3 | N14 ③ 虎标弹 12/6 | 用户裁决 | 掌柜拍板 | 不要按某一版原文擅自改 |
| 4 | 106 鸿璐面板 mismatch | 用户裁决 | 掌柜拍板 | 不要"顺手按官方修正" |
| 5 | 混乱阈值 30% vs 绝对值 | 用户裁决（仅 mod 角色） | 掌柜拍板 | 不要全局改口径 |
| 6 | 209 条 not-on-wiki | 源头缺数据 | Wiki 补行 / 掌柜给原文 | 不要重跑取证 |
| 7 | 鸿璐 3 条被动 | 源头缺数据 | 同上 | 不要填占位值 |
| 8 | 158 条 status-missing | 引擎/数据工程 | 先落状态本体 | 不要直接写效果 |
| 9 | 37 条 engine-gap | 引擎工程 | 一次扩一类能力 | 不要批量硬填 |
| 10 | 2 条 target-selector | 引擎工程 | 加位置/随机选择器 | 不要用"当前目标"近似后不登记 |
| 11 | 183 条 supporter | **已裁决不生效** | 无 | 不要重开 |
| 12 | 恐慌按 id 建模 | 架构改动 | 掌柜拍板 | 不要在名字键上继续打补丁 |
| 13 | 自动化仍在每 2 小时触发 | 调度 | 掌柜去停 | 不要再提交"确认轮"记录 |

---

## 10. 已经试过、别再试的绕法（失败清单）

| 绕法 | 结果 |
|---|---|
| `createDefaultDB().concat(EXTRA…)` 手拼单位库 | 静默绕过全部 Wiki 校正，98 处差异，测试仍绿（R01） |
| 把期望值写成当前实现的值 | 自证循环，机制错了也绿（R12） |
| 只直接 `executeAction` 断言 | 覆盖不到真实战斗时点（R17） |
| 拿 `battle-run` 的血量/胜负对比 | 无种子，结果随机，不能作证据 |
| 在 `mkUnit` 里设 `currentSp` | 被战斗初始化 `battle_system.js:1599` 归零，活不到结算 |
| `sweep-skills` 连跑同一单位全部技能 | 前面的技能把种子状态吃空，后面的"不触发"是假象；需逐技能重新播种 |
| 只清 `_currentSkill` 来阻止陈旧技能进拼点 | 真正取值点是 `getTeamSkill(primaryTarget)`；清空不够 |
| "已核实为误报"就结案 | N06-2、`expression` env 两次都是后来被推翻的 |
| 用 `action=raw` 判断某 id 不存在 | 大 JSON 被头尾截断，中段看不到（R10） |
| 在该数据表上用 `@` 正则 / `>` `<` | 返回占位空行或垃圾数据（R11） |
| 自建 headless / 裸 HTTP 抓 Wiki | Cloudflare 403 |
| 用 PowerShell 往返改文件 | 毁 UTF-8，不可逆（R19） |
| 找不到原文先放个"合理值" | 之后没人回头改，成为永久错误数据（R15） |
| 改完实现不跑受影响的 verifier | R16，验证器直接崩 |
| 有 OPEN 就宣布完成 | R18 明令禁止；两套完成协议冲突时先问人 |

---

## 11. 如果 GPT/Claude 接手，按这个顺序

### Step 0 · 读（不要跳）

1. 本文件；
2. `AGENT_HANDOFF.md` §3.13（批次表与"下一批入口"）+ §4（取数语法）+ §6（引擎陷阱）；
3. `ERROR_LEDGER.md`（R01–R19，动手前重读）；
4. `DELIVERY.md` B 节（环境、禁改清单、OPEN）；
5. `SUPERVISOR_NOTICES.md` §1 + §4（OPEN 与"不要移除的防线"）。

### Step 1 · 跑基线

```powershell
node .dsh-battle-test/sweep-all.mjs
git status --short
```

必须得到 44/44 全绿、工作区干净（或只有 memory 文件）。不是全绿就先查环境，不要开始改代码。

### Step 2 · 先把请求归类

任何需求先归到下面四类之一，再决定要不要动手：

| 类 | 特征 | 处理 |
|---|---|---|
| 数据 | 有 Wiki 原文，只缺效果对象 | 按原文写 + 正反例断言 |
| 引擎 | 需要新条件/动作/选择器/生命周期 | 先扩能力，再加数据，再验证 |
| 裁决 | 两版原文冲突 / 需要取舍 / 影响平衡 | **停下来问掌柜**，不猜 |
| 噪音 | 确认轮、"再跑一次全绿" | 不做，或只回一句现状 |

### Step 3 · 三个必须先问掌柜的问题

1. **106 鸿璐面板改不改？** 项目 `74/2.5/0/4-7`、阈值 `179,90` vs 官方 `82/2.82/2/3-7`、`176/100/50`。
2. **N14 ①④ 怎么收？** 是动引擎/模型，还是正式标 `accepted-risk` 并把监工 OPEN 关闭？（不解决，R18 永远不允许"完成"。）
3. **自动化还开不开？** 开的话是转 P9 长尾，还是只留哨兵巡检？不开就请掌柜去面板停掉。

> 这三个问题不回答，任何"完成"声明都是自欺。除此之外的工作（扩引擎、落状态、补断言）不需要等。

### Step 4 · 只有在拿到裁决后才做的事

- 改 106 面板 → 同步 `link.json` 的 `mismatch` 与阈值断言；
- 动弹药模型 → 先补合成用例，再改逐硬币循环，防止 `i++`/`break` 写错成死循环；
- 恐慌按 id 建模 → 这是一次架构迁移，先写迁移脚本 + 往返断言，再动 `PANIC_TYPES`。

### Step 5 · 交付前自检（照抄进回复）

```
[R01] 只用 loadData()/unitDatabase，无 createDefaultDB().concat
[R02/R03] 参数齐全 *_base + *_mode；temporary 用 potency
[R04] 每条改动能指到 pageid + 逐字原文，无臆造
[R05] 破裂/沉沦层数读原始字段
[R06/R07/R08] 技能级条件看 _currentSkill；事件顺序/计数键语义正确
[R10/R11] 取数语法正确；说"取不到"前跑过对照组
[R12] 断言期望值来自 Wiki，不是从实现抄的
[R13] node --check / verify-*.mjs / battle-run 未结束 0 异常 0
[R15] 找不到的已登记 wiki-cache/ 与 wiki-queue.json，无占位值
[R18] SUPERVISOR_NOTICES §1 的 OPEN 逐条给了"闭环证据"或"未闭环原因"
```

---

## 12. 附录 · 最贵的 12 条引擎陷阱（省得重新踩）

1. `getStatusVal()` 对 **[破裂]/[沉沦]/[呼吸法]** 返回的是**强度**不是层数；要层数读 `u.statuses.X.count`。
2. `temporary` 类状态的数值存在 **`potency`**，不是 `count`；写 `count_base` 会变 0。
3. **`apply_status` 作用于目标，`gain_status` 才作用于自身**。
4. 技能级钩子（`on_use` 等）的 `context` 是空的；判断"技能属性"要同时看 `context.skill` 与 `unit._currentSkill`。
5. `triggerEvents` 顺序是**先被动、后状态**；过程中新加的状态靠多趟扫描（≤4 趟）当次结算。
6. `per_turn_max` / `per_skill_max` 的计数键含**触发点**；同一状态挂两个触发点是各自计数。
7. `coin_is_last` 必须显式 `op:'==', value:1`，只写 `{type:'coin_is_last'}` 比较口失效。
8. `consume_status` 扣到 0 会把 **potency 一起清零**；"消耗 N 层并按强度"必须先读后消耗。
9. `on_status_gain` 只在 **count > 0** 时派发；只加 potency 会静默不触发。
10. `mod_coin_dmg` 只在 `context.coin_index !== undefined` 时写 `_coinDmgMod`；裸探针读到 0。
11. 跨回合的"每场一次"状态必须检查 `initUnitState` 是否在逐回合执行体里被重复调用（历史真缺陷：换弹/过热/`per_battle_max` 每回合复活）。
12. 四道防线**不许移除**：`SKILL_UNIT_TRIGGERS`、`_cancelledThisTurn` + `defSkill` 守卫、`_declaredSkill` + `defSkillOf`、行动循环前 `_currentSkill`/`_turnDefenseSkill` 清空块；外加 3 个哨兵 verifier（`verify-effects-noop` / `verify-effect-vocab` / `verify-ammo-capacity` I 组）。

---

## 13. 一页纸给下一个模型

- **全绿不等于正确**。这个项目历史上最大的时间黑洞是自证式测试，不是 bug。
- **没有原文就不要动数据**。209 条 not-on-wiki 和鸿璐 3 条被动是源头没有，不是你没找到。
- **OPEN 只有人能关**。监工 09-14 停更后，R18 和 §3.13 互相打架，先让掌柜选协议。
- **自动化已经空转 6 轮**。不要再跑一次 sweep-all 然后提交"确认轮"。
- **五类真工作**：补原文效果 / 扩引擎能力 / 落状态本体 / 补跨回合断言 / 等掌柜裁决。
- **三类假工作**：重跑取证、重复确认、凭印象补数值。
