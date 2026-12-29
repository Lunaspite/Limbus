# limbussimPro 交接包（2026-09-15 13:11 定稿，2026-09-15 续跑更新）

> 交接人：小GLM5.3　|　工作目录：`E:\limbussimPro`　|　本轮基线：**全绿**
> 本文是**唯一入口**：接手方只需读这一份 + `.workbuddy/memory/2026-09-15.md` 即可续跑。

---

## §0 一页速览

| 项 | 状态 |
|---|---|
| 代码可运行性 | ✅ 全绿：`node --check 11/11` · `verifier 31/31` · `battle-run 0..6 7/7（未结束0 异常0）` · `sweep-audit 0` · `sweep-actions 42/42` · `sweep-skills 39/39`（2026-09-28 复核；权威入口 `node .dsh-battle-test/sweep-all.mjs`） |
| 长期目标 | 修复完善**全部状态与增益减益逻辑**，四阶段 P0–P3 |
| 已完成 | **P0 / P1 / P2 全完成**；**P3-a~d 全完成**；**恐慌 bug 三修**；**BGM 修复**；**罗佳 1091304 三段**（含段3 tear_release 承接）；**士气低落可选化（默认无，2026-09-28）**；**罗佳深泪/泪锋旧存档迁移**；**战斗日志英文清零**；**弹药分级+弹种fallback+罗佳-30迁移缺口修复（2026-09-29，详见 .workbuddy/memory/2026-09-29.md）** |
| 进行中 | 无（可随时接手） |
| 待办 | **5 项**（§2 对账后：默尔索攻击容量 · UI积木/硬币可视化 · 编辑器收尾 · 未决隐患 · 恐慌类型全量收录缺57） |
| 待核登记 | **需用户裁决 5 项**（N14④猛虎标弹双轴 + §五 3 项；N14①已闭环·浮士德疑点已结案·汉娜=标签判定但缺3个引擎机制登记）+ `PANIC_WIKI_DIFF.md` 的 36 处恐慌文字差异 |
| **架构决议（2026-09-29）** | **不全面重写引擎**——骨架（数据驱动词表+事件派发+状态四轴）正确，复杂度沉淀在迁移幂等层；已修罗佳-30迁移探针粒度。**支援被动临时搁置**（游戏语义=不上场在后台才生效，引擎无编队功能→support标记的被动由triggerEvents跳过，等编队功能启用） |
| 最高优先级 | **积木式编辑三项** + 默尔索攻击容量架构（罗佳 1091304 段3 已完成，2026-09-28 对账划掉） |

**验证命令（唯一入口）**：
```bash
node .dsh-battle-test/sweep-all.mjs
```

**样式外提专项验证（P3 专用，已入闸的只跑第一行即可）**：
```bash
node .dsh-battle-test\verify-styles.mjs                    # 92 项结构门禁（已在 sweep-all 内）
node .dsh-battle-test\audit-visual-equivalence.mjs         # 7 页计算样式级"视觉零变化"证明
node .dsh-battle-test\audit-visual-equivalence.mjs --group=p3c           # 只查 JS 侧（预览页）
node .dsh-battle-test\audit-visual-equivalence.mjs --reconstruct-p3a     # 单独证明 <style> 外提本身
```

---

## §1 纪律铁律（不可违反）

1. **改项目文件只用 `edit` / `write` 工具**。禁止 PowerShell `Get-Content | Set-Content` 往返（会毁 UTF-8 中文，**本仓无 git，不可逆**）。
2. **测试脚本一律 `window.loadData()` 后读 `window.unitDatabase`**，永不 `createDefaultDB().concat(...)`（会绕过 Wiki 校正）。
3. **期望值只能来自 Wiki / 原文**，**不得从实现或代码注释抄**。本轮已两次踩雷：
   - `triggerTremorBurst` 注释把「减少1层」误写成「减为1层」→ 代码写成 `count = 1`
   - `verify-meursault` 断言照抄了该注释 → 断言本身是错的
