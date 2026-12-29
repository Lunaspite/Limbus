# 战斗页 UI 改造 · 分段清单

对照对象：边狱巴士真实战斗界面（2026-11-08 凌晨实机截图，QHD 全屏）。

## 先说结论

真实战斗和你现在的差三件事，按重要性排：

1. **没有面板这层壳**。敌我在同一块地皮上，信息贴在角色身上，不是一行行列表。
2. **操作前就把结果摊开**。提示线、技能详情、硬币序列、胜率/伤害，全在你按下确认之前。
3. **信息的挂载位置**。行动点数在头顶（六边形），血量理智在脚边，速度是脚下一个小箭头。

---

## A 档 · 只动 CSS，我能确定改对

不许改任何 id、class、DOM 嵌套。全部追加在 `css/battle.css` 末尾。

### A1 摘掉面板壳
- `.team-panel`：`border: none; background: transparent; border-radius: 0; padding: 0;`
- `.team-panel h4`：保留，但要重新做成"标题条"——`font-size: .72rem; letter-spacing: .35em; text-align: center;`
- 目的：把 `1fr 1fr` 那个格子感抹掉，看起来像一块地

### A2 双方往中间靠
- `.teams-row { gap: 0; align-items: end; }`
- `.team-panel.ally { align-items: flex-end; }`
- `.team-panel.enemy { align-items: flex-start; }`
- 效果：我方卡片贴中线右侧、敌方贴中线左侧，中间自然留出对峙空白

### A3 血条直角化
- 真实类名是 `.hp-bar`（轨道）和 `.hp-bar-fill`（填充），不是 `.unit-hp-*`。护盾是 `.shield-bar-fill`
- 改：`.hp-bar { border-radius: 0; height: 3px; }` `.hp-bar-fill { border-radius: 0; }` `.shield-bar-fill { border-radius: 0; }`
- 血条轨道压暗到 `rgba(0,0,0,.55)`，填充色保持罪孽色不动

### A4 拼点变撞击感
- `.clash-vs`：字号加大到 `1.6rem`，加 `text-shadow: 0 0 12px rgba(201,163,92,.7)`
- `.clash-round.winner-atk .cr-val.atk-v` / `.winner-def .cr-val.def-v`：已有 text-shadow，再叠 `filter: brightness(1.35)`
- `.clash-round` 之间加 `border-bottom: 1px solid rgba(201,163,92,.12)`

### A5 日志收进抽屉
- `.log-panel`：`min-height: 88px; max-height: 112px; overflow: hidden;`
- `.log-area`：`overflow-y: auto;`
- 目的：日志不再是画面主角，真实游戏的战斗记录是个可从侧边拉开的浮层，不是居中大块

---

## B 档 · 要动 DOM/JS，写规格，交给 GLM

这一档我做不了"确定正确"，只能给规格。做完必须截图实测。

### B1 指向线（最关键）

当前结构没有这东西。要加：

1. 在 `.battle-layout` 内插入一层 SVG 覆盖层：
```html
<svg id="link-layer" style="position:absolute;inset:0;pointer-events:none;z-index:5;"></svg>
```
需要给 `.battle-layout` 加 `position: relative`。

2. 每个单位卡**已经有稳定 id**：`id="unit-ally-{idx}"` / `id="unit-enemy-{idx}"`（见 `js/editor_system.js:213` 的 `unit-card-mini` 模板）。直接拿这个查，不用另赋 id。

3. 画线函数：
```js
function drawLink(srcEl, dstEl, color) {
  const svg = document.getElementById('link-layer');
  const box = document.querySelector('.battle-layout').getBoundingClientRect();
  const a = srcEl.getBoundingClientRect();
  const b = dstEl.getBoundingClientRect();
  const x1 = a.left - box.left + a.width / 2;
  const y1 = a.top - box.top + a.height / 2;
  const x2 = b.left - box.left + b.width / 2;
  const y2 = b.top - box.top + b.height / 2;
  const mx = (x1 + x2) / 2;
  const my = Math.min(y1, y2) - 60;      // 向上拱 60px
  svg.innerHTML = `
    <path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}"
          fill="none" stroke="${color}" stroke-width="2"
          stroke-linecap="round" opacity="0.85"/>
    <polygon points="${x2},${y2} ${x2 - 6},${y2 - 5} ${x2 + 6},${y2 - 5}"
             fill="${color}"/>`;
}
```
4. 颜色：我方出手 `#c9a35c`（金），敌方出手 `#a33a32`（暗红）。
5. 绑定：选中技能、指定目标时调用；取消/结算时清空 `svg.innerHTML = ''`。
6. `window.addEventListener('resize', ...)` 重算。

**风险点**：卡片高度会随状态图标数量变化，坐标可能偏。必须实测。

### B2 技能详情浮层

