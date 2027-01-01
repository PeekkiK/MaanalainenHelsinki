// KEKSITTY kalliosuoja. Kaikki mitat, tilat ja reitit ovat mielikuvitusta:
// mitään ei ole otettu oikeasta suojasta, eikä paikalla ole sijaintia kartalla.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { kulkija, kyltti } from './kavely.js'
import { teeOpastus } from './opastus.js'

const V = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b] }
const LAMMIN = '#ffc36b', VIHREA = '#a5ff8a', VIOLETTI = '#a79bff', PINKKI = '#ff8fb8', SINI = '#7fd4ff'
let siemen = 7
const arpa = () => (siemen = (siemen * 16807) % 2147483647) / 2147483647

// Tilat: jana (ax,az)-(bx,bz), puolileveys w, seinän korkeus s, katon korkeus h.
const huoneet = [
  { nimi: 'Portti', a: [0, 31], b: [0, 28], w: 3.4, s: 1.8, h: 4.4 },
  { nimi: 'Tähtisali', a: [0, 0], b: [0, 0], w: 11, s: 1.5, h: 9 },
  { nimi: 'Kirjasto', a: [-27, 8], b: [-27, -3], w: 5, s: 2.4, h: 5.2 },
  { nimi: 'Puutarha', a: [-8, -28], b: [8, -28], w: 5.6, s: 2, h: 6.4 },
  { nimi: 'Lepoluola', a: [27, 5], b: [27, -7], w: 4.8, s: 2.2, h: 4.6 },
  { nimi: 'Leikkiluola', a: [19, 21], b: [21, 20], w: 5, s: 1.4, h: 5 },
]
const reitit = [
  { v: LAMMIN, p: [[0, 28], [2.5, 21], [-1, 15], [0, 8]] },
  { v: LAMMIN, p: [[-9, 1], [-16, 4], [-24, 3]] },
  { v: VIHREA, p: [[0, -9], [2, -16], [0, -25]] },
  { v: VIOLETTI, p: [[9, 0], [16, -3], [24, -1]] },
  { v: PINKKI, p: [[7, 7], [12, 13], [17, 19]] },
  { v: VIHREA, p: [[-27, -5], [-24, -17], [-11, -27]] },
  { v: VIOLETTI, p: [[11, -27], [23, -19], [27, -9]] },
  { v: PINKKI, p: [[27, 7], [27, 14], [22, 19]] },
]
const osat = [...huoneet, ...reitit.flatMap((r) => r.p.slice(1).map((b, i) => ({ a: r.p[i], b, w: 1.75, s: 1.6, h: 3.2 })))]
  .map((o) => { const dx = o.b[0] - o.a[0], dz = o.b[1] - o.a[1]; return { ...o, dx, dz, l2: dx * dx + dz * dz || 1, k: o.w / (o.h - o.s) } })

const vaaka = (o, x, z) => { const t = Math.max(0, Math.min(1, ((x - o.a[0]) * o.dx + (z - o.a[1]) * o.dz) / o.l2)); return Math.hypot(x - o.a[0] - t * o.dx, z - o.a[1] - t * o.dz) }
// Etäisyys kallioon: negatiivinen on ilmaa.
function kallio(x, y, z) {
  let d = 1e3
  for (const o of osat) {
    const u = vaaka(o, x, z), e = (y > o.s ? Math.hypot(u, (y - o.s) * o.k) : u) - o.w
    const h = Math.max(0, 0.9 - Math.abs(d - e)) / 0.9
    d = Math.min(d, e) - h * h * 0.225
  }
  return d
}
const rosoisuus = (x, y, z) => 0.16 * Math.sin(x * 1.7 + Math.sin(z * 1.1) * 1.4) * Math.sin(y * 1.9 + z * 0.8) + 0.13 * Math.sin(z * 2.3 + y * 2.7) * Math.sin(x * 2.9 - y)

