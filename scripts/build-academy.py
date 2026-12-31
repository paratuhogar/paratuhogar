"""Render only the public teaching material sent by check-academy.mjs."""
import json
import sys
from datetime import date

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen.canvas import Canvas

data = json.load(sys.stdin)
lessons = data['lessons']
day = date.fromisoformat(data['updatedAt'])
month = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split()[day.month - 1]
edition = f"{day.day} de {month} de {day.year}   /   Rev. {data['revision'].split('.')[-1]}"
w, h = A4
pdf = Canvas(sys.stdout.buffer, pagesize=A4, pageCompression=1, invariant=1, lang='es')
pdf.setAuthor('Para Tu Hogar')
pdf.setTitle('Academia Para Tu Hogar | Guía para comerciales')
pdf.setSubject('Academia ' + data['revision'] + ' / ' + data['lessonsSha256'])
navy, blue, white, gray = '#0E2A50', '#1456B6', '#FFFFFF', '#3C5574'
mint, pale, green = '#DEF7EF', '#EDF4FE', '#06644B'
regular, bold = 'Helvetica', 'Helvetica-Bold'


def rect(left, top, width, height, color, r=0):
    pdf.setFillColor(HexColor(color))
    pdf.roundRect(left, h - top - height, width, height, r, fill=1, stroke=0)


def text(x, y, label, size, color=navy, font=regular, align='left'):
    pdf.setFillColor(HexColor(color))
    pdf.setFont(font, size)
    width = stringWidth(label, font, size)
    if align == 'right':
        x -= width
    if align == 'center':
        x -= width / 2
    assert x >= 0 and x + width < w, label
    pdf.drawString(x, h - y, label)


def wrap(x, y, label, width, size, leading, color=navy, font=regular):
    line = ''
    for word in label.split():
        if stringWidth((line + ' ' + word).strip(), font, size) > width:
            text(x, y, line, size, color, font)
            line = ''
            y += leading
        line = (line + ' ' + word).strip()
    text(x, y, line, size, color, font)
    return y


def jump(dest, x, y, width, height):
    pdf.linkAbsolute('', dest, (x, h - y - height, x + width, h - y), thickness=0)


def footer(n):
    rect(38, 787, w - 76, 1, '#D5E1EF')
    text(38, 812, edition, 11, gray)
    text(w - 38, 812, f"{n}  /  {total}", 12, blue, bold, 'right')
    pdf.showPage()


# Extra index pages appear automatically as the curriculum grows.
sections = []
rows = []
offset = 0
for i, item in enumerate(lessons, 1):
    new_group = not rows or item['group'] != rows[-1][1]['group']
    if offset + (28 if new_group else 0) + 20 > 597:
        sections.append(rows)
        rows, offset, new_group = [], 0, True
    if new_group:
        offset += 28
    rows.append((i, item, new_group, offset))
    offset += 20
sections.append(rows)
total = len(sections) + len(lessons)
for n, rows in enumerate(sections, 1):
    pdf.bookmarkPage('index' + str(n))
    pdf.addOutlineEntry('Índice' + (f' {n}' if len(sections) > 1 else ''), 'index' + str(n))
    rect(0, 0, w, 150, navy)
    text(38, 36, 'PARA TU HOGAR    /    GUÍA PARA COMERCIALES', 12, '#A4EBD7', bold)
    text(38, 78, 'Academia Para Tu Hogar', 34, white, bold)
    text(38, 109, 'Toca un tema para ver sus pasos. En la web, entra en Más y abre la Academia.', 13, white)
    text(38, 130, 'Las opciones disponibles dependen de los permisos de tu cuenta.', 13, white)
    for i, item, start, offset in rows:
        item['index'] = 'index' + str(n)
        y = 180 + offset
        if start:
            text(38, y - 23, item['group'].upper(), 12, blue, bold)
        text(38, y, f'{i:02}', 12, gray, bold)
        text(69, y, item['title'], 14, navy, bold)
        text(w - 38, y, str(i + len(sections)), 13, blue, bold, 'right')
        jump(item['id'], 38, y - 16, w - 76, 20)
    if n < len(sections):
        text(w - 38, 775, 'Más temas  >', 12, blue, bold, 'right')
        jump('index' + str(n + 1), w - 145, 758, 107, 24)
    footer(n)

for i, item in enumerate(lessons, 1):
    pdf.bookmarkPage(item['id'])
    pdf.addOutlineEntry(item['title'], item['id'])
    rect(0, 0, w, 6, blue)
    text(38, 40, 'Academia Para Tu Hogar', 15, blue, bold)
    rect(w - 154, 18, 116, 33, pale, 12)
    text(w - 96, 39, 'Volver al índice', 12, blue, bold, 'center')
    jump(item['index'], w - 154, 18, 116, 33)
    text(38, 90, f"GUÍA {i:02}    /    {item['group'].upper()}", 12, blue, bold)
    end = wrap(38, 127, item['title'], w - 76, 26, 30, navy, bold)
    if item['requires']:
        text(38, end + 24, 'Sigue esta guía si la opción aparece en tu cuenta.', 13, gray)
        end += 24
    top = end + 47
    gap = 29 if len(item['steps']) == 5 else 40
    for j, (label, body, *_) in enumerate(item['steps'], 1):
        rect(38, top - 18, 29, 29, pale, 14)
        text(52.5, top + 2, str(j), 14, blue, bold, 'center')
        text(80, top + 2, label, 17, navy, bold)
        top = wrap(80, top + 25, body, w - 118, 14, 19, gray) + gap
    assert top - gap < 591, item['title']
    rect(38, 609, w - 76, 155, mint, 16)
    text(58, 637, 'COMPRUEBA LO APRENDIDO', 11, green, bold)
    question, answer, _, reason = item['quiz']
    y = wrap(58, 663, question, w - 116, 15, 18, navy, bold)
    y = wrap(58, y + 23, answer + '.', w - 116, 14, 17, green, bold)
    y = wrap(58, y + 22, reason, w - 116, 13, 17, gray)
    assert y <= 751, question
    footer(i + len(sections))

pdf.save()
