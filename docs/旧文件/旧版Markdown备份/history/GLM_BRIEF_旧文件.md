# limbussimPro 交接指令 —— 给 GLM 5.3 Flash

> 直接整段作为新会话的首条指令粘贴。项目根：`E:\limbussimPro`

---

## 你要接手的东西

一个纯前端 JS 的《边狱公司 / Limbus Company》战斗模拟器。目标：**把灰机 Wiki 上每一句机制描述在模拟器里真正生效**，并且所有可实现的东西都能在编辑器里编辑。

**绝对铁律（违反即返工）**
1. **以灰机 Wiki 原文为准，禁止用你的模型记忆代偿。** 找不到就登记「未取到」，不要猜数值。
2. 逐条比对要**双向**：既找「引擎缺的」，也找「引擎有、Wiki 没有的臆造」——后者比缺失更有害。
3. 一切测试/脚本必须 `window.loadData()` 之后再读 `window.unitDatabase`。
   `createDefaultDB()` **只含 0–4 号预设**；鸿璐/橘雪莉与**全部 Wiki 校正**都只在 `loadData()` 里合并。
   手写 `createDefaultDB().concat(EXTRA_DEFAULT_UNITS)` 会静默丢掉 98 处校正（已实测）而测试却是绿的。
4. 每项改动跑「验收三件套」（见下），**不得留下卡死/异常**。

## 第一步：按顺序读这四个文件（不要跳）

```
1. AGENT_HANDOFF.md                     ← 230 行，当前权威交接（已含最新更正）
2. .workbuddy/memory/MEMORY.md           ← 项目铁律 + 引擎约定 + 已知缺口
3. wiki-cache/README.md                  ← Wiki 取数通道与语法（含"api.php 可用"这一更正）
4. .dsh-battle-test/HANDOFF.md           ← 历史过程（细节查这里）
```

另外 `.dsh-battle-test/_audit-db-divergence.mjs` 是审计探针，可随时确认「手拼库 vs loadData 库」差多少。

## Wiki 取数（照抄，别再自己摸索）

**通道**：`WebFetch` 直连 `api.php` ✅ 可用；**页面路由**才 403。

```
# ① 模板/SMongo 取数（体积最小，推荐）
https://limbuscompany.huijiwiki.com/api.php?action=expandtemplates&prop=wikitext&format=xml&text=<urlencoded>
    text = {{ask|query=_id@Data:Personalitypassives.json;id::1091301|mainlabel=-|?name=n|?desc1=d1|limit=3}}
    · 多个 {{ask}} 可用换行串在同一次调用；用 node -e 拼 encodeURIComponent 最省事

# ② 页面原文
https://limbuscompany.huijiwiki.com/api.php?action=parse&pageid=<ID>&prop=wikitext&format=xml&disablelimitreport=1
```

**硬约束**
- 用 `format=xml`（**不是 json**）：中文不转义、体积小约 6 倍。不要 `prop=text`（多 49KB 导航壳）。
- `Data:Personalitypassives.json` **没有 schema** → 必须走**方法 2**：**不带 `table=`**，只用 `_id@Data:<页名>;<字段>::<值>`。带 `table=` 会报 `Lua错误 模块:Query 第26行`。
- 该表**只支持精确 `::` 匹配**：`@` 正则返回占位空行（别误读成"有数据"）；`>`/`<` 比较运算符返回垃圾数据（实测 `id::>1061599` 吐出一堆异想体名字）。
- `index.php?...&action=raw` 取 326KB 大 JSON 会**被头尾截断** → **不能**用它证明「某 id 不存在」。

常用 pageid：
| 内容 | pageid | 内容 | pageid |
|---|---|---|---|
| 浮士德黑兽-卯魁首 | 48431 | 良秀黑兽-卯 | 44770 |
| 奥提斯黑兽-卯 | 44769 | 鸿璐 Cinq协会东部3科 | 76458 |
| 罗佳 E.G.O::泪锋之剑 | 53757 | 默尔索拇指东部指挥官IIII | 53414 |
| Data:Personalitypassives.json | 75931 | Data:Buff.tabx | 351 |
| 通用增益状态 | 56103（48 项） | 通用减益状态 | 56104（53 项） |
| 咒杀【迅捷】 | 45064 | 咒杀【破】 | 48807 |

