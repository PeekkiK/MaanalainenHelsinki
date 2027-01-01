import { teePikkukartta } from './pikkukartta.js'
import '@fontsource-variable/archivo/wdth.css'
import './tyyli.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import data from './data/keskusta.json'
import pohjat from './data/verkosto.json'
import { kaikkiViivat, naapuririvi, naapurit, verkostokohde } from './verkosto.js'
import { kohteet } from './kohteet.js'
import { ryhmat as luokat, teeKohteet } from './kaupunkikohteet.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { levy, kaytava, yhdista } from './muodot.js'
import { teeKadut } from './kadut.js'
import { alueella, kompassi, lahimmat, matka as matkana, seuraa, suojakortti, suojanNimi, suojaohje } from './sijainti.js'

const $ = (s) => document.querySelector(s)
// Syvyyksiä liioitellaan sitä enemmän, mitä kauempaa katsotaan. Kerroin näkyy sivulla.
const liioittelu = (etaisyys) => Math.min(25, Math.max(2.5, etaisyys / 1400))
let renderer
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#nakyma'), antialias: true, powerPreference: 'high-performance' })
} catch (e) {
  document.body.insertAdjacentHTML('beforeend', '<p class="virhe">Tämä selain ei pysty näyttämään 3D-kuvaa. Kokeile toista selainta tai päivitä nykyinen.</p>')
  throw e
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))

const kohtaus = new THREE.Scene()
kohtaus.background = new THREE.Color('#0b1719')
kohtaus.fog = new THREE.Fog('#0b1719', 900, 2300)
const kamera = new THREE.PerspectiveCamera(42, 1, 5, 4000)
const ohjain = new OrbitControls(kamera, renderer.domElement)
Object.assign(ohjain, { enableDamping: true, dampingFactor: 0.09, rotateSpeed: 0.75, maxDistance: 70000, minDistance: 90, maxPolarAngle: 1.35, zoomToCursor: false, screenSpacePanning: false })
// Yhden sormen siirto tehdään itse, jotta kartta pysyy sormen alla.
ohjain.touches.ONE = null; ohjain.mouseButtons.LEFT = null

// Kaupunki
const kaupunki = new THREE.Group()
{
  const talot = yhdista(data.rakennukset.map((b) => levy(b.r, 0, b.h)))
  kaupunki.add(new THREE.Mesh(talot, new THREE.MeshBasicMaterial({ color: '#8fc0c4', transparent: true, opacity: 0.045, depthWrite: false })))
  const v = []
  const viiva = (a, b, ya, yb) => v.push(a[0], ya, -a[1], b[0], yb, -b[1])
  for (const { r, h } of data.rakennukset) for (const k of r) k.forEach((p, i) => { const q = k[(i + 1) % k.length]; viiva(p, q, 0, 0); viiva(p, q, h, h); if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 6) viiva(p, p, 0, h) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  kaupunki.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#8fc0c4', transparent: true, opacity: 0.16, depthWrite: false })))
  const t = []
  for (const l of data.tiet) for (let i = 1; i < l.length; i++) t.push(l[i - 1][0], 0, -l[i - 1][1], l[i][0], 0, -l[i][1])
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(t, 3))
  kaupunki.add(new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: '#4f7378', transparent: true, opacity: 0.5, depthWrite: false })))
}
kohtaus.add(kaupunki)

// Maanalaiset tilat
const alla = new THREE.Group(); kohtaus.add(alla)
const osuttavat = [], ryhmat = {}
const asemaNimi = { kampinmetro: 'Kamppi', rautatientori: 'Rautatientori', yliopisto: 'Helsingin yliopisto' }
function hehku(id, geometriat, vari, peitto, reunat = true) {
  const g = yhdista(geometriat)
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: vari, transparent: true, opacity: peitto, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
  const r = new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: vari, transparent: true, opacity: 0.75, depthWrite: false }))
  m.userData = { id, peitto }; alla.add(m); if (reunat) alla.add(r)
  if (id) { osuttavat.push(m); (ryhmat[id] ??= []).push(m, ...(reunat ? [r] : [])) }
  return g
}
for (const k of kohteet) {
  const l = [], polut = data.polut.filter((p) => p.k === k.id && !(k.id === 'kamppi' && !p.s) && !(k.id === 'asematunneli' && !p.s))
  for (const p of polut) l.push(kaytava(p.c, p.s ? 2.5 : 4, 3))
  if (l.length) hehku(k.id, l, k.vari, 0.2)
  let tila = null
  if (k.id === 'asematunneli') tila = yhdista(data.kavely.alueet.map((a) => levy(a, -k.piirto, 3)))
  if (asemaNimi[k.id]) tila = levy(data.asemat[asemaNimi[k.id]], -k.piirto, 7)
  if (data.pohjat[k.id]) tila = levy(data.pohjat[k.id], -k.piirto, 4)
  if (pohjat[k.id]) tila = yhdista(pohjat[k.id].flatMap((r) => k.tasot.map((t) => levy(r, -t, 3))))
  if (tila) hehku(k.id, [tila], k.vari, 0.16)
  if (k.id === 'kamppi' && data.terminaali) hehku(k.id, [levy(data.terminaali, -6, 4)], k.vari, 0.3)
  const kehys = new THREE.Box3()
  for (const o of ryhmat[k.id]) { o.geometry.computeBoundingBox(); kehys.union(o.geometry.boundingBox) }
  const c = kehys.getCenter(new THREE.Vector3())
  k.p = [c.x, -c.z]
  k.koko = Math.max(kehys.max.x - kehys.min.x, kehys.max.z - kehys.min.z)
}
hehku(null, data.laiturit.map((l) => kaytava(l, 3, 1)), '#ffb37a', 0.3)

