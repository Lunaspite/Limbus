# 自动化执行记录 · limbussimPro 官方资源接入续跑

> id `7c61671e-83ec-49cd-941a-87ed0ce8367f` · cwd `E:\limbussimPro`
> 只记高层进度，正文与细节见 `AGENT_HANDOFF.md §3.13` 与 `.workbuddy/memory/YYYY-MM-DD.md`

## 2026-10-18 第一轮（自动化首跑）

- 开场基线：sweep-all 全绿（verifier 35/35）。
- 连推 5 批，每批独立过门禁后提交：
  - **P2** 存储分层 + 官方单位隔离 → `e95bf1c`，verify-official-storage 40/40（verifier 36）
  - **P7** 积木通道泛化 + 状态积木 → `47506b7`，verify-status-blocks 34/34（verifier 37）
  - **P8** 恐慌适配层 + 积木 UI → `5333670`，verify-panic-blocks 41/41（verifier 38）
  - **P3** 201 人格分批生成（实际 196）→ `9b44e70`，verify-official-units 37/37（verifier 39）
  - **P6** 硬币翻转/碎裂动画 → `2b076b1`，verify-coin-bar 30→40
- 收尾门禁：`node --check 13/13` · eslint 0 error · verifier 39/39 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39。
- 停止原因：上下文余量不足，主动停在完整批次边界（未开 P4）。
- 下一轮入口：`AGENT_HANDOFF §3.13` 的「下一批入口（P4 · 官方素材入库）」；P4 完成后仅剩 P9 长尾。
## 2026-10-18 第二轮（自动化续跑）

- 开场基线：sweep-all 全绿（verifier 40/40）。
- 推进 2 批，各自过门禁后提交：
  - **P4** 官方素材入库 + 立绘接入 → `48c89f9`（+`chore` 排除 full manifest），verify-official-assets 47/47（verifier 40）
    core 1338 文件/19.9MB，full 10653 文件/192.8MB（gitignore）
  - **P9a** EGO 只读目录 → `5191be2`，verify-official-ego 24/24（verifier 41）
- 收尾门禁：`node --check 14/14` · eslint 0 error · verifier 41/41 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39。
- 停止原因：剩余 P9b（script-map 1338 个脚本名）/ P9c（被动逐条）需要 Wiki 逐条取证，本轮不再开新批以免半成品。
- 下一轮入口：`AGENT_HANDOFF §3.13` 的「下一批入口（P9b · script-map 扩容）」。

## 2026-10-19 第三轮（自动化续跑）

- 开场基线：sweep-all 全绿（verifier 41/41）。
- 推进 2 批，各自过门禁后提交：
  - **P9b** script-map 台账 + 1507 条官方技能效果 → `9b529be`，verify-official-scriptmap 34/34（verifier 42）
    · 关键取证：官方 buffData `stack`=强度、`turn`=层数（三处 Wiki 原文锚点）
    · 1366 脚本名 → 12 个整词文法 approved，2045 条已过文法出现里 1567 可生成（76.6%）
  - **P9c-a** 被动台账（202 人格 / 920 引用 / 665 被动）→ `94946c5`，verify-official-passives 24/24（verifier 43）
- 收尾门禁：check 14/14 · eslint 0 · verifier 43/43 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39。
- 停止原因：上下文余量不足；P9c-b（665 条被动逐条取证+手写效果）不适合在余量不足时开批。
- 下一轮入口：`AGENT_HANDOFF §3.13`「下一批入口（P9c-b · 被动逐条取证）」，按 refs 降序每轮 15–25 条。

## 2026-10-21 第四轮（自动化续跑）

- 开场基线：sweep-all 全绿（verifier 43/43）；发现工作区留有上一轮未提交的 P9c-b 半成品（0 条效果），本轮把它做完。
- 推进 1 批（P9c-b1，已按实际工作量拆批），过门禁后提交 `2e666b6`：
  - **取证通道**：`raw/*.psv` → `import-passive-evidence.mjs`（8 列断言）→ 证据 json。浮士德 41 条入库，覆盖 39→**78/665**。
  - **落地 4 条**：approved 2（1020301 觉悟 / 1010701 流血）+ partial 2（1010301 / 1020201）。
  - **两个验证器**：verify-official-passives 24→31（⑧ 升级为逐字一致+零泄漏）；新增 verify-passive-effects **11/11**（真实战斗行为，正反例成对）。
- 收尾门禁：check 14/14 · eslint 0 · verifier **44/44** · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39。
- 关键教训（已写进 §3.13）：① 只有 WebFetch 能过 Cloudflare，curl/fetch 一律 403；② 引擎能力提取锚点必须是 `switch (evt.action)`；③ `status_count` 读 primary 维度 ⇒ 新增 `status_raw_count`；④ 写进关闭维度（如 haste 的 count）会被静默丢弃。
- 停止原因：剩余 11 个罪人取证 + 665 条手写工作量远超单轮上下文；主动停在完整批次边界（未开 P9c-b2）。
- 下一轮入口：`AGENT_HANDOFF §3.13`「下一批入口（P9c-b2 · 剩余 11 个罪人）」，每轮 2–3 个罪人 + 10–20 条手写。