4. **无原文者登记不猜**：写入 `wiki-queue.json` / `wiki-cache/` 的"待核"节，不改行为。
5. **改引擎必跑矩阵**；改数据必跑 `sweep-audit` / `sweep-actions` / `sweep-skills`。
6. **UI/视觉改动需用户截图验收**（B 协议）。

---

## §2 未完成清单（9 项，按建议顺序）

> ★ **2026-09-28 对账**：本清单中「罗佳 1091304 段3」（优先级7）**已实现**（三段全在 `applyExtraUnitWikiFixes`，
> verify-rodya 202/202 有断言）、恐慌 bug（优先级2）已闭环、P3（优先级1）已完成 —— 真实待办为下方 🟡/🟢 各项。
> 另：通告板所列浮士德 3 条疑点（技能3速度差 / 援护防御时机 / 超速护卫）**已于轮 69/70 全部结案**
> （2 撤回 + 1 修复，verify-faust 63/63），详见 `wiki-cache/48431-faust.md` 收口结论 —— 勿再当未结案取证。

### ✅ 优先级 1：P3 样式外提（长期目标第 4 阶段，任务 #18）—— **四个子阶段全部完成**
- **精确口径（已实测复核）**：`<style>` 内联块 **5 个 / 19,386 字节** · 手写 HTML `style=` 属性 **82 处** ·
  JS 侧 `style=` 属性 **185 处**（其中真静态 172、动态 13）· JS 动态 `.style.` 赋值 **19 处**
  （⚠ 用户口径的"185 处 JS 动态样式"= **JS 模板串/拼接串里的 style= 属性**，不是 `.style.` 赋值）
- **P3-a 完成**：5 个 `<style>` 块 → `css/battle.css` / `status-editor.css` / `data-manager.css` / `preview.css` / `preview-panic.css`
- **P3-b 完成**：82 处手写 `style=` 属性 → `css/page-utils.css`（54 条 `.iu-x.iu-x` 规则）
- **P3-c 完成**：172 处静态 JS 样式 → `css/js-utils.css`（108 条 `.iu2-x.iu2-x` 规则）；
  13 处真动态（`width:${hpPct}%` / `left:${pos}%` / `margin-left:'+(depth*14)+'px'` 等）按设计保留为行内
- **P3-d 完成**：`JS_MODULARITY_ASSESSMENT.md`（只出评估结论，未实施任何 JS 结构改动）
- **残留内联样式：17 处**（A 类手写 0 + B 类 JS 动态 13 + C 类生成物 4），全部是有意保留的动态值
- **视觉零变化已用计算样式证明**：7 个页面逐元素比对，**0 差异**（含 1077 元素的预览页）
- **约束**：改完仍需人工截图验收（B 协议）· 预览页只覆盖约 10 条 render 分支，
  另外 100 多条未被自动审计覆盖，**编辑器页面请务必人工过一遍**

### ✅ 优先级 2：恐慌 bug（任务 #14）—— **已定位 + 三处修复 + 回归门禁**
- **用户报告**：「新恐慌类型 bug」+「操作反人类」→ 三个独立缺陷，全部用 `probe-panic-custom.mjs` 复现（修复前 **4/10**）
  1. **跨页未注册**：`initCustomPanicUI`（`editor_system.js`）把 `loadPanicData()` 放在了页面守卫**之后**。
     该守卫是 N06-2 为"恐慌 UI 只在状态页"加的，却连带把**数据注册**也挡掉了 →
     `editor.html` 上 `PANIC_TYPES` 不含自定义类型 → **「状态页新建的恐慌类型，到单位编辑器下拉框里选不到」**
  2. **删除留幽灵**：`deleteCustomPanic` 只 splice 数组，不删 `PANIC_TYPES`/`PANIC_FX` 里的键 →
     **「删掉的恐慌类型仍然留在下拉框里」**（这就是"操作反人类"的直接来源）
  3. **改 ID 留幽灵**：`registerCustomPanicTypes` 只做叠加注册 → 改内部 ID 后新旧两个键都在
