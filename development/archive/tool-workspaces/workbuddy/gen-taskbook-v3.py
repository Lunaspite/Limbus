# -*- coding: utf-8 -*-
"""v3 提交稿：弹性目标 —— 下限锁死（引擎），上限开放（应用样例可无限扩展）"""
import os
from docx import Document
from docx.shared import Pt, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn

OUT = r"E:\limbussimPro\其它\毕业综合训练项目任务书（提交稿）.docx"
SONG, HEI = "宋体", "黑体"
TITLE = "基于纯前端 Web 技术的可配置回合制战斗规则引擎设计与实现"


def styled(run, name=SONG, size=10.5, bold=False):
    run.font.name = name
    run.font.size = Pt(size)
    run.font.bold = bold
    run._element.rPr.rFonts.set(qn('w:eastAsia'), name)
    return run


def cell_text(cell, text, name=SONG, size=10.5, bold=False, align=None):
    for i, line in enumerate(text.split("\n")):
        if i == 0 and cell.paragraphs and not cell.paragraphs[0].text:
            p = cell.paragraphs[0]
        else:
            p = cell.add_paragraph()
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.line_spacing = 1.25
        if align is not None:
            p.alignment = align
        styled(p.add_run(line), name, size, bold)


def set_col_widths(table, widths):
    for row in table.rows:
        for i, w in enumerate(widths):
            if i < len(row.cells):
                row.cells[i].width = Cm(w)


doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21), Cm(29.7)
sec.left_margin = sec.right_margin = Cm(2.5)
sec.top_margin = sec.bottom_margin = Cm(2.5)

st = doc.styles['Normal']
st.font.name = SONG
st.font.size = Pt(10.5)
st.element.rPr.rFonts.set(qn('w:eastAsia'), SONG)

h = doc.add_paragraph()
h.alignment = WD_ALIGN_PARAGRAPH.CENTER
h.paragraph_format.space_after = Pt(14)
styled(h.add_run("广东工程职业技术学院毕业综合训练项目任务书"), HEI, 16, True)

t1 = doc.add_table(rows=4, cols=4)
t1.style = 'Table Grid'
t1.alignment = WD_TABLE_ALIGNMENT.CENTER
rows1 = [
    ("题　　目", TITLE, None, None),
    ("题目类型", "□论文　　☑项目（☑个人　□小组）", None, None),
    ("学生姓名", "", "专业班级", ""),
    ("学　　号", "", "", ""),
]
for r, (c0, c1, c2, c3) in enumerate(rows1):
    cells = t1.rows[r].cells
    if c2 is None:
        cells[1].merge(cells[3])
        cell_text(cells[0], c0, HEI, 10.5, True, WD_ALIGN_PARAGRAPH.CENTER)
        cell_text(cells[1], c1)
    else:
        cell_text(cells[0], c0, HEI, 10.5, True, WD_ALIGN_PARAGRAPH.CENTER)
        cell_text(cells[1], c1)
        cell_text(cells[2], c2, HEI, 10.5, True, WD_ALIGN_PARAGRAPH.CENTER)
        cell_text(cells[3], c3)
set_col_widths(t1, [2.6, 5.5, 2.6, 5.3])

