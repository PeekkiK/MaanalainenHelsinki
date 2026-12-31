"""Kokoaa yleiset väestönsuojat tiedostoon src/data/suojat.json. Lähde: Helsingin palvelukartan toimipisterekisteri (CC BY 4.0).
Mukana ovat vain yleiset väestönsuojat: nimi, julkaistu osoite ja sijaintipiste. Ei yhteissuojia, sisätiloja, paikkamääriä eikä yhteyksiä."""
import json, os
tama = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(tama, "kokoa_kaupunki.py"), encoding="utf-8").read()
exec(src[:src.index("TILE = ")])
r = json.loads(get(WFS + "Toimipisterekisteri_yksikot&propertyName=id,name_fi,service_fi,street_address_fi,address_zip,address_city_fi,modified_time,paivitetty_tietopalveluun,geom"))["features"]
s = []
for f in r:
    p = f["properties"]
    if p["address_city_fi"] != "Helsinki" or "yleiset väestönsuojat" not in (p["service_fi"] or "").split(","): continue
    lon, lat = f["geometry"]["coordinates"][:2]; x, y = loc(lon, lat)
    s.append({"id": p["id"], "n": p["name_fi"], "o": p["street_address_fi"], "z": p["address_zip"], "lat": round(lat, 6), "lon": round(lon, 6), "p": [round(float(x)), round(float(y))]})
s.sort(key=lambda a: a["n"])
pvm = max(f["properties"]["paivitetty_tietopalveluun"] for f in r)
json.dump({"pvm": pvm, "suojat": s}, open(os.path.join(tama, "..", "src", "data", "suojat.json"), "w"), ensure_ascii=False, indent=0)
print(len(s), pvm)