- **修复**：拆开"数据注册"与"UI 挂载"；`registerCustomPanicTypes` 改为**先撤销上一轮注册再全量重建**
  （`_registeredCustomPanicKeys`），并加内置类型保护（`_builtinPanicKeys`）；`startEditPanic` 加 null 守卫
- **顺带按 Wiki 原文修正两处引擎数据**（改引擎，矩阵已跑）：
  `PANIC_TYPES.selfharm.low` 原被误抄成「自尽」的文本；`PANIC_TYPES.transfury.low` 原为 `null`；
  两者 `PANIC_FX` 的 `low` 原都是空实现 → 依 Wiki id=1001/1002 补齐（迅捷2+易损2 / 强壮2+易损2）
- **取证**：`Data:PanicInfo.json`(pageid 59245) 与 `Data:MentalCondition.json`(59241) 已落 `wiki-cache/`
- **登记**：`PANIC_WIKI_DIFF.md`（由 `audit-panic-wiki-coverage.mjs --md` 生成，**勿手改**）——
  Wiki **93 行 / 88 个名字** vs 引擎 35 条；**5 个名字有多变体**（Wiki 按身份区分，引擎按名字建模表达不出，
  需改成"按 id 建模 + 单位引用 id"的架构改动，**未实施**）；另有 **36 处文字/内容不一致**待逐条裁决
- **门禁**：`verify-panic-custom.mjs` 22/22

### ✅ 优先级 3：BGM 播放异常 —— **已定位 + 修复 + 回归门禁**
- **先纠正一处交接错误**：本文档此前写的「`playMusic` 在测试 harness 里被 stub」是**记错的** ——
  全仓根本没有 `playMusic`。真正需要 stub 的是 `new Audio()`。
- **静态链路体检** `inspect-bgm.mjs`：脚本顺序 / 10 个音乐元素 / `window.onload` 竞争 /
  「导出 vs HTML 调用」对账 → **全部正常**（导出 9 个，HTML 调用零缺失）
- **行为探针**（fake Audio + DOM stub）：22 项里 21 项通过，唯一 FAIL 是探针自身问题
  （`循环:开` 初值来自 HTML 而非 JS）→ **播放器逻辑本身是好的**
- **真因**：`audio.play().catch(() => {})` 把错误**完全吞掉**。模拟解码不支持 / 自动播放被拦时，
  界面**照样**显示「♪ 正在播放」+ ⏸ + FAB 脉冲，却一点声音都没有 —— 用户无从判断，
  这正是"不能正常播放"却查不出原因的根因
- **修复** `js/music_player.js`：`playSafe()` 乐观呈现 + 失败回调；`humanize()` 把
  `NotAllowedError`/`NotSupportedError`/`AbortError` 翻译成人话显示在面板；
  补 `error` 事件处理（解码失败**不一定** reject `play()`，而是触发 `error`）；
  `setPlayingUI()` 统一"文案 / 按钮字形 / FAB 脉冲"三处状态，杜绝再出现互相矛盾
- **门禁**：`verify-music.mjs` 26/26
- ⚠ 仍需你在浏览器里实测一次真实音频（探针用的是 fake Audio，只覆盖逻辑不覆盖解码）

### 🟡 优先级 4：UI — 积木式编辑三项
- **(a) 去掉 emoji**：全仓 UI 文案（编辑页/导航/日志）
- **(b) 积木编辑改为可开关模式**：开=积木式、关=普通模式。
  现状：积木编辑器是**独立页面** `skill_editor.html`（49KB 模块 `js/skill-blocks.js`，API 完整：
  `effectSentence` / `describeSkill` / `describeStatus` / `setMeta` / `addEffect` 等），入口按钮 `openBlockEditor` 已恢复
