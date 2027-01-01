// Vaihe 2: koko kaupungin kohteet. Jokaisella arvolla on lähde. Puuttuvaa tietoa ei arvata.
import { KAUNIAINEN, reittilinkki, suojanNimi, suojat } from './sijainti.js'
import tunnelit from './data/tunnelit.json'
import { W, PK, OSM, KARTTA } from './kohteet.js'
import { hallinReitit } from './pysakointireitit.js'
import hallit from './data/hallit.json'
import huoltotunneli from './data/huoltotunneli.json'

export const ryhmat = {
  metro: { nimi: 'Metro', vari: '#ff7a2f' },
  juna: { nimi: 'Kehärata', vari: '#6fb7ff' },
  tie: { nimi: 'Autotunnelit', vari: '#ff6b81' },
  keskusta: { nimi: 'Keskustan tilat', vari: '#ffd166' },
  pysakointi: { nimi: 'Pysäköinti', vari: '#a99bff' },
  kavely: { nimi: 'Kävelytunnelit', vari: '#5fd6c8' },
  kulttuuri: { nimi: 'Museo ja kirkko', vari: '#ef7fb2' },
  liikunta: { nimi: 'Liikunta', vari: '#7ee08a' },
  suoja: { nimi: 'Väestönsuojat', vari: '#e8f1ef' },
}

const LM = { nimi: 'Länsimetro', url: 'https://www.lansimetro.fi/uutiset/kuinka-syvalla-ollaan/' }
const LISTA = W('List of Helsinki Metro stations', 'List_of_Helsinki_Metro_stations')
const KATKO = { nimi: 'Kaupunkiliikenne', url: 'https://kaupunkiliikenne.fi/en/news/metro-service-to-be-suspended-in-2027-timing-of-service-break-confirmed/' }
const ESITE = { nimi: 'Helsingin kaupungin esite', url: 'https://www.hel.fi/static/liitteet/kaupunkiymparisto/julkaisut/esitteet/esite-01-23.pdf' }
const EI = 'Wikipediassa ei ole tälle alkuperäislähdettä.'
const KATKOTEKSTI = ' Metro ei kulje Hakaniemen ja Herttoniemen välillä 3.5.–8.12.2027.'

const VUODET = {
  Mellunmäki: 1989, Kontula: 1986, Myllypuro: 1986, Vuosaari: 1998, Rastila: 1998, Puotila: 1998, Itäkeskus: 1982, Siilitie: 1982,
  Herttoniemi: 1982, Kulosaari: 1982, Kalasatama: 2007, Sörnäinen: 1984, Hakaniemi: 1982, Ruoholahti: 1993, Lauttasaari: 2017,
  Koivusaari: 2017, Keilaniemi: 2017, 'Aalto-yliopisto': 2017, Tapiola: 2017, Urheilupuisto: 2017, Niittykumpu: 2017, Matinkylä: 2017,
  Finnoo: 2022, Kaitaa: 2022, Soukka: 2022, Espoonlahti: 2022, Kivenlahti: 2022,
}
const WIKISYVYYS = { Ruoholahti: 'Ruoholahti_metro_station', Hakaniemi: 'Hakaniemi_metro_station', Sörnäinen: 'Sörnäinen_metro_station' }
const SUVUSSA = { Mellunmäki: 'Mellunmäen', Kontula: 'Kontulan', Myllypuro: 'Myllypuron', Vuosaari: 'Vuosaaren', Rastila: 'Rastilan', Puotila: 'Puotilan', Itäkeskus: 'Itäkeskuksen', Siilitie: 'Siilitien', Herttoniemi: 'Herttoniemen', Kulosaari: 'Kulosaaren', Kalasatama: 'Kalasataman', Sörnäinen: 'Sörnäisten', Hakaniemi: 'Hakaniemen', Ruoholahti: 'Ruoholahden', Lauttasaari: 'Lauttasaaren', Koivusaari: 'Koivusaaren', Keilaniemi: 'Keilaniemen', 'Aalto-yliopisto': 'Aalto-yliopiston', Tapiola: 'Tapiolan', Urheilupuisto: 'Urheilupuiston', Niittykumpu: 'Niittykummun', Matinkylä: 'Matinkylän', Finnoo: 'Finnoon', Kaitaa: 'Kaitaan', Soukka: 'Soukan', Espoonlahti: 'Espoonlahden', Kivenlahti: 'Kivenlahden' }

const MERKKI = 'Paikka on kartta-aineistosta. Hehkuva kappale on merkki, ei tilan todellinen muoto.'
const keski = (r) => { let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1] } return [(2 * x) / r.length, (2 * y) / r.length] }

