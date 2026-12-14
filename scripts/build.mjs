// Bundles src/main.js (with three.js) and inlines it into one self-contained index.html.
// A single file opens by double-click (file://), from a USB stick, or inside sandboxed previews,
// where a separate script file would be blocked.
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

const MARK = '/*__APP_BUNDLE__*/';
const result = await build({
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false,
  legalComments: 'none', target: ['es2020'],
});
// A literal "</script" or "<!--" inside the code would end the inline script early.
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\/script').replace(/<!--/g, '<\!--');
const template = await readFile('src/index.template.html', 'utf8');
if (!template.includes(MARK)) throw new Error(`src/index.template.html is missing ${MARK}`);
const html = template.replace(MARK, () => js);
await writeFile('index.html', html);
console.log(`index.html written: ${(html.length / 1024).toFixed(0)} kB (single file, no external requests)`);
