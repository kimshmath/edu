#!/usr/bin/env python3
"""Build weatherman.html (English) and weatherman-ko.html (Korean) from one source.
   «한국어¦English» macros are resolved per language.

   python3 weatherman-src/build.py            writes the two pages into the repository root
   python3 weatherman-src/build.py /tmp/out   writes them somewhere else

   Standard library only."""
import re, sys, pathlib
SRC = pathlib.Path(__file__).resolve().parent
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else SRC.parent
MACRO = re.compile(r'«([^«»¦]*)¦([^«»¦]*)»')
TAIL_GISCUS = '''
<div class="giscus-wrap" style="max-width:900px;margin:4rem auto 2rem;padding:0 2rem;">
  <script src="https://giscus.app/client.js"
    data-repo="kimshmath/edu"
    data-repo-id="R_kgDORrE8sw"
    data-category="Comments"
    data-category-id="DIC_kwDORrE8s84C45oL"
    data-mapping="pathname"
    data-strict="0"
    data-reactions-enabled="1"
    data-emit-metadata="0"
    data-input-position="top"
    data-theme="dark"
    data-lang="«ko¦en»"
    crossorigin="anonymous"
    async>
  </script>
</div>

<footer>
  <div class="footer-rule"></div>
  <div class="footer-attr">
    <div class="footer-name">Sang-hyun Kim</div>
    <div class="footer-inst">Korea Institute for Advanced Study<br>AI4Math, KAIST</div>
    <a href="https://kimsh.kr" class="footer-url">kimsh.kr</a>
  </div>
</footer>

<a class="floating-badge" href="https://edu.kimsh.kr">edu.kimsh.kr</a>
'''
WJ = '\u2060'  # word joiner: no line break here
def glue(html, lang):
    """Keep a formula on the same line as the quote or punctuation that hugs it (both languages), and,
       in Korean, keep a particle on the same line as the number, bracket or formula it follows
       (e.g. '100%' + '가', '(RLHF)' + '을', '\\(q\\)' + '는'). Tags are left untouched."""
    out = []
    # split into tags, formulas and plain text; only plain text is touched
    for chunk in re.split(r'(<[^>]*>|\$\$.*?\$\$|\\\(.*?\\\))', html, flags=re.S):
        if not chunk: continue
        is_formula = chunk.startswith('\\(')
        if not (chunk.startswith('<') or chunk.startswith('$$') or is_formula):
            if out and out[-1].startswith('\\('):   # text right after an inline formula
                chunk = re.sub(r'^([”’)\],.;:!?%])', lambda m: WJ + m.group(1), chunk)
                if lang == 'ko': chunk = re.sub(r'^([가-힣])', lambda m: WJ + m.group(1), chunk)
            if lang == 'ko': chunk = re.sub(r'([%)\]”’0-9A-Za-z])([가-힣])', lambda m: m.group(1) + WJ + m.group(2), chunk)
        elif is_formula and out and re.search(r'[“‘(\[]$', out[-1]) and not out[-1].startswith('<'):
            out[-1] += WJ                              # an opening quote or bracket right before a formula
        out.append(chunk)
    return ''.join(out)
def build(lang):
    body = (SRC/'body.html').read_text(encoding='utf-8')
    body = MACRO.sub(lambda m: m.group(1 if lang == 'ko' else 2), body)
    body = glue(body, lang)
    parts = [ (SRC/'head.html').read_text(encoding='utf-8'), body,
              '\n<script>\n', (SRC/'hero.js').read_text(encoding='utf-8'), '</script>\n<script>\n', (SRC/'app.js').read_text(encoding='utf-8'), '</script>\n',
              TAIL_GISCUS, '\n</body>\n</html>\n' ]
    s = ''.join(parts)
    n = len(MACRO.findall(s))
    s = MACRO.sub(lambda m: m.group(1 if lang == 'ko' else 2), s)
    left = [c for c in '«»¦' if c in s]
    assert not left, f'unresolved macro characters {left} in {lang}'
    return s, n
OUT.mkdir(parents=True, exist_ok=True)
for lang, name in (('en', 'weatherman.html'), ('ko', 'weatherman-ko.html')):
    s, n = build(lang)
    with open(OUT/name, 'w', encoding='utf-8', newline='\n') as f: f.write(s)
    print(f'{name}: {len(s.encode()):,} bytes, {n} macros')
