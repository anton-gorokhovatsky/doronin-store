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
const { shopStyles } = require('./styles.js')
const theme = readFileSync(__dirname + '/theme.js', 'utf8')
writeFileSync(__dirname + '/index.html', previewPage(renderPages(), shopStyles(true), js, theme))
