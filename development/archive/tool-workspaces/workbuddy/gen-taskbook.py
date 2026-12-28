# -*- coding: utf-8 -*-
"""按学校官方模板（附件2 毕业综合训练项目任务书）生成填写稿 .docx"""
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn

OUT_DIR = r"E:\limbussimPro\其它"
OUT = os.path.join(OUT_DIR, "毕业综合训练项目任务书-填写稿.docx")

SONG = "宋体"
HEI = "黑体"


def styled(run, name=SONG, size=10.5, bold=False):
    run.font.name = name
    run.font.size = Pt(size)
    run.font.bold = bold
    run._element.rPr.rFonts.set(qn('w:eastAsia'), name)
    return run


def cell_text(cell, text, name=SONG, size=10.5, bold=False, align=None, first=True):
    """写入单元格；多行用 \n 分隔，首行复用已有段落"""
    lines = text.split("\n")
    for i, line in enumerate(lines):
        if i == 0 and first and cell.paragraphs and not cell.paragraphs[0].text:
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

# 页面：A4 + 常规页边距
sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21), Cm(29.7)
sec.left_margin = sec.right_margin = Cm(2.5)
sec.top_margin = sec.bottom_margin = Cm(2.5)

# 正文默认字体
style = doc.styles['Normal']
style.font.name = SONG
style.font.size = Pt(10.5)
style.element.rPr.rFonts.set(qn('w:eastAsia'), SONG)

# ---------- 标题 ----------
h = doc.add_paragraph()
h.alignment = WD_ALIGN_PARAGRAPH.CENTER
h.paragraph_format.space_after = Pt(14)
styled(h.add_run("广东工程职业技术学院毕业综合训练项目任务书"), HEI, 16, True)

# ---------- 表一：基本信息 ----------
t1 = doc.add_table(rows=4, cols=4)
t1.style = 'Table Grid'
t1.alignment = WD_TABLE_ALIGNMENT.CENTER

rows1 = [
    ("题　　目", "基于纯前端 Web 技术的《边狱公司》战斗规则模拟器设计与实现", None, None),
    ("题目类型", "□论文　　☑项目（☑个人　□小组）", None, None),
    ("学生姓名", "", "专业班级", ""),
    ("学　　号", "", "", ""),
]
for r, (c0, c1, c2, c3) in enumerate(rows1):
    cells = t1.rows[r].cells
    if c2 is None:                       # 右侧三格合并
        cells[1].merge(cells[3])
        cell_text(cells[0], c0, HEI, 10.5, True, WD_ALIGN_PARAGRAPH.CENTER)
        cell_text(cells[1], c1, SONG, 10.5, False)
    else:
        cell_text(cells[0], c0, HEI, 10.5, True, WD_ALIGN_PARAGRAPH.CENTER)
        cell_text(cells[1], c1)
        cell_text(cells[2], c2, HEI, 10.5, True, WD_ALIGN_PARAGRAPH.CENTER)
        cell_text(cells[3], c3)
set_col_widths(t1, [2.6, 5.5, 2.6, 5.3])