- **(c) 积木扩展到自定义状态 + 自定义恐慌效果**：要求"连起来的句子与 Wiki 描述一致"（模块已有句子 API，主要是接入）

### 🟡 优先级 5：任务 #12 UI — 编辑器积木式效果/条件构建器（Scratch 风格）
- 与上面 4(b) 高度重叠，**建议合并处理**

### 🟡 优先级 6：任务 #13 UI — 拼点硬币正反面/碎裂可视化
- 相关：`js/coin-bar.js`（新增的硬币条渲染）、`assets/coins/`（5 张真实素材）

### 🟢 优先级 7：任务 #3 — 罗佳 1091304「摧毁、撕裂、刺穿」段3
- 段1/段2 已完成（任务 #1/#2 completed）；本段是**被动的"回合末指智"承接状态**

### 🟢 优先级 8：任务 #4 — 默尔索 1051201/1051202 收窄与补齐
- 已知缺口：`1051202`「攻击容量+2」—— **引擎无"攻击容量/多目标"概念**（`attackWeight` 零消费点），需先定架构

### 🟢 优先级 9：任务 #6 — 编辑器与回归收尾
- 编辑器覆盖率审计（`audit-editor-coverage.mjs` 已在仓）

---

## §3 待核登记（7 项，无原文不动手）

| # | 事项 | 卡在哪 | 下一步 |
|---|---|---|---|
| 1 | 震颤 5 变体（回响/崩坏/裂痕/灼热/转化）的状态页 desc | 震颤-灼热 已在库表证实（含「烧伤层数-1」）；其余 4 个未取到 | 直接查 `wiki-cache/Data-Buff.tabx.full.json` 全表（1424 行已落盘！） |
| 2 | 9 个引擎状态名对不上库表行 | 硬币威力提升/降低、基础威力降低、速度下限/上限提升、攻击欲望提升/降低、震颤转化、士气提升 | 同上，库表已在本地，按 buffid 或模糊名再匹配 |
| 3 | 抗性弱化 7 条（暴怒/斩击/突刺/打击/忧郁/嫉妒…） | desc 只写「目标的X抗性增加0.{0}」**无时长语义** | 暂保持 `clear_turn_end`（零行为变化），待原文 |
| 4 | 体力上限提升 desc 异常 | 库表写「恢复体力上限的{0}0」，语义不明 | 查同族状态页 |
| 5 | 以泪锋之剑 / 阿卡纳裂泪穿剑 基础值 | pageid 53757 正文被截断（Cloudflare） | 重取该页（curl+UA 或分段） |
| 6 | 虎标弹 `maxCount` = 12 还是 6 | Wiki 状态页写 6、插翅虎被动写"12发"，**原文自相矛盾** | 需用户裁决，现为 12 |
| 7 | 震颤「每次受击自动引爆」 | **P0 已裁定删除并实施**；此处仅留档 | ✅ 已闭环 |
| 8 | 音乐面板"下一首"图标不翻转 | `index.html` 写的是 `<span data-icon="swap" style="transform:scaleX(-1)">`，但 `data-icon` 的实现是 `el.outerHTML = ICONS[...]`，**整个 span 被替换掉 → 该 transform 从未生效**（属既有 no-op，非本轮引入） | 修它会**改变视觉**，需用户裁决后再动 |
| 9 | 恐慌类型建模：Wiki **93 行 / 88 名** vs 引擎按**名字**仅 35 条 | **5 个名字有多行变体**（Wiki 按身份区分，例如「抑郁」两套效果），引擎的名字键表达不出 | 需架构改动「按 id 建模 + 单位引用 id」，**未实施**；详见 `PANIC_WIKI_DIFF.md` §一 |
| 10 | 恐慌文字/内容不一致 **36 处** | 引擎措辞与 Wiki 原文有出入；其中 `疯狂`/`自尽`/`徘徊`/`不洁`/`报复`/`复仇`/`分裂` 等的 **panic 档引擎为空** | 逐条裁决；登记表 `PANIC_WIKI_DIFF.md` §二（`audit-panic-wiki-coverage.mjs --md` 可复算） |