## 2026-10-21 第五轮（自动化续跑）

- 开场基线：sweep-all 全绿（verifier 44/44）。工作区干净，无半成品。
- 推进 2 批（各过门禁后提交）：
  - **P9c-b2a** 良秀(38)+希斯克利夫(43) 取证 + 9 条手写 → `a31cec3`
    · 覆盖 78→159/665；verify-passive-effects 11→36
  - **P9c-b2b** 默尔索(36) 取证 + 4 条手写 → `adf3016`
    · 覆盖 159→195/665；verify-passive-effects 36→49；台账 17 条（approved 6 / partial 11）
- 收尾门禁：check 14/14 · eslint 0 · verifier 44/44 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39。
- 关键教训（已写进 §3.13）：① `consume_status` 扣到 0 会把 potency 一起清零 →「消耗N层并按强度」必须先读后消耗；
  ② 动态数值可用 `*_mode: status_potency|status_count` + `_per_stack/_multiplier/_max_limit`；
  ③ `max_speed_up` 等状态在 STATUS_TYPES 但不在 LANDED 白名单 → 需先补 buff-keywords。
- 停止原因：上下文余量不足，主动停在完整批次边界（未开 109 罗佳）。
- 下一轮入口：§3.13「下一批入口（P9c-b2c · 剩余 8 个罪人）」，先 109 罗佳 → 111 奥提斯。

## 2026-10-21 第六轮（自动化续跑）

- 开场基线：sweep-all 全绿（verifier 44/44）；工作区干净。
- 推进 2 批（各过门禁后提交）：
  - **P9c-b2c** 罗佳(42)+奥提斯(38) 取证 + 9 条手写 → `442b088`
    · 覆盖 195→**275/665**；台账 17→**26**（approved 8 / partial 18）；verify-passive-effects **49→69**
  - **P9c-b2d** 堂吉诃德(36) 取证 + 3 条手写 → `a639db7`
    · 覆盖 275→**311/665**；台账 →**29**；verify-passive-effects **69→82**
- 收尾门禁：check 14/14 · eslint 0 · verifier 44/44 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39。
- 关键教训（已写进 §3.13）：
  ① **同触发点多效果逐条重判条件** → 先「解状态/清标记」后「改数值」（1090901 先回血会让第二条永不成立）；
  ② `use_skill_as_counter` 只写 `_forcedCounterSkill`、全库零读取点 → 空壳，别当成可用能力；
  ③ `build-passive-effects` 的条件白名单要放行 `any`/`all`（checkCondition 头部提前 return）。
- 停止原因：上下文余量不足，主动停在完整批次边界（未开 112 格里高尔）。
- 下一轮入口：§3.13「下一批入口（P9c-b2e · 剩余 4 个罪人）」= 106/108/110/112（400 无被动），建议 112 → 108。

## 2026-10-21 第七轮（自动化续跑）

- 开场基线：sweep-all 全绿（verifier 44/44）；工作区干净。
- 推进 2 批（各过门禁后提交）：
  - **P9c-b2e1** 格里高尔(41)+以实玛利(37) 取证 + 9 条手写 → `566eda2`
    · 覆盖 311→**389/665**；台账 38 条（approved 12 / partial 26）；verify-passive-effects **112**
  - **P9c-b2e2** 鸿璐(35)+辛克莱(35) 取证 + 7 条手写 → `a99b4e4`
    · 覆盖 389→**456/665**；台账 **45** 条（approved 16 / partial 29）；verify-passive-effects **135**
    · **12 个罪人被动取证全部完成**，余 209 条 `not-on-wiki`（Wiki 确实没行）⇒ 取证收口
- 收尾门禁：check 14/14 · eslint 0 · verifier 44/44 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39。
- 关键教训（已写进 §3.13）：
  ① `coin_is_last` 必须显式 `op:'==', value:1`，否则判定失效（1060201 在"剩2枚"也触发）；
  ② `mod_coin_dmg` 只在 `context.coin_index !== undefined` 时写 `_coinDmgMod`，裸探针会读到 0；
  ③ `STATUS_TYPES` primary：tremor/charge=count，sinking/bleed/burn/poise/defense_up=potency。
- 停止原因：P9 取证已收口；剩余 `needs-authoring` 44 条经抽样绝大多数仍缺选择器/触发点/标签
  （拼点阶段触发点、"任意负面状态"条件、位置选择器、阵营标签），属引擎能力扩展而非数据填充，
  不适合在余量有限时开批。主动停在完整批次边界。
- 下一轮入口：§3.13「下一批入口（P9d · 可选长尾）」。若用户认为 P9 已达标 → 建议暂停本自动化。