命名空间：Data=3500，Module=828，Template=10。取到的原文落 `wiki-cache/`；取不到的登记 `wiki-queue.json`。

## 验收三件套（每项改动都跑）

```powershell
# 1) 语法
node --check js/<改过的文件>.js

# 2) 相关验证脚本（一个 for 循环 ~30s 跑完全部 13 个）
foreach($v in 'verify-wiki-data','verify-rodya','verify-faust','verify-meursault','verify-ryoshu',
  'verify-outis','verify-honglu','verify-curse','verify-trait','verify-status-wiring',
  'verify-heart-heaven','verify-editor-ui','verify-aoe'){
  node ".dsh-battle-test\$v.mjs" 2>&1 | Select-String 'ALL CHECKS|SOME CHECKS' }
node .dsh-panic-check\verify-panic.mjs
node .dsh-battle-test\audit-editor-coverage.mjs   # 应 0 问题
node .dsh-battle-test\diff-status.mjs             # 应缺失 0

# 3) 批量战斗：7 预设各若干场 → 必须「未结束:0  异常:0」
foreach($p in 0..6){ node .dsh-battle-test\battle-run.mjs 4 $p 2>&1 | Select-String '未结束|异常' }
```
- PowerShell 超时会把 stdout 吃掉（~120s 上限）；别把大量 verifier 塞一条命令。
- Windows 下强制杀进程显示 `[exit code: 1]`，是中断不是失败。

**当前基线（2026-09-13 实测）**：562 项断言全绿；`audit-editor-coverage` 0 问题；`diff-status` 缺失 0；战斗矩阵 7/7 预设 `未结束=0 异常=0`。

## 你的任务清单（按优先级）

### P0 — 修掉 3 个测试纪律违规（latent，但迟早咬人）
实测：手拼库 vs `loadData()` 库相差 **98 处**，**全部在 `passives`、`skills` 为 0**，所以目前这些脚本的结论仍然有效（它们只断言技能/UI）。但一旦新增被动相关断言就会假绿。

| 文件 | 问题 | 改法 |
|---|---|---|
| `.dsh-battle-test/verify-editor-ui.mjs:45` | `window.unitDatabase = createDefaultDB().concat(...)`，**全文没有 `loadData()`** | 改成先 `window.loadData()`，再读 `window.unitDatabase`；状态库同理别再手补 |
| `.dsh-battle-test/verify-heart-heaven.mjs:122` | 已在 40 行调了 `loadData()`，但 122 行又新建**局部** `db = createDefaultDB().concat(...)` 并用于 §③ | 删掉 122 行局部 `db`，直接用 `window.unitDatabase` |
| `.dsh-battle-test/verify-honglu.mjs:35` | `const db = createDefaultDB().concat(...)` 声明后**从未使用**（死代码） | 删除该行 |

改完重跑三件套，确认仍是绿的（预期会绿，因为差异只在 passives）。

### P1 — 主剩余工作：4 个人格的**技能逐条 + 被动**双向复核
**尚未做**：良秀(44770) / 奥提斯(44769) / 默尔索(53414) / 鸿璐(76458) 的**技能逐条效果**与**被动**，用最新 Wiki 原文过一遍。
- 做法：`api.php?action=parse&pageid=<ID>&prop=wikitext&format=xml` 取整页 → 用 `node .dsh-battle-test/probe-unit.mjs <预设号>` 导出该人格的效果清单（打印技能/硬币/被动的 trigger+action+params+condition，比读源码快得多）→ **双向**逐条核。
- 罗佳已逐条对齐（`verify-rodya` ⑭ + `verify-wiki-data` 已覆盖浮士德/鸿璐数值表），**可作为写法范本**：把 Wiki 数值硬编码进表，逐条断言，见 `.dsh-battle-test/verify-wiki-data.mjs`。

