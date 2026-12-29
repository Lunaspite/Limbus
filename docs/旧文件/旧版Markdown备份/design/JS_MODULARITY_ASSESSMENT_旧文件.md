# limbussimPro — JS 模块化 / 组件化评估结论（P3-d）

> 长期目标第 4 阶段收尾项。**本文只出评估结论，不实施任何改动**（这是任务明确要求的边界）。
> 全部数据由脚本实测产出，可复算：
> ```bash
> node .dsh-battle-test\audit-js-modularity.mjs        # 体量 / 导出面 / 依赖矩阵 / 危险面
> node .dsh-battle-test\audit-js-coupling-detail.mjs   # 具体符号 + eval 用法 + 加载顺序
> ```

---

## 1. 客观体量

| 文件 | 字节 | 行数 | 函数 | `window.X =` 导出 | 顶层声明 |
|---|---:|---:|---:|---:|---:|
| `js/core_logic.js` | 258,893 | 3,437 | 81 | **55** | 1 |
| `js/battle_system.js` | 118,482 | 1,844 | 76 | 12 | 1 |
| `js/editor_system.js` | 107,160 | 1,595 | 73 | **81** | 4 |
| `js/constants.js` | 69,306 | 1,085 | 0 | 0 | 22 |
| `js/skill-blocks.js` | 49,193 | 849 | 21 | 2 | 0 |
| `js/units_yukari.js` | 32,636 | 381 | 2 | 1 | 0 |
| `js/units_honglu.js` | 11,848 | 175 | 0 | 1 | 0 |
| `js/coin-bar.js` | 5,000 | 94 | 1 | 4 | 0 |
| `js/icons.js` | 4,530 | 55 | 0 | 2 | 0 |
| `js/music_player.js` | 3,731 | 110 | 4 | 9 | 0 |
| `js/main.js` | 1,162 | 30 | 0 | 1 | 0 |
| **合计** | **646 KB** | **9,655** | 258 | **168** | 28 |

结构定型：**没有模块系统、没有构建步骤**。11 个文件都是经典 `<script>` 直挂的全局脚本，
靠 `window.X =`（168 处）互相暴露。`editor_system.js` 的 81 处导出是"把每个业务函数都挂到 window 上，
好让内联 `onclick="..."` 能调到"的直接后果。

---

## 2. 依赖矩阵（实测，非印象）

```
使用方 \ 提供方      constants  core_logic  battle_system  editor_system  skill-blocks
constants.js             -          0            0             0            0
core_logic.js            5          -            1             0            1
battle_system.js         2          2            -             0            0
editor_system.js        18          8            3             -            1
skill-blocks.js          8          0            1             3            -
```

具体符号（已剔除注释/字符串误报）：

| 边 | 实际共用的符号 | 性质 |
|---|---|---|
| `core_logic` → `constants` | `STATUS_TYPES` `PANIC_TYPES` `DEFAULT_PANIC_TYPE` `PANIC_LEVELS` `PANIC_FX` | ✅ 纯数据表，方向健康 |
| `skill-blocks` → `constants` | `TRIGGERS` `SKILL_TYPES` `SIN_TYPES` `CONDITION_OPS` `DMG_TYPE_OPTIONS` `AMMO_TYPE_OPTIONS` `STATUS_TYPES` `EFFECTS` | ✅ 纯数据表 |
| `editor_system` → `constants` | `PANIC_TYPES` `DEFAULT_PANIC_TYPE` | ✅ 纯数据表 |
| `battle_system` → `core_logic` | `allyTeam`(5) `enemyTeam`(10) | ⚠️ **可变全局数组**，非函数 |
| `editor_system` → `core_logic` | `enemyTeam`(3) | ⚠️ 同上，编辑页也在改战斗状态 |
| `core_logic` → `battle_system` | `log`(1) | ⚠️ **反向边**，见 §3.1 |
| `skill-blocks` → `editor_system` | `addEffect` `editingStatusIndex` | ⚠️ 积木模块直接读写编辑器内部状态 |
| `constants` → `core_logic` | （无） | ✅ 表里那个 3 是注释/字符串误报，已证伪 |

---

## 3. 三个真正的结构性问题

### 3.1 `core_logic` ↔ `battle_system` 的反向依赖
加载顺序是 `constants → core_logic → units_* → battle_system → coin_bar → editor_system`，
但 `core_logic.js` 内部**调用**了 `battle_system.js` 定义的 `log()`。
目前不炸，唯一原因是那次调用发生在函数体内、脚本全部加载之后才执行。
**这是隐式的时序契约，没有任何东西在守护它**——若哪天 `core_logic` 在顶层初始化里打一条日志，整个页面白屏。

