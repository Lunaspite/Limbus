# Limbussim 可配置回合制战斗模拟器

## 直接运行

打开根目录 `index.html`（原完整战斗首页）。建议使用静态 HTTP 服务：在仓库根目录运行 `python -m http.server 8000`，浏览器打开 `http://localhost:8000/`。程序不需要后端，运行时不依赖 Node.js。

- [答辩演示说明](docs/答辩-战斗规则配置.md)
- [回归兼容性报告](docs/graduation/COMPATIBILITY-2026-12-27.md)

## 目录说明

| 路径 | 用途 |
|---|---|
| `index.html`、`editor.html`、`status_editor.html`、`data_manager.html`、`unit_editor.html`、`adventure.html` | 原版运行页面；入口不改 |
| `js/`、`css/`、`engine/` | 战斗内核、界面样式、编辑器、高级规则工作台 |
| `assets/`、`art/`、`image/` | 图像、图标和原有运行素材；保留路径以兼容动态资源索引 |
| `data/` | 构建数据、源表、映射及素材索引（开发工具输入） |
| `docs/graduation/`、`docs/答辩-战斗规则配置.md` | 当前答辩与验证文档 |
| `docs/design/`、`docs/history/`、`docs/audits/` | 设计记录、历史报告、交接、审计 |
| `development/logs/` | 安装日志、旧浏览器日志、验收截图（含原 WorkBuddy 验收截图） |
| `development/reference/`、`development/previews/` | 历史界面参考和预览 |
| `development/archive/`、`development/legacy-tools/` | 历史打包壳、旧报告生成工具 |
| `tools/`、`.dsh-battle-test/`、`.dsh-panic-check/`、`.dsh-unknown-tool-check/` | 开发、构建及自动化验证 |
| `wiki-cache/`、`wiki-queue.json` | 开发用本地证据与任务队列 |
| `.workbuddy/`、`.dsh/`、`reasonix.toml`、`SKILL.md` | 历史/工具工作区配置，保留旧路径 |

历史文件改为分类归档，未丢弃原始内容；旧文档中的路径可能仍然指向迁移前位置，按上表查找同名文件。历史预览的旧 URL 保留跳转。素材、战斗代码和现有测试路径保持不变。

## 只导出答辩运行版

在仓库根目录：

```bash
npm run export:runtime
```

生成 `dist/runtime/`，只包含静态页面、运行脚本、样式和既有素材，不包含历史日志、测试、开发资料、原始数据构建表或 Node 依赖。复制此文件夹即可离线演示；保持内部相对路径不变。若已存在旧导出，使用 `npm run export:runtime -- --replace` 明确替换。该目录不重复上传 GitHub。

## 开发检查

```bash
npm ci
npm test
npm run lint
```