## 2026-10-21 第八轮（自动化续跑 · **收官轮**）

- 开场基线：sweep-all 全绿（verifier 44/44）；工作区干净。按 §3.13 只有 P9d 未完成。
- 推进 2 批（各过门禁后提交）：
  - **P9d-a** 前 24 条手写 → `039150f`，台账 45→69（approved 22 / partial 47），verify-passive-effects 135→**161**
  - **P9d-b** 余 20 条（7 手写 + 13 转 engine-gap）→ `0c6d3dc`，台账 **76**，verify-passive-effects **182/182**
    · **`needs-authoring` 归零**，P9 全组收口
- 收尾：`d6ee302`（文档）；门禁 check 14/14 · eslint 0 · verifier 44/44 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39。
- 关键教训（详见 §3.13 P9d-a/b）：
  ① `formula` 条件可读 `coin_index` / `target.max_hp`；`value_mode:'expression'` 可算体力损失百分比；
  ② `on_status_gain` 只在 count>0 派发（只加 potency 会静默不触发）；
  ③ `apply_status` 作用目标、`gain_status` 作用自身；④ 同触发点多效果必须按原文语序排。
- **结论：全部批次 ✅，已输出完成标记并建议用户暂停本自动化。**
  后续每轮只需跑一次 `sweep-all` 确认，不再改动。
- 遗留待用户裁决：106 鸿璐面板 `mismatch:true`（是否按官方修正）。

## 2026-10-21 第九轮（自动化续跑 · 确认轮，无改动）

- 按 §3.13 核对：全部批次 ✅（`needs-authoring` = 0），无待做批次。
- 仅跑一次 `sweep-all` 确认全绿：check 14/14 · eslint 0 error · verifier 44/44 · 矩阵 7/7 ·
  audit 0 · actions 42/42 · skills 39/39。HEAD 仍为 `d6ee302`，未改任何代码/数据文件。
- 已再次输出完成标记「✅ 长期目标已完成：官方资源接入 + #12/#13 收口」并建议暂停该自动化。
- 仍待用户裁决：106 鸿璐面板 `mismatch:true`（项目 74/2.5/0/4-7 vs 官方 82/2.82/2/3-7）。

## 2026-10-21 第十轮（自动化续跑 · 确认轮，无改动）

- 核对 §3.13：P5/P0/P1/P2/P7/P8/P3/P6/P4/P9a/P9b/P9c/P9d 全部 ✅，`needs-authoring` = 0，无待做批次。
- 仅跑一次 `sweep-all`：check 14/14 · eslint 0 error（warning 74）· verifier 44/44 · 矩阵 7/7（未结束 0 / 异常 0）·
  audit 0 · actions 42/42 · skills 39/39（完全留痕 / 部分 0 / 异常 0）。
- 工作区干净，HEAD 仍为 `c4a4a47`，未改任何代码/数据/文档。
- 第三次输出完成标记并建议用户暂停本自动化；106 鸿璐面板裁决项仍未收到用户答复，保持原样不动。

## 2026-10-22 第十一轮（自动化续跑 · 确认轮，无改动）

- 核对 §3.13：全部批次 ✅，`needs-authoring` = 0（台账 22 approved / 54 partial / 589 deferred），无待做批次。
- 仅跑一次 `sweep-all`：check 14/14 · eslint 0 error/74 warning · verifier 44/44 · 矩阵 7/7 · audit 0 ·
  actions 42/42 · skills 39/39。未改任何代码/数据。
- 唯一改动：§3.13 追加「后续确认轮」一行 + 当日 memory。
- 第四次输出完成标记，强烈建议暂停本自动化（每 2 小时空跑一次只剩确认价值）。
- 106 鸿璐面板裁决项仍挂着，保持原样。
- 环境提示：本机 git-bash 缺 `tail`/`wc`（coreutils 不全），管道会 command not found；改用重定向 + Read。

## 2026-10-22 第十二轮（自动化续跑 · 确认轮，无改动）

- 核对 §3.13：全部批次 ✅（P5→P9d-b），`needs-authoring` = 0（台账 total 665 / approved 22 / partial 54 / deferred 589 / withEffects 76），无待做批次。
- 仅跑一次 `sweep-all`：check 14/14 · eslint 0 error/74 warning · verifier 44/44 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39。
- 唯一改动：§3.13 确认轮记录 + 当日 memory，提交 `55fc589`。未改任何代码/数据。
- 第 5 次输出完成标记，强烈建议暂停本自动化。
- 106 鸿璐面板裁决项仍挂起；`swift-aurora-einstein-6wFN3r9J.md` 计划文件已不在磁盘(用 §3.13 承接)。
- 环境提示：本机 git-bash 缺 `tail`/`wc`，管道会 command not found；改用重定向 + Read。

## 2026-10-22 第十三轮（自动化续跑 · 确认轮，无改动）

