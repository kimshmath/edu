// Build the page from the sources in this folder.
//   node rubato-src/build.js [OUT_DIR] [--artifact]
// writes OUT_DIR/rubato.html (default: the repository root), or with --artifact OUT_DIR/rubato.artifact.html:
// the same page as a fragment without <html>/<head>/<body>, for publishing as a Claude artifact.
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2), ART = args.includes('--artifact');
const OUT = path.resolve(args.filter(a => !a.startsWith('--'))[0] || path.join(__dirname, '..'));
const src = f => fs.readFileSync(path.join(__dirname, f), 'utf-8');

let body = src('body.html');
body = body.replace(/\[\[play:([\w-]+)\|([\w-]+)\|([^|\]]+)\|([^\]]+)\]\]/g, (m, id, cls, ko, en) =>
  `<button class="btn ${cls} play" id="${id}"><span class="when-idle">▶ <span lang="ko">${ko}</span><span lang="en">${en}</span></span><span class="when-playing">■ <span lang="ko">정지</span><span lang="en">Stop</span></span></button>`);
// Korean line breaking: a particle stays on the line of the bracket, formula or tag it is attached to
// ("(shear)이라고", "</i>와"). U+2060 WORD JOINER forbids the break.
const WJ = '&#8288;';
const glue = s => s
  .replace(/([)\]》」』〉|%…])((?:<\/[a-z]+>)*)(?=[가-힣])/g, (m, p, tags) => p + tags + WJ)
  .replace(/((?:<\/(?:span|i|b|sub|sup|strong|em)>)+)(?=[가-힣])/g, (m, tags) => tags + WJ);
let pairs = 0;
body = body.replace(/\{\{([\s\S]*?)\|\|([\s\S]*?)\}\}/g, (m, ko, en) => { pairs++; return `<span lang="ko">${glue(ko)}</span><span lang="en">${en}</span>`; });
for (const bad of ['{{', '}}', '||', '[[play']) if (body.includes(bad)) throw new Error('unexpanded macro: ' + bad + ' near … ' + body.substr(Math.max(0, body.indexOf(bad) - 60), 140));

let core = src('core.js');
core = core.slice(0, core.indexOf("if (typeof module !== 'undefined')"));
const js = [src('data.js'), core, src('ui-base.js'), src('ui-hero.js'), src('ui-listen.js'), src('ui-plane.js'), src('ui-beta.js'), src('ui-law.js'), src('ui-boot.js')].join('\n');
if (js.includes('</script')) throw new Error('script terminator inside the script');

const KO = '훔친 시간의 기하학', DESC = '루바토를 쌍곡평면 위에 올려놓고 본다. 연주자가 시간을 늘이고 당기는 방식의 스케일 법칙을 소리와 그림으로 직접 만져 봅니다. — Rubato on the hyperbolic plane: the scaling law of expressive timing, with live sound.';
const langScript = `<script>
/* language: ?lang=ko|en, else the last choice, else the browser's language */
(function () {
  var l = null;
  try { l = new URLSearchParams(location.search).get('lang'); } catch (e) {}
  if (l !== 'ko' && l !== 'en') { try { l = localStorage.getItem('rubato-lang'); } catch (e) {} }
  if (l !== 'ko' && l !== 'en') l = /^ko/i.test(navigator.language || '') ? 'ko' : 'en';
  document.documentElement.lang = l;
  document.documentElement.setAttribute('data-lang', l);
})();
</script>`;
const fonts = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,400&family=DM+Sans:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&family=Noto+Sans+KR:wght@300;400;500;700&family=Noto+Serif+KR:wght@500;700&display=swap';
const css = src('style.css').trim();
const script = `<script>
(function () {
'use strict';
${js.trim()}
})();
</script>`;

const page = `<!DOCTYPE html>
<html lang="ko" data-lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${KO}</title>
<meta name="description" content="${DESC}">
<meta name="theme-color" content="#080d1a">
<meta name="color-scheme" content="dark">
<meta property="og:type" content="article">
<meta property="og:title" content="${KO} — 루바토, 웨이블릿, 쌍곡평면">
<meta property="og:description" content="악보의 박은 모두 같은 길이지만 그렇게 연주하는 사람은 없습니다. 훔친 시간, 루바토의 법칙을 쌍곡평면 위에서 찾아봅니다. The Geometry of Stolen Time: rubato, wavelets and the hyperbolic plane.">
${langScript}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${fonts}" rel="stylesheet">
<style>
${css}
</style>
</head>
<body>

${body.trim()}

${script}
</body>
</html>
`;
// the artifact: the host supplies the document skeleton; the hero leaves a strip of the next section in the first frame
const artifact = `<title>${KO}</title>
<meta name="claude:viewport-fit-sides" content="cover">
${langScript}
<link rel="stylesheet" href="${fonts}">
<style>
${css}
:root { --hero-min: 94svh; }
</style>

${body.trim()}

${script}
`;
fs.mkdirSync(OUT, { recursive: true });
const file = path.join(OUT, ART ? 'rubato.artifact.html' : 'rubato.html'), text = ART ? artifact : page;
fs.writeFileSync(file, text);
const ko = (page.match(/lang="ko"/g) || []).length, en = (page.match(/lang="en"/g) || []).length;
console.log(`built ${file}: ${(Buffer.byteLength(text) / 1024).toFixed(1)} KB, ${pairs} bilingual pairs, lang spans ko=${ko} en=${en}`);