// Koko kaupunki ladataan erikseen, jotta sivu aukeaa nopeasti.
const ryhmaOliot = {}
let kaupunkiViivat = null, mittateksti = ''
const ympyra = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.38, '#fff'); g.addColorStop(0.46, '#ffffff66'); g.addColorStop(1, '#ffffff00')
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c)
})()
let suojamerkit = null
const nelio = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')
  x.translate(32, 32); x.rotate(Math.PI / 4); x.fillStyle = '#0b1719'; x.fillRect(-22, -22, 44, 44); x.fillStyle = '#fff'; x.fillRect(-17, -17, 34, 34); x.fillStyle = '#0b1719'; x.fillRect(-7, -7, 14, 14); return new THREE.CanvasTexture(c)
})()
const merkki = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 4, 32), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }))
merkki.visible = false; alla.add(merkki)
const kolmikot = (v) => { const r = []; for (let i = 0; i < v.length; i += 3) r.push([v[i], v[i + 1], v[i + 2]]); return r }
const parit = (v) => { const r = []; for (let i = 0; i < v.length; i += 2) r.push([v[i], v[i + 1]]); return r }
const ryhmaan = (r, o) => { (ryhmaOliot[r] ??= []).push(o); alla.add(o) }
// Katkoviivan pätkät, pituudet metreinä.
function pilko(l, viiva, vali) {
  const ulos = []; let m = 0
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), kohta = (s) => a.map((v, j) => v + ((b[j] - v) * s) / d)
    for (let s = 0; s < d - 1e-6;) { const o = m % (viiva + vali), e = Math.max(0.01, Math.min(d - s, o < viiva ? viiva - o : viiva + vali - o)); if (o < viiva) ulos.push([kohta(s), kohta(s + e)]); s += e; m += e }
  }
  return ulos
}
function paksuViiva(r, linjat, leveys, peitto, vari = luokat[r].vari) {
  const v = []
  for (const l of linjat) for (let i = 1; i < l.length; i++) { const [a, b, c = 0] = l[i - 1], [d, e, f = 0] = l[i]; v.push(a, -c, -b, d, -f, -e) }
  const g = new LineSegmentsGeometry(); g.setPositions(v)
  const o = new LineSegments2(g, new LineMaterial({ color: vari, linewidth: leveys, transparent: true, opacity: peitto, depthWrite: false, fog: true }))
  ryhmaan(r, o); return o
}
async function lataaKaupunki() {
  const v = await fetch('/data/kaupunki.json')
  if (!v.ok) throw new Error(v.status)
  const d = await v.json(); pikkukartta.kaupunki = d
  // Meri ja rannat
  const vesi = yhdista(d.vesi.map((r) => levy(r.map(parit), -1, 0.5)))
  const vm = new THREE.Mesh(vesi, new THREE.MeshBasicMaterial({ color: '#12303a', transparent: true, opacity: 0.55, depthWrite: false })); vm.renderOrder = -2; kohtaus.add(vm)
  const viivat = (l, vari, peitto, ryhma) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l, 3))
    const o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: vari, transparent: true, opacity: peitto, depthWrite: false })); ryhma.add(o); return o
  }
  const ranta = [], tiet = [], talot = []
  for (const m of d.vesi) for (const r of m) for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; ranta.push(r[i], 0, -r[i + 1], r[j], 0, -r[j + 1]) }
  for (const t of d.tiet) for (let i = 2; i < t.length; i += 2) tiet.push(t[i - 2], 0, -t[i - 1], t[i], 0, -t[i + 1])
  for (const [h, ...r] of d.talot) for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; talot.push(r[i], h, -r[i + 1], r[j], h, -r[j + 1], r[i], 0, -r[i + 1], r[i], h, -r[i + 1]) }
  viivat(ranta, '#3f7f8c', 0.75, kohtaus); viivat(tiet, '#4f7378', 0.4, kohtaus)
  kaupunkiViivat = viivat(talot, '#8fc0c4', 0.1, kaupunki)

  // Radat ja tunnelit
  const mt = d.metroTunneli.map(kolmikot), jt = d.junaTunneli.map(kolmikot)
  paksuViiva('metro', mt, 2.5, 0.95); paksuViiva('metro', d.metroPinta.map(parit), 1.5, 0.45)
  paksuViiva('juna', jt, 2.5, 0.95); paksuViiva('juna', d.junaPinta.map(parit), 1.5, 0.4)
  const putki = (r, l, lev, k) => ryhmaan(r, new THREE.Mesh(yhdista(l.map((x) => kaytava(x, lev, k))), new THREE.MeshBasicMaterial({ color: luokat[r].vari, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })))
  putki('metro', mt, 4.5, 4); putki('juna', jt, 5.5, 5)

  const uudet = teeKohteet(d); kaikki.push(...uudet)
  for (const k of uudet) {
    if (k.alue) hehku(k.id, [levy([parit(k.alue)], k.pinta ? 0 : -k.piirto, k.pinta ? 1.5 : 7)], k.vari, 0.16), k.koko = 240
    else if (k.linjat) { const l = k.linjat.map(kolmikot); hehku(k.id, l.map((x) => (k.ryhma === 'kavely' ? kaytava(x, 4, 3) : kaytava(x, 9, 5))), k.vari, k.kaavio ? 0.06 : 0.2, !k.kaavio); if (k.kaavio) k.viiva = paksuViiva(k.ryhma, l.flatMap((x) => pilko(x, 22, 12)), 2, 0.85, k.vari); else paksuViiva(k.ryhma, l, k.ryhma === 'kavely' ? 2 : 2.5, 0.9); const b = ryhmat[k.id][0].geometry; b.computeBoundingBox(); k.koko = Math.max(b.boundingBox.max.x - b.boundingBox.min.x, b.boundingBox.max.z - b.boundingBox.min.z); k.katse = [(b.boundingBox.max.x + b.boundingBox.min.x) / 2, -(b.boundingBox.max.z + b.boundingBox.min.z) / 2] }
    else if (!k.piste) {
      const l = (k.reitit?.luiskat ?? []).map(kolmikot)
      const osat = k.halli?.osat ?? []
      const tilat = osat.map((o) => levy(o.r.map(parit), -o.d, o.h))
      if (!osat.length) tilat.push(new THREE.CylinderGeometry(16, 16, 4, 24).translate(k.p[0], -k.piirto, -k.p[1]))
      hehku(k.id, [...tilat, ...l.map((x) => kaytava(x, 5, 3))], k.vari, k.halli?.kaavio ? 0.22 : 0.35, !k.halli?.kaavio)
      // Kaavamaisen hallin reuna on katkoviiva, aineistosta saadun hallin reuna on yhtenäinen.
      const reunat = osat.flatMap((o) => o.r.map((r) => { const q = parit(r).map(([x, y]) => [x, y, o.d - o.h]); return [...q, q[0]] }))
      if (reunat.length) paksuViiva('pysakointi', k.halli.kaavio ? reunat.flatMap((r) => pilko(r, 7, 5)) : reunat, 2, 0.9)
      if (l.length) paksuViiva('pysakointi', l, 2.5, 0.9)
      if (k.reitit?.katko) {
        const [a, b] = k.reitit.katko, n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12), kohta = (t) => a.map((v, i) => v + (b[i] - v) * t)
        paksuViiva('pysakointi', Array.from({ length: n }, (_, i) => [kohta((i + 0.2) / n), kohta((i + 0.8) / n)]), 4, 0.95)
      }
      if (k.reitit) {
        // Kuva rajataan niin, että halli, luiskat ja kadun sisäänkäynnit mahtuvat siihen.
        const r = new THREE.Box2().setFromPoints([k.p, ...l.flat(), ...osat.flatMap((o) => parit(o.r[0])), ...k.reitit.pisteet.map((a) => a.p).filter(([x, y]) => Math.hypot(x - k.p[0], y - k.p[1]) < 400)].map(([x, y]) => new THREE.Vector2(x, y))), c = r.getCenter(new THREE.Vector2()), s = r.getSize(new THREE.Vector2())
        k.katse = [c.x, c.y]; k.koko = Math.max(170, s.x, s.y)
      }
    }
  }
  // Pisteet ja syvyysviivat näkyvät myös kaukaa.
  for (const [r, l] of Object.entries(luokat)) {
    const joukko = kaikki.filter((k) => k.ryhma === r && r !== 'keskusta' && !k.kaavio); if (!joukko.length) continue
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(joukko.flatMap((k) => [k.p[0], -k.piirto, -k.p[1]]), 3))
    const suoja = r === 'suoja'
    const o = new THREE.Points(g, new THREE.PointsMaterial({ color: suoja ? '#fff' : l.vari, map: suoja ? nelio : ympyra, size: 17, sizeAttenuation: false, transparent: true, depthWrite: false, depthTest: !suoja, fog: false })); o.renderOrder = suoja ? 5 : 3; if (suoja) suojamerkit = o; ryhmaan(r, o)
    const v = joukko.filter((k) => k.piirto && !k.pinta).flatMap((k) => [k.p[0], 0, -k.p[1], k.p[0], -k.piirto, -k.p[1]])
    if (v.length) { const s = viivat(v, l.vari, 0.45, alla); (ryhmaOliot[r] ??= []).push(s) }
  }
  teeNimet()
  for (const r of piilossa) for (const o of ryhmaOliot[r] ?? []) o.visible = false
  varita(); likainen = 30
}

