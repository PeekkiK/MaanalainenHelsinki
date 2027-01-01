// Tunnelit sisältä: kävely, ajo ja metron kyyti. Linja on kartalta, leveys, korkeus ja ulkonäkö ovat suuntaa-antavia.
// Liikkuminen ja opasteet lasketaan linjaverkossa, jotta pitkätkin tunnelit pysyvät kevyinä puhelimessa.
import * as THREE from 'three'
import { kulkija, kuvio, kyltti } from './kavely.js'
import { ILMANSUUNNAT, SUUNNAT, metrit, teeNuolet } from './opastus.js'

const LAJIT = {
  kavely: { puoli: 2.2, korkeus: 3, silma: 1.65, vauhti: [5, 10], ohjaus: 1.6, valot: 5, sumu: [12, 75], tausta: '#1a1b18', seina: ['#e6dfcc', '#bdb7a4', '#827c6c', '#5f5a4d'], lattia: '#8b887d', katto: '#45463f' },
  ramppi: { puoli: 3.1, korkeus: 3.2, silma: 1.35, vauhti: [6, 12], ohjaus: 2.6, valot: 8, sumu: [15, 90], tausta: '#161917', seina: ['#b9bdb6', '#9aa099', '#d2a83a', '#4d514d'], lattia: '#4c4f4e', katto: '#343836' },
  halli: { puoli: 8, korkeus: 2.9, silma: 1.5, vauhti: [4, 9], ohjaus: 2, valot: 7, sumu: [25, 120], tausta: '#171a19', seina: ['#c6cac4', '#a9aea7', '#3f7fb0', '#4d514d'], lattia: '#565a58', katto: '#3b403e' },
  tie: { puoli: 4.3, korkeus: 5, silma: 1.35, vauhti: [12, 22], ohjaus: 2.2, valot: 12, sumu: [25, 170], tausta: '#121615', seina: ['#8d9490', '#a5aca7', '#c9cec8', '#4b504d'], lattia: '#3f4342', katto: '#2a2e2d' },
}

const kuvat = (L, tie) => {
  const seina = kuvio(256, 256, (x) => {
    const v = x.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, L.seina[0]); v.addColorStop(0.62, L.seina[1]); v.addColorStop(0.64, L.seina[2]); v.addColorStop(1, L.seina[2])
    x.fillStyle = v; x.fillRect(0, 0, 256, 256); x.fillStyle = L.seina[3]; x.fillRect(0, 0, 3, 256); x.fillRect(0, 240, 256, 16)
  }, 1, 1)
  const lattia = kuvio(128, 128, (x) => {
    x.fillStyle = L.lattia; x.fillRect(0, 0, 128, 128)
    if (tie) { for (let i = 0; i < 900; i++) { x.fillStyle = i % 2 ? '#ffffff0a' : '#00000014'; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2) } } else { x.fillStyle = '#0000000f'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); x.strokeStyle = '#00000030'; x.strokeRect(0, 0, 64, 64); x.strokeRect(64, 64, 64, 64) }
  }, 0.6, 0.6)
  return { seina, lattia }
}
function verkkoGeo(pos, uv, vari) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  if (vari) g.setAttribute('color', new THREE.Float32BufferAttribute(vari, 3))
  return g
}
const kulmaero = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export function havita(k) {
  k.kohtaus.traverse((o) => { o.geometry?.dispose(); const m = o.material; if (m) { m.map?.dispose(); m.dispose() } })
}