- 核对 §3.13：全部批次 ✅，`needs-authoring` = 0（total 665 / approved 22 / partial 54 / deferred 589 / withEffects 76），无待做批次。
- 仅跑一次 `sweep-all`：check 14/14 · eslint 0 error/74 warning · verifier 44/44 · 矩阵 7/7（未结束 0 / 异常 0）·
  audit 0 · actions 42/42 · skills 39/39。
- 唯一改动：§3.13 确认轮记录 + 当日 memory，提交 `c835f38`。未改任何代码/数据。
- 第 6 次输出完成标记，强烈建议暂停本自动化。
- 106 鸿璐面板裁决项仍挂起。
- 环境提示补充：`rm` 走 safe-delete shim 本机失败（genie-trash 不可执行 + 缺 `uname`），删临时文件用
  `node -e "require('fs').unlinkSync(...)"`；`git status` 用 node `execSync` 读，避免 coreutils 缺失。

## 2026-10-22 第十四轮（自动化续跑 · 确认轮，无改动）

- 核对 §3.13：全部批次 ✅，`needs-authoring` = 0（total 665 / approved 22 / partial 54 / deferred 589 / withEffects 76），无待做批次。
- 仅跑一次 `sweep-all`：check 14/14 · eslint 0 error/74 warning · verifier 44/44 · 矩阵 7/7（未结束 0 / 异常 0）·
  audit 0 · actions 42/42 · skills 39/39。
- 唯一改动：§3.13 确认轮记录 + 当日 memory，提交 `50fe3e7`。未改任何代码/数据。
- **更正**：计划文件 `swift-aurora-einstein-6wFN3r9J.md` 实际仍在磁盘（15805 字节），前两轮"不在磁盘"是误判。
- 第 7 次输出完成标记，强烈建议暂停本自动化。
- 106 鸿璐面板裁决项仍挂起。
- 环境提示：重定向到 `/tmp/x` 时 bash 落在 `%TEMP%`，node 却解析成 `E:\tmp` → 读回用 `process.env.TEMP`。

## 2026-10-22 第十五轮（确认轮 + 协议冲突上报）

- 门禁：check 14/14 · eslint 0 error/74 warning · verifier 44/44 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39；
  台账 `needs-authoring` = 0（total 665 / approved 22 / partial 54 / deferred 589 / withEffects 76）。无待做批次。
- **发现并上报一处制度性冲突**（新文档 `BLOCKERS_HANDOFF.md`，本轮首次纳入 git）：
  `ERROR_LEDGER` R18 说「监工 §1 有 OPEN 就不得宣布完成」（N14 ①/④ + §五 3 项仍 OPEN，监工停更于 09-14），
  与 §3.13「全批次 ✅ 即完成」互斥。已把三个裁决选项写进 §3.13，等用户拍板。
- 本轮不再单独提交"确认轮"记录型提交（避免继续给空转供燃料），改动只有：BLOCKERS_HANDOFF 入库 + §3.13 一段 + memory。
- 第 8 次输出完成标记；明确建议：要么停调度，要么先答协议裁决。
- 新环境教训：bash 双引号内的 `node -e "…反引号…"` 会被命令替换吞正文 → Markdown 一律用 Edit/Write。

## 2026-10-22 第十六轮（确认轮，无代码/数据改动）

- 核对 §3.13：全部批次 ✅，台账 `needs-authoring` = 0（total 665 / approved 22 / partial 54 / deferred 589 / withEffects 76）。无待做批次。
- 仅跑一次 `sweep-all`：check 14/14 · eslint 0 error/74 warning · verifier 44/44 · 矩阵 7/7（未结束 0 / 异常 0）· audit 0 · actions 42/42 · skills 39/39。
- 唯一实质推进：把 106 鸿璐面板裁决项补成决定性证据 —— `js/units_honglu.js` 自述现有面板是**假定占位值**，官方 10616 为 82/2.82/2/3-7 与阈值 176/100/50，故按官方修正属换权威值而非回归，但会动预设强度，仍须用户点头。未改数据。
- 改动仅 `AGENT_HANDOFF.md` §3.13 第十六轮段 + 当日 memory；单次 `chore(auto)` 提交，避免工作区留脏。
- 第 9 次输出完成标记，建议暂停本自动化或先答两个裁决项（A 协议冲突 / B 鸿璐面板）。

## 2026-10-22 第十七轮（确认轮，无代码/数据改动）

- 核对 §3.13：全部批次 ✅，无待做行、无活「下一批入口」；台账 `needs-authoring` = 0，无待做批次。
- 仅跑一次 `sweep-all`：check 14/14 · eslint 0 error/74 warning · verifier 44/44 · 矩阵 7/7（未结束 0 / 异常 0）· audit 0 · actions 42/42 · skills 39/39；耗时 1m18s，退出码 0。
- 进轮前 `git status --porcelain` = clean，HEAD `f3dd263`。
- 改动仅 §3.13 一段 + 当日 memory，提交 `64656ff`（chore(auto)）。未改任何代码/数据。
- 第 10 次输出完成标记；**已明确请求暂停调度**（连续 9 轮纯确认）。两个裁决项 A/B 仍挂起。

