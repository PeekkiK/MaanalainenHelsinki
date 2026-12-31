// Kadut ja kadunnimet ladataan 2 km:n ruutuina katselupaikan ympäriltä.
import * as THREE from 'three'
const RUUTU = 2000, VARIT = ['#c3d3d2', '#a9bfbf', '#93abac']
export function teeKadut(kohtaus, kamera, ohjain, muuttui) {
  const ruudut = new Map(), mat = new THREE.LineBasicMaterial({ color: '#4f7378', transparent: true, opacity: 0.4, depthWrite: false })
  const alusta = document.querySelector('#kadunnimet'), varasto = [], a = new THREE.Vector3()
  for (let i = 0; i < 22; i++) { const e = document.createElement('span'); e.style.visibility = 'hidden'; alusta.append(e); varasto.push(e) }
  const mitta = document.createElement('canvas').getContext('2d'), leveydet = new Map()
  const leveys = (n) => { let l = leveydet.get(n); if (!l) { mitta.font = "550 12px 'Archivo Variable',sans-serif"; leveydet.set(n, (l = mitta.measureText(n).width + 4)) } return l }
  async function lataa(x, y) {
    const avain = `${x}_${y}`; if (ruudut.has(avain) || x < -9 || x > 7 || y < -4 || y > 9) return
    ruudut.set(avain, null)
    try {
      const v = await fetch(`/data/kadut/${avain}.json`)
      if (!v.ok || !v.headers.get('content-type')?.includes('json')) return // Merellä ei ole ruutua.
      const d = await v.json(), l = []
      for (const t of d.v) for (let i = 2; i < t.length; i += 2) l.push(t[i - 2], 0, -t[i - 1], t[i], 0, -t[i + 1])
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l, 3))
      const o = new THREE.LineSegments(g, mat); kohtaus.add(o); ruudut.set(avain, { o, n: d.n }); muuttui()
    } catch { ruudut.delete(avain) }
  }
  const ruudulle = (x, z) => { a.set(x, 0, z).project(kamera); return a.z < 1 ? [((a.x + 1) / 2) * innerWidth, ((1 - a.y) / 2) * innerHeight] : null }
  // varatut: jo piirrettyjen kohdenimien alueet, joiden päälle kadunnimeä ei laiteta.
  return function paivita(varatut, alaraja) {
    const t = ohjain.target, matka = kamera.position.distanceTo(t), lahella = matka < 2600
    for (const r of ruudut.values()) if (r) r.o.visible = matka < 5000
    let kaytetty = 0
    if (lahella) {
      const sade = Math.min(1500, matka * 0.9), cx = Math.floor(t.x / RUUTU), cy = Math.floor(-t.z / RUUTU)
      for (let x = Math.floor((t.x - sade) / RUUTU); x <= Math.floor((t.x + sade) / RUUTU); x++) for (let y = Math.floor((-t.z - sade) / RUUTU); y <= Math.floor((-t.z + sade) / RUUTU); y++) lataa(x, y)
      const taso = matka > 1700 ? 0 : matka > 1000 ? 1 : 2, l = []
      for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const n of ruudut.get(`${x}_${y}`)?.n ?? []) {
        if (n[0] > taso) break
        const d = Math.hypot(n[2] - t.x, n[3] + t.z); if (d < sade) l.push([n[0] * sade * 0.35 + d, n])
      }
      l.sort((p, q) => p[0] - q[0])
      const nimetyt = new Map()
      for (const [, [k, n, x, y, kulma]] of l) {
        if (kaytetty === varasto.length) break
        const p = ruudulle(x, -y); if (!p || p[0] < 0 || p[0] > innerWidth || p[1] < 60 || p[1] > alaraja) continue
        const ed = nimetyt.get(n); if (ed && Math.hypot(ed[0] - p[0], ed[1] - p[1]) < 220) continue
        const s = (kulma * Math.PI) / 180, q = ruudulle(x + Math.cos(s) * 12, -y - Math.sin(s) * 12); if (!q) continue
        let r = Math.atan2(q[1] - p[1], q[0] - p[0]); if (r > Math.PI / 2) r -= Math.PI; else if (r <= -Math.PI / 2) r += Math.PI
        const w = leveys(n), lx = (Math.abs(Math.cos(r)) * w + Math.abs(Math.sin(r)) * 15) / 2, ly = (Math.abs(Math.sin(r)) * w + Math.abs(Math.cos(r)) * 15) / 2
        const b = [p[0] - lx, p[1] - ly, p[0] + lx, p[1] + ly]
        if (b[0] < 2 || b[2] > innerWidth - 2 || varatut.some((v) => b[0] < v[2] && b[2] > v[0] && b[1] < v[3] && b[3] > v[1])) continue
        varatut.push(b); nimetyt.set(n, p)
        const e = varasto[kaytetty++]
        if (e.textContent !== n) e.textContent = n
        e.style.color = VARIT[k]; e.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%) rotate(${r}rad)`; e.style.visibility = 'visible'
      }
    }
    for (let i = kaytetty; i < varasto.length; i++) varasto[i].style.visibility = 'hidden'
  }
}