### P2 — 三个「已发现但未决定」的问题（要 Wiki 依据，别擅自定）
1. **counter 技能的「修正值」算哪一侧**：引擎 `skillDefense` 只读 `defenseOffset`、`skillOffense` 只读 `offenseOffset`；而 `type==='counter'` 的技能（浮士德「遵命」、良秀「脚力。解放。呵。」、奥提斯「部分黑兽化」、罗佳「磨灭的自尊」、默尔索「令人热血沸腾。」）现在把修正值放在 `offenseOffset`，它们作为**防御方**拼点时读的是 `defenseOffset` → **这段修正值实际没生效**。Wiki 只标了「修正值」一列、未分攻防 → 需查证后再改。
2. **默尔索「超绝猛虎杀击乱斩」弹药双扣**：技能级 `ammoCost:3` + 3 枚硬币各 `ammoCost:1` = 一次使用合计扣 **6 发**；按描述应为 3 发。**缺该技能的 Wiki 原文，故未改** → 取到原文再定。
3. **罗佳镜像战 SP 停在 -44 不再动**：`spHoldAt(-44)` 是每场 1 次、每回合重置，属正常；但"之后再也不动"值得确认是否还有别的钳制在起作用（现无反例覆盖）。

### P3 — 两个隐患（需要新反例测试）
- `battle_system.resolveOneSided` 的「硬币级伤害修正」循环（~614-627）**不受 `_coinAmmoShort` 门控**，而 `processCoinEffects` 受。Wiki 只要求作废[烧伤]，所以当前行为**可能**是对的，但两处口径不一致，应复核并统一或写明理由。
- 恐慌·暗算的「单方面攻击」半边靠一次性标记 `_oneSidedAction` 实现（`startCombat` 置位 / `rollSkill` 清除）；单人格镜像战下**没有反例覆盖**，写新测试时别当它已充分验证。

### 明确不做（用户已暂缓）
- **罪孽共鸣**
- **「仅对特定单位生效」的状态**

### Wiki 侧缺口（不猜，等同步）
鸿璐 1061601 / 1061602 / 1061621：人格页 76458 引用了这三个 id，但 `Data:Personalitypassives.json` **无对应行**。已试 9 条路径（含对照组证明查询方法没错），证据链在 `wiki-cache/NOT-FOUND-10616xx.md`，已登记 `wiki-queue.json`。引擎保持 `effects: []`。**Wiki 同步后一条命令即可重取。**

## 引擎约定 / 坑（写代码前先看，都是踩过的）