// Nimet
const kaikki = [...kohteet], piilossa = new Set()
let nimet = []
const jarjestys = ['asematunneli', 'j-Lentoasema', 'm-Vuosaari', 'm-Kivenlahti', 'm-Mellunmäki', 'm-Tapiola', 'm-Itäkeskus', 'rautatientori', 'm-Matinkylä', 't-vuosaari', 'kampinmetro', 'yliopisto', 'kamppi', 'forum', 'kluuvi', 'stockmann', 'citycenter', 'sokos', 'fennia', 'sahkotalo', 'kaivotalo', 'kirjatalo', 'yhdyskaytava']
const luokkajarjestys = ['metro', 'juna', 'tie', 'kulttuuri', 'liikunta', 'keskusta', 'pysakointi', 'suoja', 'kavely']
const sija = (k) => { const i = jarjestys.indexOf(k.id); return i < 0 ? 100 + luokkajarjestys.indexOf(k.ryhma) : i }
function teeNimet() {
  $('#nimet').replaceChildren()
  nimet = kaikki.map((k) => {
    const e = document.createElement('span'); e.textContent = k.lyhyt; e.style.color = k.vari; e.style.visibility = 'hidden'; $('#nimet').append(e)
    return { k, e, l: 0 }
  }).sort((a, b) => sija(a.k) - sija(b.k))
  for (const n of nimet) n.l = n.e.offsetWidth
}
teeNimet()
// Valitun hallin sisäänajot ja kävelyreittien ovet kadun tasolla
const reittipisteet = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: ympyra, vertexColors: true, size: 15, sizeAttenuation: false, transparent: true, depthWrite: false, depthTest: false, fog: false }))
reittipisteet.renderOrder = 4; reittipisteet.visible = false; reittipisteet.frustumCulled = false; kohtaus.add(reittipisteet)
const REITTIVARI = { ajo: '#ffd166', kavely: '#7ee0ff', suoja: '#ffffff' }
let reittinimet = []
// Valitun suojan ympärille piirretään keltainen rengas.
const rengas = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)), new THREE.PointsMaterial({ color: '#ffd166', size: 58, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false, fog: false, map: (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.lineWidth = 9; x.strokeStyle = '#fff'; x.beginPath(); x.arc(64, 64, 56, 0, 7); x.stroke(); return new THREE.CanvasTexture(c)
})() }))
rengas.renderOrder = 6; rengas.visible = false; kohtaus.add(rengas)
function naytaReitit(k) {
  for (const n of reittinimet) n.e.remove()
  const l = k?.reitit?.pisteet ?? []
  reittinimet = l.map((a) => {
    const e = document.createElement('span'); e.textContent = a.tyyppi === 'suoja' ? a.nimi : `${a.tyyppi === 'ajo' ? 'Autolla' : 'Kävellen'}: ${a.nimi}`; e.style.color = REITTIVARI[a.tyyppi]; e.style.visibility = 'hidden'; $('#nimet').append(e)
    return { a, e, l: e.offsetWidth }
  })
  reittipisteet.visible = l.length > 0; if (!l.length) return
  reittipisteet.geometry.dispose(); const g = reittipisteet.geometry = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(l.flatMap((a) => [a.p[0], 0, -a.p[1]]), 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(l.flatMap((a) => new THREE.Color(REITTIVARI[a.tyyppi]).toArray()), 3))
}
const apu = new THREE.Vector3()
const paikka = (k, kerroin = alla.scale.y) => new THREE.Vector3(k.p[0], -k.piirto * kerroin, -k.p[1])
function ruudulla(k) {
  apu.set(k.p[0], -k.piirto * alla.scale.y, -k.p[1]).project(kamera)
  return apu.z < 1 ? [((apu.x + 1) / 2) * innerWidth, ((1 - apu.y) / 2) * innerHeight] : null
}
let otsikkoalueet = []
function mittaaOtsikko() {
  otsikkoalueet = [...document.querySelectorAll('#otsikko, #tyokalut button, #kierto button, #oma button')].map((e) => { const r = e.getBoundingClientRect(); return [r.left - 4, r.top - 4, r.right + 4, r.bottom + 4] })
}
function paivitaNimet() {
  mittaaOtsikko()
  // Nimet eivät mene otsikon eivätkä painikkeiden päälle.
  const varatut = [...otsikkoalueet]
  // Kaukaa näytetään vain suurimmat ryhmät, jotta näkymä pysyy luettavana.
  const matka = kamera.position.distanceTo(ohjain.target), raja = matka > 9000 ? 3 : matka > 4500 ? 6 : matka > 2500 ? 7 : 9
  if (suojamerkit) suojamerkit.material.size = matka > 9000 ? 14 : matka > 2500 ? 20 : 30
  rengas.visible = !!valittu && valittu.ryhma === 'suoja'; if (rengas.visible) rengas.position.set(valittu.p[0], 0, -valittu.p[1])
  for (const n of nimet) {
    let nakyy = !piilossa.has(n.k.ryhma) && (valittu ? valittu === n.k || lahella.has(n.k) : luokkajarjestys.indexOf(n.k.ryhma) < raja), r, x, y
    if (nakyy) {
      const p = ruudulla(n.k)
      if (p) {
        x = p[0] - n.l / 2; y = p[1] + (n.k.alue || n.k.linjat || !n.k.piirto ? (n.k.piste ? (valittu ? 30 : 15) : 7) : -9)
        r = [x - 4, y - 2, x + n.l + 4, y + 20]
        nakyy = x > 2 && x + n.l < innerWidth - 2 && y > 0 && y < innerHeight && !varatut.some((v) => r[0] < v[2] && r[2] > v[0] && r[1] < v[3] && r[3] > v[1])
      } else nakyy = false
    }
    n.e.style.visibility = nakyy ? 'visible' : 'hidden'
    if (nakyy) { varatut.push(r); n.e.style.transform = `translate(${x}px,${y}px)` }
  }
  if (minaNimi.p) {
    const r = maanpinnalla(minaNimi.p); minaNimi.e.style.visibility = r ? 'visible' : 'hidden'
    if (r) { const x = r[0] - minaNimi.l / 2, y = r[1] + 13; varatut.push([x - 4, y - 2, x + minaNimi.l + 4, y + 20], [r[0] - 12, r[1] - 12, r[0] + 12, r[1] + 12]); minaNimi.e.style.transform = `translate(${x}px,${y}px)` }
  }
  for (const { a, e, l } of reittinimet) {
    apu.set(a.p[0], 0, -a.p[1]).project(kamera)
    const px = ((apu.x + 1) / 2) * innerWidth, py = ((1 - apu.y) / 2) * innerHeight, x = Math.max(6, Math.min(innerWidth - l - 6, px - l / 2))
    // Nimi siirtyy pisteen alle, jos yläpuolella ei ole tilaa.
    const y = apu.z < 1 && px > 0 && px < innerWidth && py > 0 && py < innerHeight ? (a.tyyppi === 'suoja' ? [py - 50, py + 30] : [py - 29, py + 9]).find((y) => !varatut.some((v) => x - 4 < v[2] && x + l + 4 > v[0] && y - 2 < v[3] && y + 20 > v[1])) : undefined
    e.style.visibility = y === undefined ? 'hidden' : 'visible'
    if (y !== undefined) { varatut.push([x - 4, y - 2, x + l + 4, y + 20]); e.style.transform = `translate(${x}px,${y}px)` }
  }
  paivitaKadut(varatut, innerHeight - (kortti.hidden ? 70 : kortti.offsetHeight))
}
const maanpinnalla = ([x, y]) => { apu.set(x, 0, -y).project(kamera); return apu.z < 1 ? [((apu.x + 1) / 2) * innerWidth, ((1 - apu.y) / 2) * innerHeight] : null }
const paivitaKadut = teeKadut(kohtaus, kamera, ohjain, () => { likainen = 12 })
const minaNimi = { p: null, l: 0, e: document.createElement('span') }

// Kameran liike
let lento = null, valittu = null
const vahanLiiketta = matchMedia('(prefers-reduced-motion: reduce)').matches
function lenna(kohti, etaisyys, suunta) {
  const s = suunta ?? kamera.position.clone().sub(ohjain.target).normalize()
  const loppu = kohti.clone().addScaledVector(s, etaisyys)
  if (vahanLiiketta) { ohjain.target.copy(kohti); kamera.position.copy(loppu); return }
  lento = { t: 0, a: kamera.position.clone(), b: loppu, c: ohjain.target.clone(), d: kohti.clone() }
}
// Keskusta on itä-länsisuunnassa pitkä: pystynäytöllä katsotaan sitä pituussuuntaan lounaasta.
const KAUPUNKI = new THREE.Vector3(-4200, 0, -5400), kaupunkiEtaisyys = () => (innerWidth < innerHeight ? 53000 : 34000), KAUPUNKISUUNTA = new THREE.Vector3(-0.94, 1.05, 0.34).normalize()
const ALKUSUUNTA = new THREE.Vector3(-0.82, 0.6, 0.2).normalize(), ALKU = new THREE.Vector3(-90, -30, 25)
const alkuEtaisyys = () => (innerWidth < innerHeight ? 1330 : 1050)
ohjain.target.copy(ALKU); kamera.position.copy(ALKU).addScaledVector(ALKUSUUNTA, alkuEtaisyys())
let alue = 'keskusta'
function naytaAlue(a) {
  alue = a; $('#alue').textContent = a === 'kaupunki' ? 'Keskusta' : 'Koko kaupunki'
  if (a === 'kaupunki') lenna(KAUPUNKI, kaupunkiEtaisyys(), KAUPUNKISUUNTA); else lenna(ALKU, alkuEtaisyys(), ALKUSUUNTA)
}
$('#alue').onclick = () => naytaAlue(alue === 'kaupunki' ? 'keskusta' : 'kaupunki')
renderer.domElement.addEventListener('pointerdown', () => { lento = null })

