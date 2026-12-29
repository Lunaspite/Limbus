# LCT 终端 UI 结构还原报告

> 对象：`E:\LCT终端\LCT终端.exe` + `_internal`（LIMBUS COMPANY 人格 & E.G.O 自制站 1.0 / v28.3）
> 目的：判断「能不能反编译出 UI 布局与结构」，并把能拿到的部分真正拿到
> 结论时间：2026-10-23 ｜ 只读源，产物写在本机 `reverse/lct/`（已 gitignore）

---

## 0. 一句话结论

**能解析，但不是"反编译成可运行源码"那条路。**

- 它是 **PyInstaller + Python 3.14 + PySide6** 打包，业务代码全在 exe 内嵌的 `PYZ.pyz` 里（50 个 `limbus.*` 模块）。
- **Python 3.14 目前没有可用的反编译器**（pycdc 到 3.10 左右，uncompyle6/decompyle3 更早），所以"生成 .py 源码"做不到。
- 但 `.pyc` 里的**字符串常量、docstring、类名/方法名、数值**是完全可读的（不是我猜的，见 §3 复现）。
  而这个作者的 docstring 写得非常细（"对齐原版字段：能力值 / 混乱阈值 / 物理抗性…"），
  **等于自带一份结构文档** —— 所以 UI 的信息架构、字段清单、交互提示、配色令牌，基本都还原出来了。

一句话：**拿不到"代码怎么写"，但拿得到"界面由什么组成、每个字段叫什么、为什么这么排"。**

---

## 1. 它是什么

| 项 | 实测 |
|---|---|
| 打包 | PyInstaller（`MEI` cookie + `base_library.zip` + exe 内嵌 `PYZ.pyz`） |
| 运行时 | Python **3.14**（`python314.dll`，pyc magic `2b0e0d0a`） |
| GUI | **PySide6 / Qt Widgets**（无 `.qml`、无 `.rcc`、无 `.ui`，界面纯代码构建） |
| 其他依赖 | numpy 2.4.4、Pillow |
| 体积 | exe 7.5MB + `_internal` 25.3MB（PySide6 占 100MB 展开后） |
| 业务代码 | 50 个 `limbus.*` 模块，约 5.0MB 字节码；最大 `limbus.main_app` 2.0MB |

---

## 2. 能力边界（能 / 不能）

**能拿到（已验证）**
- 模块树与拆分意图（每个模块的 docstring 都在）
- 全部中文 UI 文案：标签、按钮、占位符、Tooltip、错误提示、确认框
- 字段名与字段含义（作者在 docstring 里逐条写了"对齐原版字段：…"）
- Qt 控件种类与使用次数（QSS 选择器名、布局类名）
- 主题令牌：**59 个 hex 色值**（含七宗罪高饱和色板）
- 尺寸/间距类数字（`setFixedHeight(36)` 之类的常量）
- 内置的条件 DSL 示例（注释里直接写着 `# 示例：如果理智值低于 50，增加防御提升`）

**拿不到**
- 可读的 `.py` 源码（3.14 无工具；AST 级还原不可行）
- QSS 的**最终成品**：它是 f-string 拼接（`background: {C['bg']}`），静态常量里只有骨架，
  变量名在 `theme.C` 字典里 —— 能对上表，但插值顺序靠猜，所以只保留骨架不硬拼。
- 控件树的精确嵌套（`addWidget` 的调用序列在字节码里，不做 AST 还原就拿不到严格父子关系；
  但分区顺序、每个分区内的字段顺序是可从文案顺序推断的）

---

## 3. 复现方法（3 步，都在本机跑过）

```bash
# 1) 解 PYZ：读 exe 尾部 MEI cookie → 定位 PYZ → 用 marshal 读 TOC → zlib 解出各模块 .pyc
python reverse/lct/unpack.py

# 2) 抽常量：.pyc 跳过 16 字节头，按不可打印字符切块，保留中文/长 ASCII
python reverse/lct/strings.py reverse/lct/pyz/limbus_main_app.pyc reverse/lct/strings/limbus_main_app.txt

# 3) 还原样式骨架（QSS 特征块）
python reverse/lct/extract_qss.py
```

产物：

```
reverse/lct/
├─ pyz/*.pyc            50 个模块（5.0MB）
├─ strings/*.txt        49 份常量清单（1.1MB，共 62657 条）
├─ qss/main_app.qss     QSS 骨架（30KB，颜色位留空，见 §2）
└─ theme/tokens.txt     59 个配色令牌
```

---

## 4. 结构画像