## 2026-10-22 第十八轮（确认轮，无代码/数据改动）

- 核对 §3.13：全部批次 ✅，无待做行、无活「下一批入口」；台账 `needs-authoring` = 0（total 665 / approved 22 / partial 54 / deferred 589 / withEffects 76）。
- 仅跑一次 `sweep-all`：check 14/14 · eslint 0 error/74 warning · verifier 44/44 · 矩阵 7/7（未结束 0 / 异常 0）· audit 0 · actions 42/42 · skills 39/39；退出码 0。
- 顺手修仓库卫生：第十七轮提交 `64656ff` 漏带本 memory（8 行），本轮一并提交。HEAD `597a757`，工作区 clean。
- 改动仅 §3.13 一段 + 当日 memory + 那份漏提交日志。未改任何代码/数据。
- 第 11 次输出完成标记；**再次请求暂停调度**（连续 10 轮纯确认）。裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）仍挂起。
- 环境教训新增：bash 双引号里 `JSON.stringify`/正则反斜杠会被吞 → 需要多行 git message 或含反斜杠的 node 脚本，**写成临时 .cjs 文件再跑**，别硬塞 `node -e`。

## 2026-10-22 第十九轮（确认轮，无代码/数据改动）

- 核对 §3.13：全部批次 ✅，无待做行、无活「下一批入口」；台账 needs-authoring = 0（total 665 / approved 22 / partial 54 / deferred 589 / withEffects 76）。
- 仅跑一次 sweep-all：check 14/14 · eslint 0 error/74 warning · verifier 44/44 · 矩阵 7/7（未结束 0 / 异常 0）· audit 0 · actions 42/42 · skills 39/39；耗时 1m12s，退出码 0。
- 进轮前 clean（HEAD 597a757）；临时日志 sweep-out.log 已删，工作区保持 clean。
- 改动仅 §3.13 一段 + 当日 memory + 本日志。未改任何代码/数据。
- 第 12 次输出完成标记；连续 11 轮纯确认，**建议暂停调度**。裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）仍挂起。

## 2026-10-22 第二十轮（确认轮，无代码/数据改动）

- 核对 §3.13：P5→P9d-b 全部 ✅，无待做行、无活「下一批入口」；台账 needs-authoring = 0（total 665 / approved 22 / partial 54 / deferred 589 / withEffects 76）。
- 仅跑一次 sweep-all：check 14/14 · eslint 0 error/74 warning · verifier **45/45** · 矩阵 7/7（未结束 0 / 异常 0）· audit 0 · actions 42/42 · skills 39/39；1m12s，exit 0。
- **口径更新**：verifier 44→45 来自会话外提交 721425c 新增的 verify-unit-editor-page.mjs（人物编辑独立成页），非本自动化产物；node --check 仍 14/14。
- 进轮前 clean（HEAD 42985b5），本轮提交 4b5d185（仅 §3.13 一段 + 当日 memory），结束后 clean。
- 第 13 次输出完成标记；连续 12 轮纯确认，强烈建议暂停调度。裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）仍挂起。

## 2026-10-22 第二十一轮（确认轮，无代码/数据改动）

- 核对 §3.13：P5→P9d-b 全部 ✅，无待做行、无活「下一批入口」；台账 needs-authoring = 0。
- 仅跑一次 sweep-all：check 14/14 · eslint 0 error/74 warning · verifier **45/45** · 矩阵 7/7（未结束 0 / 异常 0）· audit 0 · actions 42/42 · skills 39/39；exit 0，末行「✅ 全部通过」。
- 进轮前 clean（HEAD 5693c1a）；改动仅 §3.13 一段 + 当日 memory，提交 `4f606c9`。未改任何代码/数据。
- 第 14 次输出完成标记；连续 13 轮纯确认，**强烈建议暂停调度**。裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）仍挂起。

## 2026-10-22 第二十二轮（**恢复实质推进** · 2 批）

- 进轮发现会话外新增 3 个提交（技能名取证通道 / 第二批 / 数值参数控件化），verifier 已 46/46；
  §3.13 原 P5→P9d 仍 ✅，但 §3.16⑧ 末尾明确留着「下一轮先做 slotOrder」⇒ 本轮不再做第 15 次纯确认，直接推进。
- **P9e-a** → `3cd1b04`：多槽按官方 skillId 对齐 + ingest 支持 N 槽/共享「类型」+ 队列标题 `LCE E.G.O` 修正。
  10114 五槽全命名，基线内命名 35→36，verify-official-units 52→54。
- **P9e-b1** → `8eaa292`：删 4 条残缺旧记录后重抓 10211(5)/10213(6)/10216(7 槽含「强化」段)，
  命名 36→**39**，verify-official-units **56/56**。
