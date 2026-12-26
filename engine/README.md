# 回合 · 规则工作台

毕业设计独立通用实现：直接打开 `engine/index.html` 即可运行。无需服务器、框架、第三方资源或安装依赖。旧版实验台仍保留原有规则与数据，方便回归对照；此目录不读取它们。

## 分层

| 层 | 文件 | 职责 |
|---|---|---|
| 数据 | `packs.js`、用户 JSON | 规则包、单位、技能、状态、剧情配置 |
| 规则 | `core.js` | 模型检查、条件、目标选择、动作与事件调度 |
| 应用 | `ui.js` | 战斗控制、规则编辑、叙事分支、文件导入导出 |
| 视图 | `index.html`、`style.css` | 自适应交互与展示 |

核心 API：`RuleEngine.validate(pack)`、`RuleEngine.create(pack, seed)`，实例提供 `snapshot()`、`step(skillId, targetId)`、`auto()`。传入 null 技能表示等待。返回独立快照，不泄漏实例内部可变状态。随机附加值为 0 到 roll 的整数（含端点）；相同规则和种子、相同行动序列得到相同结果。

## 规则包 v1

- `version: 1`、name、maxRounds、units、skills、statuses；两个阵营，依据速度降序行动，相同速度以 ID 排序。
- 单位：id/name/team/hp/speed/resource/maxResource/regen/skills（技能 ID 数组）。
- 技能：id/name/cost/effects。
- 状态：id/name/maxPotency/maxCount/decay（none/roundEnd）/hooks。hook 可为 roundStart、beforeAction、afterAction 或 roundEnd。roundEnd 衰减每回合减少一层，归零移除。强度、层数独立保存，可作为条件输入。
- 效果：action、target、when（可选）。动作 damage/heal/guard/resource 使用 amount 与可选 roll；status 使用 status、potency、count；removeStatus 使用 status。伤害先抵消护盾再扣生命；护盾在下一回合开始清零。资源每回合开始恢复到上限。
- 单体目标 enemy/ally 可显式选择；没选择或多种目标混合时，按配置范围寻找首个存活单位。self/allEnemies/allAllies 不要求目标。状态钩子只支持自身与全体阵营范围。
- 条件 compare：subject (self/target)、metric、op、value；potency/count 额外提供 status ID。all/any 使用 items 数组嵌套。
- 可选 story：title/intro/win/lose/playerTeam。叙事战斗自动执行非玩家阵营行动，结局由同一战斗实例返回的 winner 决定。
- 当前平局包含双方均失去行动能力与达到回合上限。死亡单位不再行动，不支持复活。当前版本未实现旧版专属拼点、硬币、特定资源等规则；这是独立通用实现，而不是将旧内核完全迁移或宣称兼容全部历史存档。

## 操作

在战斗实验切换两个原创规则包。规则编辑可以新建、删改所有运行配置字段，添加嵌套条件与状态钩子；校验并应用会重置战斗并保存一份本地配置（浏览器允许时）。导入 JSON 先生成草稿，校验成功后应用；导出 JSON 可跨设备复用。若修改 ID，需要同步修改引用，校验器拒绝悬空引用。打开叙事实例可直接进入遭遇并触发结局。

## 测试

在仓库根目录运行 `npm ci`、`npm test`。单独运行新内核测试：`node .dsh-battle-test/verify-generic-engine.mjs`。旧版 49 个验证仍保留；新内核独立门禁不要求加载旧版数据。
