import '@fontsource-variable/archivo/wdth.css'
import './tyyli.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import data from './data/keskusta.json'
import { kohteet } from './kohteet.js'
import { levy, kaytava, yhdista } from './muodot.js'
import { teeKavely } from './kavely.js'

const $ = (s) => document.querySelector(s)
const LIIOITTELU = 2.5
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
Object.assign(ohjain, { enableDamping: true, dampingFactor: 0.08, maxDistance: 1900, minDistance: 90, maxPolarAngle: 1.5, zoomToCursor: false })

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
const alla = new THREE.Group(); alla.scale.y = LIIOITTELU; kohtaus.add(alla)
const osuttavat = [], ryhmat = {}
const asemaNimi = { kampinmetro: 'Kamppi', rautatientori: 'Rautatientori', yliopisto: 'Helsingin yliopisto' }
function hehku(id, geometriat, vari, peitto) {
  const g = yhdista(geometriat)
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: vari, transparent: true, opacity: peitto, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
  const r = new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: vari, transparent: true, opacity: 0.75, depthWrite: false }))
  m.userData = { id, peitto }; alla.add(m, r)
  if (id) { osuttavat.push(m); (ryhmat[id] ??= []).push(m, r) }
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
  if (tila) hehku(k.id, [tila], k.vari, 0.16)
  if (k.id === 'kamppi' && data.terminaali) hehku(k.id, [levy(data.terminaali, -6, 4)], k.vari, 0.3)
  const kehys = new THREE.Box3()
  for (const o of ryhmat[k.id]) { o.geometry.computeBoundingBox(); kehys.union(o.geometry.boundingBox) }
  const c = kehys.getCenter(new THREE.Vector3())
  k.keski = new THREE.Vector3(c.x, -k.piirto * LIIOITTELU, c.z)
  k.koko = Math.max(kehys.max.x - kehys.min.x, kehys.max.z - kehys.min.z)
}
hehku(null, data.metro.map((l) => kaytava(l, 4.5, 4)), '#d9551a', 0.13)
hehku(null, data.laiturit.map((l) => kaytava(l, 3, 1)), '#ffb37a', 0.3)

// Nimet
const nimet = kohteet.map((k) => {
  const e = document.createElement('span'); e.textContent = k.lyhyt; e.style.color = k.vari; $('#nimet').append(e)
  return { k, e, l: 0 }
})
const jarjestys = ['asematunneli', 'kampinmetro', 'rautatientori', 'yliopisto', 'kamppi', 'forum', 'kluuvi', 'yhdyskaytava']
nimet.sort((a, b) => jarjestys.indexOf(a.k.id) - jarjestys.indexOf(b.k.id))
const apu = new THREE.Vector3()
function paivitaNimet() {
  const varatut = []
  for (const n of nimet) {
    n.l ||= n.e.offsetWidth
    apu.copy(n.k.keski).project(kamera)
    const x = ((apu.x + 1) / 2) * innerWidth - n.l / 2, y = ((1 - apu.y) / 2) * innerHeight - 9
    const r = [x - 4, y - 2, x + n.l + 4, y + 20]
    const nakyy = apu.z < 1 && x > 2 && x + n.l < innerWidth - 2 && (!valittu || valittu === n.k) && !varatut.some((v) => r[0] < v[2] && r[2] > v[0] && r[1] < v[3] && r[3] > v[1])
    n.e.style.visibility = nakyy ? 'visible' : 'hidden'
    if (nakyy) { varatut.push(r); n.e.style.transform = `translate(${x}px,${y}px)` }
  }
}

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
const ALKUSUUNTA = new THREE.Vector3(-0.82, 0.6, 0.2).normalize(), ALKU = new THREE.Vector3(-90, -30, 25)
const alkuEtaisyys = () => (innerWidth < innerHeight ? 1330 : 1050)
ohjain.target.copy(ALKU); kamera.position.copy(ALKU).addScaledVector(ALKUSUUNTA, alkuEtaisyys())
renderer.domElement.addEventListener('pointerdown', () => { lento = null })