// Ohjaus toimii kuin karttasovellus: yksi sormi siirtää, kaksi zoomaa ja kiertää.
// Kallistus vaihtuu vain painikkeesta, joten sormella ei tarvitse hallita kolmea suuntaa.
const PYSTY = new THREE.Vector3(0, 1, 0), kosketukset = new Map(), maa = new THREE.Plane(PYSTY, 0), maaSade = new THREE.Raycaster()
let siirto = null, kiertokulma = null, kierto = 0, kiertoLoppuu = 0
function maassa(x, y) {
  maaSade.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), kamera)
  return maaSade.ray.intersectPlane(maa, new THREE.Vector3())
}
function siirra(x, y) {
  const a = maassa(siirto.x, siirto.y), b = maassa(x, y); siirto = { x, y }
  if (!a || !b) return
  const d = a.sub(b).clampLength(0, kamera.position.distanceTo(ohjain.target) * 0.25), t = ohjain.target
  d.x = Math.max(-18000, Math.min(14500, t.x + d.x)) - t.x; d.z = Math.max(-18500, Math.min(7500, t.z + d.z)) - t.z
  t.add(d); kamera.position.add(d); kamera.updateMatrixWorld()
}
function kierra(kulma) { kamera.position.sub(ohjain.target).applyAxisAngle(PYSTY, kulma).add(ohjain.target) }
const sormikulma = () => { const [a, b] = [...kosketukset.values()]; return Math.atan2(b.y - a.y, b.x - a.x) }
renderer.domElement.addEventListener('pointerdown', (e) => {
  kosketukset.set(e.pointerId, { x: e.clientX, y: e.clientY })
  siirto = kosketukset.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY } : null
  kiertokulma = kosketukset.size === 2 ? sormikulma() : null
}, true)
addEventListener('pointermove', (e) => {
  const k = kosketukset.get(e.pointerId); if (!k || kavely) return
  k.x = e.clientX; k.y = e.clientY
  if (kosketukset.size === 2 && kiertokulma !== null) {
    const uusi = sormikulma(), d = uusi - kiertokulma; kiertokulma = uusi
    kierra(Math.atan2(Math.sin(d), Math.cos(d)))
  } else if (siirto && kosketukset.size === 1) { siirra(e.clientX, e.clientY); $('#elevihje')?.remove() }
}, true)
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => {
  kosketukset.delete(e.pointerId); kiertokulma = null
  // Kun toinen sormi nousee, jäljelle jäänyt jatkaa siirtoa ilman hyppäystä.
  siirto = kosketukset.size === 1 ? { ...[...kosketukset.values()][0] } : null
}, true)
const KALLISTUKSET = [0.12, 0.76, 1.2]
$('#kallista').onclick = () => {
  const nyt = ohjain.getPolarAngle(), i = KALLISTUKSET.reduce((p, k, n) => (Math.abs(k - nyt) < Math.abs(KALLISTUKSET[p] - nyt) ? n : p), 0)
  const uusi = KALLISTUKSET[(i + 1) % 3]
  lenna(ohjain.target.clone(), ohjain.getDistance(), new THREE.Vector3().setFromSphericalCoords(1, uusi, ohjain.getAzimuthalAngle()))
}
for (const b of document.querySelectorAll('[data-kierto]')) {
  const alku = () => { lopetaKompassi(); lento = null; kierto = +b.dataset.kierto; kiertoLoppuu = Infinity; paalla = performance.now(); $('#elevihje')?.remove() }
  let paalla = 0
  const loppu = () => { if (kiertoLoppuu === Infinity) kiertoLoppuu = Math.max(performance.now(), paalla + 450) }
  b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); alku() })
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, loppu)
  b.addEventListener('click', (e) => { if (e.detail === 0) { alku(); loppu() } })
  b.addEventListener('contextmenu', (e) => e.preventDefault())
}
// Piirretään vain, kun jokin muuttuu. Säästää akkua ja pitää liikkeen sujuvana.
let likainen = 30
for (const t of ['pointerdown', 'pointerup', 'click', 'input', 'keydown', 'keyup', 'resize']) addEventListener(t, () => { likainen = 12 }, true)

