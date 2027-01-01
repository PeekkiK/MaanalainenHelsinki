import * as THREE from 'three'

export function kuvio(l, k, piirra, rx, ry) {
  const c = document.createElement('canvas'); c.width = l; c.height = k
  piirra(c.getContext('2d'))
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

export function kyltti(teksti, ala) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128
  const x = c.getContext('2d')
  x.fillStyle = '#ffd166'; x.beginPath(); x.roundRect(0, 0, 512, 128, 20); x.fill()
  x.fillStyle = '#1b1503'; x.font = `700 ${ala ? 54 : 62}px "Archivo Variable",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(teksti, 256, ala ? 44 : 68, 480)
  if (ala) { x.font = '600 40px "Archivo Variable",sans-serif'; x.fillText(ala, 256, 96) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false }))
  s.scale.set(1.8, 0.45, 1)
  return s
}

// Yhteinen liikkuminen: vapaa(x, z) kertoo, mahtuuko kohtaan.
// Vauhti (m/s) kiihtyy alusta huippuun, kun nuolta pidetään pohjassa.
export function kulkija(kamera, vapaa, [alku, huippu]) {
  kamera.rotation.order = 'YXZ'
  const tila = { eteen: 0, kaanto: 0 }
  let kesto = 0
  function katso(dx, dy) {
    kamera.rotation.y += dx * 0.005
    kamera.rotation.x = Math.max(-1.1, Math.min(1.1, kamera.rotation.x + dy * 0.004))
  }
  function askel(dt) {
    kamera.rotation.y += tila.kaanto * dt * 1.9
    if (!tila.eteen) { kesto = 0; return }
    kesto += dt
    kamera.rotation.x *= Math.exp(-dt * 1.5) // Katse palaa kävellessä suoraan.
    // Pitkä askel jaetaan osiin, jotta seinän läpi ei pääse.
    const matka = (tila.eteen > 0 ? alku + (huippu - alku) * Math.min(1, Math.max(0, kesto - 0.4) / 1.4) : alku) * dt, osia = Math.ceil(matka / 0.15)
    for (let i = 0; i < osia; i++) liiku((matka / osia) * tila.eteen)
  }
  function liiku(v) {
    const dx = -Math.sin(kamera.rotation.y) * v, dz = -Math.cos(kamera.rotation.y) * v
    const p = kamera.position
    if (vapaa(p.x + dx, p.z)) p.x += dx
    if (vapaa(p.x, p.z + dz)) p.z += dz
  }
  return { tila, katso, askel }
}
