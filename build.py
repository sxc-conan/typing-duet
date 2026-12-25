"""Assemble the offline page. Run with Python 3.9+ and no extra dependencies."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / 'src'

def build():
    page = (SRC / 'stage.html').read_text(encoding='utf-8')
    for slot, file in [('CSS', 'style.css'), ('ENGINE', 'engine.js'),
                       ('PAINT', 'paint.js'), ('UI', 'ui.js')]:
        page = page.replace('@@' + slot + '@@', (SRC / file).read_text(encoding='utf-8'))
    bank = json.loads((SRC / 'bank.json').read_text(encoding='utf-8'))
    page = page.replace('@@BANK@@', json.dumps(bank, separators=(',', ':')))
    target = ROOT / 'docs' / 'index.html'
    target.parent.mkdir(exist_ok=True)
    target.write_text(page, encoding='utf-8')
    return target

if __name__ == '__main__':
    print(build().name)
