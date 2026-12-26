// Optional file:// preview. The Pages build serves native modules without esbuild.
const { readFileSync, writeFileSync } = require('node:fs')
const { buildSync } = require('esbuild')
const { renderPages } = require('../src/pages.js')
const { previewPage } = require('./page.js')
const js = buildSync({
  entryPoints: [__dirname + '/shop.js'], bundle: true, format: 'iife', charset: 'utf8',
  define: {
    'import.meta.url': 'location.href',
    'process.env.SITE_BASE_PATH': '""',
  },
  write: false,
}).outputFiles[0].text
// file:// browsers cannot fetch external SVG masks. Pages serves them as same-origin files.
const { portraitMasks } = require('./portrait-masks.js')
let css = readFileSync(__dirname + '/shop.css', 'utf8')
for (const [file, svg] of Object.entries(portraitMasks)) {
  css = css.replace(`url(${file})`, `url("data:image/svg+xml,${encodeURIComponent(svg)}")`)
}
writeFileSync(__dirname + '/index.html', previewPage(renderPages(), css, js))