// Päätyjen kuvat: katu (päivänvalo), ovi, ajoaukko, laituri ja umpi.
const PAATY = {
  katu(x) { const v = x.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, '#9fc4d6'); v.addColorStop(0.55, '#e9f3f4'); v.addColorStop(0.75, '#c9cfc9'); v.addColorStop(1, '#8f938d'); x.fillStyle = v; x.fillRect(0, 0, 256, 256); x.fillStyle = '#7d959c'; for (const [a, b, c] of [[0, 90, 46], [50, 60, 40], [170, 75, 40], [214, 50, 42]]) x.fillRect(a, 176 - b, c, b) },
  aukko(x) { x.fillStyle = '#ffd166'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#0c0f0e'; x.fillRect(14, 20, 228, 236); x.fillStyle = '#2a302e'; x.beginPath(); x.moveTo(40, 256); x.lineTo(108, 130); x.lineTo(148, 130); x.lineTo(216, 256); x.fill() },
  ovi(x) { x.fillStyle = '#ffe2a6'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff6e0'; x.fillRect(0, 0, 256, 70); x.strokeStyle = '#4b4436'; x.lineWidth = 10; x.strokeRect(5, 5, 246, 246); x.beginPath(); x.moveTo(128, 0); x.lineTo(128, 256); x.moveTo(0, 74); x.lineTo(256, 74); x.stroke() },
  umpi(x) { x.fillStyle = '#4b504d'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#e9e6da'; x.fillRect(0, 120, 256, 44); x.fillStyle = '#c0392b'; for (let i = -1; i < 6; i++) { x.beginPath(); x.moveTo(i * 52, 164); x.lineTo(i * 52 + 26, 164); x.lineTo(i * 52 + 52, 120); x.lineTo(i * 52 + 26, 120); x.fill() } },
}
function teePaadyt(kohtaus, S, paat, H) {
  const mat = {}
  for (const { j, i, r, u } of paat) {
    const [, tyyppi, nimi] = j, s = S[i], [n, ...o] = nimi.split(', '), m = kyltti(n, o.join(', ') || undefined)
    m.scale.multiplyScalar(r > 4 ? 2 : r && r < 2 ? 0.9 : 1.2); m.position.set(s[0], s[1] + H * 0.8, s[2]); if (u) { m.position.x -= u[0] * 0.3; m.position.z -= u[1] * 0.3 } kohtaus.add(m)
    if (!u) continue
    const k = tyyppi === 'katu' ? 'katu' : tyyppi === 'umpi' ? 'umpi' : r > 2.9 ? 'aukko' : 'ovi'
    mat[k] ??= new THREE.MeshBasicMaterial({ map: kuvio(256, 256, PAATY[k], 1, 1), fog: k !== 'katu', side: THREE.DoubleSide })
    const P = (o, h) => [s[0] + u[0] * 0.62 - u[1] * o, s[1] + h, s[2] + u[1] * 0.62 + u[0] * o], w = r - 0.02
    const g = verkkoGeo([P(-w, 0), P(w, 0), P(w, H), P(-w, 0), P(w, H), P(-w, H)].flat(), [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1])
    kohtaus.add(new THREE.Mesh(g, mat[k]))
  }
}
// Hallin parkkiruudut, pilarit ja autot. Ne ovat kuviteltuja. Palauttaa testin, osuuko kohta autoon tai pilariin.
function ruudut(kohtaus, S, E) {
  const viivat = [], autot = [], pilarit = [], esteet = []
  const et = (x, z, e) => { const A = S[e.a], B = S[e.b], t = Math.max(0, Math.min(1, ((x - A[0]) * (B[0] - A[0]) + (z - A[2]) * (B[2] - A[2])) / (e.l * e.l))); return Math.hypot(A[0] + (B[0] - A[0]) * t - x, A[2] + (B[2] - A[2]) * t - z) }
  let siemen = 7; const arpa = () => (siemen = (siemen * 16807) % 2147483647) / 2147483647
  const nelio = (a, b, c, d) => { for (const p of [a, b, c, a, c, d]) viivat.push(...p) }
  for (const e of E) {
    if (e.ovi) continue
    const A = S[e.a], B = S[e.b], ux = (B[0] - A[0]) / e.l, uz = (B[2] - A[2]) / e.l, y = A[1] + 0.03, n = Math.floor(e.l / 2.6), alku = (e.l - n * 2.6) / 2
    for (const o of [1, -1]) for (let i = 0; i < n; i++) {
      const s = alku + i * 2.6, P = (q, w) => [A[0] + ux * q - uz * w * o, y, A[2] + uz * q + ux * w * o]
      const sopii = [[0.1, 3.1], [2.5, 3.1], [0.1, 7.9], [2.5, 7.9], [1.3, 5.5]].every(([q, w]) => { const [x, , z] = P(s + q, w); return E.every((m) => m === e || (m.ovi ? et(x, z, m) > m.r + 0.4 : et(x, z, m) > w - 0.1)) })
      if (!sopii) continue
      for (const q of [0, 2.6]) nelio(P(s + q - 0.05, 3.2), P(s + q + 0.05, 3.2), P(s + q + 0.05, 7.9), P(s + q - 0.05, 7.9))
      const k = P(s + 1.3, 5.6); if (arpa() < 0.5) { autot.push([k, Math.atan2(-uz * o, ux * o) + (arpa() < 0.5 ? Math.PI : 0)]); esteet.push([k[0], k[2], ux, uz, 1.3, 2.6]) }
      if (i % 3 === 0) { const q = P(s, 7.4); pilarit.push(q); esteet.push([q[0], q[2], ux, uz, 0.6, 0.6]) }
    }
  }
  // Värit tahkoittain, jotta muodot erottuvat ilman valoja.
  const laatikko = (w, h, d, y) => { const g = new THREE.BoxGeometry(w, h, d).translate(0, y, 0), v = []; for (const s of [0.72, 0.72, 1, 0.4, 0.85, 0.85]) for (let i = 0; i < 4; i++) v.push(s, s, s); g.setAttribute('color', new THREE.Float32BufferAttribute(v, 3)); return g }
  const joukko = (g, l, vari) => {
    if (!l.length) return
    const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }), l.length), o = new THREE.Object3D(), c = new THREE.Color()
    l.forEach(([p, k], i) => { o.position.set(p[0], p[1] - 0.03, p[2]); o.rotation.y = k; o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(vari(i))) })
    m.frustumCulled = false; kohtaus.add(m)
  }
  const VARIT = ['#b9c0c4', '#3d4852', '#7d2f2c', '#e8e8e2', '#2f4d6b', '#5e6668', '#93a08f']
  joukko(laatikko(1.8, 0.75, 4.3, 0.62), autot, (i) => VARIT[(i * 5) % 7]); joukko(laatikko(1.6, 0.55, 2.2, 1.25), autot, () => '#26323a')
  joukko(laatikko(0.5, 2.9, 0.5, 1.45), pilarit.map((p) => [p, 0]), () => '#cfd2cb')
  kohtaus.add(new THREE.Mesh(verkkoGeo(viivat), new THREE.MeshBasicMaterial({ color: '#dcdccf', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })))
  return (x, z) => esteet.some(([a, b, ux, uz, w, l]) => { const dx = x - a, dz = z - b; return Math.abs(dx * ux + dz * uz) < w && Math.abs(dz * ux - dx * uz) < l })
}