// Kortti
const kortti = $('#kortti')
function rivi(otsikko, arvo, huom) { return `<div><dt>${otsikko}</dt><dd>${arvo}${huom ? `<small>${huom}</small>` : ''}</dd></div>` }
function valitse(k) {
  valittu = k
  for (const [id, l] of Object.entries(ryhmat)) for (const o of l) o.material.opacity = (o.isMesh ? o.userData.peitto * (k?.id === id ? 1.7 : 1) : k?.id === id ? 1 : 0.75) * (k && k.id !== id ? 0.35 : 1)
  $('#kohdelista').hidden = !!k; $('#otsikko').hidden = !!k; kortti.hidden = !k
  if (!k) return
  const syv = k.syvyys ? rivi('Syvyys', k.syvyys, k.syvyysHuom) : rivi('Syvyys', 'Ei tiedossa', 'Piirretty kerrosjärjestyksen mukaan, suuntaa-antava.')
  kortti.style.setProperty('--v', k.vari)
  kortti.innerHTML = `<header><div><h2>${k.nimi}</h2><p class="kaytto">${k.kaytto}</p></div><button data-sulje>Sulje</button></header>
    ${k.kavely ? '<button class="paa" data-kavele>Kävele tunnelissa</button>' : ''}
    <div class="sisus"><div class="mitta" aria-hidden="true"><s></s><b class="${k.syvyysTila === 'lahde' ? '' : 'arvio'}" style="top:${(k.piirto / 35) * 100}%"></b><em>${k.syvyysTila === 'lahde' ? 'lähteestä' : k.syvyysTila === 'puuttuu' ? 'arvio' : 'epävarma'}</em></div>
    <dl>${syv}${rivi('Rakennettu tai avattu', k.vuosi ?? 'Ei tiedossa')}${rivi('Pääseekö sinne', k.paasy)}${rivi('Muodon tarkkuus', k.muoto)}</dl></div>
    <p class="lahteet"><span>Lähteet:</span>${k.lahteet.map((l) => `<a href="${l.url}" target="_blank" rel="noopener">${l.nimi}</a>`).join('')}</p>`
  kortti.scrollTop = 0
  const e = Math.max(260, k.koko * 2.1)
  lenna(k.keski.clone().add(new THREE.Vector3(0, -e * 0.17, 0)), e)
}
kortti.addEventListener('click', (e) => {
  if (e.target.closest('[data-sulje]')) { valitse(null); lenna(ALKU, alkuEtaisyys(), ALKUSUUNTA) }
  if (e.target.closest('[data-kavele]')) aloitaKavely()
})
for (const k of kohteet) {
  const b = document.createElement('button'); b.style.setProperty('--v', k.vari); b.innerHTML = `<i></i>${k.lyhyt}`; b.onclick = () => valitse(k); $('#kohdelista').append(b)
}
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
  // Ohuisiin käytäviin on vaikea osua, joten kokeillaan myös sormen ympäriltä.
  for (const [dx, dy] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) {
    sade.setFromCamera(new THREE.Vector2(((e.clientX + dx) / innerWidth) * 2 - 1, 1 - ((e.clientY + dy) / innerHeight) * 2), kamera)
    const o = sade.intersectObjects(osuttavat)
    if (o.length) {
      // Pieni tila voittaa ison, jos ne ovat päällekkäin.
      const l = [...new Set(o.map((h) => h.object.userData.id))].map((id) => kohteet.find((k) => k.id === id))
      return valitse(l[0])
    }
  }
})

// Kävely
let kavely = null, kavelyKohtaus = null
function aloitaKavely() {
  kavelyKohtaus ??= teeKavely(data)
  kavely = kavelyKohtaus; kavely.aloita(); koko()
  ohjain.enabled = false; kortti.hidden = true
  for (const s of ['#otsikko', '#tyokalut', '#nimet']) $(s).hidden = true
  $('#kavelytila').hidden = false; $('#vihje').hidden = false
}
$('#lopeta').onclick = () => {
  kavely.tila.eteen = kavely.tila.kaanto = 0; kavely = null; ohjain.enabled = true
  for (const s of ['#tyokalut', '#nimet']) $(s).hidden = false
  $('#kavelytila').hidden = true; valitse(kohteet.find((k) => k.kavely))
}
for (const b of document.querySelectorAll('[data-suunta]')) {
  b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); kavely.tila.eteen = +b.dataset.suunta; $('#vihje').hidden = true })
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { if (kavely) kavely.tila.eteen = 0 })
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
  for (const k of [kamera, kavelyKohtaus?.kamera]) if (k) { k.aspect = innerWidth / innerHeight; k.updateProjectionMatrix() }
}
addEventListener('resize', koko); koko()
document.fonts?.ready.then(() => nimet.forEach((n) => { n.l = 0 }))

let edellinen = performance.now()
renderer.setAnimationLoop((nyt) => {
  const dt = Math.min(0.05, (nyt - edellinen) / 1000); edellinen = nyt
  if (kavely) { kavely.askel(dt); renderer.render(kavely.kohtaus, kavely.kamera); return }
  if (lento) {
    lento.t = Math.min(1, lento.t + dt / 0.9)
    const s = 1 - (1 - lento.t) ** 3
    kamera.position.lerpVectors(lento.a, lento.b, s); ohjain.target.lerpVectors(lento.c, lento.d, s)
    if (lento.t === 1) lento = null
  }
  ohjain.update(); renderer.render(kohtaus, kamera); paivitaNimet()
})