// Kortti
const kortti = $('#kortti')
let paluu = null
// Tunnelit, joihin pääsee sisään. Huoltotunneliin, suojiin ja teknisiin tiloihin ei pääse.
const METRO = { kampinmetro: 'Kamppi', rautatientori: 'Rautatientori', yliopisto: 'Helsingin yliopisto' }
function sisaan(k) {
  const nappi = (tieto, t) => `<button class="paa" data-${tieto}>${t}</button>`
  if (METRO[k.id]) return nappi('sisaan', 'Kävele asemalla') + nappi('kyyti', 'Aja metrolla')
  if (k.id.startsWith('m-')) return nappi('kyyti', 'Aja metrolla')
  if (k.id === 'kamppi') return nappi('sisaan', 'Kävele käytävillä')
  if (['asematunneli', 'yhdyskaytava'].includes(k.id) || (k.linjat && k.ryhma === 'kavely')) return nappi('sisaan', 'Kävele tunnelissa')
  if (k.linjat && k.ryhma === 'tie' && !k.kaavio) return nappi('sisaan', 'Aja tunnelissa')
  if (k.ryhma !== 'pysakointi' || k.id === 'p-P-Tähtitorninvuori') return ''
  return k.reitit?.luiskat?.length ? nappi('sisaan', 'Aja halliin kadulta') + nappi('sisaan="halli"', 'Suoraan halliin') : nappi('sisaan="halli"', 'Käy hallissa')
}
function rivi(otsikko, arvo, huom) { return `<div><dt>${otsikko}</dt><dd>${arvo}${huom ? `<small>${huom}</small>` : ''}</dd></div>` }
function reittirivi(tyyppi, otsikko, l, huom) {
  return rivi(`<i class="reitti" style="--v:${REITTIVARI[tyyppi]}"></i>${otsikko}`, l?.length ? `<ul>${l.map(([t]) => `<li>${t}</li>`).join('')}</ul>` : 'Ei tiedossa', huom ?? (l?.length ? '' : 'Reitille ei löytynyt lähdettä, joten sitä ei ole piirretty.'))
}
function varita() {
  for (const [id, l] of Object.entries(ryhmat)) for (const o of l) {
    const oma = valittu?.id === id, vieressa = [...lahella].some((k) => k.id === id)
    o.material.opacity = (o.isMesh ? o.userData.peitto * (oma ? 1.7 : 1) : oma ? 1 : 0.75) * (valittu && !oma && !vieressa ? 0.35 : 1)
    o.visible = !piilossa.has(kaikki.find((k) => k.id === id).ryhma)
  }
}
// Valitun kohteen yhteydet: katkoviiva paikasta toiseen. Viiva kertoo yhteyden, ei reittiä.
let lahella = new Set(), yhteysviiva = null
function naytaYhteydet(k, l) {
  lahella = new Set(k?.verkosto ?? l.map((n) => n.k).filter(Boolean))
  if (yhteysviiva) { alla.remove(yhteysviiva); yhteysviiva.geometry.dispose(); yhteysviiva.material.dispose(); yhteysviiva = null }
  const parit = k?.verkosto ? kaikkiViivat(kaikki) : [...lahella].map((n) => [k, n]); if (!parit.length) return
  const v = parit.flatMap(([a, b]) => pilko([[...a.p, a.piirto - 2], [...b.p, b.piirto - 2]], 9, 7)).flatMap(([a, b]) => [a[0], -a[2], -a[1], b[0], -b[2], -b[1]])
  const g = new LineSegmentsGeometry(); g.setPositions(v)
  yhteysviiva = new LineSegments2(g, new LineMaterial({ color: '#ffffff', linewidth: 3, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false })); yhteysviiva.renderOrder = 4; alla.add(yhteysviiva)
  if (!k.linjat && !k.verkosto && !k.reitit) {
    const r = new THREE.Box2().setFromPoints([k, ...lahella].map((n) => new THREE.Vector2(...n.p))), c = r.getCenter(new THREE.Vector2()), s = r.getSize(new THREE.Vector2())
    k.katse = [c.x, c.y]; k.koko = Math.max(190, s.x * 1.15, s.y)
  }
}
function valitse(k) {
  lopetaKompassi()
  suojaviiva.visible = k?.ryhma === 'suoja' && !!k.html
  if (k && !valittu) paluu = { p: kamera.position.clone(), t: ohjain.target.clone() }
  if (k && piilossa.has(k.ryhma)) vaihdaRyhma(k.ryhma)
  valittu = k; const vieressa = k ? naapurit(kaikki, k) : []; naytaYhteydet(k, vieressa); varita(); naytaReitit(k)
  for (const a of kaikki) if (a.viiva) a.viiva.material.linewidth = a === k ? 5 : 2
  $('#kohdelista').hidden = $('#tyokalut').hidden = !!k; $('#otsikko').hidden = !!k; merkki.visible = !!k && !k.piste && !k.linjat && !k.alue && !k.halli && k.ryhma !== 'keskusta'; kortti.hidden = !k
  $('#oma').hidden = !!k
  if (!k) { $('#kierto').style.bottom = ''; return }
  merkki.position.copy(paikka(k, 1)); merkki.material.color.set(k.vari)
  const syv = k.piste ? '' : k.syvyys ? rivi('Syvyys', k.syvyys, k.syvyysHuom) : rivi('Syvyys', 'Ei tiedossa', 'Piirretty arvioituun tasoon, suuntaa-antava.')
  kortti.style.setProperty('--v', k.vari)
  kortti.innerHTML = `<header><div><h2>${k.nimi}</h2><p class="kaytto">${k.kaytto}</p></div><button data-sulje>Sulje</button></header>
    ${sisaan(k)}
    <div class="sisus${k.piste || k.pinta ? ' levea' : ''}">${k.piste || k.pinta ? '' : `<div class="mitta" aria-hidden="true"><s></s><b class="${k.syvyysTila === 'lahde' ? '' : 'arvio'}" style="top:${(k.piirto / 50) * 100}%"></b><em>${k.syvyysTila === 'lahde' ? 'lähteestä' : k.syvyysTila === 'puuttuu' ? 'arvio' : 'epävarma'}</em></div>`}
    <dl>${syv}${k.halli ? rivi('Paikkoja', k.halli.kpl, k.halli.huom) : ''}${rivi('Rakennettu tai avattu', k.vuosi ?? 'Ei tiedossa', k.vuosiHuom)}${rivi('Pääseekö sinne', k.paasy)}${k.tilanne ? rivi('Tilanne', ...k.tilanne) : ''}${k.reitit ? reittirivi('ajo', 'Autolla', k.reitit.ajo, k.reitit.ajoHuom) + reittirivi('kavely', 'Kävellen', k.reitit.kavely, k.reitit.kavelyHuom) : ''}${vieressa.length ? naapuririvi(vieressa) : ''}${rivi('Muodon tarkkuus', k.muoto)}</dl></div>${k.suojaohje ? suojaohje : ''}
    <p class="lahteet"><span>Lähteet:</span>${(k.lahteet ?? []).map((l) => `<a href="${l.url}" target="_blank" rel="noopener">${l.nimi}</a>`).join('')}</p>`
  if (k.html) kortti.innerHTML = k.html
  kortti.scrollTop = 0
  $('#kierto').style.bottom = `${Math.min(kortti.offsetHeight, innerHeight * 0.6) + 12}px`; $('#elevihje')?.remove()
  const e = Math.max(260, (k.koko ?? 170) * (k.linjat ? k.vali ?? 3.6 : k.katse ? k.vali ?? (k.koko > 450 ? 3.7 : k.ryhma === 'keskusta' || k.ryhma === 'metro' ? 2.6 : 3) : 2.1))
  const s = kamera.position.clone().sub(ohjain.target).normalize(); s.y = Math.min(Math.max(s.y, 0.35), 0.75)
  if (k.html && !k.verkosto) s.setFromSphericalCoords(1, 0.4, ohjain.getAzimuthalAngle())
  const kohti = paikka(k, liioittelu(e)); if (k.katse) kohti.set(k.katse[0], 0, -k.katse[1])
  s.normalize()
  // Kortti peittää alaosan, joten kohde nostetaan näkyvän alueen keskelle.
  if (k.katse) return lenna(kohti.addScaledVector(new THREE.Vector3(0, 1, 0).addScaledVector(s, -s.y).normalize(), -e * (k.html ? 0.26 : k.koko > 450 || k.linjat ? 0.24 : 0.2)), e, s)
  lenna(kohti.add(new THREE.Vector3(0, -e * 0.17, 0)), e, s.normalize())
}
kortti.addEventListener('click', (e) => {
  const kohde = e.target.closest('[data-kohde]')?.dataset.kohde
  if (kohde) return valitse(kaikki.find((k) => k.id === kohde))
  if (e.target.closest('[data-sulje]')) { valitse(null); if (paluu) lenna(paluu.t, paluu.p.distanceTo(paluu.t), paluu.p.clone().sub(paluu.t).normalize()); paluu = null }
  const takaisin = e.target.closest('[data-takaisin]'); if (takaisin) return astu(...takaisin.dataset.takaisin.split('|').map((v, i) => (i ? +v : v)))
  const sis = e.target.closest('[data-sisaan],[data-kyyti]'); if (sis) avaaTunneli(valittu, 'kyyti' in sis.dataset ? 'kyyti' : sis.dataset.sisaan, sis)
  if (e.target.closest('[data-keskelta]')) naytaLahimmat(kartanKeskelta(), { keskelta: true })
  if (e.target.closest('[data-lahin]')) $('#lahinSuoja').click()
})
// Oma sijainti
const mina = new THREE.Group(); mina.visible = false; kohtaus.add(mina)
const minaPiste = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)), new THREE.PointsMaterial({ map: ympyra, color: '#4da3ff', size: 26, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false, fog: false })); minaPiste.renderOrder = 6
const minaYdin = new THREE.Points(minaPiste.geometry, minaPiste.material.clone()); minaYdin.material.color.set('#fff'); minaYdin.material.size = 11; minaYdin.renderOrder = 7
const minaTarkkuus = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4da3ff', transparent: true, opacity: 0.13, depthWrite: false, fog: false }))
mina.add(minaTarkkuus, minaPiste, minaYdin)
minaNimi.e.textContent = 'Olet tässä'; minaNimi.e.style.color = '#8cc4ff'; minaNimi.e.style.visibility = 'hidden'; $('#kadunnimet').append(minaNimi.e); minaNimi.e.className = 'mina'
const suojaviiva = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 14, gapSize: 10, transparent: true, opacity: 0.8, depthTest: false, fog: false })); suojaviiva.visible = false; suojaviiva.frustumCulled = false; suojaviiva.renderOrder = 5; kohtaus.add(suojaviiva)
let oma = null, lopetaSeuranta = null, odottaa = null, lopetaSuunta = null, tavoite = null, suuntaOdottaa = false
const ilmoitus = (t) => { $('#ilmoitus').innerHTML = t; $('#ilmoitus').hidden = !t; clearTimeout(ilmoitus.a); if (t) ilmoitus.a = setTimeout(() => { $('#ilmoitus').hidden = true }, 9000) }
const kartanKeskelta = () => [ohjain.target.x, -ohjain.target.z]
function omaTeksti() { $('#sijainti').textContent = odottaa ? 'Haetaan…' : lopetaSuunta ? 'Lopeta kääntö' : oma ? 'Käännä suuntaani' : 'Sijaintini' ; $('#keskita').hidden = !oma }
function haeSijainti(sitten) {
  if (oma) return sitten()
  odottaa = sitten; omaTeksti(); lopetaSeuranta?.()
  lopetaSeuranta = seuraa((s) => {
    if (!alueella(s.p)) { lopetaSeuranta(); odottaa = null; omaTeksti(); return ilmoitus('Sijaintisi on kartan alueen ulkopuolella. Kartta kattaa vain Helsingin seudun.') }
    oma = s; mina.position.set(s.p[0], 0, -s.p[1]); minaTarkkuus.scale.setScalar(Math.max(4, s.tarkkuus)); mina.visible = true; minaNimi.p = s.p; minaNimi.l ||= minaNimi.e.offsetWidth
    if (lopetaSuunta && !lento) siirraKeskelle(s.p)
    likainen = 12; const o = odottaa; odottaa = null; omaTeksti(); o?.()
  }, (e) => {
    if (!odottaa) return // Hetkellinen katkos: viimeisin paikka jää näkyviin.
    lopetaSeuranta?.(); const suojaa = odottaa === omatSuojat; odottaa = null; omaTeksti()
    const syy = e.code === 1 ? 'Sijaintia ei saatu, koska lupa puuttuu. Salli sijainti selaimen asetuksista.' : 'Sijaintia ei saatu. Yritä uudelleen ulkona tai ikkunan lähellä.'
    // Kartan keskikohta kelpaa vain, kun kartta on zoomattu johonkin paikkaan.
    if (suojaa && kamera.position.distanceTo(ohjain.target) > 4500) ilmoitus(`${syy} Voit myös zoomata kartalla haluamaasi paikkaan ja painaa uudelleen.`)
    else if (suojaa) naytaLahimmat(kartanKeskelta(), { keskelta: true }, syy); else ilmoitus(syy)
  })
}
function siirraKeskelle([x, y]) { const d = new THREE.Vector3(x, 0, -y).sub(ohjain.target); ohjain.target.add(d); kamera.position.add(d) }
const lennaOmaan = () => lenna(new THREE.Vector3(oma.p[0], 0, -oma.p[1]), 620, new THREE.Vector3().setFromSphericalCoords(1, 0.55, lopetaSuunta ? ohjain.getAzimuthalAngle() : 0))
function lopetaKompassi() { if (!lopetaSuunta) return; lopetaSuunta(); lopetaSuunta = tavoite = null; omaTeksti() }
$('#keskita').onclick = lennaOmaan
$('#sijainti').onclick = async () => {
  $('#elevihje')?.remove()
  if (odottaa || suuntaOdottaa) return
  if (lopetaSuunta) return lopetaKompassi()
  if (!oma) return haeSijainti(lennaOmaan)
  suuntaOdottaa = true
  try {
    let saatu = false
    lopetaSuunta = await kompassi((h) => { if (!saatu) ilmoitus('Kartta kääntyy nyt puhelimen suuntaan. Kompassi on suuntaa-antava.'); saatu = true; tavoite = -h; likainen = 12 })
    lennaOmaan(); omaTeksti()
    setTimeout(() => { if (!saatu && lopetaSuunta) { lopetaKompassi(); ilmoitus('Tässä laitteessa ei ole kompassia. Pyöritä karttaa painikkeilla.') } }, 2500)
  } catch (e) { console.warn('kompassi', e.message); ilmoitus('Kompassia ei saatu käyttöön. Salli liike ja suunta, tai pyöritä karttaa painikkeilla.') }
  suuntaOdottaa = false
}
// Lähin yleinen väestönsuoja
function naytaLahimmat(p, tiedot, syy) {
  const l = lahimmat(p), [s] = l, x = [p[0], s.p[0]], y = [p[1], s.p[1]]
  suojaviiva.geometry.dispose(); suojaviiva.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([p[0], 0, -p[1], s.p[0], 0, -s.p[1]], 3))
  suojaviiva.material.dashSize = s.m / 40; suojaviiva.material.gapSize = s.m / 60; suojaviiva.computeLineDistances()
  if (valittu) valitse(null)
  valitse({ id: 'lahin', ryhma: 'suoja', piste: true, piirto: 0, vari: '#fff', p: s.p, katse: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2], koko: Math.max(120, s.m), vali: 4.6,
    html: suojakortti(p, l, tiedot).replace('</header>', syy ? `</header><p class="huom">${syy}</p>` : '</header>'),
    reitit: { pisteet: l.map((a, i) => ({ tyyppi: 'suoja', p: a.p, nimi: `${i + 1}. ${suojanNimi(a.n)}, ${matkana(a.m)}` })) } })
}
const omatSuojat = () => naytaLahimmat(oma.p, { tarkkuus: oma.tarkkuus })
$('#yhteydet').onclick = () => valitse(verkostokohde(kaikki))
$('#lahinSuoja').onclick = () => { if (!odottaa) haeSijainti(omatSuojat); if (odottaa) ilmoitus('Haetaan sijaintiasi. Salli sijainti, jos puhelin kysyy.') }