### 3.2 共享可变全局是耦合主体，不是函数
`battle_system` 引用 `core_logic` 的只有 `allyTeam` / `enemyTeam` 两个**数组变量**（合计 15 处读写）。
编辑器页也直接改 `enemyTeam`。这意味着"战斗状态"没有归属者——谁都能改，
`loadData()` / `saveData()` 的时序正确性靠人肉记忆维持（历史上已多次踩坑）。

### 3.3 `core_logic.js:2252` 用 `new Function` 求值技能公式
```js
const func = new Function(...keys, `return ${formula};`);
```
这是全仓唯一一处动态代码求值。技能公式是数据（Wiki 原文里的 `{0}` / 表达式），
所以这个设计**有其正当性**，但它把"数据内容"提升成了"可执行代码"。
当前所有公式都来自本仓 JSON，风险可控；但它是一条必须在文档里显式登记的信任边界。

---

## 4. 建议（按「收益 / 风险」排序，全部**未实施**）

### 🟢 第一档：零风险、可立即做（建议纳入后续任务）
1. **消除 3.1 的反向依赖**：把 `log()` 挪到独立 `js/log.js`（或并入 `core_logic.js`），
   让脚本顺序变成严格单向 `constants → log → core_logic → units → battle_system → ui`。
   纯搬运 + 一处 `window.log` 保留兼容，verifier 全绿即可判定成功。
2. **给 `allyTeam` / `enemyTeam` 定归属**：移入 `core_logic` 并只经访问器读写
   （`getTeam('ally')` / `setTeam('ally', arr)`）。第一刀可以只加访问器、保留原变量做别名，零行为变化。
3. **清理仓库里的孤儿文件** `js/battle_system.js.bak-wiki-p0`（72KB，P0 阶段的手工备份）。
   `sweep-all` 的 `js/*.js` glob 不会扫到它，但它会误导后来者以为是活代码。

### 🟡 第二档：中等收益、需要设计与验收
4. **把 168 处 `window.X =` 收敛成命名空间对象**（`window.Limbus.Core.*` / `*.Battle.*` / `*.Editor.*`），
   保留 `window.X` 别名过渡。收益是可枚举的 API 面与 IDE 可跳转；风险是所有内联 `onclick="fn()"` 都依赖全局名，
   必须一次性全量替换 + 全 verifier 回归。
5. **`editor_system.js` 的渲染函数抽成纯函数模块**：目前 `innerHTML +=` 字符串拼接遍布 1,595 行，
   且 `skill-blocks.js` 反向读 `editingStatusIndex` 这类内部状态。可先抽出一层
   "状态 → HTML 字符串"的纯函数（`renderEffectParams` 等已经是这个形状了），
   让 `skill-blocks` 只依赖纯函数、不依赖编辑器状态。

### 🔴 第三档：不建议做（ROI 为负）
6. **拆分 `core_logic.js`**。它 259KB / 3,437 行 / 55 个导出，但依赖面很窄（只吃 `constants` 的数据表）。
   把它切成若干文件不会改善任何一条实际耦合边，却会让 22 个 verifier 的加载清单、
   矩阵脚本、`vm` harness 全部需要同步修改——**高风险、低收益**。
7. **改用 ES Modules（`<script type="module">`）**。这是最容易被提出的方案，但本仓有一条硬约束：
   **所有 verifier 与探针都用 `vm.runInThisContext(files.map(readFileSync).join('\n;\n'))` 拼装加载**
   （见 `verify-tremor.mjs` / `render-preview.mjs` / `battle-run.mjs` 等），
   依赖的是"经典脚本共享一个全局作用域"这一语义。改成 ESM 会让**整套测试基建同时失效**，
   而在无构建步骤的前提下，ESM 也解决不了 `file://` 直开的问题。
   → **结论：维持经典脚本；模块化收益应通过命名空间与访问器获取，而不是换加载机制。**

---

## 5. 一句话结论

本仓的问题不是"文件太大"，而是**没有归属者的共享可变全局**（`allyTeam`/`enemyTeam`）
与**一条隐式的反向加载时序**（`core_logic` → `battle_system.log`）。
这两处都是**小改动、零行为变化**就能收敛的；
而"拆文件 / 上 ESM"这类看起来更"工程化"的动作，在本仓的测试基建与无构建约束下收益为负。

**建议只执行第一档（3 项），第二档酌情，第三档明确不做。**
