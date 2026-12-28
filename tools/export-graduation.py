"""Regenerate the editable graduation draft from its Markdown source; no personal details are invented."""
from pathlib import Path
import re
from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

root=Path(__file__).resolve().parents[1]
folder=root/'docs/graduation'
lines=(folder/'毕业设计正文.md').read_text(encoding='utf-8').splitlines()
title=lines[0].removeprefix('# ')
doc=Document()
def setup(section):
    section.page_width=Cm(21);section.page_height=Cm(29.7)
    section.top_margin=Cm(2.5);section.bottom_margin=Cm(2.5)
    section.left_margin=Cm(2.7);section.right_margin=Cm(2.5)
    section.footer_distance=Cm(1.3)
setup(doc.sections[0])
def style_font(style, east, size, bold=False):
    style.font.name='Times New Roman';style.font.size=Pt(size);style.font.bold=bold
    style.font.color.rgb=RGBColor(0,0,0)
    fonts=style.element.get_or_add_rPr().rFonts
    for key in ('asciiTheme','hAnsiTheme','eastAsiaTheme','cstheme'):
        fonts.attrib.pop(qn('w:'+key),None)
    fonts.set(qn('w:eastAsia'),east)
def style(name,east,size,bold=False):
    styles=doc.styles
    if name not in styles: styles.add_style(name,WD_STYLE_TYPE.PARAGRAPH)
    st=styles[name];style_font(st,east,size,bold)
    return st.paragraph_format
f=style('Normal','宋体',10.5)
f.first_line_indent=Pt(21);f.line_spacing=1.25;f.space_after=Pt(0);f.space_before=Pt(0);f.widow_control=True
f=style('Heading 1','宋体',12,True)
f.first_line_indent=Pt(0);f.space_before=Pt(10);f.space_after=Pt(4);f.keep_with_next=True
f=style('Heading 2','宋体',10.5,True)
f.first_line_indent=Pt(0);f.space_before=Pt(6);f.space_after=Pt(2);f.keep_with_next=True
f=style('Title','黑体',18,True)
f.first_line_indent=Pt(0);f.space_before=Pt(12);f.space_after=Pt(12);f.keep_with_next=True
for border in doc.styles['Title'].element.xpath('./w:pPr/w:pBdr/w:bottom'):border.set(qn('w:val'),'nil')
f=style('Abstract Body','宋体',12);f.first_line_indent=Pt(24);f.line_spacing=1.5;f.space_after=Pt(8)
f=style('Abstract Keywords','黑体',12,True);f.first_line_indent=Pt(0);f.line_spacing=1.5;f.space_before=Pt(8)
f=style('Cover Field','宋体',14);f.first_line_indent=Pt(0);f.space_after=Pt(15);f.line_spacing=1.5
f=style('TOC Entry','宋体',12);f.first_line_indent=Pt(0);f.line_spacing=1.5;f.space_after=Pt(7)
f.tab_stops.add_tab_stop(Cm(15.3),WD_TAB_ALIGNMENT.RIGHT,WD_TAB_LEADER.DOTS)
f=style('Reference Text','宋体',10.5);f.first_line_indent=Pt(0);f.line_spacing=1.25;f.space_after=Pt(3)
f=style('Footer','宋体',10.5);f.first_line_indent=Pt(0)
def add(text,sty='Normal',center=False):
    p=doc.add_paragraph(text,sty)
    if center:p.alignment=WD_ALIGN_PARAGRAPH.CENTER
    return p
def heading(text):return add(text,'Title',True)
p=heading('广东工程职业技术学院')
p.paragraph_format.space_before=Pt(70)
heading('毕业综合训练项目')
p=add('（封面占位稿，须替换为学校正式封面）','Cover Field',True)
p=add(title,'Cover Field',True);p.paragraph_format.space_before=Pt(25);p.paragraph_format.space_after=Pt(32)
for label,value in [('年级','2027届'),('专业','________________'),('教育层次','________________'),('学生姓名','________________'),('学号','________________'),('指导教师','________________'),('完成日期','________________')]:
    add(label+'：'+value,'Cover Field',True)
sec=doc.add_section(WD_SECTION.NEW_PAGE);setup(sec)
sec.footer.is_linked_to_previous=False
num=OxmlElement('w:pgNumType');num.set(qn('w:start'),'1');sec._sectPr.append(num)
p=sec.footer.paragraphs[0];p.style='Footer';p.alignment=WD_ALIGN_PARAGRAPH.CENTER
field=OxmlElement('w:fldSimple');field.set(qn('w:instr'),'PAGE');p._p.append(field)
heading('目录')
# Static page numbers are updated against the actual rendered draft. Headings remain editable.
toc=[('内容摘要 / Abstract',2),('一、项目背景与需求分析',3),('二、项目开发过程',3),('三、总体架构与数据模型',3),('四、核心功能与算法实现',4),('五、系统测试与结果',5),('六、总结与展望',5),('参考文献',6),('致谢',7)]
import sys,json
if len(sys.argv)>1: toc=json.loads(Path(sys.argv[1]).read_text())
for name,page in toc:add(f'{name}\t{page}','TOC Entry')
doc.add_page_break();mode=''
for line in lines[1:]:
    line=line.strip()
    if not line or line.startswith('>') or line.startswith('广东工程职业技术学院'):continue
    if line.startswith('## '):
        mode=line[3:]
        if mode=='内容摘要': heading('内容摘要')
        elif mode=='Abstract':
            p=heading('Abstract');p.paragraph_format.space_before=Pt(14)
        elif mode=='正文':
            doc.add_page_break();heading(title.replace('——','\n——'))
        elif mode=='参考文献':
            doc.add_page_break();add('参考文献','Heading 1')
        elif mode=='致谢':doc.add_page_break();heading('致谢')
        continue
    if line.startswith('### '):add(line[4:],'Heading 1');continue
    if re.match(r'^（[一二三四五六七八九十]+）',line):add(line,'Heading 2');continue
    if line.startswith('**'):add(line.replace('**',''),'Abstract Keywords');continue
    if mode in ('内容摘要','Abstract','致谢'):add(line,'Abstract Body')
    elif mode=='参考文献':add(line,'Reference Text')
    else:add(line)
doc.core_properties.title=title
doc.core_properties.subject='毕业综合训练项目正文稿'
doc.core_properties.author=''
doc.save(folder/'毕业设计正文.docx')