// osa: { s: solmut [x, y, syvyys], e: välit [a, b], k: kohteet [solmu, nimi], a: lähtöväli }
export function teeTunneli(osa, laji) {
  const L = LAJIT[laji], R = osa.w ?? L.puoli, H = L.korkeus, PERILLA = laji === 'kavely' ? 5.5 : 8
  const S = osa.s.map(([x, y, d]) => [x, -d, -y]), E = osa.e.map(([a, b, r = R]) => ({ a, b, r, ovi: r !== R, l: Math.max(0.01, Math.hypot(S[a][0] - S[b][0], S[a][2] - S[b][2])) }))
  const nap = S.map(() => []); E.forEach((e, i) => { nap[e.a].push([e.b, i]); nap[e.b].push([e.a, i]) })
  // Päät: mihin tunneli jatkuu. Suunta osoittaa ulospäin.
  const paat = (osa.j ?? []).map((j) => {
    const i = j[0], n = nap[i]; if (n.length !== 1) return { j, i }
    const A = S[n[0][0]], B = S[i], l = E[n[0][1]].l
    return { j, i, r: E[n[0][1]].r, u: [(B[0] - A[0]) / l, (B[2] - A[2]) / l] }
  })
  const umpi = new Set(S.map((_, i) => i).filter((i) => nap[i].length === 1))
  const kohtaus = new THREE.Scene()
  kohtaus.background = new THREE.Color(L.tausta); kohtaus.fog = new THREE.Fog(L.tausta, ...L.sumu)

  // Lähin kohta verkossa samalla tasolla. Päällekkäiset tasot eivät sekoitu.
  function kohta(x, z, y, ohita = -1, hinta = null) {
    let p = null
    for (let i = 0; i < E.length; i++) {
      if (i === ohita) continue
      const { a, b, l, r } = E[i], A = S[a], B = S[b]
      const raaka = ((x - A[0]) * (B[0] - A[0]) + (z - A[2]) * (B[2] - A[2])) / (l * l), t = Math.max(0, Math.min(1, raaka))
      let d = Math.hypot(A[0] + (B[0] - A[0]) * t - x, A[2] + (B[2] - A[2]) * t - z) - r
      if ((raaka < 0 && umpi.has(a) && -raaka * l > 0.2) || (raaka > 1 && umpi.has(b) && (raaka - 1) * l > 0.2)) d += 50 // Umpipään taakse ei pääse.
      if (!hinta && p && d >= p.d) continue
      const h = A[1] + (B[1] - A[1]) * t; if (Math.abs(h - y) > 2) continue
      const u = { i, t, d, y: h }
      if (hinta) { u.h = d < -0.4 ? d + r + hinta(u) : 1e6 + d; if (p && u.h >= p.h) continue }
      p = u
    }
    return p
  }

  // Seinä on verkon ulkoreuna: risteyksissä muiden käytävien sisään jäävät palat jätetään pois.
  const sp = [], su = [], sv = []
  const sisalla = (x, z, y, i) => { const k = kohta(x, z, y, i); return k && k.d < -0.03 }
  function pala(a, b, i, u) {
    let A = a, B = b; const sa = sisalla(...A, i), sb = sisalla(...B, i)
    if (sa && sb) return
    if (sa || sb) {
      let t0 = 0, t1 = 1; const k = (t) => A.map((v, j) => v + (b[j] - v) * t), alku = a
      const q = (t) => alku.map((v, j) => v + (b[j] - v) * t)
      for (let n = 0; n < 6; n++) { const t = (t0 + t1) / 2; if (sisalla(...q(t), i) === sa) t0 = t; else t1 = t }
      if (sa) A = k(t1); else B = q(t0)
    }
    const l = Math.hypot(B[0] - A[0], B[1] - A[1]), v = 0.72 + 0.28 * Math.abs((B[0] - A[0]) / (l || 1)), u0 = u / 2.4, u1 = (u + l) / 2.4
    const [ax, az, ay] = A, [bx, bz, by] = B
    sp.push(ax, ay, az, bx, by, bz, bx, by + H, bz, ax, ay, az, bx, by + H, bz, ax, ay + H, az)
    su.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1); for (let n = 0; n < 18; n++) sv.push(v)
  }
  const fp = [], fu = [], kp = [], vp = [], viivat = []
  const kolmio = (...p) => { for (const [x, y, z] of p) { fp.push(x, y, z); fu.push(x, z); kp.push(x, y + H, z) } }
  const nelio = (o, a, b, c, d) => { for (const p of [a, b, c, a, c, d]) o.push(...p) }
  E.forEach(({ a, b, l, r: R }, i) => {
    const A = S[a], B = S[b], ux = (B[0] - A[0]) / l, uz = (B[2] - A[2]) / l, P = (s, o) => [A[0] + ux * s - uz * o, A[1] + ((B[1] - A[1]) * s) / l, A[2] + uz * s + ux * o]
    kolmio(P(0, R), P(l, R), P(l, -R)); kolmio(P(0, R), P(l, -R), P(0, -R))
    const n = Math.max(1, Math.ceil(l / 1.5)), X = (s, o) => { const [x, y, z] = P(s, o); return [x, z, y] }
    for (let j = 0; j < n; j++) for (const o of [R, -R]) pala(X((l * j) / n, o), X((l * (j + 1)) / n, o), i, (l * j) / n)
    for (let s = Math.min(l / 2, L.valot / 2); s < l; s += L.valot) for (const o of laji === 'tie' ? [-2.2, 2.2] : [0]) {
      const y = H - 0.06, r = (q, w) => { const p = P(Math.max(0, Math.min(l, q)), o + w); p[1] += y; return p }
      nelio(vp, r(s - 1.1, 0.15), r(s + 1.1, 0.15), r(s + 1.1, -0.15), r(s - 1.1, -0.15))
    }
  })
  // Päiden ja mutkien pyöristys: kaari kahden vierekkäisen välin ulkokulmien väliin
  S.forEach((s, i) => {
    if (!nap[i].length) return
    if (umpi.has(i)) { // Suora päätyseinä, jossa on jatkon ovi tai suu.
      const [n, e] = nap[i][0], A = S[n], { l, r } = E[e], ux = (s[0] - A[0]) / l, uz = (s[2] - A[2]) / l, Q = (q, o) => [s[0] + ux * q - uz * o, s[1], s[2] + uz * q + ux * o], V = (p) => [p[0], p[2], p[1]]
      const a = Q(0, r), b = Q(0.7, r), c = Q(0.7, -r), d = Q(0, -r)
      kolmio(a, b, c); kolmio(a, c, d); pala(V(a), V(b), -1, 0.3); pala(V(b), V(c), -1, 0.3); pala(V(c), V(d), -1, 0.3); return
    }
    const P = (k) => [s[0] + Math.cos(k) * R, s[1], s[2] + Math.sin(k) * R], T = Math.PI * 2
    for (let j = 0; j < 14; j++) kolmio(s, P(((j + 1) / 14) * T), P((j / 14) * T))
    const k = nap[i].filter(([, e]) => !E[e].ovi).map(([b]) => Math.atan2(S[b][2] - s[2], S[b][0] - s[0])).sort((a, b) => a - b)
    k.forEach((a, j) => {
      const kaari = (j + 1 < k.length ? k[j + 1] : k[0] + T) - a - Math.PI; if (kaari < 0.01) return
      if (laji === 'halli' && kaari < 2) { // Hallin kulma on suora.
        const c = R / Math.cos(kaari / 2), m = a + Math.PI / 2 + kaari / 2, K = [s[0] + Math.cos(m) * c, s[1], s[2] + Math.sin(m) * c], A = P(a + Math.PI / 2), B = P(a + Math.PI / 2 + kaari)
        kolmio(s, K, A); kolmio(s, B, K); pala([A[0], A[2], A[1]], [K[0], K[2], K[1]], -1, 0.3); pala([K[0], K[2], K[1]], [B[0], B[2], B[1]], -1, 0.3); return
      }
      const n = Math.ceil(kaari / 0.4)
      for (let m = 0; m < n; m++) { const A = P(a + Math.PI / 2 + (kaari * m) / n), B = P(a + Math.PI / 2 + (kaari * (m + 1)) / n); pala([A[0], A[2], A[1]], [B[0], B[2], B[1]], -1, 0.3 + (kaari * m * R) / n) }
    })
  })
  // Ajoradan keskiviiva: 3 m viivaa, 6 m väliä, jatkuu välien yli.
  if (laji !== 'kavely' && laji !== 'halli') {
    for (const e of E) { const A = S[e.a], B = S[e.b], ux = (B[0] - A[0]) / e.l, uz = (B[2] - A[2]) / e.l
      for (let s = e.l < 5 ? (e.l > 2 ? 0.5 : 99) : 1; s < e.l - 0.4; s += 9) { const P = (q, o) => [A[0] + ux * q - uz * o, A[1] + ((B[1] - A[1]) * q) / e.l + 0.03, A[2] + uz * q + ux * o], t = Math.min(e.l, s + 3); nelio(viivat, P(s, 0.07), P(t, 0.07), P(t, -0.07), P(s, -0.07)) } }
    kohtaus.add(new THREE.Mesh(verkkoGeo(viivat), new THREE.MeshBasicMaterial({ color: '#d9d6c6', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })))
  }
  const k = kuvat(L, laji !== 'kavely')
  kohtaus.add(new THREE.Mesh(verkkoGeo(fp, fu), new THREE.MeshBasicMaterial({ map: k.lattia, side: THREE.DoubleSide })))
  kohtaus.add(new THREE.Mesh(verkkoGeo(kp), new THREE.MeshBasicMaterial({ color: L.katto, side: THREE.DoubleSide })))
  kohtaus.add(new THREE.Mesh(verkkoGeo(sp, su, sv), new THREE.MeshBasicMaterial({ map: k.seina, vertexColors: true, side: THREE.DoubleSide })))
  kohtaus.add(new THREE.Mesh(verkkoGeo(vp), new THREE.MeshBasicMaterial({ color: '#fff3d0', fog: false, side: THREE.DoubleSide })))

  const este = laji === 'halli' ? ruudut(kohtaus, S, E) : () => false
  teePaadyt(kohtaus, S, paat, H)
  // Kohteet: lyhin matka jokaisesta solmusta.
  const lista = osa.k.map(([i, nimi]) => {
    const matka = S.map(() => Infinity), seuraava = S.map(() => -1), auki = new Set([i]); matka[i] = 0
    while (auki.size) {
      let a = -1; for (const v of auki) if (a < 0 || matka[v] < matka[a]) a = v
      auki.delete(a)
      for (const [b, e] of nap[a]) if (matka[a] + E[e].l < matka[b]) { matka[b] = matka[a] + E[e].l; seuraava[b] = a; auki.add(b) }
    }
    return { nimi, i, matka, seuraava }
  })
  const kohtaan = (p) => { const { a, b } = E[p.i]; return [0, 1, 2].map((j) => S[a][j] + (S[b][j] - S[a][j]) * p.t) }
  const loput = (q, p) => { const e = E[p.i], a = q.matka[e.a] + p.t * e.l, b = q.matka[e.b] + (1 - p.t) * e.l; return a < b ? [a, e.a] : [b, e.b] }
  function polku(q, p, metreja) {
    const r = [kohtaan(p)]; let m = 0
    for (let i = loput(q, p)[1]; i >= 0 && m < metreja; i = q.seuraava[i]) { m += Math.hypot(S[i][0] - r.at(-1)[0], S[i][2] - r.at(-1)[2]); r.push(S[i]) }
    return r
  }
  // Piste polulla annetun matkan päässä alusta.
  function edessa(r, m) {
    for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], l = Math.hypot(a[0] - b[0], a[2] - b[2]); if (l >= m) return a.map((v, j) => v + (b[j] - v) * (m / l)); m -= l }
    return r.at(-1)
  }

  const kamera = new THREE.PerspectiveCamera(laji === 'kavely' ? 72 : 76, 1, 0.05, 400), P = kamera.position
  let taso = 0, valittu = null, jumi = 0
  const nuolet = teeNuolet(kohtaus), kulma = ([x, , z]) => kulmaero(Math.atan2(x - P.x, -(z - P.z)) + kamera.rotation.y)
  const vapaa = (x, z) => { const q = kohta(x, z, taso); return !!q && q.d < -0.5 && !este(x, z) }
  const liike = kulkija(kamera, vapaa, L.vauhti)
  function aloita() {
    const [a, b] = osa.a, A = S[a], B = S[b], i = E.findIndex((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a)), l = Math.hypot(B[0] - A[0], B[2] - A[2]), t = i < 0 ? 0 : Math.min(0.5, 3 / l)
    P.set(A[0] + (B[0] - A[0]) * t, 0, A[2] + (B[2] - A[2]) * t); taso = A[1] + (B[1] - A[1]) * t; P.y = taso + L.silma
    // Lähdetään pisimmän linjan alusta ja katsotaan sen suuntaan.
    kamera.rotation.set(0, Math.atan2(-(B[0] - A[0]), -(B[2] - A[2])), 0); jumi = 0
  }
  // Tullaan sisään tietystä päästä: muutama metri päästä, katse poispäin siitä.
  function aloitaPaasta(i) {
    let n = nap[i][0][0], A = S[i], B = S[n], ed = i, m = nap[i].length === 1 ? (laji === 'kavely' ? 3 : 5) : 0
    const pit = () => Math.hypot(B[0] - A[0], B[2] - A[2]) || 0.01
    while (pit() < m) { const q = nap[n].find(([b]) => b !== ed); if (!q) { m = pit() * 0.9; break } m -= pit(); ed = n; n = q[0]; A = B; B = S[n] }
    const t = m / pit()
    P.set(A[0] + (B[0] - A[0]) * t, 0, A[2] + (B[2] - A[2]) * t); taso = A[1] + (B[1] - A[1]) * t; P.y = taso + L.silma
    kamera.rotation.set(0, Math.atan2(-(B[0] - A[0]), -(B[2] - A[2])), 0); jumi = 0
  }
  // Lähin pää, josta pääsee jatkamaan. perilla = seistään aivan sen edessä.
  function jatko() {
    let p = null
    for (const a of paat) {
      const s = S[a.i], dx = P.x - s[0], dz = P.z - s[2]; if (Math.abs(s[1] - taso) > 2) continue
      const d = Math.hypot(dx, dz); if (d > (laji === 'kavely' ? 5 : 11) || (p && d > p.d)) continue
      const u = a.u ? dx * a.u[0] + dz * a.u[1] : -9
      p = { j: a.j, d, perilla: u > -1.3 && Math.abs(dx * (a.u?.[1] ?? 0) - dz * (a.u?.[0] ?? 0)) < a.r, p: [s[0], -s[2]] }
    }
    return p
  }
  const arviolla = () => { if (!osa.arvio) return false; const q = kohta(P.x, P.z, taso); return !!q && [E[q.i].a, E[q.i].b].every((i) => osa.arvio.includes(i)) }
  // Päällekkäisissä kohdissa opastus valitsee sen välin, josta matka on lyhin. Muuten ohje voisi vaihtua edestakaisin.
  const opastettu = () => kohta(P.x, P.z, taso, -1, (u) => loput(valittu, u)[0])
  // Mihin tunneli jatkuu: valittuun kohteeseen, tai katseen suuntaan suorinta haaraa.
  function suunta(q, katse, m = L.vauhti[0]) {
    if (!q) return null
    if (valittu) { q = opastettu(); return nakyva(polku(valittu, q, m + 5), m) }
    const e = E[q.i], A = S[e.a], B = S[e.b]
    const o = -Math.sin(katse) * (B[0] - A[0]) - Math.cos(katse) * (B[2] - A[2]) >= 0
    let [k, ed] = o ? [e.b, e.a] : [e.a, e.b]
    const r = [kohtaan(q), S[k]]; let j = Math.hypot(S[k][0] - r[0][0], S[k][2] - r[0][2]), vali = q.i
    for (let n = 0; j < m && n < 12; n++) {
      const dx = S[k][0] - S[ed][0], dz = S[k][2] - S[ed][2]; let paras = null, c = -1.2
      for (const [b, i] of nap[k]) { if (i === vali) continue; const u = S[b][0] - S[k][0], w = S[b][2] - S[k][2], s = (dx * u + dz * w) / (Math.hypot(dx, dz) * Math.hypot(u, w) || 1) - (E[i].ovi ? 0.9 : 0); if (s > c) { c = s; paras = [b, i] } }
      if (!paras) break
      ed = k; [k, vali] = paras; r.push(S[k]); j += E[vali].l
    }
    return nakyva(r, m)
  }
  // Tähdätään niin kauas kuin suora kulku mahtuu, jotta kulma ei jää eteen.
  function nakyva(r, m) {
    for (; m > 1.5; m *= 0.65) { const e = edessa(r, m); if ([0.3, 0.55, 0.8].every((t) => vapaa(P.x + (e[0] - P.x) * t, P.z + (e[2] - P.z) * t))) return e }
    return edessa(r, 1.5)
  }
  function askel(dt) {
    const t = liike.tila, eteen = t.eteen
    // Nuolta pohjassa pitämällä kulku seuraa tunnelin mutkia. Käännös ja vilkaisu sivulle ohittavat avun.
    if (t.eteen > 0 && !t.kaanto) {
      const q = kohta(P.x, P.z, taso), s = suunta(q, kamera.rotation.y)
      if (s && Math.hypot(s[0] - P.x, s[2] - P.z) > 1) { const a = kulma(s); if (valittu || Math.abs(a) < 1.1) kamera.rotation.y -= a * Math.min(1, dt * L.ohjaus * (Math.abs(a) > 0.9 ? 1.8 : 1)); if (valittu && Math.abs(a) > 0.9) t.eteen = 0 } // Opastettuna käännytään ensin oikeaan suuntaan.
    }
    const x0 = P.x, z0 = P.z, kulki = t.eteen > 0
    liike.askel(dt); t.eteen = eteen
    // Jos opastettu kulku jää nurkkaan kiinni, siirrytään käytävän keskilinjaa pitkin.
    if (valittu && kulki && Math.hypot(P.x - x0, P.z - z0) < L.vauhti[0] * dt * 0.3) jumi += dt; else jumi = Math.max(0, jumi - dt * 0.5)
    if (valittu && kulki && jumi > 0.3) { const o = opastettu(), e = o && edessa(polku(valittu, o, 6), 1.2); if (e) { const l = Math.hypot(e[0] - P.x, e[2] - P.z) || 1, v = Math.min(1, (L.vauhti[0] * dt) / l); P.x += (e[0] - P.x) * v; P.z += (e[2] - P.z) * v; taso += (e[1] - taso) * v } }
    const q = kohta(P.x, P.z, taso)
    if (q) taso = q.y
    P.y += (taso + L.silma - P.y) * Math.min(1, dt * 12)
  }
  function tila() {
    const ulos = { katse: `Katsot ${ILMANSUUNNAT[((Math.round(-kamera.rotation.y / (Math.PI / 4)) % 8) + 8) % 8]}`, rivit: [], opas: null }, q = kohta(P.x, P.z, taso)
    nuolet.nollaa(); if (!q) return ulos
    if (valittu) {
      const o = opastettu(), m = loput(valittu, o)[0], r = polku(valittu, o, 60), vali = laji === 'kavely' ? 2.2 : 5
      for (let n = 1; n <= 24 && n * vali < Math.min(m, 24 * vali); n++) nuolet.lisaa(edessa(r, n * vali), edessa(r, n * vali + 1.5))
      nuolet.valmis(); ulos.opas = { nimi: valittu.nimi, perilla: m < PERILLA, matka: metrit(m), kulma: kulma(edessa(r, 5)) }
      return ulos
    }
    const parhaat = []
    for (const x of lista) {
      const m = loput(x, q)[0]; if (!Number.isFinite(m)) continue
      if (m < PERILLA) { ulos.rivit.push({ nuoli: '•', suunta: 'Tässä', nimi: x.nimi, matka: '' }); continue }
      const a = ((Math.round(kulma(edessa(polku(x, q, 8), 6)) / (Math.PI / 2)) % 4) + 4) % 4
      if (!parhaat[a] || m < parhaat[a].m) parhaat[a] = { m, x }
    }
    for (const a of [0, 3, 1, 2]) if (parhaat[a]) ulos.rivit.push({ nuoli: SUUNNAT[a][0], suunta: SUUNNAT[a][1], nimi: parhaat[a].x.nimi, matka: metrit(parhaat[a].m) })
    return ulos
  }
  return { kohtaus, kamera, aloita, aloitaPaasta, jatko, arviolla, ...liike, askel, opastus: { tila, kohteet: lista.map((x) => x.nimi), valitse: (n) => { valittu = lista.find((x) => x.nimi === n) ?? null } } }
}

