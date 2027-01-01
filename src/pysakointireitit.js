// Asiakkaiden reitit pysäköintihalleihin. Tekstit ovat ylläpitäjien sivuilta (luettu 31.12.2026).
// Huoltotunnelista piirretään vain asiakkaiden ajoväylä hallille, ei muuta. Jos reitillä ei ole lähdettä, se sanotaan kortissa.
import data from './data/pysakointi.json'
import { ajolinkki } from './sijainti.js'

const EP = (s) => ({ nimi: 'EuroPark', url: `https://www.europark.fi/pysakointi/${s}/` })
const AP = (s) => ({ nimi: 'Aimo Park', url: `https://www.aimopark.fi/kaupungit/helsinki/${s}/` })
const PP = (s) => ({ nimi: 'Pasilan Pysäköinti', url: `https://pasilanpysakointi.fi/en/${s}` })
const YLE = { nimi: 'Yle', url: 'https://yle.fi/a/74-20227280' }
const EIKAVELY = 'Ylläpitäjän sivu ei kerro kävelyreittejä.'

// ajo ja kavely: [teksti, paikan nimi aineistossa tai [x, y]]. Ilman paikkaa kohta on vain kortissa.
const reitit = {
  'P-Eliel': { l: [EP('p-eliel')], ajo: [['Asema-aukio 1, Kaivokadun puolelta', 'Asema-aukio 1'], ['Töölönlahdenkatu 1', 'Töölönlahdenkatu 1']],
    kavely: [['Asematunneli'], ['Rautatieasema'], ['Kaisantunneli'], ['Elielinaukio'], ['Sokos'], ['Kansalaistori ja Kiasma'], ['Sanomatalo ja Postitalo']] },
  'P-Kamppi': { l: [EP('p-kamppi')], ajo: [['Olavinkatu 1', 'Olavinkatu 1']],
    kavely: [['Salomonkatu 4', 'Salomonkatu 4'], ['Kampin kauppakeskuksen hissit'], ['Narinkkatori']] },
  'P-CityForum': { l: [EP('p-cityforum'), YLE], ajo: [['Simonkatu 7', 'Simonkatu 7'], ['Jaakonkatu', 'Jaakonkatu'], ['Ruoholahdenkatu 3', 'Ruoholahdenkatu 3']], ajoHuom: 'Ruoholahdenkadun väylä kulkee keskustan huoltotunnelissa. Siitä näkyy vain asiakkaiden osuus.',
    kavely: [['Forum, myös Yrjönkatu 23', 'Yrjönkatu 23'], ['Kampin kauppakeskus'], ['Stockmann, vain portaat'], ['Kalevankatu 3, vain portaat', 'Kalevankatu 3'], ['Eerikinkatu 8', 'Eerikinkatu 8'], ['Fredrikinkatu 42', 'Fredrikinkatu 42'], ['Kansakoulukuja']] },
  'P-Simonkenttä': { l: [EP('p-simonkentta')], ajo: [['Simonkatu 7, heti oikealle', 'Simonkatu 7']],
    kavely: [['Narinkkatori'], ['Kampin kauppakeskuksen E-taso, josta pääsee sisäkautta Forumiin']] },
  'P-WTC': { l: [EP('p-wtc')], ajo: [['Keskuskatu 7', [160, 4]]], kavely: [['Hissi Keskuskadun ja Ateneuminkujan kulmaan']] },
  'P-Kluuvi': { l: [EP('p-kluuvi')], ajo: [['Fabianinkatu 27', 'Fabianinkatu 27'], ['Puutarhakatu 1, vain sisään', 'Puutarhakatu 1'], ['Ulosajo Fabianinkadun pohjoispäähän, osoite Kaisaniemenkatu 10', [501, 280]]], ajoHuom: 'Väylät ovat OpenStreetMapista. Mukana ovat vain ne, joilla ei ole ajorajoitusta. Puutarhakadun sisäänajo on arkiöisin kiinni 18.1.2027 asti.',
    kavely: [['Kluuvin kauppakeskus'], ['Helsingin yliopiston metroasema'], ['Aleksanterinkatu 36', 'Aleksanterinkatu 36']], kavelyHuom: 'Aleksanterinkadun reitti on suljettu. Uuden hissin arvioidaan aukeavan tammikuun 2027 alkupuolella.' },
  'Stockmann Helsinki': { l: [AP('stockmann-helsinki'), { nimi: 'Stockmann', url: 'https://info.stockmann.com/info/tavaratalot/helsingin-keskusta/pysakointi/' }, YLE],
    ajo: [['Mannerheimintie', [44, -168]], ['Ruoholahdenkatu', 'Ruoholahdenkatu 3']], ajoHuom: `Ruoholahdenkadun väylä kulkee keskustan huoltotunnelissa. Yhtenäinen viiva, noin 680 metriä, on OpenStreetMapista. Katkoviiva, noin 170 metriä ennen hallia, on suuntaa-antava: se on suora viiva piirrettyjen päiden välillä, ei mitattu reitti. OpenStreetMap merkitsee sen osuuden ajolta kielletyksi. Stockmannin ja Ylen mukaan asiakkaat ajavat halliin tätä kautta, ja he palaavat samaa reittiä. ${ajolinkki(60.16568, 24.92722, 'Ajo-ohje Ruoholahdenkadun sisäänajolle')}`,
    kavely: [['Hissit tavarataloon'], ['Hissi Mannerheimintielle'], ['Hissi Kaivopihalle']] },
  Finlandia: { l: [AP('finlandia')], ajo: [['Karamzininranta 2', [-286, 546]]], kavelyHuom: EIKAVELY },
  'Iso-Erottaja': { l: [AP('iso-erottaja')], ajo: [['Yrjönkatu 8–10', [197, -563]]], kavelyHuom: EIKAVELY },
  'Pikku-Erottaja': { l: [AP('pikku-erottaja')], ajo: [['Yrjönkatu 8–10', [197, -563]]], kavelyHuom: EIKAVELY },
  Kasarmitori: { l: [AP('kasarmitori')], ajo: [['Fabianinkatu 4', [528, -507]]], kavelyHuom: EIKAVELY },
  'P-Tähtitorninvuori': { l: [{ nimi: 'EuroPark', url: 'https://europark.fi/en/parking/p-tahtitorninvuori' }], paasy: 'Ei varmaa tietoa. EuroParkin toiminta hallissa päättyi 1.4.2024, ja halli siirtyi kaupungin vastuulle.' },
  'Triplaparkki sisäänkäynti Tornikuja': { l: [{ nimi: 'Mall of Tripla', url: 'https://malloftripla.fi/pysakointi' }], ajo: [['Pasilan Tornikuja 12', [-529, 3086]], ['Firdonkatu 2', 'Firdonkatu 2']], ajoHuom: 'Firdonkadulta on piirretty vain alkuluiska, koska jatkoa ei voitu varmistaa.', kavelyHuom: EIKAVELY },
  Veturiparkki: { l: [PP('veturi')], ajo: [['Ratapihantie, keskikaista pohjoisesta'], ['Kumpulantie']], ajoHuom: 'Lähteessä ei ole tarkkaa paikkaa, joten sisäänajoja ei merkitä kartalle.', kavely: [['Hissi Asemapäällikönkadun ja Junailijankujan kulmassa'], ['Hissi Junailijanaukiolla']] },
  'P-Resiina': { l: [PP('resiina')], ajo: [['Ratavartijankatu 3', 'Ratavartijankatu 3']], kavely: [['Hissi ja portaat Ratapihantielle'], ['Portaat Ratapihantien ja Asemapäällikönkadun kulmaan']] },
  'Aimo Park Vallila': { l: [AP('vallila')], ajo: [['Elimäenkatu 15', 'Elimäenkatu 15']], kavelyHuom: EIKAVELY },
  'REDI-Parkki': { l: [{ nimi: 'Redi', url: 'https://redi.fi/pysakointi' }], ajo: [['Hermannin rantatie'], ['Sörnäisten rantatie'], ['Työpajankatu, vain kerrokset K2 ja K3']], ajoHuom: 'Ajoväylät ovat ne, jotka OpenStreetMap nimeää Redin parkkihallin väyliksi. Lähteistä ei näe, mikä väylä kuuluu millekin kadulle.', kavely: [['A-hissi Kalasatamankadulta'], ['E-hissi Hermannin rantatieltä', 'Hermannin rantatie 5'], ['F-hissi Kalasatamankadulta']] },
  Rokkiparkki: { l: [{ nimi: 'Jätkäsaaren Pysäköinti', url: 'https://jatkasaarenpysakointi.fi/Asukasohje_2020_EN.pdf' }], ajo: [['Välimerenkatu', [-1320, -1209]]],
    kavely: ['Välimerenkatu 15', 'Malagankatu 3', 'Malagankatu 7', 'Hyväntoivonkatu 7', 'Livornonkatu 7', 'Jätkäsaarenkuja 10'].map((o) => [o, o]), kavelyHuom: 'Ohje on vuodelta 2020.' },
  'Kauppakeskus Ristikko parkkihalli': { l: [AP('kauppakeskus-ristikko')], ajo: [['Ajomiehentie 1', 'Ajomiehentie 1']], kavelyHuom: EIKAVELY },
}

export function hallinReitit(n) {
  const r = reitit[n], luiskat = data.luiskat[n] ?? []
  const p = (tyyppi) => (r[tyyppi] ?? []).filter((a) => a[1]).map(([t, k]) => ({ tyyppi, nimi: t.split(',')[0], p: Array.isArray(k) ? k : data.paikat[k] }))
  // Stockmannin väylän puuttuva loppu: suora katkoviiva kahden jo piirretyn pään välillä, ei lähteestä haettu linja.
  const katko = n === 'Stockmann Helsinki' ? [luiskat[1].slice(-3), luiskat[0].slice(0, 3)] : null
  return { ...r, luiskat, katko, pisteet: [...p('ajo'), ...p('kavely')] }
}
