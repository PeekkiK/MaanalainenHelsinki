// Oma sijainti ja lähimmät yleiset väestönsuojat. Sijainti käsitellään vain tässä laitteessa.
import tiedot from './data/suojat.json'

export const suojat = tiedot.suojat
// Lyhyt nimi karttaan. Rekisterin nimet ovat eri muodoissa, joten osa taivutetaan käsin.
const TAIVUTUS = { 'Johanneksen puisto': 'Johanneksen puiston', Nervanderinkatu: 'Nervanderinkadun', Siltavuori: 'Siltavuoren', 'Tiilimäki': 'Tiilimäen', 'Torkkelinmäki': 'Torkkelinmäen', Valpurinpuisto: 'Valpurinpuiston', Merihaka: 'Merihaan', Toukola: 'Toukolan', 'Jätkäsaaren yhteisväestönsuoja Rokkiparkki': 'Rokkiparkin' }
export function suojanNimi(n) {
  const a = n.replace(/ (yleinen )?(kallio)?(väestön)?suoja$/, ''), t = a.match(/^Tähtitorni (\d)$/)
  return t ? `Tähtitornin suoja ${t[1]}` : `${TAIVUTUS[a] ?? a} suoja`
}
const pv = (s) => s.split('-').reverse().map(Number).join('.')
export const suojatPvm = pv(tiedot.pvm)

// GPS-koordinaatit kartan metreiksi (ETRS-GK25, EPSG:3879)
const F = 1 / 298.257222101, N = F / (2 - F), A1 = (6378137 / (1 + N)) * (1 + N ** 2 / 4 + N ** 4 / 64)
const H = [N / 2 - (2 / 3) * N ** 2 + (5 / 16) * N ** 3, (13 / 48) * N ** 2 - (3 / 5) * N ** 3, (61 / 240) * N ** 3]
const E = Math.sqrt(F * (2 - F)), RAD = Math.PI / 180
export function kartalle(lat, lon) {
  const s = Math.sin(lat * RAD), l = (lon - 25) * RAD
  const t = Math.sinh(Math.atanh(s) - E * Math.atanh(E * s)), x = Math.atan2(t, Math.cos(l)), y = Math.asinh(Math.sin(l) / Math.hypot(t, Math.cos(l)))
  let n = x, e = y
  H.forEach((h, i) => { const k = 2 * (i + 1); n += h * Math.sin(k * x) * Math.cosh(k * y); e += h * Math.cos(k * x) * Math.sinh(k * y) })
  return [500000 + 25000000 + A1 * e - 25496669.17164, A1 * n - 6672992.38345]
}
export const alueella = ([x, y]) => x > -17500 && x < 14500 && y > -7500 && y < 18800

const SUOMENLINNA = 9195
export function lahimmat(p, maara = 3) {
  const l = suojat.map((s) => ({ ...s, m: Math.hypot(s.p[0] - p[0], s.p[1] - p[1]) })).sort((a, b) => a.m - b.m)
  // Suomenlinnaan pääsee mantereelta vain meren yli, joten se tarjotaan vain saarella oleville.
  const saari = l.find((s) => s.id === SUOMENLINNA)
  return saari.m < 1200 ? [saari] : l.filter((s) => s !== saari).slice(0, maara)
}
export const matka = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`)
// Kunta, jossa piste on. Helsinki ja muut alueet palauttavat tyhjän.
const kunnassa = ([x, y]) => Object.keys(tiedot.kunnat).filter((k) => {
  const r = tiedot.kunnat[k]; let s = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) s = !s
  return s
}).sort((a) => (a === 'Kauniainen' ? -1 : 1))[0]
const ILMANSUUNNAT = ['pohjoiseen', 'koilliseen', 'itään', 'kaakkoon', 'etelään', 'lounaaseen', 'länteen', 'luoteeseen']
const suunta = (a, b) => ILMANSUUNNAT[Math.round(((Math.atan2(b[0] - a[0], b[1] - a[1]) / RAD + 360) % 360) / 45) % 8]

// Reittilinkki sisältää vain suojan paikan. Karttasovellus kysyy oman sijainnin itse.
const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent)
export const reittilinkki = (s) => (apple ? `https://maps.apple.com/?daddr=${s.lat},${s.lon}&dirflg=w` : `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}&travelmode=walking`)

export const ajolinkki = (lat, lon, t) => `<a href="${apple ? `https://maps.apple.com/?daddr=${lat},${lon}&dirflg=d` : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=driving`}" target="_blank" rel="noopener">${t}</a>`