// Suodatus ja haku
function vaihdaRyhma(r) {
  piilossa.has(r) ? piilossa.delete(r) : piilossa.add(r)
  document.querySelector(`[data-ryhma=${r}]`)?.setAttribute('aria-pressed', !piilossa.has(r))
  for (const o of ryhmaOliot[r] ?? []) o.visible = !piilossa.has(r)
  varita()
}
for (const [id, l] of Object.entries(luokat)) {
  const b = document.createElement('button'); b.style.setProperty('--v', l.vari); b.dataset.ryhma = id; b.setAttribute('aria-pressed', 'true')
  b.innerHTML = `<i></i>${l.nimi}`; b.onclick = () => vaihdaRyhma(id); $('#kohdelista').append(b)
}
function haku() {
  const q = $('#hakusana').value.trim().toLowerCase(), ul = $('#tulokset'); ul.replaceChildren()
  const l = kaikki.filter((k) => `${k.nimi} ${k.kaytto} ${luokat[k.ryhma].nimi}`.toLowerCase().includes(q)).sort((a, b) => luokkajarjestys.indexOf(a.ryhma) - luokkajarjestys.indexOf(b.ryhma) || a.nimi.localeCompare(b.nimi, 'fi'))
  for (const k of l) {
    const li = document.createElement('li'), b = document.createElement('button'); b.style.setProperty('--v', k.vari)
    b.innerHTML = `<i></i><span>${k.nimi}<small>${k.kaytto}</small></span>`; b.onclick = () => { $('#haku').close(); valitse(k) }; li.append(b); ul.append(li)
  }
  if (!l.length) ul.innerHTML = '<p>Ei osumia. Kokeile lyhyempää hakusanaa.</p>'
}
$('#hakusana').oninput = haku
$('#avaaHaku').onclick = () => { $('#hakusana').value = ''; haku(); $('#haku').showModal(); $('#haku h2').focus() }
$('#kaupunki').onclick = (e) => { kaupunki.visible = !kaupunki.visible; e.currentTarget.setAttribute('aria-pressed', kaupunki.visible) }
$('#avaaLahteet').onclick = () => $('#lahteet').showModal()

// Napautus: osuma tilaan, muuten lähin nimi sormen alla.
const sade = new THREE.Raycaster(), sormet = new Map()
let alku = null
renderer.domElement.addEventListener('pointerdown', (e) => { sormet.set(e.pointerId, 1); alku = sormet.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null })
addEventListener('pointercancel', (e) => { sormet.delete(e.pointerId); alku = null })
addEventListener('pointerup', (e) => {
  sormet.delete(e.pointerId)
  if (kavely || !alku || e.target !== renderer.domElement) return
  if (Math.hypot(e.clientX - alku.x, e.clientY - alku.y) > 9 || performance.now() - alku.t > 600) return
  const n = nimet.find((n) => { if (n.e.style.visibility !== 'visible') return false; const r = n.e.getBoundingClientRect(); return e.clientX > r.left - 10 && e.clientX < r.right + 10 && e.clientY > r.top - 12 && e.clientY < r.bottom + 12 })
  if (n) return valitse(n.k)
  // Kaukaa osutaan lähimpään pisteeseen, läheltä ensin itse tilaan.
  const lahin = () => {
    let paras = null, m = 26
    for (const k of kaikki) { if (piilossa.has(k.ryhma)) continue; const p = ruudulla(k); if (!p) continue; const d = Math.hypot(p[0] - e.clientX, p[1] - e.clientY); if (d < m) { m = d; paras = k } }
    return paras
  }
  if (kamera.position.distanceTo(ohjain.target) > 3000) { const k = lahin(); if (k) valitse(k); return }
  // Ohuisiin käytäviin on vaikea osua, joten kokeillaan myös sormen ympäriltä.
  for (const [dx, dy] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) {
    sade.setFromCamera(new THREE.Vector2(((e.clientX + dx) / innerWidth) * 2 - 1, 1 - ((e.clientY + dy) / innerHeight) * 2), kamera)
    const o = sade.intersectObjects(osuttavat.filter((m) => m.visible))
    if (o.length) {
      return valitse(kaikki.find((k) => k.id === o[0].object.userData.id))
    }
  }
  const k = lahin(); if (k) valitse(k)
})

// Kävely
let kavely = null, missa = ''
const pikkukartta = teePikkukartta($('#pikkukartta'), data.tiet)
const kavelyt = {}
// Opasteet päivitetään neljästi sekunnissa, nuoli joka kuvassa.
let opasAika = 0, maalit = []
const naytaPikkukartta = (nyt) => { const p = kavely.kamera.position, n = $('#opasvalinta').value; pikkukartta.paivita(nyt, p.x, -p.z, -(kavely.suunta?.() ?? kavely.kamera.rotation.y), n && maalit.find((m) => m.n === n)?.p) }
const teksti = (s, t) => { const e = $(s); if (e.textContent !== t) e.textContent = t }
function naytaOpas(nyt) {
  if (nyt - opasAika < 200) return
  opasAika = nyt
  const t = kavely.opastus.tila(), o = t.opas
  $('#katse').hidden = !t.katse; teksti('#katse', t.katse)
  $('#opasnuoli').hidden = !o || o.perilla; $('#opasrivit').hidden = !!o; $('#opaskohde').hidden = !o
  if (o) {
    $('#opasnuoli').style.transform = `rotate(${o.kulma}rad)`
    const a = Math.abs(o.kulma), s = a < 0.3 ? 'suoraan eteenpäin' : a > 2.4 ? 'käänny ympäri' : o.kulma < 0 ? 'käänny vasemmalle' : 'käänny oikealle'
    teksti('#opaskohde', o.perilla ? 'Olet perillä' : `${o.matka}, ${s}`)
  } else {
    const h = t.rivit.map((r) => `<li><b aria-hidden="true">${r.nuoli}</b><span>${r.suunta}: ${r.nimi}</span><em>${r.matka}</em></li>`).join('')
    if (naytaOpas.h !== h) $('#opasrivit').innerHTML = naytaOpas.h = h
  }
}
$('#opasvalinta').onchange = (e) => {
  if (e.target.value.startsWith('osa:')) { e.target.blur(); return astuOsaan(+e.target.value.slice(4)) }
  kavely?.opastus.valitse(e.target.value); opasAika = 0; e.target.blur() }
