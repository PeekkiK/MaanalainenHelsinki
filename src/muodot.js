import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Aineiston (x itään, y pohjoiseen) muunto näkymään: X = x, Z = -y.
export function levy(renkaat, ala, korkeus) {
  const m = new THREE.Shape(renkaat[0].map(([x, y]) => new THREE.Vector2(x, y)))
  for (const r of renkaat.slice(1)) m.holes.push(new THREE.Path(r.map(([x, y]) => new THREE.Vector2(x, y))))
  const g = new THREE.ExtrudeGeometry(m, { depth: korkeus, bevelEnabled: false })
  g.rotateX(-Math.PI / 2)
  g.translate(0, ala, 0)
  return g
}

// Käytävä: laatikko jokaiselle reitin osalle, päät voivat olla eri syvyyksillä.
export function kaytava(pisteet, leveys, korkeus) {
  const osat = []
  for (let i = 1; i < pisteet.length; i++) {
    const [ax, ay, ad] = pisteet[i - 1], [bx, by, bd] = pisteet[i]
    const l = Math.hypot(bx - ax, by - ay)
    if (l < 0.2) continue
    const g = new THREE.BoxGeometry(l, korkeus, leveys)
    const p = g.attributes.position
    for (let j = 0; j < p.count; j++) {
      const t = p.getX(j) / l + 0.5, s = p.getZ(j)
      const ux = (bx - ax) / l, uy = (by - ay) / l
      p.setXYZ(j, ax + (bx - ax) * t + uy * s, -(ad + (bd - ad) * t) + p.getY(j) + korkeus / 2, -(ay + (by - ay) * t) + ux * s)
    }
    osat.push(g)
  }
  return osat.length ? mergeGeometries(osat) : null
}

export const yhdista = (l) => mergeGeometries(l.filter(Boolean).map((g) => {
  const n = g.index ? g.toNonIndexed() : g
  n.deleteAttribute('uv'); n.deleteAttribute('normal')
  return n
}))

export function sisalla(x, y, renkaat) {
  let s = false
  for (const r of renkaat) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) s = !s
  }
  return s
}
