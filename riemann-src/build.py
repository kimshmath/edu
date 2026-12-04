#!/usr/bin/env python3
"""Build the single-file chapter riemann-balance-ko.html from this folder (head.html, body.html, hero.js, app.js).

   python3 riemann-src/build.py                      release build, written to the top of the repository
   python3 riemann-src/build.py /tmp/page.html       release build somewhere else
   python3 riemann-src/build.py /tmp/t.html --test   keeps the lines marked /*@test*/ (hooks for headless checks)

   Needs node with the katex package (formulas are typeset at build time): npm install katex@0.16.9,
   or point KATEX_DIR at a node_modules folder that has it."""
import re, sys, pathlib, subprocess
SRC = pathlib.Path(__file__).resolve().parent
args = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT = pathlib.Path(args[0]) if args else SRC.parent / 'riemann-balance-ko.html'
TEST = '--test' in sys.argv
WJ = '⁠'  # word joiner: no line break here
def glue(html):
    """Line breaks that Korean typography does not want.
       1. A number, a Latin letter or a closing bracket stays with the Korean particle that follows it (word joiner).
       2. A formula is one unbreakable box, and browsers allow a break on either side of such a box whatever
          character follows. So the formula is tied to the opening bracket before it and to the particle or
          punctuation after it with a no-wrap span. Tags, scripts and the inside of formulas are left untouched."""
    out = []
    for chunk in re.split(r'(<script.*?</script>|<svg.*?</svg>|<[^>]*>|\$\$.*?\$\$|\\\(.*?\\\))', html, flags=re.S):
        if not chunk: continue
        if not (chunk.startswith('<') or chunk.startswith('$$') or chunk.startswith('\\(')):
            chunk = re.sub(r'([%)\]”’0-9A-Za-z])([가-힣])', lambda m: m.group(1) + WJ + m.group(2), chunk)
        out.append(chunk)
    html = ''.join(out)
    def tie(m):
        return '<span class="nw">' + m.group(0) + '</span>' if (m.group(1) or m.group(3)) else m.group(0)
    return re.sub(r'([“‘(\[]?)(\\\(.*?\\\))([”’)\],.;:!?%가-힣]+)?', tie, html, flags=re.S)
def script(name):
    s = (SRC / name).read_text(encoding='utf-8')
    if not TEST: s = ''.join(l for l in s.splitlines(True) if '/*@test*/' not in l)
    assert '</script' not in s
    return s
body = glue((SRC / 'body.html').read_text(encoding='utf-8'))
# formulas are typeset now, not in the reader's browser
r = subprocess.run(['node', str(SRC / 'mathrender.cjs')], input=body.encode('utf-8'), capture_output=True)
sys.stderr.write(r.stderr.decode('utf-8'))
assert r.returncode == 0, 'math rendering failed'
body = r.stdout.decode('utf-8')
page = ''.join([(SRC / 'head.html').read_text(encoding='utf-8'), body,
                '\n<script>\n', script('hero.js'), '</script>\n<script>\n', script('app.js'), '</script>\n</body>\n</html>\n'])
OUT.parent.mkdir(parents=True, exist_ok=True)
with open(OUT, 'w', encoding='utf-8', newline='\n') as f: f.write(page)
print(f'{OUT.name}: {len(page.encode()):,} bytes' + (' (test build)' if TEST else ''))