---

## §4 已完成（防重复劳动）

### P0 — Wiki 取证与三项裁决 ✅
- **取数突破**：Data:Buff.tabx（pageid 351）全表 **1424 行**已落盘 `wiki-cache/Data-Buff.tabx.full.json`
- **库表无"衰减"字段** → 引擎原先的"每回合-1层"是**实现侧自行引入的**
- 三项裁定：
  ① 震颤**不自然衰减**，层数只由引爆消耗（每次-1，0时强度归零）
  ② **删除**「任意受击自动引爆」（无原文支持）
  ③ paralyze 维持 `clear_turn_end`

### P1 — 震颤链路修复 ✅
- `triggerTremorBurst`：`count = Math.max(0, count-1)`（原 `count = 1` 系误引）
- 震颤 + 4 变体 `decay: none`
- 新增 `.dsh-battle-test/verify-tremor.mjs`（19/19）

### P2 — 四轴显式化 ✅
- **105 个残缺定义全部显式回填四轴**（脚本 `backfill-axes.mjs` + `repair-commas2.mjs`）
- 关键结论：82 个「本回合内」临时状态 = `clear_turn_end` + potency 主轴（与原运行时推导一致，**零行为变化**）
- **充能 → `count_per_turn`**（desc 逐字「回合结束时本效果的层数降低1层」，唯一证据驱动的行为修正）
- 新增 `.dsh-battle-test/verify-status-model.mjs`（20/20）
- 审计脚本 `audit-status-axes.mjs`：**0/120 残缺**

### 状态层数语义修正（依库表原文）✅
| 状态 | 裁定 | 依据 |
|---|---|---|
| 流血/破裂/沉沦/呼吸法 | `decay: none`（原**双重扣层**） | 层数=硬币个数/攻击次数 |
| 麻痹 | `clear_turn_end` | 「本回合内」 |
| 震颤族 | `none` | 层数由引爆消耗 |
| 烧伤 | `count_per_turn` | 「持续{1}回合」 |
| 充能 | `count_per_turn` | 「回合结束时…降低1层」 |

### P3-a — `<style>` 块外提 ✅
- 5 个内联块（19,386B）逐字节等值搬到 `css/battle.css`(15,050B) / `status-editor.css`(1,139B) /
  `data-manager.css`(1,440B) / `preview.css`(860B) / `preview-panic.css`(487B)，HTML 侧换成 `<link>`
- 两个预览页是 `render-preview.mjs` 的**生成物**，故改的是生成器，再重新生成
- 证明：`audit-visual-equivalence.mjs --reconstruct-p3a` → 5 页计算样式 **0 差异**

### P3-b — 82 处手写 `style=` 属性外提 ✅
- 55 个不同声明串 → `css/page-utils.css` 54 条规则（`display:none` 与 `display:none;` 归一为 `.iu-hidden`）
- 规则一律写成 `.iu-x.iu-x`（特异性 (0,2,0)），且**不用 `!important`**：
  - 用 (0,2,0) 是为了压过仓内既有的 (0,1,0)/(0,1,1) 规则（内联原本只输给 `!important`）
  - 不用 `!important` 是为了不挡住 JS 的 `element.style.display = ...` 显隐控制（`clash-panel` /
    `sin-resource-bar` / `st-advanced` / `status-edit-area` 都靠行内切换）
- `page-utils.css` 在每个页面里**排在最后一个 stylesheet**，靠"顺序最后"拿下同特异性的平局
- 证明：`audit-visual-equivalence.mjs` → 5 页计算样式 **0 差异**，class 名单变化 80 处（预期）