CONTENT = """一、主要研究内容

1．战斗规则的领域建模与抽象
（1）把具体的回合制战斗规则抽象为通用引擎概念：对抗判定、结算单元（硬币/骰）、行动顺序与介入机制（守备、反击）、伤害类型与抗性矩阵、多目标攻击容量。
（2）研究"对象—条件—动作"三元组如何完整表达一条规则文本，使新增机制可通过数据配置完成，而不必修改引擎代码。

2．数据驱动的规则引擎内核
（1）事件驱动的战斗流程：回合开始、行动前、命中前、命中后、回合结束等钩子的触发时序与求值时机。
（2）通用条件引擎与动作引擎：支持 17 类条件判定与 57 种规则动作，并支持基于表达式的动态数值求值。
（3）状态效果系统：以 1424 行外部数据表为数据来源，建立"层数×强度×持续回合"三轴模型与消耗、衰减语义分类，覆盖 120 余种状态及其变体。

3．引擎与表现层的分层架构
（1）内核层、数据层、配置层、表现层的四层划分与依赖方向控制。
（2）在零构建、经典脚本全局作用域方案下的模块边界治理：消除无归属的共享可变状态与反向依赖，收口模块接口。
（3）数据持久化：设计基于 JSON 的数据格式规范，实现导入导出、结构校验与去重。

4．可视化配置体系
实现单位编辑器、状态逻辑编辑器、数据管理中心与积木式编辑器，使引擎的全部能力均可被非开发者配置与查看。

5．自动化验证体系
构建由 27 个验证器、700 余条断言、多预设多场次战斗矩阵与静态审计脚本组成的回归门禁，覆盖状态语义、技能结算、编辑器数据一致性等；研究样式重构中"计算样式级等价性"的自动化证明方法。

6．引擎可复用性验证：文字冒险应用样例
（1）以引擎为底层实现文字冒险应用样例，包含章节推进、分支选择与战斗结算。
（2）叙事层与战斗层解耦：叙事内容以数据配置形式描述，扩展内容不触及引擎内核。
（3）在多套不同的规则与内容配置下运行，验证引擎的可复用性与稳定性。

二、基本要求

1．纯前端实现：仅使用 HTML/CSS/JavaScript，不依赖后端服务与第三方框架，可离线运行。
2．引擎与应用解耦：引擎内核不包含任何特定作品的专有名词与美术素材，素材与剧本均为可替换的外部资源。
3．可扩展性：新增玩法、关卡与规则应通过数据配置完成，引擎内核不随内容规模的增长而修改。
4．数据可追溯：机制与数值以公开数据源原文为依据，来源可查；未收录者登记为待核项，不以主观推断填充。
5．可配置：已实现的机制均可通过可视化编辑器配置与查看。
6．可回归：建立自动化验证门禁，每次修改后须全部通过，防止功能静默失效。
7．格式规范：按《毕业综合训练项目写作格式要求》（附件 5）排版，正文 2500—3000 字。

三、主要参考资料

[1] Limbus Company 中文灰机 Wiki. 状态效果、技能与拼点、攻击容量、人格信息等条目[EB/OL]. https://limbuscompany.huijiwiki.com
[2] Project Moon. Limbus Company[CP/DL]. 2023.（规则行为校验来源）
[3] MDN Web Docs. HTML、CSS 与 JavaScript 参考文档[EB/OL]. https://developer.mozilla.org/zh-CN/
[4] W3C. CSS Cascading and Inheritance Level 4[EB/OL]. https://www.w3.org/TR/css-cascade-4/
[5] Node.js 官方文档. vm 模块与脚本语法校验[EB/OL]. https://nodejs.org/docs/
[6] happy-dom. 轻量级 DOM 实现（用于计算样式等价性比对）[EB/OL]. https://github.com/capricorn86/happy-dom
"""

t2 = doc.add_table(rows=2, cols=1)
t2.style = 'Table Grid'
cell_text(t2.rows[0].cells[0], "任务书内容：(主要研究内容、基本要求、主要参考资料等)", HEI, 10.5, True)
cell_text(t2.rows[1].cells[0], CONTENT, SONG, 10.5, False)
set_col_widths(t2, [16.0])

doc.add_paragraph()
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
styled(p.add_run("毕业综合训练项目进度计划"), HEI, 12, True)
for line in ["1．期限：自 2026 年 9 月 20 日起至 2027 年 1 月 16 日", "2．具体进度安排："]:
    pp = doc.add_paragraph()
    pp.paragraph_format.space_after = Pt(4)
    styled(pp.add_run(line), SONG, 10.5)

PLAN = [
    ("1", "2026 年 9 月 20 日", "确定选题与技术路线，完成毕业综合训练项目任务书并提交教务系统"),
    ("2", "2026 年 10 月 10 日", "完成战斗规则的领域建模与数据格式规范设计，确定引擎接口边界"),
    ("3", "2026 年 11 月 10 日", "完成引擎内核（事件流程、条件/动作引擎、状态系统）的抽象与接口收口，提交项目初稿"),
    ("4", "2026 年 12 月 20 日", "完成可视化配置体系与自动化验证体系，实现文字冒险应用样例并迭代完善内容配置，提交项目修订稿"),
    ("5", "2026 年 12 月 25 日", "完成论文终稿与查重，参加毕业综合训练项目答辩"),
    ("6", "2027 年 1 月 4 日", "按答辩意见修改完善，提交终稿、查重报告等全套归档材料"),
]
t3 = doc.add_table(rows=1 + len(PLAN), cols=3)
t3.style = 'Table Grid'
for i, htxt in enumerate(["序号", "年 / 月 / 日", "计 划 完 成 内 容"]):
    cell_text(t3.rows[0].cells[i], htxt, HEI, 10.5, True, WD_ALIGN_PARAGRAPH.CENTER)
for r, (a, b, c) in enumerate(PLAN, start=1):
    cs = t3.rows[r].cells
    cell_text(cs[0], a, SONG, 10.5, False, WD_ALIGN_PARAGRAPH.CENTER)
    cell_text(cs[1], b, SONG, 10.5, False, WD_ALIGN_PARAGRAPH.CENTER)
    cell_text(cs[2], c, SONG, 10.5, False)
set_col_widths(t3, [1.6, 3.6, 10.8])

doc.save(OUT)
print("SAVED:", OUT, os.path.getsize(OUT))
