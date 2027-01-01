"""Kokoaa yleiset väestönsuojat tiedostoon src/data/suojat.json. Lähde: Helsingin palvelukartan toimipisterekisteri (CC BY 4.0).
Kauniaisten ainoa yleinen suoja on Suomi.fi-palvelusta ja sen paikka pääkaupunkiseudun osoiteluettelosta. Espoossa ja Vantaalla ei ole yleisiä väestönsuojia.
Mukana ovat vain yleiset väestönsuojat: nimi, julkaistu osoite ja sijaintipiste. Ei yhteissuojia, sisätiloja, paikkamääriä eikä yhteyksiä."""
import json, os, urllib.parse
tama = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(tama, "kokoa_kaupunki.py"), encoding="utf-8").read()
exec(src[:src.index("TILE = ")])
r = json.loads(get(WFS + "Toimipisterekisteri_yksikot&propertyName=id,name_fi,service_fi,street_address_fi,address_zip,address_city_fi,modified_time,paivitetty_tietopalveluun,geom"))["features"]
s = []
for f in r:
    p = f["properties"]
    if p["address_city_fi"] != "Helsinki" or "yleiset väestönsuojat" not in (p["service_fi"] or "").split(","): continue
    lon, lat = f["geometry"]["coordinates"][:2]; x, y = loc(lon, lat)
    s.append({"id": p["id"], "n": p["name_fi"], "o": p["street_address_fi"], "z": p["address_zip"], "k": "Helsinki", "lat": round(lat, 6), "lon": round(lon, 6), "p": [round(float(x)), round(float(y))]})
g = json.loads(get(WFS + "PKS_osoiteluettelo&CQL_FILTER=" + urllib.parse.quote("katunimi='Oppilaskodintie' AND osoitenumero=11 AND kaupunki='Kauniainen'")))["features"]
assert len(g) == 1, "Kauniaisten osoite ei ole yksiselitteinen"
lon, lat = g[0]["geometry"]["coordinates"][:2]; x, y = loc(lon, lat)
s.append({"id": "kauniainen", "n": "Kauniaisten väestönsuoja", "o": "Oppilaskodintie 11", "z": "02700", "k": "Kauniainen", "lat": round(lat, 6), "lon": round(lon, 6), "p": [round(float(x)), round(float(y))]})
# Kuntarajat kertovat, missä kaupungissa käyttäjä on. Tarkkuus noin 30 metriä.
from shapely.geometry import shape
kunnat = {}
for f in json.loads(get(WFS + "Seutukartta_aluejako_kuntarajat"))["features"]:
    nimi = next((v for v in f["properties"].values() if v in ("Espoo", "Vantaa", "Kauniainen")), None)
    if not nimi: continue
    q = shape(f["geometry"]); q = max(q.geoms, key=lambda a: a.area) if q.geom_type == "MultiPolygon" else q
    kunnat[nimi] = [[round(float(c)) for c in loc(*a[:2])] for a in q.simplify(.0004).exterior.coords]
assert len(kunnat) == 3, kunnat.keys()
s.sort(key=lambda a: a["n"])
pvm = max(f["properties"]["paivitetty_tietopalveluun"] for f in r)
json.dump({"pvm": pvm, "suojat": s, "kunnat": kunnat}, open(os.path.join(tama, "..", "src", "data", "suojat.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print(len(s), pvm)
