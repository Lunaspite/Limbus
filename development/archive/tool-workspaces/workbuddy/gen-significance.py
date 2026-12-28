# -*- coding: utf-8 -*-
"""一页纸《选题意义说明》—— 供学生向指导老师论证选题价值"""
import os
from docx import Document
from docx.shared import Pt, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn

OUT = r"E:\limbussimPro\其它\选题意义说明（给指导老师）.docx"
SONG, HEI = "宋体", "黑体"


def styled(run, name=SONG, size=10.5, bold=False):
    run.font.name = name
    run.font.size = Pt(size)
    run.font.bold = bold
    run._element.rPr.rFonts.set(qn('w:eastAsia'), name)
    return run


def para(doc, text, name=SONG, size=10.5, bold=False, indent=True, align=None,
         space_before=0, space_after=4):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.3
    if indent:
        p.paragraph_format.first_line_indent = Pt(size * 2)
    if align is not None:
        p.alignment = align
    styled(p.add_run(text), name, size, bold)
    return p


def h2(doc, text):
    return para(doc, text, HEI, 12, True, indent=False, space_before=10, space_after=4)


doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21), Cm(29.7)
sec.left_margin = sec.right_margin = Cm(2.5)
sec.top_margin = sec.bottom_margin = Cm(2.2)

st = doc.styles['Normal']
st.font.name = SONG
st.font.size = Pt(10.5)
st.element.rPr.rFonts.set(qn('w:eastAsia'), SONG)

h = doc.add_paragraph()
h.alignment = WD_ALIGN_PARAGRAPH.CENTER
h.paragraph_format.space_after = Pt(10)
styled(h.add_run("毕业综合训练项目选题意义说明"), HEI, 16, True)
sub = doc.add_paragraph()
sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
sub.paragraph_format.space_after = Pt(8)
styled(sub.add_run("（供指导老师审阅参考　·　非提交表格）"), SONG, 9)

para(doc, "选题：《基于纯前端 Web 技术的可配置回合制战斗规则引擎设计与实现》",
     HEI, 10.5, True, indent=False, space_after=8)

h2(doc, "一、一句话定位")
para(doc, "本课题的核心不是\u201c做一款游戏\u201d，而是把一份高度复杂的规则文档，"
          "变成一套**可执行、可配置、可自动验证**的软件系统。所选游戏庞大的规则体系"
          "（120 余种状态效果、1424 行外部数据表）仅作为该系统的\u201c高复杂度压力测试案例\u201d。")

h2(doc, "二、技术内核与实际工程场景的同构性")
para(doc, "本课题的每一个技术模块，在企业级软件开发中都有直接对应的成熟场景：", indent=True)

rows = [
    ("本课题实现的模块", "实际工程中的对应场景"),
    ("条件—动作规则引擎（17 类条件 / 57 种动作）", "银行风控规则、保险核保、工单审批流引擎"),
    ("状态三轴建模（层数×强度×持续回合）与衰减语义分类", "订单状态流转、设备运维告警、会员权益系统"),
    ("数据驱动 + JSON 数据格式规范 + 可视化配置", "低代码 / 配置化平台的核心思想"),
    ("27 个自动化验证器 + 战斗矩阵回归门禁", "企业级自动化回归测试与质量门禁"),
    ("将自然语言规则翻译为可执行配置", "需求分析 → 系统实现的工程化落地能力"),
]
t = doc.add_table(rows=len(rows), cols=2)
t.style = 'Table Grid'
t.alignment = WD_TABLE_ALIGNMENT.CENTER
for i, (a, b) in enumerate(rows):
    ca, cb = t.rows[i].cells
    bold = (i == 0)
    para_cell = lambda c, s: styled(c.paragraphs[0].add_run(s), HEI if bold else SONG, 9.5, bold)
    ca.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER if bold else WD_ALIGN_PARAGRAPH.LEFT
    para_cell(ca, a)
    para_cell(cb, b)
for row in t.rows:
    row.cells[0].width = Cm(8.2)
    row.cells[1].width = Cm(7.8)

h2(doc, "三、可交付与可复用成果")
for i, s in enumerate([
    "一套可运行的战斗规则引擎（纯前端、零第三方依赖、可离线运行）；",
    "一份描述战斗规则的 JSON 数据格式规范；",
    "一套可视化配置工具（含积木式编辑器，非开发者亦可配置规则）；",
    "一套自动化验证体系（含 27 个验证器与多场次战斗矩阵，方法可迁移至任意规则类系统）；",
    "一个可玩的文字冒险关卡样例（作为引擎的应用验证）。",
], start=1):
    para(doc, "（%d）%s" % (i, s), indent=True, space_after=2)

h2(doc, "四、为什么选择游戏规则作为压力测试案例")
for i, s in enumerate([
    "复杂度足够：状态数量与条件动作组合规模庞大，是检验\u201c可配置架构\u201d是否真正成立的最佳测试集；",
    "有客观对错：规则正确性可逐条对照外部公开数据源核验，避免了\u201c自己定标准自己验收\u201d；",
    "有真实需求：该规则体系玩家理解成本极高，本系统可作为教学与数值验证工具，存在真实用户；",
    "无版权风险：引擎内核不包含任何特定作品专有名词与美术素材，素材与剧本均为可替换的外部资源。",
], start=1):
    para(doc, "（%d）%s" % (i, s), indent=True, space_after=2)

h2(doc, "五、教学与实训价值")
para(doc, "本系统可直接作为\u201c复杂规则系统\u201d的教学演示工具。项目已实现把任意一条效果配置"
          "还原为自然语言语句的接口（effectSentence / describeSkill / describeStatus），"
          "可进一步扩展为\u201c结算过程教学模式\u201d——逐条展示每次结算命中了哪条规则、"
          "哪个状态因何衰减，符合虚拟仿真实训\u201c过程可见、规则可解释\u201d的要求。")

h2(doc, "六、答辩参考话术")
para(doc, "若被问\u201c这个课题有什么实际意义\u201d，可回答：")
para(doc, "\u201c这个项目要解决的问题是：如何把一份由人撰写的、非常复杂的规则说明书，"
          "变成机器能够自动执行、并且能自动检查自己有没有做错的系统。游戏只是这套规则的载体，"
          "同一套架构拿去做审批流、风控规则或调度策略，是同一种东西。\u201d")

doc.save(OUT)
print("SAVED:", OUT, os.path.getsize(OUT))
