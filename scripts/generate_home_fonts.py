#!/usr/bin/env python3
"""Vendor original fonts, with a conservative icon subset and complete fallback."""
import hashlib
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DESTINATION = ROOT / 'assets/fonts'
USER_AGENT = 'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Mobile Safari/537.36'
SOURCES = [
    'https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;700;800&family=Rajdhani:wght@400;500;600;700&display=swap',
    # The app uses wght400 everywhere; retain the complete FILL axis and all icons.
    'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@400,0..1&display=swap',
]
CODEPOINTS_URL = 'https://raw.githubusercontent.com/google/material-design-icons/master/variablefont/MaterialSymbolsOutlined%5BFILL%2CGRAD%2Copsz%2Cwght%5D.codepoints'


def collect_icon_names(root, codepoints):
    names = {}
    for line in codepoints.splitlines():
        parts = line.split()
        if len(parts) == 2 and re.fullmatch(r'[a-z0-9_]+', parts[0]) and re.fullmatch(r'[0-9a-f]+', parts[1]):
            names[parts[0]] = int(parts[1], 16)
    used = set()
    for pattern in ('*.html', '*.js', 'js/**/*.js', 'js/**/*.mjs', 'css/*.css'):
        for source in root.glob(pattern):
            if '/vendor/' in source.as_posix() or '.min.' in source.name or source.name == 'icon-names.js':
                continue
            text = source.read_text(encoding='utf-8')
            used.update(set(re.findall(r'[a-z0-9_]+', text)) & names.keys())
            points = {int(value, 16) for value in re.findall(r'(?:&#x|\\u)([0-9a-fA-F]{4,6});?', text)}
            used.update(name for name, point in names.items() if point in points or chr(point) in text)
    if not used:
        raise ValueError('No hay iconos verificables; se conserva la fuente publicada')
    return sorted(used)


def download(url):
    with urlopen(Request(url, headers={'User-Agent': USER_AGENT}), timeout=60) as response:
        return response.read()


def main():
    DESTINATION.mkdir(parents=True, exist_ok=True)
    codepoints = download(CODEPOINTS_URL).decode('utf-8')
    icon_names = collect_icon_names(ROOT, codepoints)
    sources = [SOURCES[0], SOURCES[1] + '&icon_names=' + ','.join(icon_names)]
    complete_css = download(SOURCES[1]).decode('utf-8')
    complete_url = re.search(r'url\((https://fonts\.gstatic\.com/[^)]+)\)', complete_css)[1]
    complete = download(complete_url)
    if not complete.startswith(b'wOF2') or len(complete) > 500000:
        raise ValueError('Fuente completa de respaldo inválida')
    complete_digest = hashlib.sha256(complete).hexdigest()
    complete_name = f'pth-{complete_digest[:16]}.woff2'
    (DESTINATION / complete_name).write_bytes(complete)
    output, files, known = [], [], {}
    for source in sources:
        css = download(source).decode('utf-8')
        if '@font-face' not in css:
            raise ValueError('Google Fonts no devolvió una hoja de fuentes válida')
        for block in re.findall(r'@font-face\s*\{[^}]+\}', css):
            family = re.search(r"font-family:\s*'([^']+)'", block)[1]
            for url in re.findall(r'url\((https://fonts\.gstatic\.com/[^)]+)\)', block):
                if url in known:
                    continue
                content = download(url)
                if not content.startswith(b'wOF2') or len(content) > 500000:
                    raise ValueError('Fuente WOFF2 inválida o sin optimizar')
                digest = hashlib.sha256(content).hexdigest()
                name = f'pth-{digest[:16]}.woff2'
                (DESTINATION / name).write_bytes(content)
                local = '/assets/fonts/' + name
                known[url] = local
                files.append({'family': family, 'source': url, 'local': local, 'sha256': digest, 'bytes': len(content), 'latin': 'U+0000-00FF' in block})
        for url, local in known.items():
            css = css.replace(url, local)
        if 'url(https:' in css:
            raise ValueError('Queda una fuente externa sin verificar')
        output.append(css)
    full_path = '/assets/fonts/' + complete_name
    output.append("@font-face{font-family:'PTH Material Symbols Full';font-style:normal;font-weight:400;font-display:swap;src:url(" + full_path + ") format('woff2')}\n.material-symbols-outlined.pth-icon-full{font-family:'PTH Material Symbols Full'!important}\n")
    files.append({'family': 'PTH Material Symbols Full', 'source': complete_url, 'local': full_path, 'sha256': complete_digest, 'bytes': len(complete), 'role': 'fallback'})
    licenses = {
        'Rajdhani-OFL.txt': 'https://raw.githubusercontent.com/google/fonts/main/ofl/rajdhani/OFL.txt',
        'Material-Symbols-LICENSE.txt': 'https://raw.githubusercontent.com/google/material-design-icons/master/LICENSE',
    }
    for name, url in licenses.items():
        license_text = download(url).decode('utf-8')
        (DESTINATION / name).write_text('\n'.join(line.rstrip() for line in license_text.splitlines()) + '\n', encoding='utf-8')
    (ROOT / 'css/home-fonts.css').write_text('/* Generated by scripts/generate_home_fonts.py; source/licences: assets/fonts. */\n' + '\n'.join(output), encoding='utf-8')
    (DESTINATION / 'home-font-sources.json').write_text(json.dumps({'css_sources': sources, 'codepoints_source': CODEPOINTS_URL, 'codepoints_sha256': hashlib.sha256(codepoints.encode()).hexdigest(), 'files': files}, indent=2) + '\n', encoding='utf-8')
    points = dict(line.split() for line in codepoints.splitlines() if len(line.split()) == 2)
    characters = sorted({chr(int(points[name], 16)) for name in icon_names})
    (ROOT / 'js/icon-names.js').write_text('// Generated by scripts/generate_home_fonts.py; no user data.\nwindow.PTHIconNames=Object.freeze(' + json.dumps({'names': icon_names, 'characters': characters}, ensure_ascii=True, separators=(',', ':')) + ');\n', encoding='utf-8')
    print(json.dumps({'files': len(files), 'bytes': sum(f['bytes'] for f in files), 'preload': next(f['local'] for f in files if f['family'] == 'Manrope' and f['latin'])}))


if __name__ == '__main__':
    main()