export function teeKohteet(d) {
  const ulos = []
  const lisaa = (ryhma, k) => ulos.push({ ryhma, vari: ryhmat[ryhma].vari, syvyys: null, syvyysTila: 'puuttuu', syvyysHuom: '', vuosi: null, piirto: 8, ...k })

  for (const [n, a] of Object.entries(d.asemat)) {
    if (!VUODET[n]) continue // keskustan kolme asemaa tulevat vaiheesta 1
    const pinta = a.d === 0, lm = VUODET[n] >= 2017
    const katko = ['Sörnäinen', 'Kalasatama', 'Kulosaari'].includes(n)
    lisaa('metro', {
      id: 'm-' + n, nimi: `${SUVUSSA[n]} metroasema`, lyhyt: n, kaytto: 'Metroasema', vuosi: VUODET[n], p: keski(a.r), alue: a.r,
      piirto: a.d ?? 8, pinta,
      syvyys: pinta ? 'Maan päällä' : a.d ? `${lm ? 'Noin ' : ''}${a.d} m maanpinnasta` : null,
      syvyysTila: pinta || lm ? 'lahde' : a.d ? 'epavarma' : 'puuttuu',
      syvyysHuom: pinta ? '' : lm ? 'Laiturin syvyys Länsimetron mukaan.' : a.d ? EI : '',
      paasy: 'Kyllä, metron aukioloaikoina.' + (n === 'Kalasatama' ? ' Asema on kiinni 26.4.–15.12.2027.' : katko ? KATKOTEKSTI : ''),
      muoto: 'Aseman paikka on kartta-aineistosta. Muoto on suuntaa-antava.',
      lahteet: [LISTA, ...(lm ? [LM] : WIKISYVYYS[n] ? [W(`${n} metro station`, WIKISYVYYS[n])] : []), ...(katko ? [KATKO] : []), KARTTA, OSM],
    })
  }

  const juna = { Aviapolis: ['Aviapoliksen asema', 40, 'Aviapolis_railway_station', '2015'], Lentoasema: ['Lentoaseman asema', 45, 'Helsinki_Airport_station', '2015'] }
  for (const [n, [nimi, s, w, v]] of Object.entries(juna)) lisaa('juna', {
    id: 'j-' + n, nimi, lyhyt: n, kaytto: 'Rautatieasema Kehäradalla', vuosi: v, p: keski(d.juna[n].r), alue: d.juna[n].r, piirto: s,
    syvyys: `${s} m`, syvyysTila: 'epavarma', syvyysHuom: EI, paasy: 'Kyllä, junien liikennöidessä.',
    muoto: 'Aseman paikka on kartta-aineistosta. Muoto ja radan syvyys asemien välillä ovat suuntaa-antavia.',
    lahteet: [W(w.replaceAll('_', ' '), w), W('Ring Rail Line', 'Ring_Rail_Line'), KARTTA, OSM],
  })

  const YIT = { nimi: 'YIT', url: 'https://www.yit.fi/en/in-focus/veturitie' }
  const tiet = {
    kivihaka: ['Kivihaan tunneli', 'Hakamäentie', '2009', 8, 'Kyllä, autolla.', [{ nimi: 'Yle', url: 'https://yle.fi/a/3-5871763' }]],
    veturitie: ['Veturitien tunneli', 'Veturitie', '2019', 8, 'Kyllä, autolla.', [YIT], 'Vuosi on Veturitien ensimmäisen osan avaus.'],
    teollisuuskatu: ['Teollisuuskadun tunneli', 'Teollisuuskatu', '2019', 12, 'Kyllä, autolla.', [YIT]],
    vuosaari: ['Vuosaaren tunneli', 'Vuosaaren satamatie', '2008', 12, 'Ei juuri nyt. Tunneli on remontissa ja se on tarkoitus avata 7.1.2027.', [
      { nimi: 'Helsingin kaupunki', url: 'https://www.hel.fi/fi/uutiset/vuosaaren-tietunneli-remonttiin-tammikuussa-2026-liikenne-kiertotielle' },
      { nimi: 'Vuosaari-lehti', url: 'https://vuosaarilehti.fi/2026/12/11/vuosaaren-tunneliremontti-loppusuoralla-tavoitteena-avata-tunneli-liikenteelle-7-1-2027/' }]],
  }
  for (const [id, [nimi, tie, vuosi, piirto, paasy, l, huom]] of Object.entries(tiet)) {
    const c = d.tietunnelit[id].flatMap((v) => { const r = []; for (let i = 0; i < v.length; i += 3) r.push(v[i], v[i + 1]); return r })
    lisaa('tie', { id: 't-' + id, nimi, lyhyt: nimi, kaytto: `Autotunneli, ${tie}`, sisahuom: id === 'vuosaari' ? 'Tunneli on nyt suljettu. ' : '', vuosi, vuosiHuom: huom, p: keski(c), linjat: d.tietunnelit[id], piirto, paasy, muoto: 'Linjaus on OpenStreetMapista. Leveys ja syvyys ovat suuntaa-antavia.', lahteet: [...l, OSM] })
  }

  // Keskustan huoltotunnelista vain pääväylä yhtenä kaavamaisena viivana. Ei haaroja, pihoja, yhteyksiä eikä syvyyttä.
  lisaa('tie', { id: 't-huolto', nimi: 'Keskustan huoltotunneli', lyhyt: 'Huoltotunneli', kaytto: 'Liikkeiden huoltoliikenteen väylä keskustan alla', vari: '#c3cfd1', kaavio: true, pinta: true, vali: 2.1,
    vuosi: '2009–2010', vuosiHuom: 'Kaupunginvaltuusto päätti rakentamisesta vuonna 2005. Länsiosa avattiin vuonna 2009 ja koko tunneli valmistui vuonna 2010. Se maksoi noin 90 miljoonaa euroa. Itäpäässä se liittyy 1980-luvulla louhittuun Kluuvintunneliin. Yhteispituus on reilut 3 kilometriä. Tunnelia hallinnoi kaupungin yhtiö Helsingin Väylä.',
    p: [299, -101], linjat: [huoltotunneli.flatMap(([x, y]) => [x, y, 8])], piirto: 8, syvyys: 'Ei esitetä', syvyysHuom: 'Viivan syvyys on kaavamainen, ei todellinen.',
    tilanne: ['Vajaakäytöllä', 'Tunneliin voisi liittyä 66 kiinteistöä, mutta vain kuusi on liittynyt. Kaupungin osuus hoitokustannuksista oli 888 900 euroa vuonna 2025. Jatkamista Hakaniemeen selvitettiin vuodesta 2024, mutta kehittämisvaraus raukesi tuloksettomana huhtikuussa 2026.'],
    paasy: 'Läpi saa ajaa vain huoltoliikenne. Muilta läpiajo on kielletty, koska vanhasta itäpäästä puuttuvat poistumistiet. Asiakkaat saavat ajaa tunnelin pysäköintihalleihin, mutta heidän pitää palata samaa reittiä.',
    muoto: 'Suuntaa-antava, yksinkertaistettu viiva OpenStreetMapista. Mukana on vain pääväylä Ruoholahdenkadulta Puutarhakadulle, noin 2,2 kilometriä. Ulosajo Fabianinkadulle on piirretty violettina P-Kluuvin asiakasreittinä. Huoltopihat, sivuhaarat ja muut tilat on jätetty pois.',
    lahteet: [{ nimi: 'Lue juttu ja katso HS:n kartta (4.6.2026, tilaajille)', url: 'https://www.hs.fi/helsinki/art-2000011948122.html' }, { nimi: 'Yle 3.6.2026', url: 'https://yle.fi/a/74-20227280' }, { nimi: 'Helsingin Sanomat 7.11.2023', url: 'https://www.hs.fi/pkseutu/art-2000009881421.html' }, { nimi: 'Wikipedia', url: 'https://fi.wikipedia.org/wiki/Keskustan_huoltotunneli' }, OSM] })

  // Muut julkiset tunnelit OpenStreetMapista
  const AUTO = {
    Mallaskatu: ['Kyllä, autolla.'], Haapaniemenkatu: ['Kyllä, autolla.'],
    'Eliel Saarisen tie': ['Autolla vain joukkoliikenne ja taksit. Jalan ja pyörällä pääsee tunnelin pohjoispuolen väylää.', { nimi: 'Helsingin kaupunki', url: 'https://paatokset.hel.fi/fi/asia/hel-2021-012941/a18f601e-3964-48ba-8e30-96031ea4df50' }],
  }
  const kolmoset = (l) => l.flatMap((v) => { const r = []; for (let i = 0; i < v.length; i += 3) r.push(v[i], v[i + 1]); return r })
  for (const { n, v } of tunnelit.auto) lisaa('tie', { id: 't-' + n, nimi: `Katutunneli, ${n}`, lyhyt: n, kaytto: `Katu maan tai rakennusten alla`, sisahuom: n === 'Eliel Saarisen tie' ? 'Autolla vain bussit ja taksit. ' : '', p: keski(kolmoset(v)), linjat: v, piirto: 6, paasy: AUTO[n][0],
    muoto: 'Linjaus on OpenStreetMapista. Leveys ja syvyys ovat suuntaa-antavia.', lahteet: [...AUTO[n].slice(1), OSM] })
  tunnelit.jalka.forEach((t, i) => {
    t.k = t.k.replace(/^Suomenlinna [A-Z]$/, 'Suomenlinna')
    const asema = t.a[0] && (t.a[0] === 'Helsingin yliopisto' ? 'Helsingin yliopiston' : t.a[0] === 'Hakaniemi' ? 'Hakaniemen' : { Kamppi: 'Kampin', Rautatientori: 'Rautatientorin', Puotila: 'Puotilan', 'Sörnäinen': 'Sörnäisten' }[t.a[0]] ?? t.a[0])
    const oma = t.n.find((n) => /käytävä|tunneli$/.test(n)) ?? (t.a[0] ? null : t.n[0])
    lisaa('kavely', { id: 'k-' + i, nimi: oma ?? (asema ? `${asema} metroaseman kävelyväylät` : `Kävelytunneli, ${t.k}`), lyhyt: oma ?? (asema ? `${asema} käytävät` : t.k), kaytto: `Julkinen kävelyväylä maan tai rakennusten alla. Lähin katu: ${t.k}`, p: t.p, linjat: t.v, piirto: Math.max(...t.v.map((v) => v[2])),
      paasy: 'Kyllä, jalan. OpenStreetMapissa ei ole kulkurajoitusta. Aukioloaikoja lähde ei kerro.', muoto: 'Linjaus on OpenStreetMapista. Leveys on suuntaa-antava, ja syvyys on arvio kartan tasonumerosta.', lahteet: [OSM] })
  })

  const HALLIHUOM = {
    Veturiparkki: 'Ylläpitäjän sivulla on kaksi lukua: 500 paikkaa hallissa ja yhteensä 2 700 paikkaa. Piirros on tehty luvun 500 mukaan.',
    'REDI-Parkki': 'Luku ja neljä kerrosta ovat Redin sivulta.',
  }
  const hallinMuoto = (h) => !h ? 'Paikka on kartta-aineistosta. Hallin muotoa ja paikkamäärää ei löytynyt, joten hehkuva kiekko on vain merkki.'
    : !h.kaavio ? 'Muoto on piirretty OpenStreetMapin ajokaistoista hallin sisällä. Reunat ja syvyys ovat suuntaa-antavia.'
      : `Kaavakuva. Hallin muotoa ei löytynyt avoimesta aineistosta. Koko on laskettu paikkamäärästä, 25 neliömetriä paikkaa kohti${h.krs ? '' : ', ja kerrosten määrä on oletus'}. Muoto, suunta ja syvyys eivät ole todellisia.`
  const NIMET = { 'Stockmann Helsinki': 'Stockmannin pysäköinti', Finlandia: 'P-Finlandia', Kasarmitori: 'P-Kasarmitori', 'Triplaparkki sisäänkäynti Tornikuja': 'Triplaparkki', Veturiparkki: 'P-Veturi', 'Aimo Park Vallila': 'P-Vallila', 'REDI-Parkki': 'Redin pysäköinti', 'Kauppakeskus Ristikko parkkihalli': 'Ristikon pysäköinti' }
  for (const [n, p] of Object.entries(d.pysakointi)) {
    const reitit = hallinReitit(n), h = hallit[n], halli = h && { ...h, kaavio: n !== 'P-CityForum', huom: HALLIHUOM[n] ?? 'Luku on ylläpitäjän sivulta.' }
    lisaa('pysakointi', {
      id: 'p-' + n, nimi: NIMET[n] ?? n, lyhyt: NIMET[n] ?? n, kaytto: 'Pysäköintihalli', p, reitit, halli, sisahuom: reitit.katko ? 'Viimeiset 170 m puuttuvat. ' : '',
      paasy: reitit.paasy ?? 'Kyllä, asiakkaille. Tarkista hinta ja aukiolo ylläpitäjältä.',
      muoto: hallinMuoto(halli) + (reitit.luiskat.length ? ' Ajoluiskan linja on OpenStreetMapista, mutta sen syvyys ja leveys ovat suuntaa-antavia.' : '') + (reitit.katko ? ' Katkoviivan linja on arvio.' : ''), lahteet: [...reitit.l, OSM, KARTTA],
    })
  }

  lisaa('kulttuuri', { id: 'k-temppeliaukio', nimi: 'Temppeliaukion kirkko', lyhyt: 'Temppeliaukion kirkko', kaytto: 'Kirkko, louhittu kallioon', vuosi: '1969', p: d.paikat.temppeliaukio, piirto: 5,
    paasy: 'Kyllä, aukioloaikoina. Nähtävyyskäynti on aikuisille maksullinen.', muoto: MERKKI, lahteet: [W('Temppeliaukio Church', 'Temppeliaukio_Church'), ESITE, PK] })
  lisaa('kulttuuri', { id: 'k-amosrex', nimi: 'Amos Rex', lyhyt: 'Amos Rex', kaytto: 'Taidemuseo Lasipalatsin aukion alla', vuosi: '2018', p: d.paikat.amosrex, piirto: 6,
    paasy: 'Kyllä, museon aukioloaikoina.', muoto: MERKKI, lahteet: [W('Amos Rex', 'Amos_Rex'), PK] })

  lisaa('liikunta', { id: 'l-itakeskus', nimi: 'Itäkeskuksen uimahalli', lyhyt: 'Itäkeskuksen uimahalli', kaytto: 'Uimahalli kahdessa kerroksessa maan alla', vuosi: '1993', p: d.paikat.itakeskus, piirto: 10,
    paasy: 'Kyllä, aukioloaikoina. Peruskorjauksen on arvioitu alkavan toukokuussa 2027 ja hallin avautuvan tammikuussa 2030.', muoto: MERKKI,
    lahteet: [{ nimi: 'Helsingin kaupunki', url: 'https://www.hel.fi/fi/uutiset/itakeskuksen-uimahallin-perusparannuksen-suunnittelu-kaynnistynyt' }, ESITE, PK] })
  lisaa('liikunta', { id: 'l-arena', nimi: 'Arena Center Hakaniemi', lyhyt: 'Arena Center', kaytto: 'Liikuntahalli', p: d.paikat.arenahakaniemi, piirto: 30, syvyys: 'Noin 30 m', syvyysTila: 'lahde', syvyysHuom: 'Kaupungin esitteen mukaan.',
    paasy: 'Kyllä, aukioloaikoina.', muoto: MERKKI, lahteet: [ESITE, PK] })
  lisaa('liikunta', { id: 'l-formula', nimi: 'Formula Center Helsinki', lyhyt: 'Formula Center', kaytto: 'Kartingrata', p: d.paikat.formula, piirto: 10,
    paasy: 'Kyllä, aukioloaikoina.', muoto: MERKKI, lahteet: [ESITE, PK, OSM] })
  lisaa('liikunta', { id: 'l-stadion', nimi: 'Olympiastadionin juoksutunneli', lyhyt: 'Juoksutunneli', kaytto: 'Sisäjuoksurata stadionin maanalaisissa tiloissa', vuosi: '2015–2020', p: d.paikat.stadion, piirto: 8,
    vuosiHuom: 'Stadionin maanalaiset tilat rakennettiin näinä vuosina.', paasy: 'Kyllä, tilan voi varata.', muoto: MERKKI, lahteet: [{ nimi: 'Olympiastadion', url: 'https://www.stadion.fi/tilat/tunneli-400-m' }, ESITE, PK] })

  for (const s of suojat) lisaa('suoja', { id: 's-' + s.id, nimi: s.n, lyhyt: suojanNimi(s.n), katse: s.p, kaytto: `Yleinen väestönsuoja, ${s.o}`, p: s.p, piirto: 0, piste: true, paasy: `Suojaan mennään, kun viranomaiset kehottavat. ${s.k === 'Kauniainen' ? 'Suoja on niille, joilla ei ole suojaa omassa talossa. ' : ''}Normaalisti tila on muussa käytössä. <a href="${reittilinkki(s)}" target="_blank" rel="noopener">Reitti suojalle</a>`, suojaohje: true, muoto: `Vain sijaintipiste ${s.k === 'Helsinki' ? 'palvelukartasta' : 'osoitteen mukaan'}. Sisätiloja, syvyyttä tai yhteyksiä ei näytetä.`, lahteet: s.k === 'Helsinki' ? [PK] : [{ nimi: 'Suomi.fi', url: KAUNIAINEN[0] }, { nimi: 'Kauniaisten esite', url: 'https://www.kauniainen.fi/wp-content/uploads/2026/06/olevalmiina_esitea4_2026_suo3.pdf' }] })
  return ulos
}
