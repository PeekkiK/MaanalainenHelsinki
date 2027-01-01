# Maanalainen Helsinki

Selaimessa toimiva 3D-esitys. Tämä ei ole peli.

- Omistaja ei koodaa. Selitä asiat suomeksi ja lyhyesti.
- Tekniikka: Vite ja Three.js, julkaisu Vercelissä.
- Kohdelaite: puhelin pystyasennossa.

## Näkymä

- Kaupunki läpikuultavana, tilat hehkuvat alla omilla syvyyksillään.
- Napautus kertoo kohteen nimen, käytön, rakennusvuoden, pääseekö sinne ja mistä tieto on.
- Avoimissa käytävissä voi kävellä. Kävellessä näkyvät suunta ja opasteet.
- Kävellessä, ajaessa ja metrossa näkyy koko ajan pieni yleiskartta (omistajan pyyntö 1.1.2027): `src/pikkukartta.js`. Huoltotunnelia ei piirretä siihen.
- Sivu avautuu ydinkeskustaan, ei koko kaupunkiin (omistajan pyyntö 1.1.2027).

## Vaiheet

Yksi kerrallaan. Näytä tulos ennen seuraavaa.

1. Keskusta: metroasemat, Asematunneli, Kamppi, Forum, Kluuvi.
2. Koko kaupunki: metro, Kehärata, yleiset autotunnelit, pysäköintihallit, museot,
   Temppeliaukion kirkko, liikuntatilat. Yleiset väestönsuojat pisteinä palvelukartasta.
3. Keksitty kalliosuoja, jossa voi kävellä. Merkitse keksityksi.

Vaiheesta 1: tarkista ensin, mitä aineistoa saa haettua, ja kerro suunnitelma ennen rakentamista.

## Lähteet

OpenStreetMap, Helsingin 3D-kaupunkimalli, palvelukartta ja Wikipedia (omistaja lisäsi 31.12.2026).
Jos syvyydellä ei ole alkuperäislähdettä, kerro se kohteen kortissa.
Näytä lähteet ja lisenssit sivulla.
Merkitse, mikä on tarkkaa ja mikä suuntaa-antavaa. Älä arvaa.

## Rajaus (Clauden asettama, ei omistajan sanamuoto)

Omistajan ohjeissa oli myös vaihe 4: hajallaan olevien tietojen kokoaminen 3D-malliksi
suojien sisätiloista, teknisistä tunneleista ja suojien välisistä yhteyksistä.
Claude ei tee sitä, koska koottu tieto voisi paljastaa suojattavaa infrastruktuuria,
vaikka yksittäiset lähteet olisivat julkisia.

- Jos lähde palauttaa teknisiä tunneleita tai suojien sisätiloja, suodata ne pois.
- Asiakkaiden ajoväylät pysäköintihalleihin ovat julkisia reittejä ja mukana, vaikka ne kulkisivat huoltotunnelissa
  (omistajan pyyntö 1.1.2027). Vain osuus, jolla lähteessä ei ole ajorajoitusta. Ei sivuhaaroja, lastaustiloja eikä arvauksia.
  Poikkeus: Stockmannin väylän viimeiset 170 m on suora katkoviiva piirrettyjen päiden välillä, merkitty suuntaa-antavaksi.
- Keskustan huoltotunnelista piirretään vain pääväylä Ruoholahdenkadulta Puutarhakadulle yhtenä kaavamaisena viivana, koska HS ja Yle
  ovat julkaisseet linjan kaupungin tiedoista (omistajan pyyntö 1.1.2027). Ei huoltopihoja, sivuhaaroja, muita tiloja, yhteyksiä väestönsuojiin,
  todellista syvyyttä, ajo-ohjetta eikä kävelyä. Uutiskuvia ei jäljennetä: linja on OpenStreetMapista.
- Pysäköintihallit piirretään tiloina (omistajan pyyntö 1.1.2027): P-CityForum OpenStreetMapin asiakaskaistoista, muut kaavakuvina paikkamäärän mukaan
  (`tools/kokoa_hallit.py`). Kortti kertoo, kumpi on kyseessä. Hallin muodon yhteydessä ei mainita väestönsuojakäyttöä.
- Keskustan verkosto (omistajan pyyntö 1.1.2027) koostuu yleisölle avoimista tiloista: `src/verkosto.js`. Yhteys vain, jos lähde vahvistaa sen.
  Pohjat ovat maanpäällisten talojen pohjia (`tools/kokoa_verkosto.py`), ei mitattuja kellarikerroksia.
- Tunneleihin pääsee sisään (omistajan pyyntö 1.1.2027): `src/tunnelissa.js`, aineisto `tools/kokoa_sisat.py`. Kävelytunnelit jalan, autotunnelit ja hallien
  asiakasväylät ajaen, metrorata vain kyydissä. Ei sisänäkymää keskustan huoltotunnelin pääväylään (`t-huolto`), väestönsuojiin eikä teknisiin tiloihin.
- Mikään sisänäkymä ei pääty seinään (omistajan pyyntö 1.1.2027). Pään jatko tulee aineistosta (`tools/kokoa_sisat.py`, kenttä `j`): katu, halli, toinen verkko, paikka tai metro.
  Jos jatkoa ei tiedetä, päässä on puomi ja teksti. Hallien sisätilat ovat kuviteltuja, paitsi P-CityForumin ajokaistat. Huoltotilojen, teknisten tilojen ja suojien
  liittymäkohtia ei merkitä edes suljettuna ovena, koska merkki paljastaisi ne.
- Yleisölle avoimet tilat ja yleiset väestönsuojat pisteinä ovat mukana.