### P3-c — JS 侧 172 处静态 `style=` 属性外提 ✅
- 统计口径（`survey-js-style-attrs.mjs`）：**真静态 172 / 动态 13**（拼接式 5 + 插值式 8）
  - `editor_system.js` 158 静态 / 8 动态；`battle_system.js` 6 / 1；`skill-blocks.js` 7 / 4；`core_logic.js` 1 / 0
  - ⚠ **关键坑**：`skill-blocks.js` 用**字符串拼接**写样式
    （`'<select … style="width:' + w + 'px">'`）。朴素正则 `style="([^"]*)"` 会匹配到
    `width:' + w + 'px`，把它误判成静态。判定必须排除 `' " \` + $ \` 这些字符。
    第一版 survey 因此把 177 报成"静态"，实际只有 172。
- 172 处 → `css/js-utils.css`，**108 条**规则（`.iu2-x.iu2-x`，同 P3-b 的特异性策略，无 `!important`）
- 13 处动态按设计保留为行内（血条宽度、左偏移、罪孽色、`style="${style}"` 纯转发等）
- `css/js-utils.css` 挂在 5 个应用页面与 `render-preview.mjs` 的**最后一个 stylesheet** 位置
- 证明：`audit-visual-equivalence.mjs --group=p3c` → 预览页（1077 + 328 元素）计算样式 **0 差异**
- 踩坑：`.pv-subtitle` / `.pv-note` 一开始写进了 `preview.css`，但恐慌预览页只加载 `preview-panic.css`
  → 审计立刻报出 4 处差异并定位。**这个审计是真能抓到东西的，不是走过场。**

### P3-d — JS 模块化 / 组件化评估 ✅
- 产出 `JS_MODULARITY_ASSESSMENT.md`（**只出结论，未动任何 JS 结构**，任务边界要求）
- 实测：**646 KB / 9,655 行 / 11 个文件 / 168 处 `window.X =` / 无模块系统无构建**
- 两个真问题：① `core_logic.js` 反向调用 `battle_system.js` 的 `log()`（隐式加载时序契约）
  ② `allyTeam` / `enemyTeam` 是**无归属者的共享可变全局数组**（battle 与 editor 双方向读写 15 处）
- 明确**不做**：拆 `core_logic.js`（259KB）、改 ESM —— 因为**全部 verifier 依赖
  `vm.runInThisContext(files.join('\n;\n'))` 的经典脚本共享作用域语义**，改 ESM 会让整套测试基建失效
- 另记：`js/battle_system.js.bak-wiki-p0`（72KB）是 P0 阶段的手工备份孤儿文件，建议清理（未动）

### 新增常驻门禁 `verify-styles.mjs`（92 项）✅
① 5 页无 `<style>` 块、无 `style=` 属性 ② 每个 `<link>` 目标存在 ③ 规则必为 `.iu-x.iu-x` 且无 `!important`
④ `iu-*` class 页面用到 ⇔ CSS 有定义（双向闭环）⑤ 取证基线里的 82 处声明无一丢失 ⑥ 括号平衡 / 无 `@import`
（verifier 自动发现，故门禁从 22 → **23**）

### 顺带修掉一处真实损坏 ✅
`index.html:263` 与 `editor.html:17` 的导航 `<a>` 之后挂着一整段**重复残留文本**
（`href="status_editor.html" class="nav-btn" ... </a>`），会在导航栏渲染成一串乱码文字 —— 已清除。

### 恐慌 bug 三修 ✅（2026-09-15，任务 #14）
- **症状**：用户报「新恐慌类型 bug」+「操作反人类」
- **复现**：`probe-panic-custom.mjs` —— 修复前 **4/10**
- **三个缺陷**：
  1. `initCustomPanicUI` 的页面守卫把 `loadPanicData()`（数据注册）一起挡掉 → `editor.html` 上看不到自定义恐慌
  2. `deleteCustomPanic` 不清理 `PANIC_TYPES`/`PANIC_FX` → 删掉的类型仍在单位编辑器下拉框里
  3. `registerCustomPanicTypes` 只叠加不撤销 → 改内部 ID 后出现两个「幽灵」类型
- **修复**：注册与 UI 挂载拆开；`_registeredCustomPanicKeys` 先撤再建；`_builtinPanicKeys` 保护内置类型；
  `startEditPanic` 加 null 守卫
- **Wiki 原文修正**（改引擎 → 已跑矩阵）：`selfharm.low` 文本被误抄成「自尽」的；`transfury.low` 为 `null`；
  两者 `PANIC_FX.low` 均为空实现 → 依 Wiki id=1001/1002 补齐
- **取证与登记**：`wiki-cache/Data-PanicInfo.json`(pageid 59245) · `wiki-cache/Data-MentalCondition.json`(59241) ·
  `PANIC_WIKI_DIFF.md`（生成式，勿手改）· `audit-panic-wiki-coverage.mjs`
- **门禁**：`verify-panic-custom.mjs` **22/22**

### BGM 修复 ✅
- **纠错**：本文档之前的「`playMusic` 被 stub」是**记错的** —— 全仓没有 `playMusic`；要 stub 的是 `new Audio()`
- **静态体检** `inspect-bgm.mjs`：脚本顺序 / 10 个音乐元素 / `window.onload` 竞争 / 导出对账 → 全部正常
- **真因**：`audio.play().catch(() => {})` 吞掉全部错误 —— 解码不支持 / 自动播放被拦时，
  UI 照样显示「正在播放」+ ⏸ + FAB 脉冲却无声，用户无从判断
- **修复** `js/music_player.js`：`playSafe()` / `humanize()` / `error` 事件 / `setPlayingUI()` 三态统一
- **门禁**：`verify-music.mjs` **26/26**
- ⚠ 探针用 fake Audio，只覆盖逻辑不覆盖真实解码 —— **真实音频仍需你实测一次**

### 其他 ✅
- 减算硬币显示修正：新增 `coinSignOf()`，拼点面板/技能下拉现显示 `基础10-硬币4×2 (减算)`
  （原硬编码 `+`，让减算技能看起来像加算）
- 罗佳对局实测：vs 浮士德 **97%**、vs 默尔索 **73%**，与用户记忆一致 → 战斗流程正常
- 泪锋触发器 6 条与 Wiki 逐条一致；SP 确实能到 -30（实战显示 -18 是拼点胜利回理点）
- N14 四项（通用弹药/猛虎标弹×2烧伤/弹药双轴/`sin_resource`+`has_tag` 条件）
- 硬币条实装 `js/coin-bar.js`；JSON 导入导出修 6 处；积木入口恢复；恐慌跨页污染修复

---

## §5 关键技术与坑

| 坑 | 说明 |
|---|---|
| **curl 取 Wiki** | **必须带 Chrome UA**（`-A "Mozilla/5.0 ... Chrome/153..."`），否则 Cloudflare 挑战拦截。带上即可直连 `api.php` |
| **agent-browser** | 本沙箱 **daemon 起不来**（连 example.com 都挂起超时），已放弃；用 curl + WebFetch 替代 |
| **WebFetch** | `api.php` 可直连；但**大内容会被截断**（Data:Buff.tabx 就截断在尾部）；页面路由 403 |
| **vm 测试环境** | `constants.js` 是顶层 `let STATUS_TYPES` —— **裸绑定可访问，`window.STATUS_TYPES` 是 undefined** |
| **沙箱权限** | 窄沙箱下 `sweep-all.mjs` 会 `EPERM` 假全红，先怀疑沙箱 |
| **中文正则/模板串** | 多次踩坑：正则窗口过宽会切断相邻条目；`node -e` 引号地狱。**建议写补丁脚本文件再执行** |
| **改 JS 结构时** | 插入新字段后若原行尾是 `}` 无逗号，必须补前置逗号；判断"上一行是否以 `,` 结尾"时要**先剥掉行尾 `//` 注释** |
| **PowerShell stdout 会假装文件乱码** | `Get-Content` 读 UTF-8 中文再打印到 stdout 会显示成 `纭竵鏉″彲瑙嗗寲` 之类。**这是显示层假象，文件本身没坏**。凡涉及中文的判断一律用 `read` 工具或 Node 读盘复核（本轮差一点去"修"一个不存在的乱码 bug） |
| **happy-dom 可当计算样式裁判** | `npm install happy-dom --prefix .dsh-battle-test/domenv`（已装）。层叠语义探针 6/6 通过：同特异性按顺序 / ID 特异性 / 内联压 class / 作者 `!important` 压内联，全部正确。用于「视觉零变化」的逐元素比对 |
| **DOM 比对要跳过 script/style/link** | 外提后 AFTER 侧会多出 `<style>`（`<link>` 被内联），不跳过的话整棵树索引错位，报出一堆假 diff |
| **正则别漏捕获组** | `/^\.[\w-]+\.\1$/` 无捕获组时 `\1` 被当八进制转义，`test()` 恒 false。双类校验要写 `/^\.([\w-]+)\.\1$/` |
| **`catch(() => {})` 是隐形炸弹** | BGM「不能正常播放」的真因：所有 `audio.play()` 的错误被吞掉，UI 与真实状态脱节。**凡吞异常的地方，UI 都会撒谎** —— 要么显式提示，要么至少 console.error |
| **`typeof location` 守卫会误伤数据层** | `initCustomPanicUI` 的页面守卫本意是"别在别的页挂 UI"，却把 `loadPanicData()`（**数据注册**）一起挡了 → 跨页数据看不见。**守卫只能包 UI，不能包数据加载** |
| **`new Function` 信任边界** | `core_logic.js:2252` 用 `new Function(...keys, 'return ' + formula + ';')` 求值技能公式。公式来自本仓 JSON，风险可控，但这是全仓唯一动态代码求值点，改数据源时要记得它 |
| **"叠加注册"必留幽灵** | 任何"注册到全局表"的逻辑（自定义恐慌→`PANIC_TYPES`），都必须记住自己注册了哪些键、下次先撤再建；否则改名/删除都会留残影 |