- 悬停技能行时，在 `.battle-layout` 右侧浮出 `.skill-detail`（`position: absolute; right: 12px; top: 12px; width: 300px;`）
- 内容四段：
  1. 技能名 + 基础威力/硬币威力/硬币数
  2. 硬币序列：按 `coinCount` 生成 N 个方块，标 Ⅰ Ⅱ Ⅲ，不可摧毁的加图标
  3. `[使用时]` / `[命中时]` 效果分条
  4. 涉及的状态词条，各一行解释
- 状态解释的来源要先确认：`js/status-meta.js` 和 `js/constants.js` 里有没有现成的词条表。有就查表，没有就先留空，**不许自己编解释**

### B3 硬币序列可视化

- 现在 `.clash-coins` 只是 `●●○○` 这种字符
- 改成：`coinCount` 个 `<span class="coin">`，正面实心金色、反面空心、已摧毁加 `opacity:.28` 并加一条斜线
- 纯 CSS 能画，但生成这堆 span 要 JS

### B4 五档判定（不需要算期望，项目里已经有了）

**这一条不用写新逻辑。** 项目里已经有完整实现：

- `js/editor_system.js:89` → `window.estimateClashOdds(mySkill, myUnit, targetSkill, targetUnit)`
- 算法：逐硬币算威力区间（加算硬币 `[0,+p]`、减算硬币 `[-p,+p]`），再加上等级差和 `clash_power_up` / `clash_power_down` 状态修正，拿我方 `[min,max]` 跟敌方 `[min,max]` 比
- 判档：
```js
if (myMin >= foeMax) return { label: '优势', cls: 'odds-dominating' };
if (myMax >  foeMax) return { label: '有利', cls: 'odds-favored' };
if (myMax === foeMax) return { label: '均势', cls: 'odds-neutral' };
if (myMax >  foeMin) return { label: '不利', cls: 'odds-struggling' };
return { label: '绝望', cls: 'odds-hopeless' };
```
- 配色已经在 `css/battle.css:95-99`：`.odds-dominating #ff8c42` / `.odds-favored #ffd75e` / `.odds-neutral #c9c4b8` / `.odds-struggling #7fb2e5` / `.odds-hopeless #8a8a96`
- 渲染位置：`js/editor_system.js:208-215`，在互相指认时往卡片上挂一条 `.clash-ribbon`，里面是 `拼点<span class="odds xxx">优势</span>`

要改的只有**显示用的名字**，不动算法：

| 现在 | 改成 |
|---|---|
| 优势 | 绝对优势 |
| 有利 | 优势 |
| 均势 | 一般 |
| 不利 | 劣势 |
| 绝望 | 绝对劣势 |

改法：只改 `label` 那五个字符串，`cls` 一个字符都别动（样式靠它）。

**风险点**：现在这条 ribbon 是"两个单位互相指认"才出现。真实游戏是选中技能、指定目标就出现。要变成后者，得改触发条件——这一处牵涉 `getUnitTarget` / `_selectedTarget` 的取值时机，属 B 档，让 GLM 做，做完截图验。

---

## C 档 · 要他拍板

1. `editor.html`（单位编辑）要不要一起改成同一套语言？
2. 手机上（现在有媒体查询）这套排法怎么降级？
3. 「-- 添加单位 --」那个下拉，真实游戏没有这东西。保留（模拟器需要）还是收进一个按钮里？

---

## 给 GLM 的提示词（直接复制）

```
读 E:\limbussimPro\UI改造-分段清单.md 和 E:\limbussimPro\UI改造交接.md。

这次只做 A 档。

硬约束：
1. 只改 css/battle.css，只在文件末尾追加，不许改动已有任何一行。
2. 不许改 index.html、不许改任何 js、不许改 id、class、DOM 嵌套。
3. 改完把 css/battle.css 从 A1 开始那段完整贴回来给我看。

做完之后回答三个问题：
- 你实际改了哪几行，行号是多少
- 有没有哪一条你判断做不了，为什么
- A2 那条（双方往中间靠）会不会让卡片挤在一起，你怎么处理的
```

---

## D 档 · 编辑器页（`editor.html` / 人格自制器）

实机截图时间 2026-11-08，1500×1000。这一页和战斗页是两套语言，改造优先级排在战斗页之后，但问题比战斗页多。

### D1 左列 191 张卡一次性铺满（最难受的一条）
- 现状：`191 / 191 人格`，全在一个纵向长列表里，进页面就全渲染
- 每张卡一行：头像小方块 + 名字 + `Lv.60 · HP 76 · 人类 · 技能 4 / 被…` + 编辑 + 红叉
- 真实游戏是**网格缩略图**（一行 5～6 个立绘），点进去才展开详情，不是长列表
- 做法：`.unit-list` 改 `grid-template-columns: repeat(auto-fill, minmax(108px, 1fr))`，卡片改竖版；高度固定 150px 左右，超出的走容器滚动
- **风险**：卡片模板是 `js/editor_system.js:213` 的 `unit-card-mini`，改结构属 B 档；A 档只能改 CSS，改成 grid 后卡片内部布局会挤，得一起调