# ---------- 表二：任务书内容 ----------
CONTENT_MAIN = """一、主要研究内容

1．回合制战斗规则的建模与实现
（1）拼点（Clash）机制：双方各出一枚硬币比较威力，强者抵消弱者并继续结算，直至一方硬币耗尽或平局判负，研究抵消顺序与胜负判定规则。
（2）硬币机制：硬币正反面的随机判定、加算硬币与减算硬币的差异、硬币威力提升/降低，以及"命中时""暴击时""拼点胜利时"等触发词体系。
（3）行动顺序与守备：按速度值决定行动次序、同值随机排序；格挡、闪避、反击三类守备技能的反击结算。
（4）攻击容量（多目标技能）：主要目标拼点、次要目标追加结算与守备应对、目标选取规则。

2．状态效果系统的建模
以《Limbus Company》中文灰机 Wiki 的状态库表（1424 行）为数据源，建立"层数×强度×持续回合"三轴模型，覆盖流血、烧伤、震颤（含回响、崩坏、裂痕、灼热、转化 5 个变体）、破裂、沉沦、呼吸法、麻痹、易损、脆弱、守护、迅捷等 120 余种状态；研究其消耗与衰减口径的分类规律（受击消耗型、持续回合型、本回合内型、引爆消耗型），纠正原始实现中与 Wiki 原文不符的"每回合自动减层"逻辑。

3．人格与技能数据层
（1）单位（人格）数据结构：生命、理智、抗性（斩击/突刺/打击 × 罪孽属性）、速度与技能组。
（2）技能与硬币数据结构：技能类型、技能等级、攻击容量、技能效果与硬币效果。
（3）被动与规则引擎：人格被动、战斗被动、支援被动，以及"条件—动作"（Condition-Action）驱动的通用效果引擎，使机制描述可数据化配置而非硬编码。

4．可视化编辑系统
实现单位编辑器、状态逻辑编辑器、数据管理中心与积木式技能编辑器，做到"引擎中已实现的每一项机制都能被编辑和查看"；积木式编辑器按 Wiki 的语序把效果拼装为自然语句，降低配置门槛。

5．数据持久化与导入导出
实现本地 JSON 文件的导入导出（含文件上传、结构校验、按名称去重）与浏览器本地存储保存自定义内容。

6．前端工程质量保障
研究在零构建、零框架、经典脚本全局作用域架构下的可维护性问题；自建自动化验证门禁：27 个验证器（状态、技能、被动、恐慌、样式、音乐等）、多预设多场次战斗矩阵（自动检出"战斗未结束"与运行异常）、静态审计脚本（编辑器覆盖率、动作生效、技能留痕）；并完成 CSS 样式外提改造，用计算样式级逐元素比对证明"视觉零变化"。

二、基本要求

1．纯前端实现：仅使用 HTML/CSS/JavaScript，不依赖后端服务与第三方框架，可离线直接运行。
2．数据可追溯：所有机制与数值以《Limbus Company》中文灰机 Wiki 原文为唯一依据，来源可查；Wiki 未收录者登记为待核项，不以主观推断填充。
3．可编辑性：已实现的机制均可在可视化编辑器中配置与查看。
4．可回归：建立自动化验证门禁，每次修改后须全部通过，防止功能静默失效。
5．格式规范：按《毕业综合训练项目写作格式要求》（附件 5）排版，正文 2500—3000 字。

三、主要参考资料

[1] Limbus Company 中文灰机 Wiki. 状态效果、技能与拼点、攻击容量、人格信息等条目[EB/OL]. https://limbuscompany.huijiwiki.com
[2] Project Moon. Limbus Company[CP/DL]. 2023.（机制行为校验来源）
[3] MDN Web Docs. HTML、CSS 与 JavaScript 参考文档[EB/OL]. https://developer.mozilla.org/zh-CN/
[4] W3C. CSS Cascading and Inheritance Level 4[EB/OL]. https://www.w3.org/TR/css-cascade-4/
[5] Node.js 官方文档. vm 模块与脚本语法校验[EB/OL]. https://nodejs.org/docs/
[6] happy-dom. 轻量级 DOM 实现（用于计算样式比对）[EB/OL]. https://github.com/capricorn86/happy-dom
"""

t2 = doc.add_table(rows=2, cols=1)
t2.style = 'Table Grid'
cell_text(t2.rows[0].cells[0], "任务书内容：(主要研究内容、基本要求、主要参考资料等)", HEI, 10.5, True)
cell_text(t2.rows[1].cells[0], CONTENT_MAIN, SONG, 10.5, False)
set_col_widths(t2, [16.0])

# ---------- 进度计划 ----------
doc.add_paragraph()
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
styled(p.add_run("毕业综合训练项目进度计划"), HEI, 12, True)

for line in [
    "1．期限：自 2026 年 9 月 20 日起至 2027 年 1 月 16 日",
    "2．具体进度安排：",
]:
    pp = doc.add_paragraph()
    pp.paragraph_format.space_after = Pt(4)
    styled(pp.add_run(line), SONG, 10.5)

PLAN = [
    ("1", "2026 年 9 月 20 日", "确定选题与技术路线，完成毕业综合训练项目任务书并提交教务系统"),
    ("2", "2026 年 10 月 10 日", "完成战斗核心规则（拼点、硬币、行动顺序、攻击容量）的梳理与建模，整理 Wiki 数据源"),
    ("3", "2026 年 11 月 10 日", "完成状态效果系统与人格/技能数据层的实现，提交项目初稿"),
    ("4", "2026 年 12 月 20 日", "完成可视化编辑系统与数据导入导出，补齐自动化验证门禁，提交项目修订稿"),
    ("5", "2026 年 12 月 25 日", "完成论文终稿与查重，参加毕业综合训练项目答辩"),
    ("6", "2027 年 1 月 4 日", "按答辩意见修改完善，提交终稿、查重报告等全套归档材料"),
]
t3 = doc.add_table(rows=1 + len(PLAN), cols=3)
t3.style = 'Table Grid'
hdr = t3.rows[0].cells
for i, htxt in enumerate(["序号", "年 / 月 / 日", "计 划 完 成 内 容"]):
    cell_text(hdr[i], htxt, HEI, 10.5, True, WD_ALIGN_PARAGRAPH.CENTER)
for r, (a, b, c) in enumerate(PLAN, start=1):
    cs = t3.rows[r].cells
    cell_text(cs[0], a, SONG, 10.5, False, WD_ALIGN_PARAGRAPH.CENTER)
    cell_text(cs[1], b, SONG, 10.5, False, WD_ALIGN_PARAGRAPH.CENTER)
    cell_text(cs[2], c, SONG, 10.5, False)
set_col_widths(t3, [1.6, 3.6, 10.8])

doc.save(OUT)
print("SAVED:", OUT, os.path.getsize(OUT), "bytes")
