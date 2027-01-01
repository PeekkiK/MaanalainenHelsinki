"""Kokoaa keskustan yleisölle avoimien maanalaisten tilojen pohjat tiedostoon src/data/verkosto.json.
Pohjat ovat maanpäällisten rakennusten pohjia (Helsingin kaupunki, CC BY 4.0). Maanalaisen kerroksen todellisia rajoja ei ole avoimessa aineistossa.
Ei huoltopihoja, teknisiä tiloja, varastoja eikä suojia."""
import json, os, urllib.parse
from shapely.geometry import Polygon
tama = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(tama, "kokoa_kaupunki.py"), encoding="utf-8").read()
exec(src[:src.index("# --- metroasemat")])  # yhteiset hakufunktiot
OSOITTEET = {"stockmann": ["Mannerheimintie 1"], "kirjatalo": ["Pohjoisesplanadi 39"], "citycenter": ["Kaivokatu 6", "Kaivokatu 8", "Keskuskatu 6"],
             "sahkotalo": ["Kampinkuja 2"], "fennia": ["Mikonkatu 15", "Mikonkatu 17", "Mikonkatu 19", "Kaisaniemenkatu 2b", "Kaisaniemenkatu 4"]}
PISTEET = {"sokos": (-75, 75), "kaivotalo": (31, 17)}
T2 = Transformer.from_crs(3879, 4326, always_xy=True)
def talot(lo, la, r=.006):
    u = WFS + "Rakennukset_alue_rekisteritiedot" + f"&srsName=EPSG:4326&bbox={la-r/2},{lo-r},{la+r/2},{lo+r},urn:ogc:def:crs:EPSG::4326"
    return [(shapely.transform(shape(f["geometry"]), lambda x, y: loc(x, y), interleaved=False), f["properties"]) for f in json.loads(get(u))["features"] if f["geometry"]]
raw = talot(24.931, 60.1698) + talot(24.943, 60.1698)
ulos = {}
for k, a in OSOITTEET.items():
    g = unary_union([q.buffer(.4) for q, p in raw if f'{p["katunimi_suomi"]} {p["osoitenumero"]}' in a])
    ulos[k] = g
for k, c in PISTEET.items():
    ulos[k] = min((q for q, p in raw if q.area > 300), key=lambda q: (q.distance(Point(c)), -q.area)).buffer(.1)
for k, g in ulos.items():
    o = [p for p in polys(g) if p.area > 150]
    print(k, [(round(p.area), [round(v) for v in p.bounds]) for p in o])
    ulos[k] = [[[[round(x, 1), round(y, 1)] for x, y in p.simplify(.6).exterior.coords[:-1]]] for p in o]
json.dump(ulos, open(os.path.join(tama, "..", "src", "data", "verkosto.json"), "w"), separators=(",", ":"))
