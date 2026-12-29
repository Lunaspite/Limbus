# 战斗页 UI 改造交接单

给接手这件事的 AI 看的，读完再动手。

## 一句话目标

把 `index.html` 的战斗页，从「wiki 资料站的排版」改成「战斗舞台的排版」。

配色和字体方向已经对了，**不要推翻配色**。问题全在信息架构和版式语言上。

## 项目环境

- 项目根：`E:\limbussimPro`
- 纯原生 HTML/CSS/JS，**没有构建流程，没有框架，没有 npm**
- 双击 `index.html` 用浏览器直接打开就能跑（`file://` 协议），**不许引入任何 CDN、字体、依赖**
- 四个页面：`index.html`（战斗）、`editor.html`（单位编辑）、`status_editor.html`（状态逻辑）、`data_manager.html`（数据）
- **本次只允许改 `css/battle.css` 一个文件，且只能在文件末尾追加，不许删改已有行。**
- `index.html`、其他 css、`js/` 目录下所有文件，一个字都不要动。

## 硬约束（违反就白干）

1. **不许改 `index.html`**。JS 全程靠 `getElementById` 找节点，`clash-panel`、`clash-atk-name`、`clash-rounds`、`combat-log`、`ally-team-units`、`enemy-team-units`、`ally-unit-select`、`enemy-unit-select` 这些 id 一个都不能动。
2. **不许改 class 名**。`ally`、`enemy`、`clash-round`、`winner-atk`、`winner-def`、`tie`、`coin-lost`、`odds-*`、`iu-*` 这些是 JS 动态加的。
3. **不许改选择器的语义匹配范围**。比如 `.team-panel` 只能作用在原来那两个元素上，不要扩写成 `.team-panel, .foo`。
4. **不许改 `js/` 下任何文件**，`core_logic.js`、`battle_system.js`、`coin-bar.js` 尤其不要碰。
5. **不许做**旋转、3D、Canvas 重绘、动画、transition 加时长的花活。这是能跑的工具，不是演示片。
6. CSS 加载顺序是 `style.css → battle.css → page-utils.css → js-utils.css`。你在 `battle.css` 末尾追加，**会被 `page-utils.css` 和 `js-utils.css` 覆盖**。所以遇到需要压过它们的属性，只针对那几条加 `!important`，不要全局撒。

## 现状定位（以下行号都是本体的真实行号）

- `index.html:28-72` 战斗区 DOM
- `index.html:33` 和 `index.html:41` 是两个 `.unit-picker` 下拉
- `css/battle.css:6` `.battle-layout`
- `css/battle.css:7` `.teams-row`（现在是 `grid-template-columns: 1fr 1fr`，左右分栏）
- `css/battle.css:8` `.team-panel`（带边框圆角卡片的元凶）
- `css/battle.css:13-14` 敌我两侧的 h4 配色
- `css/battle.css:31` `.clash-panel`
- `css/battle.css:36` `.clash-head`
- `css/battle.css:48` `.clash-vs`
- `css/battle.css:58-67` `.clash-round` 系列
- `css/battle.css:76` `.unit-card-mini`
- `css/battle.css:151-152` 血条
- `css/style.css:1-35` 是主题变量，**保留，一个值都别改**

## 具体改什么（按优先级，全部写在 battle.css 末尾）

### 1. 我方在下、敌方在上，拆掉左右分栏

现在左右分栏是在用颜色划阵营（左蓝右红），读起来像战棋棋盘，不像对峙。边狱巴士靠**站位高低**分敌我：敌方上排、我方下排，中间隔着一大片空。

```css
/* === UI 舞台化改造（追加） === */
.battle-layout {
    max-width: 1180px;
    margin: 0 auto;
    padding: 26px 24px 130px;
    gap: 0;
}
.teams-row {
    display: grid;
    grid-template-columns: 1fr;
    grid-template-rows: auto 1fr auto;
    gap: 0;
    flex: 1;
    min-height: 0;
}
.team-panel.enemy { order: -1; align-self: start; }
.team-panel.ally  { order: 1;  align-self: end; }
```

中间那片空是**故意的留白**，别用内容填满，它是拼点面板要盖上去的地方。

两个队伍内部的单位列表要横排：

```css
.team-panel > #ally-team-units,
.team-panel > #enemy-team-units {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
}
```

### 2. 拆掉卡片壳子

`.team-panel` 现在是带 1px 边框和 4px 圆角的面板，这是后台管理系统的语言。战斗页上不该有「面板」，只有人站在那儿。

```css
.team-panel {
    border: 0;
    border-radius: 0;
    background: transparent;
    padding: 0;
    gap: 10px;
}
```

「我 方 编 队」「敌 方 编 队」保留文字，降调：

