---
name: limbus-wiki-check
description: 在回答《边狱公司》相关问题或校对内容时，使用浏览器访问 limbuscompany.huijiwiki.com 进行资料查找和核实。Use when the task involves Limbus Company lore, characters, mechanics, or fact-checking against the Limbus Company wiki.
---

# Limbus Company Wiki 检索与校对

## 工作流程

1. 使用 `browser_page` 的 `navigate` 动作打开 `https://limbuscompany.huijiwiki.com/wiki`。
2. 使用 `browser_inspect` 的 `snapshot` 动作读取当前页面，获取标题、正文和可操作控件列表。
3. 如需查找特定条目，在 Wiki 的搜索框中输入关键词并导航到结果页面。
4. 将 Wiki 页面内容作为回答或校对的事实依据。
5. 在校对场景中，逐条将待核内容与 Wiki 原文比对，标注一致 / 不一致 / Wiki 中未提及。

## 约束

- 不以模型内部知识替代 Wiki 内容。
- Wiki 中找不到时明确标注，不编造。
- 输出时附带来源页面标题。