const naytaPaikka = (n) => { if (n !== missa) $('#paikka').textContent = missa = n }
function aloitaKavely(laji, tee, nimi, tieto, paa) {
  kavely = laji === 'sisalla' ? tee() : kavelyt[laji] ??= tee(); paa === undefined ? kavely.aloita() : kavely.aloitaPaasta(paa); koko(); $('#siirry').hidden = true; edessa = null; painettu = 0
  kavely.opastus.valitse(null); opasAika = 0; $('#opasvalinta').replaceChildren(new Option('Mihin haluat mennä?', ''), ...kavely.opastus.kohteet.map((n) => new Option(n, n)))
  missa = ''; naytaPaikka(kavely.paikka?.() ?? nimi); $('#paikkatieto').textContent = tieto
  $('#kavelytila').classList.toggle('keksitty', laji === 'keksitty')
  ohjain.enabled = false; kortti.hidden = true
  lopetaKompassi()
  for (const s of ['#otsikko', '#tyokalut', '#nimet', '#kadunnimet', '#kierto', '#kohdelista', '#oma']) $(s).hidden = true
  $('#elevihje')?.remove(); $('#kavelytila').hidden = false; $('#vihje').hidden = false
  $('#opas').style.top = `${Math.max(84, $('.ylapalkki').offsetHeight - 6)}px`
  const o = laji === 'sisalla' ? sisa.osat[sisa.i] : null
  if (o?.linja) { const l = parit(o.linja.v.flatMap((v, i) => (i % 3 === 2 ? [] : [v]))); pikkukartta.aloita({ metro: true, linjat: [l], asemat: (maalit = o.linja.a.map(([m, n]) => ({ n, p: l[Math.round((m / o.linja.m) * (l.length - 1))] }))) }) }
  else if (o) { maalit = o.o.k.map(([i, n]) => ({ n, p: o.o.s[i] })); pikkukartta.aloita({ linjat: o.o.e.map(([a, b]) => [o.o.s[a], o.o.s[b]]) }) }
  else {
    const alue = []; maalit = kavely.opastus.lista.map((k) => ({ n: k.nimi, p: [k.x, -k.z] }))
    for (let x = -36; x < 36; x += 0.5) for (let z = -38; z < 38; z += 0.5) if (kavely.vapaa(x, z)) alue.push([x, -z])
    pikkukartta.aloita({ alue, ruutu: 0.5, linjat: [alue] })
  }
}
function poistu(k) {
  const s = sisa && kavely === sisa.nyt ? sisa : null
  kavely.tila.eteen = kavely.tila.kaanto = 0; kavely = null; ohjain.enabled = true; likainen = 5
  for (const s of ['#tyokalut', '#nimet', '#kadunnimet', '#kierto', '#oma']) $(s).hidden = false
  $('#kavelytila').hidden = true
  if (s) { s.havita(s.nyt); sisa = null; valitse(k ?? s.kohde) } else for (const s of ['#otsikko', '#kohdelista']) $(s).hidden = false
}
$('#lopeta').onclick = () => poistu()

// Muut tunnelit ladataan vasta, kun niihin mennään. Kerrallaan muistissa on yksi.
let sisa = null, moduuli = null, edessa = null, painettu = 0
const haut = {}
const hae = (n) => haut[n] ??= fetch(`/data/${n}.json`).then((v) => { if (!v.ok) throw new Error(v.status); return v.json() }).catch((e) => { delete haut[n]; throw e })
const lataaSisat = async (n) => { const [m, d] = await Promise.all([import('./tunnelissa.js'), hae(n)]); moduuli = m; return d }
async function avaaTunneli(k, mita, nappi) {
  const t = nappi.textContent; nappi.disabled = true; nappi.textContent = 'Avataan…'
  try {
    const d = await lataaSisat(mita === 'kyyti' ? 'kyyti' : 'sisat')
    if (valittu !== k || kavely) return
    if (mita === 'kyyti') await kyytiin(k.id.startsWith('m-') ? k.id.slice(2) : METRO[k.id])
    else if (mita === 'halli') await astu('h-' + k.id.slice(2), 0)
    else { const o = d[k.id].o[0]; await astu(k.id, 0, k.id.startsWith('p-') ? o.j.find((j) => j[1] === 'katu')?.[0] : undefined) }
  } catch (e) { console.error(e); nappi.textContent = 'Ei onnistunut. Yritä uudelleen'; nappi.disabled = false; return }
  nappi.textContent = t; nappi.disabled = false
}
// Siirrytään verkkoon id, sen osaan i ja halutessa tiettyyn päähän. Hallien sisätilat alkavat h-kirjaimella.
async function astu(id, i, paa) {
  const d = await lataaSisat('sisat'), k = kaikki.find((a) => a.id === id.replace(/^h-/, 'p-')), m = moduuli, halli = d['h-' + k.id.slice(2)]
  const ajo = k.ryhma === 'tie' ? 'tie' : 'ramppi', s = d[k.id], oikea = k.id === 'p-P-CityForum'
  const osat = [...(s?.o ?? []).map((o, n) => ({ id: k.id, n, o, otsikko: k.nimi, nimi: o.k.slice(0, 2).map((x) => x[1]).join(' ja ') || 'Muu osa', tee: () => m.teeTunneli(k.id === 'asematunneli' ? { ...o, w: 3 } : o, s.l === 'ajo' ? ajo : 'kavely'), tieto: `${k.sisahuom ?? ''}Linja OpenStreetMapista, ulkonäkö ja kyltit suuntaa-antavia.` })),
    ...(k.id.startsWith('p-') ? halli?.o ?? [] : []).map((o, n) => ({ id: 'h-' + k.id.slice(2), n, o, otsikko: `${k.nimi}, ${o.t || 'halli'}`, nimi: `Halli${o.t ? ', ' + o.t : ''}`, tee: () => m.teeTunneli(o, 'halli'), tieto: oikea ? 'Kaistat OpenStreetMapista. Ovien paikat, ruudut ja autot on kuviteltu.' : 'Kuviteltu sisätila. Kaistat, ovet ja autot eivät ole todellisia.' }))]
  vaihda({ kohde: k, havita: m.havita, osat }, osat.findIndex((o) => o.id === id && o.n === i), paa)
}
async function kyytiin(asema) {
  const d = await lataaSisat('kyyti'), m = moduuli, k = kaikki.find((a) => a.id === 'm-' + asema || METRO[a.id] === asema)
  const osat = d.filter((x) => x.a.some((a) => a[1] === asema)).map((o) => ({ linja: o, otsikko: 'Metro', nimi: `Pääteasema ${o.n}`, tee: () => m.teeKyyti(o, asema), tieto: 'Linja OpenStreetMapista, ulkonäkö suuntaa-antava.' }))
  vaihda({ kohde: k, havita: m.havita, osat }, 0)
}
function vaihda(uusi, i, paa) {
  const vanha = sisa?.nyt, o = uusi.osat[i]; if (kavely) kavely.tila.eteen = kavely.tila.kaanto = 0
  const pohjassa = kavely && document.querySelector('.ohjaimet button:active')?.dataset.suunta
  sisa = uusi; sisa.i = i
  aloitaKavely('sisalla', () => (uusi.nyt = o.tee()), o.otsikko, o.tieto, paa)
  if (pohjassa) kavely.tila.eteen = +pohjassa // Kulku jatkuu, jos nuoli on yhä pohjassa.
  if (vanha) uusi.havita(vanha)
  if (uusi.osat.length < 2) return
  const g = document.createElement('optgroup'); g.label = 'Siirry toiseen osaan'
  uusi.osat.forEach((a, j) => { if (j !== i) g.append(new Option(a.nimi, `osa:${j}`)) })
  $('#opasvalinta').append(g)
}
const astuOsaan = (i) => vaihda(sisa, i)