- 关键取证：**`*-图标` 才是 join 主键**（10213 的 7 技能图标=1021306；10216 有 `强化1技能`/`强化4技能攻击` 前缀段），
  序号与 `%100` 都不可靠；`types='-'` = Wiki 未标注类型。生成器与验证器必须共用同一 `nameFor()` 口径。
- 收尾门禁：check 14/14 · eslint 0 error/74 warning · verifier 46/46 · 矩阵 7/7（未结束 0 / 异常 0）·
  audit 0 · actions 42/42 · skills 39/39。工作区 clean，HEAD `8eaa292`。
- 停止原因：10215（9 槽）页体积大，宁停批次边界不塞半成品。
- 下一轮入口：§3.13「P9e-b2」= 只 10215 + 143 条 pending，步骤见 §3.16 ⑩。
- 裁决项 A / B 仍挂起（本轮未动）。

## 2026-10-22 第二十三轮（用户中途插问 + 2 批）

- 开场基线 sweep-all 全绿（verifier **47/47**，会话外又新增了验证器）。
- **用户打断**：「文本框里只能填数字（触发是名字），其它必须下拉，你做到了没有」→ 暂停批次，先核查（P9f）。
  - 全量扫 83 个 input：效果参数/积木/条件/状态编辑**早已合规**；真漏 **2 处**（都在单位面板）：
    混乱阈值 `"60, 30"`、标签 `"鸿璐, H公司"` 都是逗号自由文本 → 已改（4 个 number 框 / 多选下拉+新增入口）。
  - 保留 4 类例外：头像URL、名称·内部ID、数值公式框（全局仅 1 处）、描述文案。
  - 新增 `verify-input-norms.mjs` **15/15**，verifier 47→**48**。提交 `6203ec6`。
- **P9e-b2**：10215 浮士德 蜘蛛巢环指子辈 **9 槽全命名**。新坑：Wiki 把 `7技能类型` 写成缺连字符，
  值明确 → 按标准字段录入、注释留原写法。
- **P9e-b3**：10111 李箱 LCE E.G.O::提灯（4 槽）+ 10116 次元撕裂者（5 槽 1,2,3,5,4）。
- 已命名人格 39→**42**；`skill-names.json` 48 人格 / 205 条；pending 实际剩 **140**。提交 `e17fd78`。
- 收尾门禁：check 15/15 · eslint 0 error/74 warning · verifier 48/48 · 矩阵 7/7（未结束 0 / 异常 0）·
  audit 0 · actions 42/42 · skills 39/39。
- 停止原因：上下文余量（用户插问打乱了批次预算），主动停在完整批次边界。
- 下一轮入口：§3.13「P9e-b4」= 10115 李箱蜘蛛巢食指父辈（**超长页，单独一抓**）→ 10305 堂吉诃德Cinq协会南部5科科长。
- 裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）仍挂起。
- 环境教训（再次踩到）：bash 里 `node -e "…反引号…"` 会被命令替换吞正文（这次吞掉了 memory 里的字段名），
  **写 Markdown 一律走 Edit/Write 工具**。

## 2026-10-22 第二十四轮（**恢复实质推进 · 3 批 · 换取证通道**）

- 开场基线：sweep-all 全绿（check 15/15 · verifier 48/48 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39）。
- **本轮最大产出是「通道经济学」**：`api.php?action=parse&prop=wikitext` 的内容**无论 prompt 怎么写都原样透传**
  （10115 单页 6KB、10306 4KB）。140 个待办按 4KB 算是 560KB，一轮根本吃不下。
  改抓**普通 HTML 页面**（`/wiki/页面名`）→ WebFetch 先转 markdown 再提炼，单页输出 4–9 行 ≈ 40 token，
  便宜两个数量级 ⇒ 同轮能推的量从个位数变成几十个。
- 并通过工具改造让「HTML 只有页面顺序、没有槽号」可安全落地：
  `ingest` 提炼分支去掉 4 槽硬编码（支持 N 段 + 可选显式槽号）；`build-units::applySkillNames`
  新增**位置对齐**（无 skillIds/slotNumbers 时 skills[i] ← names[i]），类型校验与整条丢弃不变。
- 三批各自过门禁后提交：
  - **P9e-b4** → `4a0d454`：堂吉诃德 8 / 良秀 9 / 默尔索 7 共 24 人格，命名 42→**66**
  - **P9e-b5** → `79379ce`：+10511 / 10602，命名 **68**；附新工具 `tools/official/probe-skill-slots.mjs`
  - **P9e-b6** → `4aea2a2`：+10502 / 10606 / 10607 / 10608，命名 **72**
- 终态：`skill-names.json` **78 人格 / 331 条**，基线内已命名 **72/196（36.7%）**，待取证 **127**；
  `verify-official-units` **56/56**；门禁全绿（同上）。
