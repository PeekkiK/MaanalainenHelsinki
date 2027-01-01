// Kävelyn opasteet: mihin suuntaan katsot, mihin käytävät vievät ja reitti valittuun kohteeseen.
// Reitit lasketaan käveltävän alueen ruudukossa, joten ne eivät kulje seinien läpi.
import * as THREE from 'three'

const RUUTU = 0.75, NAAPURIT = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
export const ILMANSUUNNAT = ['pohjoiseen', 'koilliseen', 'itään', 'kaakkoon', 'etelään', 'lounaaseen', 'länteen', 'luoteeseen']
export const SUUNNAT = [['↑', 'Edessä'], ['→', 'Oikealla'], ['↓', 'Takana'], ['←', 'Vasemmalla']]
export const metrit = (m) => `${m < 20 ? Math.round(m) : Math.round(m / 5) * 5} m`

const nuolimuoto = () => new THREE.ShapeGeometry(new THREE.Shape([[0, 0.5], [0.42, -0.2], [0.42, -0.5], [0, 0], [-0.42, -0.5], [-0.42, -0.2]].map((p) => new THREE.Vector2(...p)))).rotateX(-Math.PI / 2)
// Reittinuolet lattialla.
export function teeNuolet(kohtaus) {
  const m = new THREE.InstancedMesh(nuolimuoto(), new THREE.MeshBasicMaterial({ color: '#ffd166', fog: false, side: THREE.DoubleSide, depthWrite: false, transparent: true, opacity: 0.95 }), 26), o = new THREE.Object3D()
  m.count = 0; m.frustumCulled = false; m.renderOrder = 3; kohtaus.add(m); o.rotation.order = 'YXZ'
  return {
    nollaa() { m.count = 0 },
    lisaa(a, b) { o.position.set(a[0], a[1] + 0.1, a[2]); const l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < 0.1) return; o.rotation.set(Math.atan2(b[1] - a[1], l), Math.atan2(a[0] - b[0], a[2] - b[2]), 0); o.updateMatrix(); m.setMatrixAt(m.count++, o.matrix) },
    valmis() { m.instanceMatrix.needsUpdate = true },
  }
}