// Tunnelin pään jatko: painike tulee näkyviin pään lähellä, ja päähän asti kulkeva jatkaa itsestään.
const JATKO = { katu: (n) => (/^Uloskäynti|^Ulos|terminaali/.test(n) ? n : `Kadulle: ${n}`), r: (n) => (/^Ajoväylä/.test(n) ? n : `Jatka: ${n}`), paikka: (n) => `Avaa: ${n}`, metro: () => 'Nouse metroon', asema: (n) => `Jää pois: ${n}`, umpi: () => 'Reitti päättyy tähän. Jatkoa ei ole lähteissä.' }
function naytaJatko(dt) {
  const e = kavely.jatko?.() ?? null, n = $('#siirry')
  if (e?.j !== edessa?.j) { painettu = 0; n.hidden = !e; if (e) { n.textContent = JATKO[e.j[1]](e.j[2]); n.disabled = e.j[1] === 'umpi' } }
  edessa = e
  if (!e?.perilla || kavely.tila.eteen <= 0 || !['katu', 'r', 'paikka'].includes(e.j[1])) painettu = 0
  else if ((painettu += dt) > 0.3) { painettu = -9; jatka(e) }
}
async function jatka({ j, p }) {
  const [solmu, tyyppi, nimi, mihin] = j, s = sisa, o = s.osat[s.i]
  try {
    if (tyyppi === 'r') return await astu(...mihin)
    if (tyyppi === 'metro') return await kyytiin(mihin)
    if (tyyppi === 'paikka') return poistu(kaikki.find((k) => k.id === mihin))
    if (tyyppi === 'asema') {
      const id = Object.keys(METRO).find((a) => METRO[a] === nimi), d = id && (await lataaSisat('sisat'))[id].o[0].j.find((a) => a[1] === 'metro')
      return id ? await astu(id, 0, d[0]) : poistu(kaikki.find((k) => k.id === 'm-' + nimi))
    }
    const paikka = mihin ?? p
    poistu({ id: 'ulos', ryhma: s.kohde.ryhma, p: paikka, piirto: 0, vari: '#ffd166', koko: 120,
      html: `<header><div><h2>Tulit ulos</h2><p class="kaytto">${nimi.replace(/^Ulos$/, 'Tunnelin pää')}</p></div><button data-sulje>Sulje</button></header><p>Keltainen merkki näyttää kartalla paikan, jossa olet. ${o.id.startsWith('h-') ? 'Ajoväylän tarkka linja ei ole tiedossa.' : 'Paikka on tunnelin pää kartta-aineistossa.'}</p><button class="paa" data-takaisin="${o.id}|${o.n}|${solmu}">Takaisin sisään</button>` })
  } catch (e) { console.error(e); ilmoitus('Jatkon lataaminen ei onnistunut. Yritä uudelleen.') }
}
$('#siirry').onclick = () => { if (edessa) jatka(edessa) }
$('#avaaKeksitty').onclick = () => { if (valittu) kortti.querySelector('[data-sulje]').click(); $('#keksitty').showModal() }
$('#astu').onclick = async () => {
  const n = $('#astu'); n.disabled = true; n.textContent = 'Louhitaan kalliota…'
  try {
    const { teeKeksitty } = await import('./keksitty.js')
    await new Promise((r) => setTimeout(r, 60)) // Teksti ehtii näkyä ennen laskentaa.
    aloitaKavely('keksitty', teeKeksitty, '', 'Keksitty paikka. Ei ole olemassa.'); $('#keksitty').close()
  } catch (e) { console.error(e); n.textContent = 'Ei onnistunut. Yritä uudelleen'; n.disabled = false; return }
  n.textContent = 'Astu sisään'; n.disabled = false
}
for (const b of document.querySelectorAll('[data-suunta],[data-kaanny]')) {
  const [avain, arvo] = b.dataset.suunta ? ['eteen', +b.dataset.suunta] : ['kaanto', +b.dataset.kaanny]
  b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); kavely.tila[avain] = arvo; $('#vihje').hidden = true })
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { if (kavely) kavely.tila[avain] = 0 })
  b.addEventListener('contextmenu', (e) => e.preventDefault())
}
let veto = null
renderer.domElement.addEventListener('pointerdown', (e) => { if (kavely) veto = { id: e.pointerId, x: e.clientX, y: e.clientY } })
addEventListener('pointermove', (e) => { if (kavely && veto?.id === e.pointerId) { kavely.katso(e.clientX - veto.x, e.clientY - veto.y); veto.x = e.clientX; veto.y = e.clientY } })
addEventListener('pointerup', (e) => { if (veto?.id === e.pointerId) veto = null })
const nappaimet = { ArrowUp: ['eteen', 1], w: ['eteen', 1], ArrowDown: ['eteen', -1], s: ['eteen', -1], ArrowLeft: ['kaanto', 1], a: ['kaanto', 1], ArrowRight: ['kaanto', -1], d: ['kaanto', -1] }
addEventListener('keydown', (e) => { const n = nappaimet[e.key]; if (kavely && n) { kavely.tila[n[0]] = n[1]; $('#vihje').hidden = true; e.preventDefault() } else if (e.key === 'Escape') { if (kavely) $('#lopeta').click(); else if (valittu) kortti.querySelector('[data-sulje]').click() } })
addEventListener('keyup', (e) => { const n = nappaimet[e.key]; if (kavely && n) kavely.tila[n[0]] = 0 })
addEventListener('blur', () => { if (kavely) kavely.tila.eteen = kavely.tila.kaanto = 0 })

function koko() {
  renderer.setSize(innerWidth, innerHeight, false)
  for (const k of [kamera, kavely?.kamera]) if (k) { k.aspect = innerWidth / innerHeight; k.updateProjectionMatrix() }
}
addEventListener('resize', koko); koko()
document.fonts?.ready.then(() => nimet.forEach((n) => { n.l = n.e.offsetWidth; likainen = 5 }))

let edellinen = performance.now(), hitaat = 0
renderer.setAnimationLoop((nyt) => {
  const raaka = nyt - edellinen, dt = Math.min(0.05, raaka / 1000); edellinen = nyt
  if (kavely) { kavely.askel(dt); if (kavely.paikka) naytaPaikka(kavely.paikka()); else if (kavely.arviolla) naytaPaikka(sisa.osat[sisa.i].otsikko + (kavely.arviolla() ? ' (arvio)' : '')); naytaJatko(dt); if (!kavely) return; naytaOpas(nyt); naytaPikkukartta(nyt); renderer.render(kavely.kohtaus, kavely.kamera); return }
  if (lento) {
    lento.t = Math.min(1, lento.t + dt / 0.9)
    const s = 1 - (1 - lento.t) ** 3
    kamera.position.lerpVectors(lento.a, lento.b, s); ohjain.target.lerpVectors(lento.c, lento.d, s)
    if (lento.t === 1) lento = null
  }
  if (tavoite !== null && !lento) {
    const d = tavoite - ohjain.getAzimuthalAngle(), e = Math.atan2(Math.sin(d), Math.cos(d))
    if (Math.abs(e) > 0.01) { kierra(e * Math.min(1, dt * 6)); likainen = 12 }
  }
  if (kierto) { if (nyt < kiertoLoppuu) kierra(kierto * dt * 1.15); else kierto = 0 }
  const muuttui = ohjain.update()
  if (!muuttui && !lento && !kierto && likainen <= 0) { hitaat = 0; return }
  likainen--
  // Jos puhelin ei pysy mukana, piirtotarkkuutta lasketaan portaittain.
  if (muuttui && raaka > 26 && raaka < 250) hitaat++; else if (hitaat) hitaat -= 0.5
  if (hitaat > 14 && renderer.getPixelRatio() > 1.1) { renderer.setPixelRatio(Math.max(1.1, renderer.getPixelRatio() - 0.4)); koko(); hitaat = 0 }
  const matka = kamera.position.distanceTo(ohjain.target), kerroin = liioittelu(matka)
  alla.scale.y = kerroin
  kamera.near = Math.max(2, matka * 0.02); kamera.far = matka * 4 + 3000; kamera.updateProjectionMatrix()
  kohtaus.fog.near = matka * 0.85; kohtaus.fog.far = matka * 2.1 + 300
  // Kaukaa talot eivät erotu, joten niitä ei piirretä.
  if (kaupunkiViivat) { kaupunkiViivat.visible = matka < 11000; kaupunkiViivat.material.opacity = matka > 6000 ? 0.09 : 0.15 }
  const teksti = `Syvyydet on piirretty ${kerroin < 3 ? '2,5' : Math.round(kerroin)}-kertaisina.`
  if (teksti !== mittateksti) $('#mittakaava').textContent = mittateksti = teksti
  renderer.render(kohtaus, kamera); paivitaNimet()
})

lataaKaupunki().catch((e) => {
  console.error(e); naytaAlue('keskusta')
  $('#mittakaava').insertAdjacentHTML('afterend', '<p>Koko kaupungin aineisto ei latautunut. Päivitä sivu.</p>')
})
if (import.meta.env.DEV) window.testi = { get kavely() { return kavely }, ohjain, kamera, renderer }