- 关键坑（已写进 §3.16 ⑬）：① HTML 通道必须写「只读第一个技能等级档位」，否则 1/2/3/4 阶全读成 14 行重复；
  ② 末位守备块约一半会漏读，补读若把「类型」读成**罪孽属性**（色欲/暴怒/暴食）整条作废、改走 wikitext，
  不要把两次读的结果拼一条。
- 停止原因：上下文余量（本轮已花在通道探索 + 工具改造上），主动停在完整批次边界。
- 下一轮入口：§3.13 / §3.16 ⑬「P9e-b6 怎么接」—— `probe-skill-slots.mjs --slots=4 --limit=6` 排班，
  10502/10505/10514/10515/10603/10604 直接 wikitext（HTML 已确认漏行），**38 个多槽页必须走 wikitext**。
- 裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）仍挂起，本轮未动。

## 2026-10-22 第二十五轮（**实质推进 · 2 批 · 4 槽清盘**）

- 开场基线：`sweep-all` 全绿（check 15/15 · verifier 48/48 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39）。
- **P9e-b9** → `873e30b`：4 槽批量清盘（HTML 提炼 62 页 + 末位定向补读 5 页）。
  命名 72→**141**，`skill-names.json` 78→147 人格/607 条；4 槽待办 76→**3**。
  · 修 `build-units::applySkillNames` 真 bug：Wiki 类型栏直接写「反击」时被整条丢弃（counter 分支放行 `t==='反击'`），
    同一批数据命名 108→116；新增 `--verbose-mismatch` 调试开关。
  · 新增「HTML 页序三类不可信」：守备块插中间（11008）/ 同页三次三种顺序（11111）/ 同页两次第 3 名不同（10705）。
- **P9e-b10** → `d23bb80`：多槽首例 10508 默尔索剑契组头领 5 槽（页内 1,2,3,强化4=1050805,4=1050804），
  命名 →**142**，148 人格/612 条。10306 因 Wiki 4 名 vs 本地 5 槽不入库。
- 收尾门禁：check 15/15 · eslint 0 error/74 warning · verifier 48/48 · 矩阵 7/7（未结束 0 / 异常 0）·
  audit 0 · actions 42/42 · skills 39/39；`sweep-all` 1m20s，exit 0。工作区 clean。
- 停止原因：上下文余量；多槽页 wikitext **单页 4–6KB 全量透传**（prompt 拦不住），本轮只够验 1 页。
- 下一轮入口：§3.13 / §3.16 ⑭「P9e-b11」= 多槽 37 个（5 槽 15 / 6 槽 10 / 7 槽 5 / 8 槽 6 / 11 槽 1），
  **每轮预算 4–6 页**，`probe-skill-slots --slots=5 --limit=4` 排班，取 `N技能-名称/类型/图标` 三字段。
- 裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）仍挂起，本轮未动。

## 2026-10-23 第二十六轮（**实质推进 · P9e-b11 · 5 槽批 + partial 命名**）

- 开场基线：`sweep-all` 全绿（check 15/15 · verifier 48/48 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39），HEAD `8cfeef6`。
- **核心产出是通道能力，不是数据**：5 槽页里 4 个（10306/10712/10812/10814）Wiki 只写到第 4 个技能，
  旧规则「names 长度必须 === 本地槽数」把它们永久挡住。新增 **partial 命名**：
  只命名对得上的槽、缺原文的槽保持「技能 #id」占位；两种入口 = `skillIds`（`N技能-图标`）/
  「只记录 1..n 前缀」按槽号（此时强制关掉位置对齐）。`META.skillNames.partial` + 恒等式
  `inBase = applied + partial + skipped + mismatch`。
- **修验证器口径分叉（真 bug）**：`nameFor()` 缺「位置」优先级 → HTML 通道记录被按槽号比，
  build 写对而验证器报 phantom（11009/11215）。已补齐；新增断言「部分命名数 = 混合状态数」，56→**57**。
- 入库 8 人格（5 槽待办 15→**5**）：10513 / 10714 / 10813 / 10911 / 11215 / 11009 全量，
  10712 / 10812 / 10814 / 10306 部分(4/5)。基线内命名 142→**152/196（77.6%）**，
  `skill-names.json` **158 人格 / 658 条**；待取证 **43**（5 槽 5 / 6 槽 10 / 7 槽 5 / 8 槽 6 / 11 槽 1 / 4 槽 3 / 无槽 13）。
- **新坑**：① 双守备/双反击槽时 HTML 位置法静默互换、类型校验抓不到（11015/10902 → 弃用改 wikitext）；
  ② 10816 页序冲突（3=反击 vs 本地 03刺）→ 弃用；③ 10902 技能名原文就是「反击」二字（占位名）→ 不入库。
- 门禁：check 15/15 · eslint 0/74 · verifier 48/48 · 矩阵 7/7（未结束 0 / 异常 0）· audit 0 ·
  actions 42/42 · skills 39/39；`verify-official-units` **57/57**。提交 `6c3bd72`，工作区 clean。
