// Kohteiden tiedot. Jokaisella arvolla on lähde. Puuttuvaa tietoa ei arvata.
export const W = (nimi, polku) => ({ nimi: `Wikipedia: ${nimi}`, url: `https://en.wikipedia.org/wiki/${polku}` })
export const PK = { nimi: 'Palvelukartta', url: 'https://palvelukartta.hel.fi' }
const REK = { nimi: 'Helsingin rakennustiedot', url: 'https://kartta.hel.fi' }
export const OSM = { nimi: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' }
export const KARTTA = { nimi: 'Helsingin seutukartta', url: 'https://kartta.hel.fi' }
export const HSL = { nimi: 'HSL', url: 'https://www.hsl.fi/en/hsl/news/news/2026/08/central-railway-station-metro-station-refurbishment-planning-progresses--services-to-be-impacted-in-2027' }

export const kohteet = [
  {
    id: 'kampinmetro', ryhma: 'metro', nimi: 'Kampin metroasema', lyhyt: 'Kampin metro', vari: '#ff7a2f',
    kaytto: 'Metroasema', vuosi: '1983', piirto: 31,
    syvyys: '31 m maanpinnasta', syvyysTila: 'lahde',
    syvyysHuom: 'Wikipedian mukaan, lähteenä HKL.',
    paasy: 'Kyllä, metron aukioloaikoina.',
    muoto: 'Aseman paikka on kartta-aineistosta. Hallin muoto ja lippuhallin syvyys ovat suuntaa-antavia.',
    lahteet: [W('Kamppi metro station', 'Kamppi_metro_station'), KARTTA, PK, OSM],
  },
  {
    id: 'kamppi', ryhma: 'keskusta', nimi: 'Kampin keskus', lyhyt: 'Kamppi', vari: '#58d6c4',
    kaytto: 'Kauppakeskus ja linja-autoterminaali', vuosi: '2005–2006', piirto: 6,
    syvyys: 'Bussiterminaali noin 6 m', syvyysTila: 'epavarma',
    syvyysHuom: 'Wikipediassa ei ole tälle alkuperäislähdettä.',
    paasy: 'Kyllä, aukioloaikoina.',
    muoto: 'Rakennuksen pohja on kaupungin aineistosta. Maanalaisen osan rajat ovat suuntaa-antavia.',
    lahteet: [W('Kamppi Center', 'Kamppi_Center'), REK, PK, OSM],
  },
  {
    id: 'yhdyskaytava', ryhma: 'keskusta', nimi: 'Käytävä Kampin ja Forumin välillä', lyhyt: 'Käytävä', vari: '#b9c46a',
    kaytto: 'Maanalainen jalankulkukäytävä', vuosi: null, piirto: 5,
    syvyys: null, syvyysTila: 'puuttuu', syvyysHuom: '',
    paasy: 'Merkitty yleiseksi kulkureitiksi. Aukioloajoista ei ole tietoa.',
    muoto: 'Reitti on OpenStreetMapista. Leveys on suuntaa-antava.',
    lahteet: [OSM, W('Asematunneli', 'Asematunneli')],
  },
  {
    id: 'forum', ryhma: 'keskusta', nimi: 'Forum', lyhyt: 'Forum', vari: '#ef7fb2',
    kaytto: 'Kauppakeskus', vuosi: '1985', piirto: 5,
    syvyys: null, syvyysTila: 'puuttuu', syvyysHuom: '',
    paasy: 'Kyllä, aukioloaikoina.',
    muoto: 'Piirretty maanpäällisen rakennuksen pohjan mukaan. Maanalaisen osan rajat voivat poiketa siitä.',
    lahteet: [REK, W('Forum', 'Forum_(shopping_centre)'), PK],
  },
  {
    id: 'asematunneli', ryhma: 'keskusta', nimi: 'Asematunneli', lyhyt: 'Asematunneli', vari: '#ffd166', kavely: true,
    kaytto: 'Jalankulkutunneli ja liiketiloja', vuosi: '1966–1967', piirto: 5,
    syvyys: null, syvyysTila: 'puuttuu', syvyysHuom: '',
    paasy: 'Kyllä. Aukioloajoista ei ole tietoa.',
    muoto: 'Reitit ovat OpenStreetMapista. Leveys, korkeus ja ulkonäkö ovat suuntaa-antavia.',
    lahteet: [W('Asematunneli', 'Asematunneli'), OSM, PK],
  },
  {
    id: 'rautatientori', ryhma: 'metro', nimi: 'Rautatientorin metroasema', lyhyt: 'Rautatientori', vari: '#ff7a2f',
    kaytto: 'Metroasema', vuosi: '1982', piirto: 27,
    syvyys: '27 m maanpinnasta', syvyysTila: 'epavarma',
    syvyysHuom: 'Wikipediassa ei ole tälle alkuperäislähdettä.',
    paasy: 'Kyllä, metron aukioloaikoina. HSL:n mukaan junat ajavat aseman ohi noin puoli vuotta lokakuusta 2027 alkaen.',
    muoto: 'Aseman paikka on kartta-aineistosta. Hallin muoto ja välitasojen syvyydet ovat suuntaa-antavia.',
    lahteet: [W('Rautatientori metro station', 'Rautatientori_metro_station'), HSL, KARTTA, PK, OSM],
  },
  {
    id: 'yliopisto', ryhma: 'metro', nimi: 'Helsingin yliopiston metroasema', lyhyt: 'Yliopisto', vari: '#ff7a2f',
    kaytto: 'Metroasema, ennen Kaisaniemi', vuosi: '1995', piirto: 27,
    syvyys: '27 m maanpinnasta', syvyysTila: 'epavarma',
    syvyysHuom: 'Wikipediassa ei ole tälle alkuperäislähdettä.',
    paasy: 'Kyllä, metron aukioloaikoina.',
    muoto: 'Aseman paikka on kartta-aineistosta. Hallin muoto ja välitasojen syvyydet ovat suuntaa-antavia.',
    lahteet: [W('Kaisaniemi metro station', 'Kaisaniemi_metro_station'), KARTTA, PK, OSM],
  },
  {
    id: 'kluuvi', ryhma: 'keskusta', nimi: 'Kluuvi', lyhyt: 'Kluuvi', vari: '#9d8cff',
    kaytto: 'Kauppakeskus', vuosi: '1989', piirto: 5,
    syvyys: null, syvyysTila: 'puuttuu', syvyysHuom: '',
    paasy: 'Kyllä, aukioloaikoina.',
    muoto: 'Piirretty maanpäällisen rakennuksen pohjan mukaan. Maanalaisen osan rajat voivat poiketa siitä.',
    lahteet: [REK, W('Kluuvi shopping centre', 'Kluuvi_shopping_centre'), { nimi: 'kluuvi.fi', url: 'https://www.kluuvi.fi/en/info' }],
  },
]
