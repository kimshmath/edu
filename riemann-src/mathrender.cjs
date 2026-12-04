// Typeset the formulas of the chapter body ahead of time (KaTeX, HTML + MathML), so the page needs no
// script to show mathematics and never flashes raw TeX. The source of each formula is kept in data-tex.
//   node mathrender.cjs < body-with-tex.html > body-typeset.html
const path = require('path');
let katex;
try { katex = require(process.env.KATEX_DIR ? path.join(process.env.KATEX_DIR, 'katex') : 'katex'); }
catch (e) { console.error('KaTeX not found: run "npm install katex@0.16.9" or set KATEX_DIR to a node_modules folder that has it'); process.exit(1); }
let html = require('fs').readFileSync(0, 'utf8');
const decode = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let n = 0;
function render(tex, display) {
  const src = decode(tex).trim();
  const out = katex.renderToString(src, { displayMode: display, throwOnError: true, strict: 'ignore', output: 'htmlAndMathml' });
  n++;
  return '<span class="tex" data-tex="' + attr(src) + '"' + (display ? ' data-display' : '') + '>' + out + '</span>';
}
html = html.replace(/\$\$([\s\S]*?)\$\$/g, (_, t) => render(t, true));
html = html.replace(/\\\(([\s\S]*?)\\\)/g, (_, t) => render(t, false));
if (/\\\(|\$\$/.test(html)) { console.error('unrendered math left'); process.exit(1); }
process.stdout.write(html);
console.error('formulas typeset: ' + n + ' (KaTeX ' + katex.version + ')');