---

## §6 数据源与取数方法

```
# 命名空间：Data = 3500
# Buff 全表（1424 行，已落盘 wiki-cache/Data-Buff.tabx.full.json）
curl -s -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36" \
  "https://limbuscompany.huijiwiki.com/api.php?action=query&prop=revisions&rvprop=content&titles=Data%3ABuff.tabx&format=json"

# 单个状态/页面渲染正文
.../api.php?action=parse&pageid=<ID>&prop=text&format=xml&disablelimitreport=1&wrapoutputclass=

# 搜索
.../api.php?action=query&list=search&srsearch=<关键词>&format=json
```

**已知 pageid**：震颤 502 · 泪锋 54176 · 罗佳泪锋之剑 53757 · 状态效果 343 · 常用状态效果 56101 ·
Data:Buff.tabx 351 · Data:PanicInfo.json 59245 · Data:MentalCondition.json 59241 · 奥提斯 44769 · 默尔索 53414 · 鸿璐 76458

**仓内参考**：`wiki-cache/`（17 份原文与结论）· `AGENT_HANDOFF.md` · `SUPERVISOR_NOTICES.md`（N01–N16）· `ERROR_LEDGER.md`（R01–R17）· `.workbuddy/memory/`（逐日日志）

---

## §7 续跑指令

新会话开场直接贴：

> 继续 limbussimPro 长期目标。先读 `E:\limbussimPro\HANDOFF.md` 与 `.workbuddy/memory/2026-09-15.md`，
> 跑 `node .dsh-battle-test/sweep-all.mjs` 确认基线全绿，然后从 §2 优先级 1（P3 样式外提）开始推进；
> 期间若上下文将尽，立即把进度写入 memory 与本文档，自行开启下一轮，无需等我提示。
> 铁律：以 Wiki 原文为准、无原文登记不猜、改引擎必跑矩阵、UI 改动等我截图验收。