### 4.1 模块树（50 个，按体积）

```
main_app 2019KB        ← 主窗口 + 全局 QSS + 主题（拆分前的单体）
anim 283KB             ← 动画
window_pages/          ← 页面层（每页一个模块）
  page_editors 216KB  page_stage 190KB  page_designers 172KB  page_dex 124KB
  page_settings 133KB page_data 67KB    page_studio 99KB       page_paint 67KB
  page_music 52KB     page_battle 11KB  core 147KB
battle/                ← 战斗子系统
  engine 129KB  parse_effect 48KB  enemies 33KB  api 26KB  sandbox 15KB
  content 17KB  templates 15KB  reference 9KB  bus 8KB
dossier_v5 139KB / dossier_v6 45KB   ← 卷宗（两代并存）
dialogs_a 136KB / dialogs_b 136KB    ← 对话框（按体积对半分）
sd_studio 120KB / pv_studio 99KB / paint 62KB / fxlib 59KB
collection 74KB / mod_exporter 61KB / assist 45KB / audio 37KB
theme 9KB / qss_theme 0.8KB          ← 主题与样式入口（薄封装）
```

**可借鉴的拆分纪律**：`qss_theme` 只有 766 字节，注释写着
「从 main_app 拆出的全局样式表入口 build_qss… `_themed_qss` / `_QSS_BASE` 与全局令牌强耦合，
仍留在 main_app，这里经 `import limbus.main_app as _m` 调用期解析；main_app 在原位置回导 build_qss」。
—— 也就是**先拆壳、不搬实现**，用"调用期解析 + 原位置回导"避免循环导入。这招跟我们拆
`skill-blocks.js` / `panic-blocks.js` 是同一思路（新模块只做新皮肤，老实现原位不动）。

### 4.2 页面（12 个模块 + 主窗口）

底部导航 6 个域：**罪人 / 图鉴 / 创作 / 工坊 / 社区 / 系统**；
「创作」域下 5 个子页（截图顶部那排）：**人格自制器 / E.G.O自制器 / 助战自制器 / 敌方单位 / 关卡设计**。

### 4.3 控件使用统计（全 50 模块；下表 Top 30 合计约 1200 次引用）

| 类别 | Top |
|---|---|
| 布局 | QVBoxLayout 29 · QHBoxLayout 29 · QGridLayout 16 |
| 容器 | QScrollArea 32 · QFrame 45 · QSplitter 17 · QTabBar 15 |
| 输入 | QTextEdit 53 · QComboBox 45 · QLineEdit 35 · QCheckBox 27 · QSpinBox 21 · QSlider 20 |
| 按钮 | QPushButton 126 · QToolButton 35 |
| 绘制 | QPixmap 37 · QPainter 28 · QImage 27 · QPen 24 · QColor 30 |

**读法**：没有用 Designer（无 .ui），全靠 `QVBox/QHBox/QGrid` 三种布局手工拼；
观感上的"卡片感"来自 `QFrame` + QSS，而不是 QGroupBox；少量 QPainter 自绘（硬币/进度/预览）。

### 4.4 配色令牌（59 个，见 `theme/tokens.txt`）

```
底/面板   #0b0b0d  #18181b(bg_panel2)  #202024(bg_panel3)  #2a2a2f
金属/描边 #232327(metal_mid)  #33333a  #4a4a54  #5a5a66
危险/赤   #6e1220  #b01c37  #e0607a  #2a0c12  #c0442f(danger_hi)  #e0684f
功能色     #5fa17a(绿)  #6fa8d8(蓝)  #d6a63c(金)  #8a8378  #b8b0a2(sand_dark)  #38342e
文本       #edeae6  #a6a29c  #c6c6cf  #8a8a9a
高饱和组   #E23B2E  #F2A03C  #F5E13A  #7DA24E  #2FA8E0  #29D6C4  #6A7BE8  #C04FE0（8 个，疑为罪孽/属性色板；未逐一对应到罪孽名，不猜）
```

> 对照：我们项目 `.sin-wrath` 用的是 `#c33b3b`（偏暗自制色），LCT 用的是 `#E23B2E`（官方高饱和）。
> 若要更贴游戏观感，罪孽色可以整体换到这一组 —— 改动只在 `css/style.css` 一处，风险低。

---

## 5. 「人格自制器」12 个分区（与截图逐条对上）

