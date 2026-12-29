# Limbussim 可配置回合制战斗规则引擎

毕业综合训练项目：基于纯前端 Web 技术的可配置回合制战斗规则引擎设计与实现。

- [正式演示 · 完整战斗模拟器](https://lunaspite.github.io/Limbus/)
- [高级规则工作台（待完善） · 内置编队与完整规则](https://lunaspite.github.io/Limbus/engine/compat.html)
- [原创通用规则工作台 · 哨站检修答辩案例](https://lunaspite.github.io/Limbus/engine/index.html)
- [窄视口验收页（390 × 844 CSS 像素）](development/previews/mobile-acceptance.html)

答辩优先展示原创工作台：在规则包中选择“哨站检修 · 答辩案例”，用信标投射、反制、校准打击观察伤害、资源、状态衰减及条件增伤。完整模拟器保留既有实验数据，不声称第三方角色与素材为自主创作。

## 直接运行

打开根目录 `index.html`（原完整战斗首页）。建议使用静态 HTTP 服务：在仓库根目录运行 `python -m http.server 8000`，浏览器打开 `http://localhost:8000/`。程序不需要后端，运行时不依赖 Node.js。

- [毕业综合训练项目论文 · 整合终稿（含答辩/验收附录）](docs/graduation/毕业综合训练项目论文-整合终稿.docx)
- [项目技术资料汇编（设计/审计/历史交接整合）](docs/项目技术资料汇编.docx)
- [技术正文 Word 草稿（非学校正式提交稿）](docs/graduation/毕业设计正文.docx)
- [项目铁律与 AI 协作配置](development/ai-config/AI协作配置.md)
- [旧文件归档说明（含旧版 .md 备份与答辩提交压缩包）](docs/旧文件/旧文件说明.md)

## 目录说明

| 路径 | 用途 |
|---|---|
| `index.html`、`editor.html`、`status_editor.html`、`data_manager.html`、`unit_editor.html`、`adventure.html` | 原版运行页面；入口不改 |
| `js/`、`css/`、`engine/` | 战斗内核、界面样式、编辑器、高级规则工作台（待完善） |
| `assets/`、`art/`、`image/` | 图像、图标、预设 BGM（`assets/audio/`）和原有运行素材；保留路径以兼容动态资源索引 |
| `data/` | 构建数据、源表、映射及素材索引（开发工具输入） |
| `docs/graduation/毕业综合训练项目论文-整合终稿.docx` | 论文整合终稿（含答辩、验收、历史考证附录） |
| `docs/项目技术资料汇编.docx` | 设计、审计、历史交接、提交说明整合 Word |
| `docs/旧文件/` | 旧版 `.md` 备份（均标注“旧文件”）、两份答辩提交压缩包及解压内容、归档说明 |
| `development/logs/` | 安装日志、旧浏览器日志、验收截图（含原 WorkBuddy 验收截图） |
| `development/reference/`、`development/previews/` | 历史界面参考和预览 |
| `development/archive/`、`development/legacy-tools/` | 历史打包壳、旧报告生成工具 |
| `tools/`、`tests/`（历史环境专用验证在 `tests/legacy/`） | 开发、构建及自动化验证 |
| `wiki-cache/`（含 `wiki-queue.json`） | 开发用本地证据与任务队列 |
| `development/ai-config/` | 原 `AGENTS.md` 项目铁律与 `SKILL.md` 维基检索技能的合并归档 |
| `development/archive/tool-workspaces/`（含 `reasonix.toml`） | 历史工具工作区及配置 |
| `development/previews/legacy-preview-redirect.html` | 旧预览入口跳转页（指向同目录 `preview-visual.html`） |

历史文件改为分类归档，未丢弃原始内容；旧文档中的路径可能仍然指向迁移前位置，按上表查找同名文件。旧预览入口跳转页已归档至 `development/previews/legacy-preview-redirect.html`。素材和运行入口保持不变；测试入口统一迁移至 tests/。历史文档的旧 .dsh-* 路径可在 tests/ 或 development/archive/tool-workspaces/ 找到同名文件。

音乐播放器（`js/music_player.js`）预置两首 BGM：`assets/audio/bgm_ambient.wav`、`assets/audio/opening_bgm.wav`，点击底栏 ♪ 面板中的曲目即可播放；导入本地音乐后可用“恢复预设曲目”切回。两首预设音频取自本地 LCT 终端资源（`E:\LCT终端\_internal\assets\audio`），仅作本地演示预设，版权归原出处；公开分发前请替换为自有或已获授权的音频。同目录另保留 5 个短音效（opening_impact / opening_pulse / opening_riser / sfx_select / sfx_transition），暂未接入播放器列表。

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
npm run audit:input # 新铁律审计；存量违规时返回非零
```

