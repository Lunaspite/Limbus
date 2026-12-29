# 回合 · 规则工作台

毕业设计独立通用实现：直接打开 `engine/index.html` 即可运行。无需服务器、框架、第三方资源或安装依赖。旧版实验台仍保留原有规则与数据，方便回归对照。基础规则不加载旧版脚本；完整规则配置档通过同一 API 调用共享旧战斗实现。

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
- 当前平局包含双方均失去行动能力与达到回合上限。死亡单位不再行动，不支持复活。基础配置档只实现上述简明规则。完整拼点、硬币、特殊状态和资源请使用下节的完整规则配置档；两种配置档不强制互相降级转换。

## 操作

在战斗实验切换三个原创规则包。规则编辑可以新建、删改所有运行配置字段，添加嵌套条件与状态钩子；校验并应用会重置战斗并保存一份本地配置（浏览器允许时）。导入 JSON 先生成草稿，校验成功后应用；导出 JSON 可跨设备复用。若修改 ID，需要同步修改引用，校验器拒绝悬空引用。打开叙事实例可直接进入遭遇并触发结局。

## 完整规则配置档（legacy-round）

打开 `engine/compat.html`（主模拟器“高级规则包工作台（待完善）”的默认入口），或从基础工作台点击“高级规则工作台（待完善）”。两页共享主模拟器的主题样式。默认加载模拟器内置模板，按现有敌人标记优先选择敌方；无专用敌人时使用另一内置单位作对手。原始原创示例仍可在规则库恢复。内置模板从原运行脚本读取，不写入主模拟器存档。

1. 默认内置库可直接使用；也可以在旧版数据中心导出规则库 JSON，再在完整工作台“规则库”导入。
2. 从保留的全部单位模板中配置甲乙双方编队。在独立单位和状态编辑器中修改技能、硬币、被动、状态等；通过导入/导出 JSON 保留原字段。编队修改后点击“校验并应用”。
3. 双方可指定技能和目标，或沿用原自动选择；也可主动不行动。支持单回合、连续模拟、随机种子及结果导出。
4. 完整规则包保存编队和回合上限；旧格式规则库导出仅保留原数据中心支持的字段。二者都不会覆盖旧存档。

API 示意（需要按 compat.html 的顺序加载共享脚本）：

```js
const pack = RuleEngine.validate(oldExport);
const battle = RuleEngine.create(pack, 42);
const result = await battle.round({
  'ally-0': { skill: 0, target: 'enemy-0' },
  'enemy-0': { skill: -1 }
});
console.log(result.units, result.log, result.runtime);
```

`round` 一次声明整个回合；`step` 声明一个单位，最后一个单位声明后结算；`auto` 结算自动回合。技能索引从 0 开始，-1 为主动等待，null 为旧自动选择策略；step(null) 依基础 API 约定表示等待。快照含完整运行态图（循环引用用 $ref 表示）、事件与硬币流水。完整配置档不等于旧页面的全部 UI 或运行中存档迁移。

旧版公式使用限制表达式语法，仅允许数值、比较、逻辑、许可的变量属性及数学函数；不会接收任意 JavaScript。规则库导入与原可视化编辑器仍保留。详细覆盖、测试与剩余限制见 [毕业设计兼容性报告](../docs/graduation/COMPATIBILITY-2026-12-27.md)。

## 答辩案例

“哨站检修 · 答辩案例”使用固定数值，展示 10 点直接伤害、4 点回合结束伤害、状态存在时 6+8 点伤害与状态到期后 6 点伤害。详见 [答辩技术讲解](../docs/graduation/答辩案例与技术讲解.md)。

## 测试

在仓库根目录运行 `npm ci`、`npm test`。单独运行新内核测试：`node .dsh-battle-test/verify-generic-engine.mjs`。旧版验证仍保留；基础内核独立门禁不要求加载旧版数据。完整规则专项测试为 `verify-legacy-profile*.mjs`，由全量门禁自动发现。

### 2026-12-28 验收修复

完整配置档对单位、技能核心数值及已知状态引用做额外校验；初始状态须引用已登记状态。若共享结算程序抛出异常、报告回合错误或产生非有限生命/理智值，回合恢复到声明前的完整 checkpoint（包括随机数、日志、资源与状态引用），并报告失败，可重新结算。基础模式也对单次 step / auto 建立事务边界。该检查不改变已有规则包格式，不宣称覆盖所有扩展字段的业务语义。
