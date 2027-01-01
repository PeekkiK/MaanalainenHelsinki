// Keskustan maanalaiset kävely-yhteydet. Mukana on vain yhteys, jonka lähde vahvistaa. Ei huoltoyhteyksiä eikä suojia.
const EP = (s) => ({ nimi: 'EuroPark', url: `https://europark.fi/pysakointi/${s}` })
export const KAUP = { nimi: 'Helsingin maanalaiset tilat, kaupallinen selvitys', url: 'https://www.hel.fi/static/liitteet/kaupunkiymparisto/julkaisut/aineistot/aineistoja-05-19.pdf' }
export const KAVELY = { nimi: 'Maanalainen kävely-ympäristö 2019', url: 'https://www.hel.fi/hel2/ksv/liitteet/2019_kaava/5066_9_Maanalainen_kavely_ymparisto_LOPPURAPORTTI.pdf' }
export const WF = (nimi, polku) => ({ nimi: `Wikipedia: ${nimi}`, url: `https://fi.wikipedia.org/wiki/${polku}` })
const KAMPPI = WF('Kampin keskus', 'Kampin_keskus'), SAHKO = WF('Sähkötalo', 'S%C3%A4hk%C3%B6talo'), TUNNELI = WF('Asematunneli', 'Asematunneli_(Helsinki)')
const STOCKA = WF('Stockmannin tavaratalo', 'Stockmannin_Helsingin_keskustan_tavaratalo'), YO = WF('Helsingin yliopiston metroasema', 'Helsingin_yliopiston_metroasema')

// [paikka, paikka, huomautus, lähde]. Muu kuin kartan kohde on pelkkä nimi muodossa "=Nimi".
const yhteydet = [
  ['kampinmetro', 'kamppi', 'liukuportaat', KAMPPI],
  ['kamppi', 'sahkotalo', 'käytävä Fredrikinkadun alitse', SAHKO],
  ['kamppi', 'yhdyskaytava', 'E-tasolta', KAUP],
  ['yhdyskaytava', 'forum', 'käytävä Simonkadun alitse', KAUP],
  ['forum', 'asematunneli', 'käytävä Mannerheimintien alitse', KAVELY],
  ['asematunneli', 'sokos', '', TUNNELI],
  ['asematunneli', 'kaivotalo', '', TUNNELI],
  ['asematunneli', 'citycenter', 'kahdesta kerroksesta', KAUP],
  ['asematunneli', 'rautatientori', 'lippuhalli on Asematunnelissa', TUNNELI],
  ['asematunneli', '=Rautatieasema', '', TUNNELI],
  ['asematunneli', 'p-P-Eliel', '', KAUP],
  ['p-P-Eliel', 'sokos', '', EP('p-eliel')],
  ['p-P-Eliel', '=Kaisantunneli', '', EP('p-eliel')],
  ['forum', 'p-P-CityForum', '', EP('p-cityforum')],
  ['kamppi', 'p-P-CityForum', '', EP('p-cityforum')],
  ['stockmann', 'p-P-CityForum', 'vain portaat', EP('p-cityforum')],
  ['stockmann', 'kirjatalo', 'käytävä Keskuskadun alitse', STOCKA],
  ['stockmann', 'p-Stockmann Helsinki', 'hissi', STOCKA],
  ['kamppi', 'p-P-Kamppi', 'hissi', EP('p-kamppi')],
  ['kamppi', 'p-P-Simonkenttä', 'E-tasolle', EP('p-simonkentta')],
  ['yliopisto', 'fennia', '', YO],
  ['yliopisto', '=Kaisa-talo', 'yliopiston kirjasto', YO],
  ['yliopisto', 'p-P-Kluuvi', '', EP('p-kluuvi')],
  ['kluuvi', 'p-P-Kluuvi', 'hissi', { nimi: 'kluuvi.fi', url: 'https://kluuvi.fi/info' }],
]
const kohde = (kaikki, id) => kaikki.find((k) => (id[0] === '=' ? k.nimi === id.slice(1) : k.id === id))

// Palauttaa paikat, joihin kohteesta pääsee suoraan maan alla kävellen.
export function naapurit(kaikki, k) {
  return yhteydet.flatMap(([a, b, huom, lahde]) => {
    const oma = (id) => id === k.id || id === '=' + k.nimi
    const t = oma(a) ? b : oma(b) ? a : null
    return t ? [{ nimi: t.slice(1), k: kohde(kaikki, t), huom, lahde }] : []
  }).map((n) => ({ ...n, nimi: n.k?.nimi ?? n.nimi }))
}
export const kaikkiViivat = (kaikki) => yhteydet.map(([a, b]) => [kohde(kaikki, a), kohde(kaikki, b)]).filter(([a, b]) => a && b)
const nappi = (n) => (n.k ? `<button data-kohde="${n.k.id}"><i style="--v:${n.k.vari}"></i>${n.nimi}${n.huom ? `<small>${n.huom}</small>` : ''}</button>` : `<span><i></i>${n.nimi}${n.huom ? `<small>${n.huom}</small>` : ''}</span>`)
export function naapuririvi(l) {
  return `<div><dt>Maan alta kävellen</dt><dd class="yhteydet">${l.map(nappi).join('')}</dd><dd><small>Valkoinen katkoviiva näyttää, mihin pääsee. Se ei ole tarkka reitti. Ovet voivat olla kiinni aukioloaikojen ulkopuolella.</small></dd></div>`
}
const LANSI = ['sahkotalo', 'kamppi', 'kampinmetro', 'yhdyskaytava', 'forum', 'asematunneli', 'rautatientori', 'sokos', 'kaivotalo', 'citycenter', 'p-P-Eliel', '=Kaisantunneli', 'p-P-Kamppi', 'p-P-Simonkenttä', 'p-P-CityForum', 'stockmann', 'kirjatalo', 'p-Stockmann Helsinki']
const ITA = ['yliopisto', 'fennia', 'p-P-Kluuvi', 'kluuvi']
export function verkostokohde(kaikki) {
  const lista = (ids) => `<div class="yhteydet">${ids.map((id) => kohde(kaikki, id)).filter(Boolean).map((k) => nappi({ k, nimi: k.nimi })).join('')}</div>`
  const pisteet = [...LANSI, ...ITA].map((id) => kohde(kaikki, id)).filter(Boolean)
  const x = pisteet.map((k) => k.p[0]), y = pisteet.map((k) => k.p[1])
  const min = [Math.min(...x), Math.min(...y)], max = [Math.max(...x), Math.max(...y)]
  return {
    id: 'verkosto', ryhma: 'keskusta', vali: 2.4, verkosto: pisteet, p: [0, 0], piirto: 0, vari: '#ffffff', katse: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2], koko: Math.max(max[0] - min[0], max[1] - min[1]),
    html: `<header><div><h2>Kävely-yhteydet maan alla</h2><p class="kaytto">Keskustan yleisölle avoimet tilat</p></div><button data-sulje>Sulje</button></header>
      <h3>Kampista Stockmannille</h3><p>Näiden välillä pääsee kävellen maan alla. Stockmannille mennään P-CityForumin kautta.</p>${lista(LANSI)}
      <h3>Kaisaniemi ja Kluuvi</h3><p>Nämä ovat oma verkostonsa. Kaupungin selvityksen mukaan Yliopiston metroasema on irrallaan Asematunnelista.</p>${lista(ITA)}
      <p class="huom">Valkoinen katkoviiva näyttää, mitkä paikat liittyvät toisiinsa. Se ei ole tarkka reitti. Napauta paikkaa, niin näet sen yhteydet.</p>`,
  }
}