### D2 「技能 4 / 被…」被截断
- 卡片宽度不够，`技能 4 / 被动 3` 只显示到「被」
- 改法（A 档，安全）：把这行改成只留 `Lv.60 · HP 76`，技能/被动数量挪到详情面板
- 或（B 档）：加 `title` 属性挂完整文本，宽度给到 200px

### D3 右面板空态文字断行
- `从左侧列表选择一个人格开始编辑 / 点左卡卡片即可在右栏展开 01-07 分区表单；编辑过程中列表始终留在 / 激活`
- 最后「激活」两个字单独掉到第三行，是容器宽度不够
- 改：`.empty-state` 加 `max-width: 420px; margin: 0 auto; line-height: 1.7;`，或者干脆把这段说明收成两行短句

### D4 两个按钮挨着，没有主次
- 每张卡右侧「编辑」和红叉大小一样、底色一样，误点删除的风险不低
- 改：红叉默认 `opacity: .35`，`trash:hover` 才到 1；编辑按钮保持常显

### D5 搜索框满宽
- 现在占满整列，视觉上比卡片还抢
- 真实游戏的搜索是收起来的小图标，或者很窄的一条
- 改（A 档）：`#unit-search { max-width: 240px; }`

### D6 顶部标签跟其它页不统一
- 这一页叫「人格自制器」，是文字 tab；右上角「战斗 / 单位 / 状态 / 数据」是四个按钮
- 两套导航语言并存，改哪套都行，但得统一成一套

### D7 头像格是死方块
- 40×40 的灰底方块，里面一张小图，`?` 占位时看着像没加载完
- 真实游戏是竖长条立绘。改成 `aspect-ratio: 3/4` 的竖版，`object-fit: cover`

---

## 素材盘点：项目里已经有一整套官方 UI 图

`js/official-assets.js` 里挂了一张索引，**21077 条键，16142 个唯一文件，磁盘上一个不缺**。全部在 `assets/official/core/` 下面，直接从游戏扒的原始素材。

这意味着：不需要画图、不需要找替代品，缺的只是把它们接到页面上。

### 可以直接用在战斗页的

| 键 | 路径 | 是什么 | 用在哪 |
|---|---|---|---|
| `OFF_BattleUI_Coin_B` | `assets/official/core/ui/OFF_BattleUI_Coin_B.png` | 252×250 八边形铜色硬币，中间 LIMBUS COMPANY 浮雕 | **B3 硬币序列**，背面 |
| `OFF_BattleUI_Coin_F` | `assets/official/core/ui/OFF_BattleUI_Coin_F.png` | 同上，正面 | B3 硬币序列，正面 |
| `OFF_Shared_Heptagon` | `assets/official/core/ui/OFF_Shared_Heptagon.png` | 134×130 纯白七边形 | 行动点数底框、状态图标底 |
| `OFF_Shared_EdgeRect` | `assets/official/core/ui/OFF_Shared_EdgeRect.png` | 边角矩形 | 面板四角装饰 |
| `OFF_Shared_SideNoticeBackground` | `assets/official/core/ui/OFF_Shared_SideNoticeBackground.png` | 侧边通知底 | 战斗内的提示条 |
| `OFF_Formation_SelectedRibbon` | `assets/official/core/ui/OFF_Formation_SelectedRibbon.png` | 斜角选中标（就是编队页那个 SELECTED） | 当前行动单位的角标 |
| `OFF_Formation_ThumbnailFrame` | `assets/official/core/ui/OFF_Formation_ThumbnailFrame.png` | 缩略图外框 | 单位卡的头像框 |
| `OFF_Formation_char-slot` | `assets/official/core/ui/OFF_Formation_char-slot.png` | 角色格底 | 卡片底板 |

### 底部六边形导航（`LowerControl_*`）

这些是主界面底部那排六边形图标，一共 66 个变体：

| 键 | 对应的功能 |
|---|---|
| `LowerControl_15` (`OFF_LowerControl_FormationIcon`) | 编队 |
| `LowerControl_16` (`OFF_LowerControl_GachaIcon`) | 抽卡 |
| `LowerControl_19` (`OFF_LowerControl_LobbyIcon`) | 大厅 |
| `LowerControl_2` (`OFF_LowerControl_InventoryIcon`) | 背包 |
| `LowerControl_21` (`OFF_LowerControl_StageIcon`) | 关卡 |
| `LowerControl_5` (`OFF_LowerControl_TheaterIcon`) | 剧场 |
| `LowerControl_7` (`OFF_LowerControl_VendingIcon`) | 贩卖机 |
| `LowerControl_8` (`OFF_LowerControl_MenuButton`) | 菜单 |

如果要给模拟器做一排和真游戏一样的底部六边形按钮，素材是现成的。

### 还没确认的

- `Drive_*`（173 张）：看名字是「驾驶席」相关，具体是不是角色/章节大图没打开看过
- `MainPanel_*`（64 张）：主界面面板，和战斗页无关
- `Formation_*`（121 张）：编队页那一套，如果要重做编队界面从这里取

**建议**：D 档和 A 档都别急着写新 CSS 画形状，先从这套素材里拿图，能省掉一大半手画的工作。