const PELA = 'https://pelastustoimi.fi/helsinki/palvelut/vaestonsuojelu-helsingissa/'
const a = (url, t) => `<a href="${url}" target="_blank" rel="noopener">${t}</a>`
const ESPOO = ['https://www.espoo.fi/fi/vaestonsuojat-ja-suojautuminen', 'Väestönsuojat Espoossa'], VANTAA = ['https://pelastustoimi.fi/keski-uusimaa/palvelut/varautuminen', 'Väestönsuojat Vantaalla']
export const KAUNIAINEN = ['https://www.suomi.fi/palvelut/palvelupiste/kauniaisten-vaestonsuoja-kauniaisten-kaupunki/bd54b564-6828-4ff9-a09d-f43eec73b851', 'Kauniaisten väestönsuoja']
const eiSuojia = (missa, l) => `${missa} ei ole yleisiä väestönsuojia. Suojat ovat asuintaloissa, kouluissa ja työpaikoilla. Jos sinulla ei ole omaa suojaa, suojaudu sisälle ja seuraa viranomaisten ohjeita. ${a(...l)}`
export const suojaohje = `<div class="ohje">
    <h3>Viranomaisten ohjeet</h3>
    <ul>
      <li>Kun kuulet yleisen vaaramerkin, siirry heti sisälle. Sulje ovet, ikkunat ja ilmanvaihto. Kuuntele radiota. Tämä on yleensä riittävä suoja.</li>
      <li>Väestönsuojaan mennään, kun viranomaiset kehottavat. Kehotus tulee vaaramerkillä ja vaaratiedotteella: radio, televisio ja 112 Suomi -sovellus.</li>
      <li>Oman talon väestönsuoja on ensisijainen. Kysy sen paikka taloyhtiöltä tai isännöitsijältä.</li>
      <li>Yleiset väestönsuojat on tarkoitettu kaupungissa asuville, työskenteleville ja ulkona liikkuville. Hätätilanteessa voi mennä lähimpään väestönsuojaan.</li>
      <li>Suojat eivät ole aina käyttövalmiina. Normaalisti ne ovat muussa käytössä, ja ne laitetaan kuntoon viranomaisen määräyksestä viimeistään 72 tunnissa.</li>
      <li>Espoossa ja Vantaalla ei ole yleisiä väestönsuojia. Siellä suojaudutaan oman talon, koulun tai työpaikan suojaan tai sisätiloihin. Kauniaisissa yleisiä suojia on yksi.</li>
    </ul>
    <p class="lahteet">${a('https://pelastustoimi.fi/koti-ja-arki/hatatilanne/vaaramerkki', 'Vaaramerkki')}${a(PELA + 'kysymykset-ja-vastaukset-vaestonsuojelusta', 'Kysymyksiä ja vastauksia')}${a(PELA + 'vaestonsuojat-helsingissa', 'Väestönsuojat Helsingissä')}${a(...ESPOO)}${a(...VANTAA)}${a(...KAUNIAINEN)}</p>
    <p class="pieni">Ohjeet luettu pelastuslaitoksen sivuilta 31.12.2026 ja 1.1.2027. Helsingin suojien tiedot ovat palvelukartasta ${suojatPvm}, Kauniaisten suojan tiedot Suomi.fi-palvelusta 1.1.2027.</p>
  </div>`

export function suojakortti(p, l, { tarkkuus, keskelta }) {
  const huom = []
  if (keskelta) huom.push('Matkat on laskettu kartan keskeltä, ei omasta sijainnistasi.')
  else if (tarkkuus > 150) huom.push(`Sijaintisi on epätarkka, noin ${matka(tarkkuus)}. Järjestys voi olla väärä.`)
  const kunta = kunnassa(p)
  if (kunta === 'Espoo') huom.push(eiSuojia('Espoossa', ESPOO))
  else if (kunta === 'Vantaa') huom.push(eiSuojia('Vantaalla', VANTAA))
  else if (l[0].m > 2000) huom.push('Lähin yleinen väestönsuoja on kaukana. Lähempänä voi olla yhteissuojia, jotka on tarkoitettu tiettyjen talojen asukkaille ja työntekijöille. Ne löytyvät palvelukartasta.')
  return `<header><div><h2>Lähin yleinen väestönsuoja</h2><p class="kaytto">Etäisyys linnuntietä</p></div><button data-sulje>Sulje</button></header>
    <p class="varoitus"><strong>Tämä ei ole virallinen hätäpalvelu.</strong> Viranomaisten ohjeet tulevat aina ensin. Jos vaaramerkki soi, siirry heti sisälle. Väestönsuojaan mennään, kun viranomaiset kehottavat. Hätätilanteessa soita <a href="tel:112">112</a>.</p>
    ${huom.map((h) => `<p class="huom">${h}</p>`).join('')}
    <ol class="suojat">${l.map((s) => `<li><div><strong>${s.n}</strong><span>${s.o}, ${s.z} ${s.k}</span><span>${matka(s.m)} ${suunta(p, s.p)}</span></div><a class="nappi" href="${reittilinkki(s)}" target="_blank" rel="noopener">Reitti</a></li>`).join('')}</ol>
    ${suojaohje}
    <p class="pieni">Osoite on se, jonka kaupunki on julkaissut. Suojien sisätiloja tai yhteyksiä ei näytetä. Yhteissuojat puuttuvat, koska ne on tarkoitettu tiettyjen talojen asukkaille ja työntekijöille. ${a('https://palvelukartta.hel.fi/fi/search?q=v%C3%A4est%C3%B6nsuoja', 'Kaikki suojat palvelukartassa')}</p>`
}

// Sijainnin seuranta. Selain kysyy luvan, ja tieto jää sivun muistiin.
export function seuraa(uusi, virhe) {
  if (!navigator.geolocation) { virhe({ code: 2 }); return () => {} }
  const id = navigator.geolocation.watchPosition((s) => uusi({ p: kartalle(s.coords.latitude, s.coords.longitude), tarkkuus: s.coords.accuracy }), virhe, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 })
  return () => navigator.geolocation.clearWatch(id)
}

// Kompassi: palauttaa lopetusfunktion tai heittää virheen, jos lupaa ei saa.
export async function kompassi(uusi) {
  const D = window.DeviceOrientationEvent
  if (!D) throw new Error('ei kompassia')
  if (D.requestPermission && (await D.requestPermission()) !== 'granted') throw new Error('ei lupaa')
  const tapa = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'
  const kuuntele = (e) => {
    const h = e.webkitCompassHeading ?? (e.absolute && e.alpha !== null ? 360 - e.alpha : null)
    if (h !== null && h >= 0) uusi(((h + (screen.orientation?.angle ?? 0)) % 360) * RAD)
  }
  addEventListener(tapa, kuuntele)
  return () => removeEventListener(tapa, kuuntele)
}