const R = 0.5, X0 = -35, Y0 = -0.75, Z0 = -37, NX = 141, NY = 23, NZ = 147
const ala = 3.6 // altaan säde

export function teeKeksitty() {
  siemen = 7
  const kohtaus = new THREE.Scene()
  kohtaus.background = new THREE.Color('#07090c'); kohtaus.fog = new THREE.Fog('#0a0d12', 14, 60)

  const kentta = new Float32Array(NX * NY * NZ), I = (i, j, k) => i + NX * (j + NY * k)
  for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + i * R, y = Y0 + j * R, z = Z0 + k * R
    kentta[I(i, j, k)] = kallio(x, y, z) + rosoisuus(x, y, z)
  }
  const ilmaa = (x, y, z) => kentta[I(Math.round((x - X0) / R), Math.max(0, Math.round((y - Y0) / R)), Math.round((z - Z0) / R))] < 0.15

  // Valot lasketaan valmiiksi pintojen väreihin, jotta puhelin jaksaa.
  const valot = []
  const valo = (x, y, z, vari, teho, sade) => valot.push({ x, y, z, c: V(vari), teho, sade })
  function valaise(x, y, z, nx, ny, nz) {
    const c = [0.035, 0.042, 0.055]
    for (const v of valot) {
      const dx = v.x - x, dy = v.y - y, dz = v.z - z, d = Math.hypot(dx, dy, dz)
      if (d > v.sade) continue
      const s = ((nx * dx + ny * dy + nz * dz) / (d + 0.01)) * 0.75 + 0.25
      if (s <= 0) continue
      let auki = true
      for (let t = 0.25; t < 0.95 && auki; t += 0.14) auki = ilmaa(x + dx * t + nx * 0.4, y + dy * t + ny * 0.4, z + dz * t + nz * 0.4)
      if (!auki) continue
      const m = (v.teho * s * (1 - d / v.sade) ** 1.5) / (1 + d * d * 0.09)
      for (let i = 0; i < 3; i++) c[i] += v.c[i] * m
    }
    return c
  }

  const hehku = [], kalusteet = [], esteet = []
  const varita = (g, f) => {
    const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv')
    const p = n.attributes.position, c = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) c.set(f(i, p, n.attributes.normal), i * 3)
    n.setAttribute('color', new THREE.BufferAttribute(c, 3)); n.deleteAttribute('normal')
    return n
  }
  const loista = (g, vari) => { const v = V(vari); hehku.push(varita(g, () => v)) }
  const kaluste = (g, vari) => { kalusteet.push([g, V(vari)]) }
  const laatikko = (x, y, z, l, k, s, vari, kulma = 0) => { const g = new THREE.BoxGeometry(l, k, s); g.rotateY(kulma); g.translate(x, y + k / 2, z); kaluste(g, vari) }
  const pallo = (x, y, z, r, vari, taso = 1) => { const g = new THREE.IcosahedronGeometry(r, taso); g.rotateY(arpa() * 6); g.translate(x, y, z); kaluste(g, vari) }
  const este = (x, z, r) => esteet.push([x, z, r])
  const lamppu = (x, y, z, r, vari, teho, sade) => { const g = new THREE.IcosahedronGeometry(r, 2); g.translate(x, y, z); loista(g, vari); valo(x, y - r - 0.1, z, vari, teho, sade) }

  // Käytävien kattovalot, väri kertoo minne reitti vie.
  for (const r of reitit) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(d / 4.5))
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n, g = new THREE.BoxGeometry(1.3, 0.06, 0.14)
      g.rotateY(-Math.atan2(bz - az, bx - ax)); g.translate(ax + (bx - ax) * t, 2.95, az + (bz - az) * t); loista(g, r.v)
      valo(ax + (bx - ax) * t, 2.75, az + (bz - az) * t, r.v, 0.95, 9)
    }
  }

  // Portti
  { const g = new THREE.CylinderGeometry(1.7, 1.7, 0.4, 40); g.rotateX(Math.PI / 2); g.translate(0, 1.55, 33.9); kaluste(g, '#d9a93a')
    const t = new THREE.TorusGeometry(1.75, 0.16, 8, 40); t.translate(0, 1.55, 33.7); kaluste(t, '#6b5a2f')
    for (const a of [0, 1.05, 2.1]) { const b = new THREE.BoxGeometry(1.5, 0.12, 0.12); b.rotateZ(a); b.translate(0, 1.55, 33.6); kaluste(b, '#5a4a24') }
    lamppu(0, 3.4, 30, 0.22, LAMMIN, 1.7, 12) }

  // Tähtisali: allas, penkit ja tähtikatto
  const sini = V(SINI)
  { const r = new THREE.RingGeometry(ala, ala + 0.9, 64); r.rotateX(-Math.PI / 2); r.translate(0, 0.28, 0); kaluste(r, '#9aa5a8')
    for (const s of [ala, ala + 0.9]) { const c = new THREE.CylinderGeometry(s, s, 0.34, 64, 1, true); if (s === ala) c.scale(-1, 1, 1); c.translate(0, 0.11, 0); kaluste(c, '#7c878b') }
    este(0, 0, ala + 0.9)
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4, x = Math.cos(a) * 7.4, z = Math.sin(a) * 7.4; laatikko(x, 0, z, 2.2, 0.42, 0.6, '#b9793f', -a + Math.PI / 2); este(x, z, 0.75) }
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; valo(Math.cos(a) * 2.6, 0.7, Math.sin(a) * 2.6, SINI, 0.6, 13) }
    valo(0, 6.5, 0, '#8fa6ff', 0.9, 14) }
  const tahdet = [], loiste = []
  while (tahdet.length < 420 * 3) {
    const a = arpa() * 6.283, u = Math.sqrt(arpa()), y = Math.sqrt(1 - u * u)
    if (y < 0.18) continue
    const x = Math.cos(a) * u * 10.2, z = Math.sin(a) * u * 10.2, k = 1.5 + y * 6.9
    tahdet.push(x, k, z); const b = 0.35 + arpa() * 0.65; loiste.push(b, b * (0.85 + arpa() * 0.15), b * (0.7 + arpa() * 0.4))
  }

  // Kirjasto
  const kannet = ['#c8553d', '#e0a458', '#588b8b', '#f2e3bc', '#7a5c8e', '#3d6a8a', '#a33b4a']
  for (const puoli of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = -27 + puoli * 3.9, z = -3.4 + i * 3.4
    if (puoli === 1 && Math.abs(z - 3) < 2.2) continue
    laatikko(x, 0, z, 0.5, 2.3, 2.7, '#5b3b22'); este(x, z - 0.8, 0.65); este(x, z + 0.8, 0.65)
    for (let h = 0; h < 4; h++) for (let b = -1.25; b < 1.15;) { const l = 0.07 + arpa() * 0.08, k = 0.3 + arpa() * 0.14; laatikko(x - puoli * 0.24, 0.12 + h * 0.54, z + b + l / 2, 0.14, k, l, kannet[Math.floor(arpa() * 7)]); b += l + 0.015 }
  }
  for (const z of [-1.5, 7]) { laatikko(-27, 0.68, z, 1.5, 0.08, 2.2, '#a8713d'); laatikko(-27, 0, z, 0.5, 0.68, 0.7, '#6d4526'); este(-27, z, 1.2)
    lamppu(-27, 1.25, z, 0.17, LAMMIN, 1.1, 8); lamppu(-27, 3.7, z, 0.3, LAMMIN, 1.7, 12) }

  // Puutarha
  const vihreat = ['#5fae4a', '#3f8f4f', '#8ccf5a', '#2f7a4a']
  for (let i = 0; i < 5; i++) for (const puoli of [-1, 1]) {
    const x = -9 + i * 4.5, z = -28 + puoli * 3.5
    if (puoli === 1 && Math.abs(x) < 3) continue
    laatikko(x, 0, z, 3.2, 0.5, 1.3, '#7a5236'); laatikko(x, 0.42, z, 3, 0.12, 1.1, '#2c2018'); este(x - 1, z, 0.95); este(x, z, 0.95); este(x + 1, z, 0.95)
    if (i % 2 === 0) { const g = new THREE.CylinderGeometry(0.09, 0.16, 2, 7); g.translate(x, 1.4, z); kaluste(g, '#6b4a30'); for (let j = 0; j < 6; j++) pallo(x + (arpa() - 0.5) * 1.3, 2.2 + arpa() * 0.9, z + (arpa() - 0.5) * 1.1, 0.4 + arpa() * 0.3, vihreat[j % 4]); for (let j = 0; j < 7; j++) pallo(x + (arpa() - 0.5) * 1.9, 2 + arpa() * 1.1, z + (arpa() - 0.5) * 1.6, 0.09, '#ff7a4d') }
    for (let j = 0; j < 8; j++) pallo(x - 1.3 + j * 0.37, 0.65 + arpa() * 0.12, z + (arpa() - 0.5) * 0.7, 0.17 + arpa() * 0.14, vihreat[Math.floor(arpa() * 4)])
  }
  for (const x of [-8, 0, 8]) lamppu(x, 4.5, -28, 0.42, '#f2ffd0', 2.1, 14)

  // Lepoluola
  const kankaat = ['#6d7fd1', '#c46f9b', '#4f9a94', '#d19a55']
  for (let i = 0; i < 4; i++) for (const puoli of [-1, 1]) {
    const x = 27 + puoli * 3.5, z = -7 + i * 4
    if (puoli === -1 && Math.abs(z + 1) < 2.3) continue
    const v = kankaat[(i + (puoli + 1)) % 4]
    laatikko(x, 0, z, 1.5, 0.4, 2.3, '#8a6a4a'); laatikko(x, 0.4, z, 1.4, 0.2, 2.2, '#e8e2d4'); laatikko(x, 0.6, z + 0.35, 1.44, 0.06, 1.45, v); laatikko(x, 0.6, z - 0.8, 0.8, 0.14, 0.42, '#ffffff')
    este(x, z - 0.7, 0.85); este(x, z + 0.7, 0.85)
    lamppu(x + puoli * 0.45, 1.35, z - 1.25, 0.1, LAMMIN, 0.65, 5)
  }
  for (const z of [-6, 0.5, 5]) lamppu(27, 3.6, z, 0.24, VIOLETTI, 1.2, 10)

  // Leikkiluola
  const kirkkaat = ['#ff5d5d', '#ffd166', '#4cc9f0', '#7bd88f', '#c77dff']
  for (let i = 0; i < 9; i++) { const a = -0.5 + i * 0.36, x = 20 + Math.cos(a) * 3.7, z = 20.8 + Math.sin(a) * 3.5; if (i % 2) pallo(x, 0.45, z, 0.45, kirkkaat[i % 5], 2); else { laatikko(x, 0, z, 0.7, 0.7, 0.7, kirkkaat[i % 5], a); if (i % 4 === 0) laatikko(x, 0.7, z, 0.5, 0.5, 0.5, kirkkaat[(i + 2) % 5], a + 0.5) } este(x, z, 0.5) }
  for (let i = 0; i < 5; i++) { const g = new THREE.TorusGeometry(1.5 - i * 0.16, 0.085, 8, 32, Math.PI); g.translate(20, 0, 22.4); kaluste(g, kirkkaat[i]) }
  lamppu(20, 3.6, 20.5, 0.36, '#ffc9dc', 2.1, 12)

  // Kallion pinta: yksi kärki jokaiseen ruutuun, jonka läpi pinta kulkee.
  const karki = new Int32Array(NX * NY * NZ).fill(-1), P = [], N = [], C = []
  const kulmat = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]
  const sarmat = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  for (let k = 0; k < NZ - 1; k++) for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const a = kulmat.map(([x, y, z]) => kentta[I(i + x, j + y, k + z)])
    let n = 0, x = 0, y = 0, z = 0
    for (const [p, q] of sarmat) if (a[p] < 0 !== a[q] < 0) { const t = a[p] / (a[p] - a[q]), K = kulmat[p], L = kulmat[q]; x += K[0] + (L[0] - K[0]) * t; y += K[1] + (L[1] - K[1]) * t; z += K[2] + (L[2] - K[2]) * t; n++ }
    if (!n) continue
    let gx = a[1] - a[0] + a[3] - a[2] + a[5] - a[4] + a[7] - a[6], gy = a[2] - a[0] + a[3] - a[1] + a[6] - a[4] + a[7] - a[5], gz = a[4] - a[0] + a[5] - a[1] + a[6] - a[2] + a[7] - a[3]
    const g = -Math.hypot(gx, gy, gz) || 1; gx /= g; gy /= g; gz /= g
    const px = X0 + (i + x / n) * R, py = Y0 + (j + y / n) * R, pz = Z0 + (k + z / n) * R
    karki[I(i, j, k)] = P.length / 3; P.push(px, py, pz); N.push(gx, gy, gz); C.push(...valaise(px, py, pz, gx, gy, gz))
  }
  const kp = [], kc = [], u = new THREE.Vector3(), v = new THREE.Vector3()
  const kolmio = (a, b, c) => {
    u.set(P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]); v.set(P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]); u.cross(v).normalize()
    if (u.x * N[a * 3] + u.y * N[a * 3 + 1] + u.z * N[a * 3 + 2] < 0) u.negate()
    // Lohkopinta: jokaisella kolmiolla on oma sävynsä.
    const s = (0.78 + 0.22 * (u.x * 0.5 + u.y * 0.6 + u.z * 0.62)) * (0.86 + arpa() * 0.2)
    for (const q of [a, b, c]) { kp.push(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]); kc.push(C[q * 3] * s * 0.72, C[q * 3 + 1] * s * 0.66, C[q * 3 + 2] * s * 0.64) }
  }
  const nelio = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; kolmio(a, b, c); kolmio(a, c, d) }
  for (let k = 1; k < NZ - 1; k++) for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) {
    const s = kentta[I(i, j, k)] < 0
    if (s !== kentta[I(i + 1, j, k)] < 0) nelio(karki[I(i, j, k)], karki[I(i, j - 1, k)], karki[I(i, j - 1, k - 1)], karki[I(i, j, k - 1)])
    if (s !== kentta[I(i, j + 1, k)] < 0) nelio(karki[I(i, j, k)], karki[I(i - 1, j, k)], karki[I(i - 1, j, k - 1)], karki[I(i, j, k - 1)])
    if (s !== kentta[I(i, j, k + 1)] < 0) nelio(karki[I(i, j, k)], karki[I(i - 1, j, k)], karki[I(i - 1, j - 1, k)], karki[I(i, j - 1, k)])
  }

  // Lattia, jossa on aukko altaan kohdalla
  const lp = [], lc = [], muisti = new Map()
  const lv = (x, z) => { const a = `${x},${z}`; if (!muisti.has(a)) muisti.set(a, valaise(x, 0.02, z, 0, 1, 0)); return muisti.get(a) }
  for (let x = X0 + 1; x < 34; x += R) for (let z = Z0 + 1; z < 35.5; z += R) {
    if (Math.hypot(x + R / 2, z + R / 2) < ala + 0.35 || kallio(x + R / 2, 0, z + R / 2) > 0.9) continue
    const s = 0.6 * (0.93 + arpa() * 0.07)
    for (const [a, b] of [[0, 0], [0, R], [R, R], [0, 0], [R, R], [R, 0]]) { lp.push(x + a, 0, z + b); const c = lv(x + a, z + b); lc.push(c[0] * s, c[1] * s * 0.96, c[2] * s * 0.9) }
  }
  const pinta = (p, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g }
  const aine = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  kohtaus.add(new THREE.Mesh(pinta(kp, kc), aine), new THREE.Mesh(pinta(lp, lc), aine))
  const huonekalut = kalusteet.map(([g, c]) => varita(g, (i, p, n) => {
    const s = valaise(p.getX(i), Math.max(0.05, p.getY(i)), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i))
    return s.map((a, k) => (a + 0.05) * c[k] * 1.15)
  }))
  kohtaus.add(new THREE.Mesh(mergeGeometries(huonekalut), aine))
  kohtaus.add(new THREE.Mesh(mergeGeometries(hehku), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })))

  // Tähdet ja niiden peilikuva altaassa
  const c = document.createElement('canvas'); c.width = c.height = 32
  const x = c.getContext('2d'), v0 = x.createRadialGradient(16, 16, 0, 16, 16, 16); v0.addColorStop(0, '#fff'); v0.addColorStop(0.35, '#fffb'); v0.addColorStop(1, '#fff0'); x.fillStyle = v0; x.fillRect(0, 0, 32, 32)
  const tahtiaine = new THREE.PointsMaterial({ size: 0.2, map: new THREE.CanvasTexture(c), vertexColors: true, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const taivas = new THREE.Points(pinta(tahdet, loiste), tahtiaine), peili = taivas.clone(); peili.scale.y = -1
  const vesi = new THREE.Mesh(new THREE.CircleGeometry(ala, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(...sini) } },
    vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 p;uniform float t;uniform vec3 c;void main(){float r=length(p);float a=sin(r*7.-t*1.3)*.5+.5;float b=sin(p.x*3.1+t*.7+sin(p.y*2.7-t*.5)*1.6)*.5+.5;float e=smoothstep(1.2,3.6,r);gl_FragColor=vec4(c*(.10+.42*e*e+.10*a*b),.42);\n#include <colorspace_fragment>\n}',
  }))
  vesi.rotation.x = -Math.PI / 2; vesi.position.y = 0.08; vesi.renderOrder = 2
  kohtaus.add(taivas, peili, vesi)

  // Opasteet: jokaisessa "keksitty" näkyy myös ylapalkissa koko ajan.
  const opaste = (t, x, y, z, kulma) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.425), new THREE.MeshBasicMaterial({ map: kyltti(t).material.map, transparent: true, fog: false }))
    m.position.set(x, y, z); m.rotation.y = kulma ?? Math.atan2(-x, -z); kohtaus.add(m)
  }
  opaste('Keksitty paikka', 0.4, 2.35, 26.8, 0)
  opaste('Kirjasto', -10.2, 2.4, 1.6); opaste('Puutarha', 0.3, 2.4, -10.2); opaste('Lepoluola', 10.2, 2.4, -0.5); opaste('Leikkiluola', 7.5, 2.4, 7.7); opaste('Portti', -0.2, 2.4, 10.2)

  const kamera = new THREE.PerspectiveCamera(72, 1, 0.05, 120)
  const vapaa = (x, z) => kallio(x, 0.9, z) < -0.75 && esteet.every(([a, b, r]) => Math.hypot(x - a, z - b) > r + 0.3)
  const k = kulkija(kamera, vapaa, [4, 7])
  const opastus = teeOpastus({ kohtaus, kamera, vapaa, rajat: [-34, -36, 34, 36], kohteet: huoneet.map((h) => ({ nimi: h.nimi, x: (h.a[0] + h.b[0]) / 2, z: (h.a[1] + h.b[1]) / 2 })) })
  return {
    kohtaus, kamera, vapaa, opastus, ...k,
    askel(dt) { k.askel(dt); vesi.material.uniforms.t.value += dt },
    aloita() { kamera.position.set(0, 1.65, 31); kamera.rotation.set(0, 0, 0) },
    paikka() { const p = kamera.position; return osat.find((h) => h.nimi && vaaka(h, p.x, p.z) < h.w)?.nimi ?? 'Kalliokäytävä' },
  }
}
