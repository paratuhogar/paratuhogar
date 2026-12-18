"""Build the small first-view set from the licensed local Material Symbols font.

Run with fonttools[woff] from repository root when the icon list changes.
The existing larger subsets remain the fallback for all other glyphs.
"""
import re
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
source = (root / 'js/icon-font.js').read_text()
names = set(re.search(r"const initial = new Set\('([^']+)'\.split", source)[1].split())
css = (root / 'css/home-fonts.css').read_text()
font_path = re.search(r"font-family:'PTH Material Symbols Full';[^}]*src:url\(/([^)]+)", css)[1]
font = TTFont(root / font_path, recalcTimestamp=False)
chars = {name: chr(cp) for cp, name in font.getBestCmap().items() if cp < 128}
found = set()
for lookup in font['GSUB'].table.LookupList.Lookup:
    for subtable in lookup.SubTable:
        table = getattr(subtable, 'ExtSubTable', subtable)
        if not hasattr(table, 'ligatures'):
            continue
        for first, records in list(table.ligatures.items()):
            keep = []
            for lig in records:
                name = ''.join(chars.get(g, '?') for g in [first, *lig.Component])
                if name in names:
                    found.add(name)
                    keep.append(lig)
            if keep:
                table.ligatures[first] = keep
            else:
                del table.ligatures[first]
if names - found:
    raise ValueError('Missing ligatures: ' + ', '.join(sorted(names - found)))
selection = subset.Subsetter()
selection.populate(text=''.join(sorted(names)))
selection.subset(font)
font.save(root / 'assets/fonts/store-icons.woff2')
