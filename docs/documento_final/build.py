import io
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas
from reportlab.lib.colors import white, HexColor

W, H = 612, 792
cover = PdfReader('cover.pdf')
ent = PdfReader('../CineConecta_Entrega_General.pdf')
req = PdfReader('../CineConecta_Requerimientos_y_Arquitectura.pdf')
pc = PdfReader('partec.pdf')

pages = [('cover', cover.pages[0])] + [('ent', p) for p in ent.pages[1:]] + [('req', p) for p in req.pages] + [('c', p) for p in pc.pages]

def overlay(n, kind):
    buf = io.BytesIO(); c = canvas.Canvas(buf, pagesize=(W, H))
    if kind == 'req':
        c.setFillColor(white); c.setStrokeColor(white)
        c.rect(255, 28, 102, 26, fill=1, stroke=0)
    if kind in ('req', 'c', 'cover'):
        c.setFillColor(HexColor('#222222')); c.setFont('Times-Roman', 10)
        c.drawCentredString(W / 2, 28 if kind != 'req' else 38, f'—{n}—')
    if kind == 'c':
        c.setFont('Times-Roman', 7.5); c.setFillColor(HexColor('#444444'))
        c.drawRightString(W - 54, H - 33, 'CINECONECTA: DOCUMENTO FINAL — PARTE C')
    c.save(); buf.seek(0)
    return PdfReader(buf).pages[0]

w = PdfWriter()
for i, (kind, p) in enumerate(pages, start=1):
    if kind != 'ent':
        p.merge_page(overlay(i, kind))
    w.add_page(p)
w.add_metadata({'/Title': 'CineConecta: Persistencia Políglota con PostgreSQL y MongoDB — Documento final', '/Author': 'Grupo 8 Technocumbia'})
with open('CineConecta_Documento_Final.pdf', 'wb') as f:
    w.write(f)
print(len(pages))
