import { compressPhoto } from './share'

const dataElement = document.getElementById('aurora-card-data')
export const cardData = dataElement ? JSON.parse(dataElement.textContent) : null
const musicElement = document.getElementById('aurora-card-music')
export const cardMusic = musicElement ? JSON.parse(musicElement.textContent) : null
let handsAssets

export function loadEmbeddedHands() {
  if (!cardData) return
  handsAssets ??= (async () => {
    const assets = JSON.parse(document.getElementById('aurora-card-hands').textContent)
    const entries = await Promise.all(Object.entries(assets).map(async ([name, encoded]) => {
      const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0))
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      const type = name.endsWith('.js') ? 'text/javascript'
        : name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream'
      const data = await new Response(stream).arrayBuffer()
      return [name, URL.createObjectURL(new Blob([data], { type }))]
    }))
    return Object.fromEntries(entries)
  })()
  return handsAssets
}

function readDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export async function downloadCard({ photos, audioFile, onProgress, ...details }) {
  const pictures = []
  for (const item of photos) {
    const data = item.blob ? await compressPhoto(item.blob) : item.url
    pictures.push({ name: item.name, data })
    onProgress(pictures.length, photos.length)
  }
  const audio = audioFile ? { name: audioFile.name, data: await readDataUrl(audioFile) } : cardData.audio
  const data = JSON.stringify({ ...details, photos: pictures, audio }).replaceAll('<', '\\u003c')
  const head = [...document.head.querySelectorAll('title, meta, link[rel="icon"], #aurora-card-style')]
    .map(element => element.outerHTML).join('\n')
  const assets = ['music', 'hands', 'app'].map(name => document.getElementById(`aurora-card-${name}`).outerHTML)
  const page = ['<!doctype html>\n<html lang="zh-CN"><head>', head, '</head><body><div id="root"></div>',
    `<script id="aurora-card-data" type="application/json">${data}</script>`, ...assets, '</body></html>']
  const url = URL.createObjectURL(new Blob(page, { type: 'text/html;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = '极光圣诞贺卡.html'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
