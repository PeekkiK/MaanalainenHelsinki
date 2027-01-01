// Pieni yleiskartta sisänäkymiin: koko tunneliverkko tai metrolinja, kadut, oma paikka ja kulkusuunta. Pohjoinen on ylhäällä.
// Tausta piirretään kerran omalle pinnalleen, joten liikkuessa päivittyy vain merkki.
export function teePikkukartta(nappi, keskusta) {
  const kuva = nappi.querySelector('canvas'), x = kuva.getContext('2d'), tausta = document.createElement('canvas')
  let kaupunki = null, kohde = null, iso = false, mitat = null, aika = 0, yla = 0, vuoro = 0
  const ruudut = new Map()
  const parit = (v, askel = 2) => { const r = []; for (let i = 0; i < v.length; i += askel) r.push([v[i], v[i + 1]]); return r }
  const ruutu = (n) => { if (!ruudut.has(n)) ruudut.set(n, fetch(`/data/kadut/${n}.json`).then((v) => (v.ok && v.headers.get('content-type')?.includes('json') ? v.json() : null)).catch(() => { ruudut.delete(n); return null })); return ruudut.get(n) }

  // Kartan paikka: leveällä ruudulla oikeaan yläkulmaan, puhelimessa opasteiden alle.
  function asettele() {
    const o = document.querySelector('#opas').getBoundingClientRect(), leveys = innerWidth >= 620 ? 200 : 136, sivussa = innerWidth - o.right > leveys + 24
    yla = Math.max(yla, sivussa ? o.top : o.bottom + 8); nappi.style.top = `${yla}px`
    return { leveys, tila: innerHeight - yla - 250, max: sivussa ? innerWidth - o.right - 24 : innerWidth - 24 }
  }
  function rajaa() {
    const a = asettele(), p = kohde.linjat.flat(), xs = p.map((q) => q[0]), ys = p.map((q) => q[1])
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), vali = kohde.alue ? 6 : 480, vara = kohde.alue || kohde.metro ? 1.16 : 1.5
    const w = Math.max(vali, (x1 - x0) * vara), h = Math.max(vali, (y1 - y0) * vara), suhde = Math.max(0.6, Math.min(1, h / w))
    const L = Math.round(iso ? Math.min(a.max, 440, Math.max(a.leveys, a.tila / suhde)) : a.leveys), K = Math.round(L * suhde), s = Math.min(L / w, K / h)
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, tarkkuus = Math.min(3, devicePixelRatio || 1)
    mitat = { L, K, s, tarkkuus, x: (v) => L / 2 + (v - cx) * s, y: (v) => K / 2 - (v - cy) * s, x0: cx - L / 2 / s, x1: cx + L / 2 / s, y0: cy - K / 2 / s, y1: cy + K / 2 / s }
    for (const c of [kuva, tausta]) { c.width = L * tarkkuus; c.height = K * tarkkuus }
    kuva.style.width = `${L}px`; kuva.style.height = `${K}px`
  }
  async function piirra() {
    if (!kohde) return
    const oma = ++vuoro; rajaa()
    const m = mitat, lahella = !kohde.alue && m.x1 - m.x0 < 3000
    pohja(m, [])
    if (!lahella) return
    const n = []
    for (let a = Math.floor(m.x0 / 2000); a <= Math.floor(m.x1 / 2000); a++) for (let b = Math.floor(m.y0 / 2000); b <= Math.floor(m.y1 / 2000); b++) n.push(ruutu(`${a}_${b}`))
    const d = (await Promise.all(n)).filter(Boolean)
    if (oma === vuoro && d.length) pohja(m, d)
  }
  function pohja(m, kadut) {
    const c = tausta.getContext('2d'); c.setTransform(m.tarkkuus, 0, 0, m.tarkkuus, 0, 0)
    c.fillStyle = '#16262a'; c.fillRect(0, 0, m.L, m.K); c.lineJoin = c.lineCap = 'round'
    const viiva = (l, vari, paksuus) => { c.strokeStyle = vari; c.lineWidth = paksuus; c.beginPath(); for (const v of l) v.forEach(([a, b], i) => (i ? c.lineTo(m.x(a), m.y(b)) : c.moveTo(m.x(a), m.y(b)))); c.stroke() }
    if (kohde.alue) { // Keksityn paikan pohjakuva ei liity karttaan.
      c.fillStyle = '#8fa9a6'; const r = kohde.ruutu * m.s + 0.6; for (const [a, b] of kohde.alue) c.fillRect(m.x(a), m.y(b) - r, r, r)
      return
    }
    if (kaupunki) {
      c.fillStyle = '#0b3c50'
      for (const a of kaupunki.vesi) { c.beginPath(); for (const r of a) { parit(r).forEach(([p, q], i) => (i ? c.lineTo(m.x(p), m.y(q)) : c.moveTo(m.x(p), m.y(q)))); c.closePath() } c.fill('evenodd') }
      if (kadut.length) viiva([...keskusta, ...kadut.flatMap((d) => d.v).map((v) => parit(v))], '#4f6a6e', 1)
      viiva(kaupunki.tiet.map((v) => parit(v)), kohde.metro ? '#34494d' : '#6d8a8e', kohde.metro ? 0.6 : 1.6)
      if (!kohde.metro) { viiva(kaupunki.metroTunneli.map((v) => parit(v, 3)), '#a3532a', 1.5); viiva(kaupunki.metroPinta.map((v) => parit(v)), '#a3532a', 1.5) }
    }
    viiva(kohde.linjat, '#0b1719', 6); viiva(kohde.linjat, kohde.metro ? '#ff7a2f' : '#dff6f2', 3)
    // Nimet: vain ne, jotka mahtuvat. Pienessä kartassa näytetään vähän nimiä.
    const varatut = [], koko = iso ? 12 : 10; c.font = `600 ${koko}px "Archivo Variable",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'
    const nimi = (t, a, b, vari) => {
      const w = c.measureText(t).width / 2 + 3, h = koko / 2 + 2; if (a - w < 0 || a + w > m.L || b - h < 0 || b + h > m.K || varatut.some((v) => a - w < v[2] && a + w > v[0] && b - h < v[3] && b + h > v[1])) return false
      varatut.push([a - w, b - h, a + w, b + h]); c.lineWidth = 3; c.strokeStyle = '#0b1719'; c.strokeText(t, a, b); c.fillStyle = vari; c.fillText(t, a, b); return true
    }
    for (const a of kohde.asemat ?? []) { c.fillStyle = '#fff'; c.beginPath(); c.arc(m.x(a.p[0]), m.y(a.p[1]), iso ? 3 : 1.8, 0, 7); c.fill() }
    const as = kohde.asemat ?? [], jarjestys = [as.at(-1), as[0], as.find((a) => a.n === 'Rautatientori'), ...as].filter(Boolean), nahty = new Set()
    for (const a of iso ? jarjestys : jarjestys.slice(0, 3)) if (!nahty.has(a.n)) { const X = m.x(a.p[0]), Y = m.y(a.p[1]), w = c.measureText(a.n).width / 2 + 4, S = Math.max(w, Math.min(m.L - w, X)); if (nimi(a.n, S, Y - 11, '#fff') || nimi(a.n, S, Y + 11, '#fff')) nahty.add(a.n) }
    const l = kadut.flatMap((d) => d.n).filter((n) => m.x0 < n[2] && n[2] < m.x1 && m.y0 < n[3] && n[3] < m.y1).sort((a, b) => a[0] - b[0])
    for (const n of l) { if (nahty.size >= (iso ? 14 : 3)) break; if (!nahty.has(n[1]) && nimi(n[1], m.x(n[2]), m.y(n[3]), '#b9cccb')) nahty.add(n[1]) }
  }
  nappi.onclick = () => { iso = !iso; nappi.setAttribute('aria-label', iso ? 'Pienennä kartta' : 'Suurenna kartta'); nappi.setAttribute('aria-expanded', iso); nappi.blur(); piirra() }
  addEventListener('resize', () => { if (kohde && !nappi.closest('[hidden]')) { yla = 0; piirra() } })
  return {
    set kaupunki(d) { kaupunki = d; if (kohde) piirra() },
    // linjat: [[x, y]...], asemat: [{ n, p }], alue: keksityn paikan lattiaruudut
    aloita(k) { kohde = k; yla = 0; aika = 0; piirra() },
    paivita(nyt, px, py, kulma, maali) {
      if (nyt - aika < 80 || !kohde) return
      if (!aika || Math.floor(nyt / 500) !== Math.floor(aika / 500)) asettele()
      aika = nyt
      const m = mitat; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(tausta, 0, 0); x.setTransform(m.tarkkuus, 0, 0, m.tarkkuus, 0, 0)
      if (maali) { x.strokeStyle = '#ffd166'; x.lineWidth = 3; x.beginPath(); x.arc(m.x(maali[0]), m.y(maali[1]), 6, 0, 7); x.stroke() }
      x.translate(m.x(px), m.y(py)); x.fillStyle = '#4da3ff55'; x.beginPath(); x.arc(0, 0, 12, 0, 7); x.fill()
      x.rotate(kulma); x.beginPath(); x.moveTo(0, -10); x.lineTo(7, 7); x.lineTo(0, 3.5); x.lineTo(-7, 7); x.closePath(); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#1f7df0'; x.fill()
    },
  }
}
