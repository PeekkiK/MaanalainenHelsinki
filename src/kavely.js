import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { levy, sisalla } from './muodot.js'
import { teeOpastus } from './opastus.js'

const KORKEUS = 3.2, SILMA = 1.65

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

export function teeKavely(data) {
  const { alueet, linjat } = data.kavely
  const alue = alueet[0]
  const kohtaus = new THREE.Scene()
  kohtaus.background = new THREE.Color('#1a1b18'); kohtaus.fog = new THREE.Fog('#1a1b18', 12, 75)
  const lattiaKuva = kuvio(128, 128, (x) => { x.fillStyle = '#8b887d'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#827f74'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); x.strokeStyle = '#6c695f'; x.strokeRect(0, 0, 64, 64); x.strokeRect(64, 64, 64, 64) }, 0.6, 0.6)
  const lattia = levy(alue, 0, 0.01)
  kohtaus.add(new THREE.Mesh(lattia, new THREE.MeshBasicMaterial({ map: lattiaKuva })))
  kohtaus.add(new THREE.Mesh(levy(alue, KORKEUS, 0.01), new THREE.MeshBasicMaterial({ color: '#45463f', side: THREE.DoubleSide })))

  const seinat = [], valot = []
  for (const r of alue) r.forEach(([ax, ay], i) => {
    const [bx, by] = r[(i + 1) % r.length], l = Math.hypot(bx - ax, by - ay)
    if (l < 0.05) return
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([ax, 0, -ay, bx, 0, -by, bx, KORKEUS, -by, ax, KORKEUS, -ay], 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, l / 2.4, 0, l / 2.4, 1, 0, 1], 2))
    // Eri suuntaiset seinät saavat eri sävyn, jotta kulmat erottuvat.
    const v = 0.72 + 0.28 * Math.abs((bx - ax) / l)
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array(12).fill(v), 3))
    g.setIndex([0, 1, 2, 0, 2, 3]); seinat.push(g)
  })
  const seinaKuva = kuvio(256, 256, (x) => {
    const v = x.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, '#e9e0c6'); v.addColorStop(0.55, '#c3baa1'); v.addColorStop(1, '#8d8674')
    x.fillStyle = v; x.fillRect(0, 0, 256, 256); x.fillStyle = '#6d6757'; x.fillRect(0, 0, 3, 256); x.fillStyle = '#3f3c33'; x.fillRect(0, 240, 256, 16)
  }, 1, 1)
  kohtaus.add(new THREE.Mesh(mergeGeometries(seinat), new THREE.MeshBasicMaterial({ map: seinaKuva, vertexColors: true, side: THREE.DoubleSide })))

  for (const l of linjat) for (let i = 1; i < l.length; i++) {
    const [ax, ay] = l[i - 1], [bx, by] = l[i], d = Math.hypot(bx - ax, by - ay)
    for (let s = 1.5; s < d; s += 4) {
      const x = ax + ((bx - ax) * s) / d, y = ay + ((by - ay) * s) / d
      if (!sisalla(x, y, alue)) continue
      const g = new THREE.BoxGeometry(2.2, 0.05, 0.28); g.rotateY(Math.atan2(by - ay, bx - ax)); g.translate(x, KORKEUS - 0.04, -y); valot.push(g)
    }
  }
  kohtaus.add(new THREE.Mesh(mergeGeometries(valot), new THREE.MeshBasicMaterial({ color: '#fff3d0', fog: false })))

  // Kyltti lähimpään tunnelin kohtaan, jos sisäänkäynti on aivan alueen vieressä.
  const pisteet = linjat.flat().filter(([x, y]) => sisalla(x, y, alue))
  for (const s of data.sisaankaynnit.filter((s) => s.a.startsWith('Rautatientori'))) {
    let paras = null, m = 14
    for (const p of pisteet) { const d = Math.hypot(p[0] - s.p[0], p[1] - s.p[1]); if (d < m) { m = d; paras = p } }
    if (!paras) continue
    const k = kyltti(`Uloskäynti ${s.n}`, s.o); k.position.set(paras[0], 2.55, -paras[1]); kohtaus.add(k)
  }

  const kamera = new THREE.PerspectiveCamera(72, 1, 0.05, 200)
  const vapaa = (x, y) => [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].every(([a, b]) => sisalla(x + a, y + b, alue))
  function aloita() {
    const p = pisteet.filter(([x, y]) => vapaa(x, y)).sort((a, b) => Math.hypot(a[0] - 14, a[1] - 66) - Math.hypot(b[0] - 14, b[1] - 66))[0]
    kamera.position.set(p[0], SILMA, -p[1]); kamera.rotation.set(0, Math.PI / 2, 0)
  }
  const xt = alue[0].map((p) => p[0]), yt = alue[0].map((p) => p[1]), esta = (x, z) => vapaa(x, -z)
  const opastus = teeOpastus({ kohtaus, kamera, vapaa: esta, rajat: [Math.min(...xt), -Math.max(...yt), Math.max(...xt), -Math.min(...yt)], ilmansuunta: true,
    kohteet: data.sisaankaynnit.filter((s) => s.a.startsWith('Rautatientori')).map((s) => ({ nimi: `Uloskäynti ${s.n}, ${s.o}`, x: s.p[0], z: -s.p[1] })).sort((a, b) => a.nimi.localeCompare(b.nimi, 'fi')) })
  return { kohtaus, kamera, aloita, opastus, ...kulkija(kamera, esta, [5, 10]) }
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