- **效果参数名必须是 `{ x_base, x_mode:'fixed' }`**；写 `{potency:2}` 会被静默解析为 0（mode 默认 `fixed` 读的是 `<prefix>_base`）。
- **temporary 类状态数值存 `potency`**，不是 count（`addStatusNext` 对 temporary 强制 `count=0`）。Wiki 的「2层[迅捷]」→ `potency_base:2`。
- ★ **`getStatusVal()` 对[破裂]/[沉沦]返回的是「强度」不是「层数」**（`constants.js` 的 legacy 表里写着 `primary:'potency'`）。要层数必须读原始字段 `u.statuses.rupture.count` / `u.statuses.sinking.count`；`status_count` 条件在这两个状态上同样会读成强度。
- ★ **`triggerEvents` 执行顺序是「先被动、后状态」**（改为如此，原为状态优先）：被动是授予/移除状态的一方。原顺序下被动当回合新加的状态本次事件看不到，效果会晚一整回合。
- ★ **`per_turn_max` / `per_skill_max` 的计数键含触发点**（`trigger|action|status_id|variant`）：同一状态挂在两个不同触发点的「每回合最多1次」是**各自计数**的。
- ★ **守备技能的「修正值」→ `defenseOffset`**（防御等级修正），不是 `offenseOffset`；两个都写等于同一条修正值被攻防两侧各算一次。
- ★ **「技能属性」类条件必须同时看 `context.skill` 与 `unit._currentSkill`**（见 `_currentSkillOf`）：硬币级钩子有 `context.skill`（最准，反击场景也可靠）；**技能级钩子（on_use 等）的 context 是空的**，只读 context 会让条件**恒不成立**（踩过：猛虎标弹分支完全失效）。
- ★ **一个被动里多条效果的条件各自在执行时重判**：「消耗N层并施加」→ **先施加后消耗**；「消耗所有→按消耗量施加」→ **先消耗后施加**。`context.consumedAmount` 每枚硬币归零。
- **攻击容量**：`attackCapacityOf(unit, skill)` = `skill.attackWeight` + `unit._finalAttackWeight`；`_finalAttackWeight` 每次行动开始清零，故 `mod_attack_weight` 只当次行动有效。
- **条件类型 21 个**：stat / status_count / status_potency / status_sum / status_count_sum / status_diff / status_count_diff / gained_status / trait / ammo_used / consumed_amount / coin_is_last / coin_is_first / skill_type / skill_name / rupture_dealt / skill_uses_ammo / skill_uses_minus_coin / ammo_is_last（+ 编辑器里的 `none`）。
- **动作 59 个**，编辑器 `EFFECTS` 同步 59 个（audit 0 问题）。`mod_damage_mult` 是**百分比**；`mod_final_power` / `mod_coin_power` / `mod_attack_weight` 是**点数**。（AGENT_HANDOFF §6 里有一行遗留的「57 个」，以 59 为准。）
- **`flags.spFloor` 来源白名单**：只有 `skill / passive / status / ally / death` 会被拦；**`damage`（理智伤害）与 `forced` 不受下限保护**；未标注来源也不受保护。[沉沦]造成的是理智伤害 → `battle_system` 已标 `{kind:'damage'}`。
- **表达式环境**：`self.{hp,max_hp,hp_percent,sp,speed,hp_lost_total,status.X.count|potency}`、`target.*`、`context.*`、`min/max/floor/ceil/abs/round/random`；参数名是 `*_formula`；负数写 `(0 - x)`。
- **跨单位支援被动不必加全局钩子**：把**载体状态**挂到目标单位上，由该单位自己的事件结算（见 `fast_blade` / `fierce_leap` / `despair_oath`）。
- `applyExtraUnitWikiFixes` **不再因鸿璐缺失而提前 return**，但鸿璐校正段被 `if (honglu)` 包裹，改那段时保持括号配平。
- 恐慌：`PANIC_TYPES` 38、`PANIC_FX` 17 字段全接线；`type==='ABNO'` 豁免；恐慌结算后 SP 归 0。

## 工作方式

- 用小步改动 + 立即验证；每项改动都落到验证脚本新增断言。
- 逐条比对用 `probe-unit.mjs` 导出清单对照 Wiki，比读源码高效。
- 找不到依据就登记到 `wiki-cache/` / `wiki-queue.json` / `AGENT_HANDOFF.md`，**不要猜**。
- 改动完成后更新 `AGENT_HANDOFF.md` 的 §3 状态段，让下一个人接得上。

---

# 补充指令 A —— 强制查证协议（补足"不主动查网页"）

> **本项目的返工几乎全部来自一类错误：凭印象写机制。** 所以查证不是"建议"，是**改代码的前置条件**。

## A1. 硬门禁：没有「取数凭证」就不许改代码

在修改**任何**机制（技能数值/效果、被动、状态、恐慌、条件、动作）之前，你必须先在回复里产出下面四行，缺一行就停下：

```
pageid:      <灰机页面 id>
取数URL:      <你实际访问过的完整 URL>
原文片段:     <逐字粘贴，禁止转述/概括/翻译>
落盘位置:     wiki-cache/<你的文件名>.xml|md
```

`原文片段` 必须是**逐字**的。写"大意是…""应该是…""我记得…"一律视为没有凭证。

## A2. 触发对照表：要动 X，就必须先取 Y

| 你要改的东西 | 必须先取的原文 |
|---|---|
| 某人格的被动 | `{{ask|..._id@Data:Personalitypassives.json;id::<被动id>...}}` + 该人格页 `pageid` 整页 |
| 某人格的技能数值/效果 | 该人格页整页：`api.php?action=parse&pageid=<ID>&prop=wikitext&format=xml` |
| 某技能的**弹药消耗/攻击容量**细节 | 该人格页整页 + 必要时 `Data:` 表 |
| 某个状态（增益/减益） | 56103（通用增益）/ 56104（通用减益）/ `Data:Buff.tabx`(351) |
| 某个状态的具体数值 | 状态自己的页面（从 56103/56104 的链接里拿 pageid） |
| 恐慌类型/恐慌效果 | 恐慌相关页面（先在 56103 类目里找 pageid） |
| 拼点/守备/攻击容量等**通用规则** | 规则页（如《攻击容量》7549），**不要靠常识** |