// Metron kyyti: kulku on sidottu rataan, joten radalle ei voi kävellä.
export function teeKyyti(linja, asema) {
  const V = linja.v, N = V.length / 3, R = 2.6, H = 4.4, VALI = linja.m / (N - 1)
  const p3 = (i) => [V[i * 3], -V[i * 3 + 2], -V[i * 3 + 1]]
  const kohta = (s) => { const f = Math.max(0, Math.min(N - 1.001, s / VALI)), i = Math.floor(f), a = p3(i), b = p3(i + 1); return a.map((v, j) => v + (b[j] - v) * (f - i)) }
  const kohtaus = new THREE.Scene(); kohtaus.background = new THREE.Color('#101514'); kohtaus.fog = new THREE.Fog('#101514', 30, 230)
  const sp = [], sv = [], fp = [], kp = [], vp = [], rp = [], ap = []
  const q = (o, a, b, c, d) => { for (const p of [a, b, c, a, c, d]) o.push(...p) }
  const asemalla = (s) => linja.a.some(([m]) => Math.abs(m - s) < 66)
  const reuna = (i, o, h = 0) => { const a = p3(Math.max(0, i - 1)), b = p3(Math.min(N - 1, i + 1)), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, c = p3(i); return [c[0] - ((b[2] - a[2]) / l) * o, c[1] + h, c[2] + ((b[0] - a[0]) / l) * o] }
  for (let i = 0; i < N - 1; i++) {
    const s = i * VALI, j = i + 1, maalla = p3(i)[1] > -2.5, as = asemalla(s), w = as ? 7.5 : R, h = maalla ? 1.1 : as ? 5.5 : H, v = as && !maalla ? 0.78 : maalla ? 0.34 : i % 2 ? 0.42 : 0.5
    for (const o of [w, -w]) { q(sp, reuna(i, o), reuna(j, o), reuna(j, o, h), reuna(i, o, h)); for (let n = 0; n < 6; n++) sv.push(v, v * 0.98, v * (as ? 0.86 : 0.93)) }
    if (as !== asemalla(s - VALI) && !maalla) for (const o of [1, -1]) q(ap, reuna(i, R * o), reuna(i, 7.5 * o), reuna(i, 7.5 * o, 5.5), reuna(i, R * o, 5.5))
    q(fp, reuna(i, w), reuna(j, w), reuna(j, -w), reuna(i, -w))
    if (!maalla) { q(kp, reuna(i, w, h), reuna(j, w, h), reuna(j, -w, h), reuna(i, -w, h)); if (i % 2 || as) for (const o of as ? [-4, 4] : [R - 0.1]) { const y = as ? h - 0.1 : 2.9, a = reuna(i, o, y), b = reuna(j, o, y), m = a.map((x, k) => x + (b[k] - x) * (as ? 0.7 : 0.25)); const ala = as ? [0, 0, 0.0] : [0, -0.18, 0]; if (as) q(vp, a, m, reuna(j, o + 0.3, y).map((x, k) => (k === 1 ? y + p3(i)[1] : x)), reuna(i, o + 0.3, y)); else q(vp, a, m, m.map((x, k) => x + ala[k]), a.map((x, k) => x + ala[k])) } }
    if (as) for (const o of [1, -1]) { q(ap, reuna(i, 1.75 * o), reuna(j, 1.75 * o), reuna(j, 1.75 * o, 1), reuna(i, 1.75 * o, 1)); q(ap, reuna(i, 1.75 * o, 1), reuna(j, 1.75 * o, 1), reuna(j, 7.5 * o, 1), reuna(i, 7.5 * o, 1)) }
    for (const o of [0.76, -0.76]) q(rp, reuna(i, o - 0.05, 0.12), reuna(j, o - 0.05, 0.12), reuna(j, o + 0.05, 0.12), reuna(i, o + 0.05, 0.12))
  }
  const lisaa = (p, m, v) => kohtaus.add(new THREE.Mesh(verkkoGeo(p, null, v), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, ...m })))
  lisaa(sp, { vertexColors: true }, sv); lisaa(fp, { color: '#2b2f2d' }); lisaa(kp, { color: '#232725' }); lisaa(vp, { color: '#fff3d0', fog: false }); lisaa(rp, { color: '#aab3b0' }); lisaa(ap, { color: '#8a867a' })
  const kamera = new THREE.PerspectiveCamera(74, 1, 0.1, 500)
  for (const [m, n] of linja.a) { const k = kyltti(n); k.scale.multiplyScalar(2.2); const a = kohta(m); k.position.set(a[0], a[1] + 3.9, a[2]); kohtaus.add(k) }
  const nolla = linja.a.find(([, n]) => n === asema)?.[0] ?? 0
  const tila = { eteen: 0, kaanto: 0 }
  let s = 0, v = 0, suunta = 1, katse = 0, nyokky = 0, valittu = null
  // Maan päällä taivas on vaaleampi kuin tunnelin pimeä.
  const pimea = new THREE.Color('#101514'), taivas = new THREE.Color('#54737c')
  const tahtaa = () => { const a = kohta(s), b = kohta(s + suunta * 14), c = kohta(s - suunta * 2); kamera.position.set(a[0], a[1] + 2.3, a[2]); kamera.rotation.set(nyokky, Math.atan2(-(b[0] - c[0]), -(b[2] - c[2])) + katse, 0); kohtaus.background.lerpColors(taivas, pimea, Math.max(0, Math.min(1, (-a[1] - 1) / 2))); kohtaus.fog.color.copy(kohtaus.background) }
  kamera.rotation.order = 'YXZ'
  return {
    kohtaus, kamera, tila,
    aloita() { s = Math.min(linja.m - 20, nolla); suunta = s > linja.m - 300 ? -1 : 1; v = katse = nyokky = 0; tahtaa() },
    katso(dx, dy) { katse = Math.max(-1.6, Math.min(1.6, katse + dx * 0.005)); nyokky = Math.max(-0.8, Math.min(0.8, nyokky + dy * 0.004)) },
    askel(dt) {
      if (tila.kaanto) katse = Math.max(-1.6, Math.min(1.6, katse + tila.kaanto * dt * 1.6))
      const maali = tila.eteen > 0 ? 33 : tila.eteen < 0 ? -10 : 0
      v += Math.sign(maali - v) * Math.min(Math.abs(maali - v), dt * (maali ? 9 : 16))
      // Valitulla asemalla juna pysähtyy itse.
      if (valittu) { const j = (valittu[0] - s) * suunta; if (v > 0 && j < (v * v) / 24 + 1) v = Math.max(j < 0.5 ? 0 : 1.5, v - dt * 20) }
      if (tila.eteen && !tila.kaanto) { katse *= Math.exp(-dt * 1.2); nyokky *= Math.exp(-dt * 1.2) }
      s = Math.max(5, Math.min(linja.m - 5, s + v * suunta * dt)); tahtaa()
    },
    suunta: () => kamera.rotation.y - katse, // Kulkusuunta ilman pään kääntöä.
    jatko() { const a = linja.a.find(([m]) => Math.abs(m - s) < 70); return a && Math.abs(v) < 1.5 ? { j: [0, 'asema', a[1]], d: 1 } : null },
    paikka() { const a = linja.a.find(([m]) => Math.abs(m - s) < 70); return a ? `Metroasema ${a[1]}` : 'Metron kyydissä' },
    opastus: {
      kohteet: linja.a.map(([, n]) => n),
      valitse(n) { valittu = linja.a.find((a) => a[1] === n) ?? null; if (valittu && Math.abs(valittu[0] - s) > 3) { const u = valittu[0] > s ? 1 : -1; if (u !== suunta) { suunta = u; v = 0; katse = 0 } } },
      tila() {
        if (valittu) { const m = Math.abs(valittu[0] - s); return { katse: '', rivit: [], opas: { perilla: m < 15, matka: m > 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : metrit(m), kulma: katse } } }
        const r = linja.a.map(([m, n]) => ({ m: (m - s) * suunta, n })), e = r.filter((a) => a.m > 30).sort((a, b) => a.m - b.m)[0], t = r.filter((a) => a.m < -30).sort((a, b) => b.m - a.m)[0]
        return { katse: '', opas: null, rivit: [e && { nuoli: '↑', suunta: 'Seuraava', nimi: e.n, matka: metrit(e.m) }, t && { nuoli: '↓', suunta: 'Edellinen', nimi: t.n, matka: metrit(-t.m) }].filter(Boolean) }
      },
    },
  }
}