```css
.team-panel h4,
.team-panel.ally h4,
.team-panel.enemy h4 {
    background: none;
    border: 0;
    color: var(--gold-dim);
    font-size: 0.66rem;
    letter-spacing: 0.5em;
    text-align: center;
    opacity: 0.55;
    font-weight: 400;
}
```

### 3. 下拉框收成一条细线

`.unit-picker` 是完整的选择框，摆在战斗页上非常「表单」。不删（删了 JS 报错），只弱化：

```css
.team-panel select.unit-picker {
    background: transparent;
    border: 0;
    border-bottom: 1px solid rgba(201,163,92,0.18);
    border-radius: 0;
    color: var(--text-faint);
    font-size: 0.7rem;
    letter-spacing: 0.15em;
    text-align: center;
    text-align-last: center;
    max-width: 220px;
    margin: 0 auto;
    appearance: none;
}
```

### 4. 拼点面板做成撞击

现在这块是一个带底的方块，里面三行小表格。那是「记录」的语法，不是「撞击」的语法。它应该占屏幕正中一大片，背景透明，数字巨大。

```css
.clash-panel {
    align-self: center;
    width: 100%;
    max-width: 880px;
    margin: 0 auto;
    background: transparent;
    border: 0;
    padding: 18px 12px 12px;
}
.clash-head {
    display: grid;
    grid-template-columns: 1fr 96px 1fr;
    gap: 24px;
    align-items: center;
}
.clash-unit-name {
    font-size: 0.95rem;
    letter-spacing: 0.22em;
}
.clash-skill {
    font-size: 0.74rem;
    letter-spacing: 0.12em;
    opacity: 0.85;
}
.clash-coins {
    font-size: 0.9rem;
    letter-spacing: 6px;
    margin-top: 6px;
}
```

`VS` 要成为整块最重的东西之一：

```css
.clash-vs {
    font-family: "Noto Serif SC", "SimSun", serif;
    font-size: 1.9rem;
    letter-spacing: 0.12em;
    color: var(--gold);
    text-align: center;
    opacity: 0.75;
    text-shadow: 0 0 18px rgba(201,163,92,0.35);
}
```

每轮数字放大：

```css
.clash-round { align-items: center; padding: 2px 0; }
.clash-round .cr-val {
    font-family: "Noto Serif SC", "SimSun", serif;
    font-size: 1.65rem;
    font-weight: 400;
    letter-spacing: 0.04em;
}
.clash-round .cr-no   { font-size: 0.6rem; letter-spacing: 0.2em; opacity: 0.5; }
.clash-round .cr-mark { font-size: 0.64rem; letter-spacing: 0.16em; opacity: 0.7; }
```

`.winner-atk`、`.winner-def`、`.tie` 的颜色逻辑已经写好了，**不要覆盖**，只调字号。

### 5. 血条微调（这版本来就基本对了）

现有 `.unit-bars-mini .hp-bar` 是 `height: 9px; border-radius: 1px`，方向是对的。只做两处收：

```css
.unit-bars-mini .hp-bar { height: 6px; background: #170d0c; }
.unit-bars-mini .hp-bar-fill { box-shadow: none; }
```

**不要**把它改成圆角胶囊，也不要加渐变光。

### 6. 光

`body` 已经有一层斜纹和一层顶部暖光（`style.css` 里）。追加一层极淡的舞台光，居中偏上：

```css
body {
    background-image:
        radial-gradient(ellipse 60% 40% at 50% 34%, rgba(201,163,92,0.055) 0%, transparent 70%),
        repeating-linear-gradient(45deg, rgba(255,255,255,0.012) 0 2px, transparent 2px 14px),
        radial-gradient(ellipse at 50% -10%, #1a1410 0%, transparent 55%);
}
```

## 不要做

- 不要动 `.sin-wrath` 到 `.sin-envy` 七色
- 不要动 `--gold` / `--accent-red` / `--bg-color` / `--ally` / `--enemy` 的值
- 不要动底部 `.bottom-action-bar` 的按钮配色
- 不要动 `#combat-log` 的字体族（现在等宽是对的）
- 不要动 `.unit-card-mini` 的 `border-radius: 3px`（单位卡片保留一点边是好的，要拆的是队伍外框）
- 不要加 emoji、图标字体、外部字体

## 怎么验收

1. 双击 `E:\limbussimPro\index.html`
2. 顶部两个下拉各选一个单位
3. 点「开始拼点」，等日志滚完
4. 截图，对照四条自查：
   - 敌方在上、我方在下，中间空白明显
   - 视野里看不到带边框的队伍大卡片
   - 拼点面板里每轮数字比单位名明显大
   - 左右两侧各有至少 100px 是空的
5. `editor.html`、`status_editor.html`、`data_manager.html` 各开一次，确认没坏

## 回滚

所有改动都在 `battle.css` 末尾一段里，从 `/* === UI 舞台化改造（追加） === */` 到最后一行。不满意就整段删掉，其他文件从头到尾没被动过。