| # | 分区 | 从字节码还原到的关键字段/说明 |
|---|---|---|
| 01 | 人格立绘 | 基础立绘（破阶前）/ 突破立绘；**拖放或点击虚线框**；「从官方人格立绘库选用（2582 张）」；外观皮肤 SKIN（只换卡面不改数值）；「连续敲击五次越过官方上限」；SD 小人 |
| 02 | 基础信息 | 稀有度 / 人格名称（支持换行）/ 特性关键词（逗号分隔）/ 所属组织 / 罪孽属性 / 攻击类型；「官方人格参考库（从官方数据填入起点）」 |
| 03 | 官方档案补充 | 登场时间 / 获取方式 / 理智值增加条件 / 理智值减少条件（随 JSON/HTML/卷宗导出） |
| 04 | 官方数据字段 | season（0=常驻）/ panicType（罪人默认 9999）/ specialDuelRank（拼点速度）/ defCorrection / 防御技能 ID 表 / 侵蚀补位技能 / 行动槽权重条件 |
| 05 | 能力值 COMBAT STATS | 等级 / 体力 / 防御等级 / 攻击等级；混乱阈值 STG1-3「65% / 35% / 15%（灰机数据校对）」；`+加一档 / -减一档 / 按体力自动计算 / 锁定为百分比`；Ⅰ-Ⅳ 阶的逐阶数值 |
| 06 | 物理抗性与 E.G.O | 斩/突/打 抗性 + 罪孽属性抗性 |
| 07 | 攻击技能 | 技能槽权重（`attributeList.number`，由「按技能顺序填充」给 N/N-1/…/1）；硬币类型（不可摧毁/染色）；逐硬币收集效果；「硬币数量不设上限，效果可逐币留空」 |
| 08 | 防御技能 | 守备/闪避/反击，可「移除一个额外技能槽（仅技能4及以后）」 |
| 09 | 战斗被动 | 被动多条化（v27.5）；E.G.O 技能内联图标条 |
| 10 | 支援被动 | 同上结构 |
| 11 | 人格自定义代… | 代码/条件 DSL：`# 示例：如果理智值低于 50，增加防御提升`、`"""使用技能时触发"""`、`# 30% 概率获得额外效果` |
| 12 | 恐慌状态 | 「v28.3：选官方恐慌预设 → 自动填入士气低落 / 恐慌两段效果」 |

**这个页面的组织方式**，本质是把「官方 personality JSON 的字段」按"人怎么看"重新分组：
先给"长什么样"（01），再给"叫什么"（02-04），再给"打起来什么数值"（05-06），
最后才是"技能/被动/脚本"（07-11）和"异常状态"（12）。
—— 分组依据是**认知顺序**，不是数据表顺序。

---

## 6. 能给 limbussimPro 用的 6 条（不是抄代码）

1. **分区按认知顺序排，不按数据表排**。我们的 `editor.html` 现在是"单位基础信息 + 技能列表"两段，
   官方字段（season/panicType/defCorrection）散在单位对象里没有界面。可按 01-06 的思路补一个
   「官方档案」区（纯展示 + 可编辑），不改引擎。
2. **混乱阈值要「百分比 ↔ 绝对值」双向联动 + 锁定开关**。LCT 的做法是
   `按体力自动计算` + `锁定为百分比`，且每档显示 `65%（130）`。我们目前只存绝对值字符串
   （`staggerThresholds: "179, 90"`），P0 已取证官方口径是百分比 —— 这个 UI 正好补上"两种视角"。
3. **"从官方参考库填入起点"**：选一个人格 → 自动填面板/技能壳。我们已经有 196 个官方单位基线，
   等于素材已就位，只差一个"以官方为模板新建"的入口。
4. **技能槽权重用"按技能顺序填充 N/N-1/…/1"**。官方 `attributeList[].number` 是倒序的（P3 踩过），
   与其让用户填，不如给一个按钮按 skillId 顺序生成 —— LCT 就是这么做的。
5. **逐硬币效果编辑 + 硬币染色/不可摧毁开关**。我们已经有了硬币条（#13）和积木编辑器，
   缺的是"硬币级属性开关"（coinType / indestructible / tint）。
6. **七宗罪色板换官方高饱和值**（§4.4 末），一行 CSS 的事。

---

## 7. 边界

- 本报告只做**结构与交互的还原**，用于学习 UI 组织方式与对齐官方字段口径；
  未复制其代码、未分发解包产物。
- `reverse/` 已加入 `.gitignore`：解包出的 `.pyc` 与文案清单属于他人程序内容，**只留本机**，
  不进本项目仓库（毕设仓库要保持干净）。
- 若后续要"真源码"，只能等反编译器支持 Python 3.14，或用运行时 trace 反推 —— 成本远高于收益，
  不建议。