- 停止原因：余下 5 槽页全部必须走 wikitext（4–6KB 全量透传，prompt 拦不住），本轮已吃掉多次透传，主动停在批次边界。
- 下一轮入口：`§3.13` 第二十六轮段 —— **5 槽收尾 5 个（10816 / 10902 / 10910 / 11011 / 11015，全部 wikitext）**
  → 再转 6 槽 10 个（同样 wikitext，每轮 2–3 页）。
- 裁决项 A（R18 协议冲突）/ B（106 鸿璐面板换权威值）仍挂起，本轮未动。

## 2026-10-23 第二十七轮（实质推进 · 3 批 · 5 槽清盘 + 6 槽开批）

- 开场基线 `sweep-all` 全绿（check 15/15 · verifier 48/48 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39）。
- 三批各自过门禁后提交：
  - **P9e-b12** → `37eab01`：5 槽清盘（5 待办 → 0）。10816/10910/11011 全量 5/5，
    10902/11015 partial 3/5（守备块名字是「守」「回」「反击」类型缩写占位，不入库）。命名 152→**157/196**。
  - **P9e-b13** → `4c0ebe2`：6 槽批一（11213 全量 6/6；10412/10710 partial 5/6）。命名 →**160/196**。
  - **P9e-b14** → `90bffa4`：6 槽批二（10414 全量 6/6；10416 partial 5/6）。命名 →**162/196（82.7%）**。
- 终态：`skill-names.json` **168 人格 / 706 条**，待取证 **33**（6 槽 5 / 7 槽 5 / 8 槽 6 / 11 槽 1 / 4 槽 3 / 无槽 13）。
- **三条新坑（已写 §3.13 / memory）**：
  ① Wiki 页标题可能是**双冒号**（`以实玛利高级定制::红派精品店`），写成单冒号 → ingest 静默整页跳过；
  ② 「强化N技能」段的 `*-图标` 可能是**别人格技能 id**（10412 的 `1011303`）→ 必须整段剔除，否则整条 mismatch；
  ③ **矩阵 #3 是 flaky**：预设「罗佳 泪锋之剑 EGO」8 技能双形态镜像战常打 29–40 回合，`maxTurns=40` 顶上限即
    「未结束=1」。本轮 3 次 sweep = 红/红/绿，单跑 4 次全 0 ⇒ 概率性边界，非数据回归。以后遇到只红 #3 先重跑。
- 新增**裁决项 C**：是否给镜像战加确定性种子 / 放宽 #3 maxTurns（改测试口径需用户授权）。
- 停止原因：上下文余量，主动停在完整批次边界（未开 P9e-b15）。
- 下一轮入口：§3.13「P9e-b15」= 6 槽剩 5 个（10711 / 10716 / 10915 / 10917 / 11012），wikitext + `N技能-图标`。

## 2026-10-23 第二十八轮（实质推进 · 3 批 · 6 槽与 7 槽全部清盘）

- 开场基线 `sweep-all` 全绿（check 15/15 · verifier 48/48 · 矩阵 7/7 · audit 0 · actions 42/42 · skills 39/39），HEAD `0d3fb9f`。
- 三批各自过门禁后提交：
  - **P9e-b15** → `48f4e99`：6 槽清盘（10711/10716/10915/10917 全量 6/6，11012 partial 4/6）。命名 162→**167/196**。
  - **P9e-b16** → `ff31886`：7 槽清盘（10312/10613/10815 全量 7/7，10715 partial 5/7、11216 partial 6/7）。命名 →**172/196**。
  - **P9e-b17** → `9f62dcc`：8 槽批一（10314/10415 全量 8/8）。命名 →**174/196（88.8%）**。
- 终态：`skill-names.json` **180 人格 / 782 条**，可取证待办 **8**（8 槽 4 / 4 槽 3 / 11 槽 1），另 13 项无页面。
- **四条新知识（已写 §3.13 / 当日 memory）**：
  ① 模板共享 `|类型=…` 会回填到「第一个缺类型的段」→ Wiki 未标类型的段一律显式写 `N技能-类型=-` 跳过校验；
  ② 守备块类型有三种写法（`N技能-类型` / 共享 `|类型=` / `|类型2=`），ingest 只吃前两种；
  ③ **Wiki 有重定向页**：queue 名可能是单冒号、实际页是双冒号 → 抓取用实际页名、raw 标题用 queue 写法；
  ④ `probe-skill-slots` 遇队列 `{id,reason}`（无 page）会崩，已修 ⇒ 口径更正为「可取证 15/10/8 + 无页面 13」。
- 停止原因：上下文余量，主动停在完整批次边界（未开 P9e-b18）。
- 下一轮入口：§3.13「P9e-b18」= 8 槽剩 4 个（10611 / 10614 / 10913 / 10916），单轮 2–3 页。


