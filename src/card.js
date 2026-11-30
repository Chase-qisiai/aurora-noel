import { defaultPhotos, treeSettings } from './data'
import { createWorld } from './scene'

const uploaded = JSON.parse(document.getElementById('card-photos').textContent)
const photos = uploaded.length
  ? uploaded.map((url, index) => ({ id: `photo-${index + 1}`, name: `第 ${index + 1} 张照片`, url }))
  : defaultPhotos()

const album = document.getElementById('album')
const image = document.getElementById('photo')
const count = document.getElementById('count')
const previous = document.getElementById('previous')
const next = document.getElementById('next')
let active = 0

function showPhoto(step = 0) {
  active = (active + step + photos.length) % photos.length
  const { url, name } = photos[active]
  image.src = url
  image.alt = name
  count.textContent = `${active + 1} / ${photos.length}`
}

document.getElementById('open-album').addEventListener('click', () => {
  showPhoto()
  album.showModal()
})
previous.hidden = next.hidden = photos.length === 1
previous.addEventListener('click', () => showPhoto(-1))
next.addEventListener('click', () => showPhoto(1))
album.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showPhoto(-1)
  if (event.key === 'ArrowRight') showPhoto(1)
})

const stage = document.getElementById('world')
try {
  const world = createWorld(stage, {
    lite: true,
    config: treeSettings(true),
    hand: { current: { present: false } },
    audio: { current: 0 },
    onStatus() {},
  })
  world.photos(photos)
  document.body.classList.add('has-scene')
} catch (error) {
  stage.replaceChildren()
  console.warn('Aurora Noël: 3D 场景无法启动。', error)
}