人格页 pageid：48431 浮士德 / 44770 良秀 / 44769 奥提斯 / 53757 罗佳 / 53414 默尔索 / 76458 鸿璐。

## A3. 自检清单（每次交付前逐条回答，写在回复里）

1. 我这次改动涉及的**每一条机制**，各自对应哪一行 Wiki 原文？（逐条列 pageid + 原文）
2. 有没有哪一条**找不到原文**？→ 立刻登记到 `wiki-queue.json` + `wiki-cache/`，并**把该处保持原状**，不要"先按合理值放上"。
3. 我有没有**新增 Wiki 上不存在的东西**？（双向比对：臆造比缺失更有害）
4. 我有没有把"当前引擎的行为"当成"Wiki 的正确行为"来自证？（测试不能拿实现当基准，基准只能是原文）
5. 我是否真的访问了 URL，而不是凭记忆？——**把 URL 贴出来**。

## A4. 禁止话术（出现即视为未查证）

- "通常 / 一般来说 / 应该是 / 我记得 / 按经验"
- "Wiki 上没有（**但没贴出空结果证据**）" → 空结果也必须贴出返回体或截图
- "为了完整性我补了一条" → 补内容必须有原文
- 把**模型知识**当作 Wiki 原文引用

## A5. 取数失败的降级链（按顺序，不许跳到最后一步就编）

1. `api.php?action=expandtemplates...&format=xml`（模板/SMongo）——最常用
2. `api.php?action=parse&pageid=<ID>&prop=wikitext&format=xml`（整页）
3. `api.php?action=query&list=allpages&apnamespace=3500...`（找有没有备用数据表）
4. **走你的看图能力**：请人类把该 Wiki 页面**截图**给你，你读图取原文（见补充指令 B）
5. 登记「未取到」到 `wiki-queue.json`，附上你试过的**全部**路径与返回结果（参照 `wiki-cache/NOT-FOUND-10616xx.md` 的写法），然后**跳过该条**继续别的

**记住对照组的价值**：说"取不到"之前，先用一个**已知存在**的 id（如 `1091301`、`1111201`）跑同一语法。若对照也取不到，是**你的方法错了**，不是数据不存在。

---

# 补充指令 B —— 可视化验收协议（用你的看图能力补足"没有浏览器工具"）

> 本环境**没有**注入 `browser_page`/`browser_inspect`（也没有 `package.json`/`node_modules`，别指望 `npx playwright`）。
> 但**你能读图** —— 这是你相对纯文本代理的独有优势，用起来。

## B1. 你已经有的基线截图（21 张，先看，别重复劳动）

```
.workbuddy/verify/  index.png          首页/编队
                    editor.png         编辑器主界面
                    editor-unit.png    单位详情（恐慌类型 / 标签）
                    editor-skill.png   技能编辑
                    r4-skill-editor.png 技能编辑器（另一视角）
                    status_editor.png  状态编辑器
                    status-edit.png    状态编辑
                    data_manager.png   数据管理
                    battle-mid.png     战斗进行中
                    battle-filled.png  战斗（满编）
                    battle-mobile.png  移动端布局
                    r1-setup.png / r1-battle.png / r2-guard.png / r3-editor.png
                    v2-battle.png / v2-editor-nav.png / v2-music.png / v2-targeting.png / v2-ticks.png
                    p2-status-axes.png 状态四轴
```

**先读这些图建立"正常应该长什么样"的印象**，之后任何 UI 改动都用它们做**回归比对**。

## B2. 你改动了 UI 时的正确流程（不要跳过）

1. **先跑静态渲染**（不需要浏览器，纯 node）：
   ```powershell
   node .dsh-battle-test\render-preview.mjs
   ```
   → 产出 `.dsh-battle-test/preview.html`（编辑器 UI 静态快照，60KB）与 `preview-panic.html`（恐慌相关，19KB）
