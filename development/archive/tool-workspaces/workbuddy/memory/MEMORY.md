# limbussimPro · 长期项目约定

## 毕设上下文（2026-09-20 新增）
- 用户是**广东工程职业技术学院 2027 届学生**；`limbussimPro` 同时就是他的**毕业综合训练项目**（毕业设计）。
- 学校材料在 `其它/`（通知 + 管理规定 + 6 个附件模板）；任务书模板=附件2，写作格式=附件5（正文 2500–3000 字）。
- 时间节点：任务书 9/20 · 初稿 11/10 · 修订稿 12/20 · 答辩 12/25 · 终稿+查重 2027/1/4。
  查重 <30% 合格；**初稿写作期≥14 天、报告撰写过程≥3 周**由系统自动计时。
- **定性口径（写给学校的版本）**：不说"复刻某游戏"，说"复杂规则系统的数据化建模与前端实现"，
  游戏只当案例与压力测试集。类型=项目设计（个人）。
- 交付文档生成器：`.workbuddy/gen-taskbook.py` / `gen-taskbook-v2.py`（python-docx，venv 在
  `C:\Users\86135\.workbuddy\binaries\python\envs\default`）。

## 铁律
- **以灰机 Wiki 原文为准，禁止用模型记忆代偿。找不到就登记"未取到"，不要猜。**
- 一切测试必须 `window.loadData()` 后读 `window.unitDatabase`
  （`createDefaultDB()` 只含 0–4 号；鸿璐/橘雪莉与所有 Wiki 校正只被 `loadData()` 合并）。
- 每项改动跑「验证三件套」：`node --check` → 相关 `verify-*.mjs` → `battle-run.mjs` 多预设多场 0 未结束/异常。
- 逐条比对要**双向**：既找缺失，也找多余（引擎有、Wiki 没有的臆造效果比缺失更有害）。

## Wiki 取数（2026-09-13 实测更正）
- **`WebFetch` 可直连 `https://limbuscompany.huijiwiki.com/api.php` 取数**（页面路由才 403）。
- 用 `format=xml`（不是 json）；不要 `prop=text`。
- `Data:Personalitypassives.json` 无 schema → 必须**不带 `table=`**、只用 `_id@Data:…;id::<ID>`。
- 该表**只支持精确 `::` 匹配**：`@` 正则不可用、`>`/`<` 比较运算符会返回垃圾数据。
- 大页面 `action=raw` 会被**头尾截断**，不能当"某 id 不存在"的证据。
- 取到的原文落盘到 `wiki-cache/`；取不到的登记到 `wiki-queue.json`。
- 本环境**没有** `browser_page`/`browser_inspect`；`workbuddy_sites_deploy` 只能部署本工作区项目。

## 引擎约定
- temporary 类状态数值存 **potency**（写 `potency_base`），不是 count。
- 效果参数名必须是 `{ potency_base, potency_mode:'fixed', count_base, count_mode:'fixed' }`；
  写 `{potency:2}` 会被静默解析为 0。
- 单条效果里"消耗+后续施加"的顺序有语义（条件各自在执行时重判）：
  "消耗N层并施加"→ **先施加后消耗**；"消耗所有→按消耗量施加"→ **先消耗后施加**。
- `context.consumedAmount` 每枚硬币归零；技能属性类条件必须同时看 `context.skill` 与 `unit._currentSkill`。
- 跨单位支援被动不必加全局钩子：把**载体状态**挂到目标单位上，由该单位自己的事件结算。
- **士气低落默认「无」（2026-09-28 用户决策）**：`unit.hasLowMorale === true` 才会在 SP≤-20 进入；
  阈值 -20/-45 依 Wiki《理智值》(pageid 472)，**不是 -25**。"敌人被赋予 1 层"是 Wiki 原文，保留。
  panic(-45) 档保持默认（Wiki「默认恐慌」有依据）。编辑器有「恐慌类型」下拉 + 「拥有士气低落效果」复选框。
- **内部结算状态**用 `internal: true` 标记（`knight_oath` / `tear_release`），在状态栏与效果编辑器下拉隐藏；
  但 `normalizeStatusDef` 只返回白名单字段 → 新字段必须显式加进它的 return。
- **战斗日志/UI 取名一律走 `window.statusName(id)` / `window.sinName(id)`**，禁止 `|| id` 回退（会泄漏英文 id）。
  `prettifyLog` 末尾有兜底（清 `{N}`、英文标签映射、裸露 id 哨兵告警）。
- **单位级接线必须同时挂 `applyExtraUnitWikiFixes()`**：`loadData()` 命中 localStorage 存档就跳过 `createDefaultDB()`；
  幂等判定要用"接线特征存在性"，不能用打过标记（旧存档可能已有旧版注入 → 会翻倍）。内置状态在 `loadData` 按 id 补种。
- 同一文件多处 Edit **必须串行**（并行会静默覆盖）。

## 已知缺口（未实现，勿猜数值）
- 鸿璐 1061601/1061602/1061621：Wiki 数据页未同步（`wiki-cache/NOT-FOUND-10616xx.md`，wiki-queue 3 项）。
- ~~默尔索 1051202「攻击容量+2」~~ **已闭环（2026-10-06 复核）**：battle_system:1529 有消费点
  （初始容量=attackWeight，最终=+mod_attack_weight），数据侧 on_use+ammo_is_last 已接线，剩逐条复核收尾。
- 「一定是汉娜干的」（mod 橘雪莉）：has_tag 判定器已修好，但被动三段缺引擎机制
  （嘲讽值消费点/目标改写/攻击后跨单位追击），已登记待实现，勿硬挂。
- 通告板 N14②「猛虎弹烧伤×2 未实现」是过期信息：已实现（_fierceBurnBoost），verify-ammo-capacity J 组覆盖。

## 长期自治目标（2026-09-15 用户下达，多轮自动续跑无需提示）
修复完善全部状态/增益减益逻辑，四阶段推进，全程保持 20 verifier + 3 sweep 全绿、无原文登记不猜、改引擎必跑矩阵：
- P0 browser-skill 取震颤/烧伤/麻痹 Wiki 原文+Data_Buff 字段 → 裁定：震颤衰减口径 / 受击自动引爆去留 / paralyze 衰减
- P1 按裁定修震颤链路（衰减/引爆/5变体收敛）+ verify-tremor.mjs
- P2 temporary 类补持续回合维度 + 回填 105 残缺定义四轴 + verify-status-model.mjs
- P3 样式全部外提 CSS（HTML 22.9KB 内联 + 82 属性 + JS 185 动态样式）+ JS 模块化评估
上下文将尽即自行开新轮继续，任务清单在 TaskList #15-#18。
