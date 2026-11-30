import { readFile, readdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'

const project = new URL('../', import.meta.url)
const read = (path, encoding) => readFile(new URL(path, project), encoding)
const gzip = data => gzipSync(data, { level: 9 })
const dataUrl = async (path, mime) => `data:${mime};base64,${(await read(path)).toString('base64')}`
const [result] = await build({
  root: fileURLToPath(project),
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    lib: {
      entry: fileURLToPath(new URL('src/main.jsx', project)),
      name: 'AuroraNoelCard',
      formats: ['iife'],
    },
    write: false,
    minify: 'esbuild',
  },
})
const app = result.output.find(asset => asset.type === 'chunk' && asset.isEntry)
const stylesheet = result.output.find(asset => asset.type === 'asset' && asset.fileName.endsWith('.css'))
let css = stylesheet.source.toString()
for (const font of ['cormorant', 'cormorant-italic']) {
  const url = await dataUrl(`public/fonts/${font}.woff2`, 'font/woff2')
  css = css.replace(new RegExp(`(?:\\.\\.?/)?/?fonts/${font}\\.woff2`, 'g'), url)
}

const handsDir = 'node_modules/@mediapipe/hands/'
const handsFiles = (await readdir(new URL(handsDir, project)))
  .filter(name => name.startsWith('hands') || name.endsWith('.tflite')).sort()
const hands = Object.fromEntries(await Promise.all(handsFiles.map(async name =>
  [name, gzip(await read(handsDir + name)).toString('base64')],
)))
const licenses = await Promise.all([
  'LICENSE', 'node_modules/three/LICENSE', 'node_modules/react/LICENSE', 'node_modules/react-dom/LICENSE',
  'node_modules/scheduler/LICENSE', 'node_modules/lucide-react/LICENSE',
  'public/fonts/OFL-Cormorant-Garamond.txt', 'scripts/licenses/mediapipe.txt',
].map(path => read(path, 'utf8')))
const code = `/*\n${licenses.join('\n\n').replaceAll('*/', '* /')}\n*/\n${app.code}`
  .replace(/<\/script/gi, value => value.replace('/', '\\/'))
const favicon = await dataUrl('public/favicon.png', 'image/png')
const music = await dataUrl('public/audio/silent-night-music-box.mp3', 'audio/mpeg')
const shell = (await read('index.html', 'utf8'))
  .replace('./favicon.png', () => favicon)
  .replace('</head>', () => `<style id="aurora-card-style">${css}</style>\n  </head>`)
  .replace('<script type="module" src="/src/main.jsx"></script>', () => [
    '<script id="aurora-card-data" type="application/json">@@CARD_DATA@@</script>',
    `<script id="aurora-card-music" type="application/json">${JSON.stringify(music)}</script>`,
    `<script id="aurora-card-hands" type="application/json">${JSON.stringify(hands)}</script>`,
    `<script id="aurora-card-app">${code}</script>`,
  ].join('\n    '))
if (!shell.includes('@@CARD_DATA@@') || css.includes('/fonts/')) throw new Error('Incomplete HTML assets')
await writeFile(new URL('skills/aurora-noel-card/assets/card.html.gz', project), gzip(shell))