2. 需要跑真实交互（战斗、点按钮）时，起本地服务器并**请人类或有浏览器的代理截图**：
   ```powershell
   node .dsh-battle-test\static-server.mjs 8788   # 然后访问 http://127.0.0.1:8788/index.html
   ```
3. **拿到截图后，你负责读图验收**，逐项报结论（不要只说"看起来正常"）。

## B3. UI 验收清单（读图时逐项打勾并写结论）

| 页面 | 检查项 |
|---|---|
| 首页/编队 | 单位卡片完整、无重叠/溢出、数值与 `dump-units.mjs` 输出一致 |
| 编辑器·单位 | 「恐慌类型」下拉存在且能展开；「标签」字段存在 |
| 编辑器·技能 | 硬币列表、效果行、条件下拉**全部可见**（历史 bug：未知参数类型渲染成空 → 参数不可见） |
| 编辑器·状态 | 「扩展属性(引擎已接线)」13 个字段都在 |
| 状态编辑器 | 四轴（强度/层数/衰减/结算）显示正确 |
| 战斗 | 拼点面板、伤害数字、状态图标、日志区、移动端布局不塌 |
| 控制台 | **零 console 错误**（截图里没有红色报错；有报错必须报出来） |

## B4. 用看图能力做"取数降级"（补充指令 A5 第 4 步）

当 `api.php` 取不到时，请人类对该 Wiki 页面**截图**，然后：
- 你读图，**逐字转录**表格/描述文字到 `wiki-cache/<页名>.md`
- 标注"来源=截图转录（pageid X，日期）"，以便日后用 API 复核
- **仍然不许**用图片模糊为由去猜数值

## B5. 硬规则

- 没拿到截图（或没跑静态渲染）就说"UI 已验收" → 视为未验收。
- 读图后必须给出**具体结论**（哪个元素在哪、是否与基线一致、差异是什么），不能是"界面正常"这种无信息量的话。
- 若你**无法接收图片**：明确说"我读不了图"，然后改走文本通道（`render-preview.mjs` 的 HTML 源码 + `verify-editor-ui.mjs` 的断言）——**不要假装看过图**。

---

# 补充指令 C —— 持续交接 + 强制自我提醒协议

> 目的：**防止重复历史错误**。你不是"知道"就行 —— 你必须**每轮把它念出来**、动手前重读红榜、犯错后记账。

## C0. 你要做的第一件事

读 `E:\limbussimPro\ERROR_LEDGER.md`（错误红榜，15 条，每条带"怎么发现/怎么避免/怎么验证"）。
以后**每次要动代码之前**，先重读它。

## C1. 每轮回复的**第一段**必须逐字输出下面三行（不许省略、不许改写、不许合并）

```
[红榜复读] 我只通过 loadData() 拿单位库，绝不写 createDefaultDB().concat(...)
[红榜复读] 我改的每条机制都有 pageid + 逐字原文；没有原文就不动代码、只登记
[红榜复读] 我不拿引擎现有行为当基准自证，期望值只能来自 Wiki 原文
```

若有任何一条**当前不成立**（比如你正准备写 `createDefaultDB()`），立刻停手，先说明再改。

## C2. 三个强制检查点（到点必须做，不做就停）

**① 动手改代码之前**
- 重读 `ERROR_LEDGER.md` 全文
- 列出本次要动的机制 → 逐条给出「取数凭证」（`pageid` / `取数URL` / `逐字原文` / `落盘位置`）
- 逐条对照 R01–R15，说明本次**不会踩**哪几条、依据是什么

**② 写任何 `check()` 断言之前**
先回答一句话：「这条断言的期望值来自 **Wiki 原文**，还是来自**当前引擎实现**？」
答"来自实现"的 → 必须改写（改成原文数值）或删除。这正是 R12。

**③ 交付之前**
- 跑三件套（`node --check` → 相关 `verify-*.mjs` → `battle-run.mjs` 多预设多场，必须 `未结束:0 异常:0`）
- 跑 `node .dsh-battle-test/_audit-db-divergence.mjs`（确认没人再手拼库）
- 跑 `grep -rn "createDefaultDB()" .dsh-battle-test/*.mjs`（只应命中注释）
- **逐条输出红榜自检格式**（`ERROR_LEDGER.md` 末尾那份，R01–R15 逐行 是/否 + 证据）

