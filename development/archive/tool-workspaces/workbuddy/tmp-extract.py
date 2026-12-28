import sys, os, zipfile, re, glob, json

BASE = r"E:\limbussimPro\其它\关于开展 2027 届毕业生学生毕业综合训练项目的通知(2)(1)"
OUT = r"E:\limbussimPro\.workbuddy\tmp-extract"
os.makedirs(OUT, exist_ok=True)

def docx_text(path):
    try:
        z = zipfile.ZipFile(path)
    except Exception as e:
        return "[ZIP ERR] %s" % e
    names = [n for n in z.namelist() if n.startswith('word/') and n.endswith('.xml')]
    parts = []
    for n in ['word/document.xml']:
        if n in z.namelist():
            xml = z.read(n).decode('utf-8', 'ignore')
            # tables: rows/cells
            xml = xml.replace('</w:tc>', ' | ')
            xml = xml.replace('</w:tr>', '\n')
            xml = xml.replace('</w:p>', '\n')
            xml = re.sub(r'<w:tab[^>]*/>', '\t', xml)
            xml = re.sub(r'<w:br[^>]*/>', '\n', xml)
            txt = re.sub(r'<[^>]+>', '', xml)
            parts.append(txt)
    return '\n'.join(parts)

def pdf_text(path):
    try:
        import pypdf
    except ImportError:
        return None
    r = pypdf.PdfReader(path)
    out = []
    for i, p in enumerate(r.pages):
        out.append("=== PAGE %d ===" % (i+1))
        out.append(p.extract_text() or '')
    return '\n'.join(out)

for root, dirs, files in os.walk(BASE):
    for f in files:
        p = os.path.join(root, f)
        rel = os.path.relpath(p, BASE)
        safe = rel.replace('\\', '__').replace('/', '__')
        if f.endswith('.docx'):
            t = docx_text(p)
        elif f.endswith('.pdf'):
            t = pdf_text(p)
            if t is None:
                t = '[need pypdf]'
        else:
            continue
        with open(os.path.join(OUT, safe + '.txt'), 'w', encoding='utf-8') as fh:
            fh.write(t)
        print("OK", safe, len(t))