// kohteet: [{ nimi, x, z }], rajat: [x0, z0, x1, z1]
export function teeOpastus({ kohtaus, kamera, vapaa, rajat, kohteet, ilmansuunta }) {
  const [x0, z0, x1, z1] = rajat, w = Math.ceil((x1 - x0) / RUUTU) + 1, h = Math.ceil((z1 - z0) / RUUTU) + 1
  const auki = new Uint8Array(w * h), X = (i) => x0 + (i % w) * RUUTU, Z = (i) => z0 + Math.floor(i / w) * RUUTU
  for (let i = 0; i < auki.length; i++) auki[i] = vapaa(X(i), Z(i)) ? 1 : 0
  const naapurit = (i) => {
    const r = [], cx = i % w, cz = (i / w) | 0
    for (const [a, b] of NAAPURIT) {
      const x = cx + a, z = cz + b; if (x < 0 || z < 0 || x >= w || z >= h || !auki[z * w + x]) continue
      if (a && b && (!auki[cz * w + x] || !auki[z * w + cx])) continue // Ei oikaista kulman läpi.
      r.push([z * w + x, (a && b ? Math.SQRT2 : 1) * RUUTU])
    }
    return r
  }
  // Seinän vierestä kulkeminen maksaa enemmän, joten reitti pysyy käytävän keskellä.
  const ahdas = new Float32Array(auki.length)
  for (let i = 0; i < auki.length; i++) if (auki[i]) ahdas[i] = 1 + 0.25 * (8 - naapurit(i).length)
  function lahin(x, z, raja) {
    let paras = -1, m = raja
    const r = Math.ceil(raja / RUUTU), cx = Math.round((x - x0) / RUUTU), cz = Math.round((z - z0) / RUUTU)
    for (let b = Math.max(0, cz - r); b <= Math.min(h - 1, cz + r); b++) for (let a = Math.max(0, cx - r); a <= Math.min(w - 1, cx + r); a++) {
      const i = b * w + a; if (!auki[i]) continue
      const d = Math.hypot(X(i) - x, Z(i) - z); if (d < m) { m = d; paras = i }
    }
    return paras
  }
  // Jokaiselle kohteelle lasketaan kerran, mihin ruutuun mistäkin kannattaa astua.
  function kentta(maali) {
    const hinta = new Float32Array(auki.length).fill(Infinity), matka = new Float32Array(auki.length), seuraava = new Int32Array(auki.length).fill(-1)
    const ammeet = [[maali]]; hinta[maali] = 0
    for (let k = 0; k < ammeet.length; k++) for (const i of ammeet[k] ?? []) {
      if (Math.floor(hinta[i]) < k) continue
      for (const [n, d] of naapurit(i)) {
        const u = hinta[i] + d * ahdas[n]; if (u >= hinta[n] - 1e-4) continue
        hinta[n] = u; matka[n] = matka[i] + d; seuraava[n] = i; (ammeet[Math.floor(u)] ??= []).push(n)
      }
    }
    return { matka, seuraava, hinta }
  }
  const lista = kohteet.map((k) => ({ ...k, i: lahin(k.x, k.z, 14) })).filter((k) => k.i >= 0).map((k) => ({ ...k, ...kentta(k.i) }))

  // Valitun kohteen reitti näkyy nuolina lattialla.
  const nuolet = new THREE.InstancedMesh(nuolimuoto(), new THREE.MeshBasicMaterial({ color: '#ffd166', fog: false, side: THREE.DoubleSide, depthWrite: false, transparent: true, opacity: 0.95 }), 26)
  nuolet.count = 0; nuolet.frustumCulled = false; nuolet.renderOrder = 3; kohtaus.add(nuolet)

  let valittu = null
  const o = new THREE.Object3D()
  const polku = (k, alku, metreja) => { const r = []; for (let i = alku, m = 0; i >= 0 && m < metreja; i = k.seuraava[i]) { r.push([X(i), Z(i)]); m += RUUTU } return r }
  const kulma = (x, z) => { const p = kamera.position, a = Math.atan2(x - p.x, -(z - p.z)) + kamera.rotation.y; return Math.atan2(Math.sin(a), Math.cos(a)) } // 0 on suoraan edessä, plus oikealle
  function tila() {
    const p = kamera.position, tassa = lahin(p.x, p.z, 4), ulos = { katse: '', rivit: [], opas: null }
    if (ilmansuunta) ulos.katse = `Katsot ${ILMANSUUNNAT[((Math.round(-kamera.rotation.y / (Math.PI / 4)) % 8) + 8) % 8]}`
    if (tassa < 0) return ulos
    if (valittu) {
      const k = valittu, r = polku(k, tassa, 52), m = k.matka[tassa]
      let n = 0
      // Nuolet harvennetaan kahden metrin välein ja suunta tasoitetaan.
      for (let i = 3; i + 2 < r.length && n < 26; i += 3) {
        const a = r[i - 2], b = r[i + 2]; o.position.set(r[i][0], 0.1, r[i][1]); o.rotation.set(0, Math.atan2(a[0] - b[0], a[1] - b[1]), 0); o.updateMatrix(); nuolet.setMatrixAt(n++, o.matrix)
      }
      nuolet.count = n; nuolet.instanceMatrix.needsUpdate = true
      const s = r[Math.min(6, r.length - 1)]
      ulos.opas = { nimi: k.nimi, perilla: m < 3.5, matka: metrit(m), kulma: kulma(...s) }
      return ulos
    }
    nuolet.count = 0
    const parhaat = []
    for (const k of lista) {
      const m = k.matka[tassa]; if (k.hinta[tassa] === Infinity) continue
      if (m < 3.5) { ulos.rivit.push({ nuoli: '•', suunta: 'Tässä', nimi: k.nimi, matka: '' }); continue }
      const r = polku(k, tassa, 5), a = ((Math.round(kulma(...r[r.length - 1]) / (Math.PI / 2)) % 4) + 4) % 4
      if (!parhaat[a] || m < parhaat[a].m) parhaat[a] = { m, k }
    }
    for (const a of [0, 3, 1, 2]) if (parhaat[a]) ulos.rivit.push({ nuoli: SUUNNAT[a][0], suunta: SUUNNAT[a][1], nimi: parhaat[a].k.nimi, matka: metrit(parhaat[a].m) })
    return ulos
  }
  return { tila, kohteet: lista.map((k) => k.nimi), valitse: (n) => { valittu = lista.find((k) => k.nimi === n) ?? null }, lista }
}