## C3. 犯错就记账（红榜是活的，必须长起来）

一旦发现自己犯了红榜里的错误，**或犯了新错误**：
1. 在回复里显式写：`[我犯错了] <错误> → <怎么发现> → <怎么修> → <下次怎么防>`
2. **追加到 `ERROR_LEDGER.md`**（日期 + 证据 + 避免 + 验证方式），编号顺延
3. **不许静默修掉**——静默修掉等于没学到

## C4. 防漂移（长会话必做）

- **每完成 1 个任务**：在回复里**完整重印**红榜的 R01–R06 六条标题（短版即可），确认自己没忘
- **每 3 轮**：重读 `ERROR_LEDGER.md` 全文，并报告「自上次以来是否新增条目 / 是否有条目被我违反」
- **上下文变长时**：以 `ERROR_LEDGER.md` + `AGENT_HANDOFF.md` 为准，**不要**依赖对早期对话的记忆（记忆会被压缩，文件不会）

## C5. 触发词拦截（看到自己想说这些，立刻去查）

- 想说「通常 / 一般来说 / 应该是 / 我记得 / 按经验」→ **停**，去取原文（`GLM_BRIEF.md` 补充指令 A2 触发对照表）
- 想说「Wiki 上没有」→ **停**，先贴出空结果返回体 + 对照组证明方法没错（R10/R11）
- 想说「为了完整性我补一条」→ **停**，补内容必须有原文（R04/R15）
- 想说「UI 已验收」→ **停**，先拿到截图（补充指令 B5）

## C6. 然后继续干活

任务清单在 `GLM_BRIEF.md` 的「你的任务清单」：
- **P0（先清）**：修 3 个 verifier 的 `loadData()` 违规（`verify-editor-ui.mjs:45`、`verify-heart-heaven.mjs:122`、`verify-honglu.mjs:35`）
- **P1（主活）**：良秀/奥提斯/默尔索/鸿璐 的技能逐条 + 被动**双向复核**
- **P2/P3**：三处未决 + 两处隐患
- **不做**：罪孽共鸣、「仅对特定单位生效」的状态

每完成一项就更新 `AGENT_HANDOFF.md` §3 状态段，让下一个接手的人接得上。**不要停下来问"要不要继续"——按 P0→P1→P2→P3 顺序推进，遇到需要 Wiki 依据但取不到的，登记后跳到下一项。**

---

# 补充指令 D —— 监工通告轮询（强制，与补充指令 C 同级）

> 除了 `ERROR_LEDGER.md`（红榜），还有一个**监工单方面下发的通告板**：`SUPERVISOR_NOTICES.md`。
> 红榜记录的是**你犯过的错**；通告板记录的是**监工实测发现的、你还没闭环的缺陷**。
> **你对通告板只读——绝不可回写、改写或删除该文件。**

## D1. 轮询节奏（不做就停）

| 时机 | 动作 |
|---|---|
| **每轮回复开头** | 重读 `SUPERVISOR_NOTICES.md`，输出一行：`[监工通告] OPEN: N01,N02,… 共 N 条` |
| **动手改代码前** | 对照 OPEN 清单，确认本次改动是否在闭环其中某条 |
| **交付前** | 逐条给「已闭环+证据」或「未闭环+原因」；**任何 OPEN 未闭环 → 不得声明完成**（见红榜 R18） |
| **每 3 轮** | 重读全文并报告「是否有条目被我违反」 |

## D2. 闭环 / 申辩的写法

- 闭环：`[闭环 N0x] 证据：<命令 + 输出尾部> / <文件:行>` —— **只有监工核验后才会在通告板 §2 标 CLOSED**
- 申辩：`[申辩 N0x] 理由 + Wiki 原文/pageid` —— 监工复核；**未被接受前该条仍是 OPEN**
- **不要**为了让清单变短就说"已修"却不给可跑的命令与输出。监工会照着证据复核。

## D3. 与三件套的关系

`SUPERVISOR_NOTICES.md` 的 OPEN 条目是**交付门禁**：只要 §1 里还有 OPEN，
你的交付就不算完成——即便 13 个 verifier 全绿、战斗矩阵全净也不行（R18）。
