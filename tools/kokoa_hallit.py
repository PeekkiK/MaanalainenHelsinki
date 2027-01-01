"""Kokoaa pysäköintihallien tilat tiedostoon src/data/hallit.json.
P-CityForum: muoto OpenStreetMapin asiakkaiden ajokaistoista hallin sisällä (parking_aisle, ODbL OpenFreeMapin kautta).
Muut: suuntaa-antava suorakaide. Pinta-ala = paikkamäärä x 25 m2 / kerrokset, suunta lähimmän kadun mukaan, keskipiste hallin paikka.
Paikkamäärät ovat ylläpitäjien sivuilta (luettu 1.1.2027). Ei huoltopihoja, teknisiä tiloja, sivuhaaroja eikä muuta käyttöä."""
import json, os
import shapely.affinity
tama = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(tama, "kokoa_kaupunki.py"), encoding="utf-8").read()
exec(src[:src.index("# --- metroasemat")])  # yhteiset hakufunktiot
# halli: (paikkoja, kerroksia). Kerrosluku on lähteestä vain, kun se on listassa TIEDOSSA. Muuten oletus on kaksi.
HALLIT = {"P-Eliel": (600, 2), "P-Kamppi": (250, 2), "P-CityForum": (1300, 2), "P-Simonkenttä": (200, 2), "P-WTC": (190, 2), "P-Kluuvi": (600, 2), "Finlandia": (650, 2),
          "Iso-Erottaja": (450, 2), "Pikku-Erottaja": (170, 2), "Kasarmitori": (400, 2), "Stockmann Helsinki": (600, 2), "Triplaparkki sisäänkäynti Tornikuja": (2300, 3),
          "Veturiparkki": (500, 2), "P-Resiina": (432, 2), "Aimo Park Vallila": (700, 2), "REDI-Parkki": (1950, 4), "Kauppakeskus Ristikko parkkihalli": (340, 2)}
TIEDOSSA = ["REDI-Parkki"]
paikat = json.load(open(os.path.join(tama, "..", "public", "data", "kaupunki.json")))["pysakointi"]
inv = Transformer.from_crs(3879, 4326, always_xy=True)
def lahella(p, r):
    lo, la = inv.transform(p[0] + OX, p[1] + OY)
    return [(g, q) for _, g, q in osm(14, lo - r / 55000, la - r / 111000, lo + r / 55000, la + r / 111000, ("transportation",))]
def suorakaide(p, ala, kulma):
    a = math.sqrt(ala * 2.2); b = ala / a
    return shapely.affinity.rotate(box(p[0] - a / 2, p[1] - b / 2, p[0] + a / 2, p[1] + b / 2), kulma, origin=tuple(p))
ulos, kulmat = {}, {}
for n, (kpl, krs) in HALLIT.items():
    p = paikat[n]; t = lahella(p, 260)
    ulos[n] = {"kpl": kpl, "krs": krs if n in TIEDOSSA else None}
    if n == "P-CityForum":
        ulos[n]["osat"] = []
        for taso, d in ((-2, 8), (-3, 12)):
            k = [g for g, q in t if q.get("service") == "parking_aisle" and q.get("brunnel") == "tunnel" and q.get("layer") == taso and g.distance(Point(p)) < 250]
            for a in polys(unary_union(k).buffer(9).buffer(-1).simplify(1)):
                ulos[n]["osat"].append({"d": d, "h": 3, "r": [i(a.exterior.coords[:-1])] + [i(r.coords[:-1]) for r in a.interiors if shapely.Polygon(r).area > 60]})
            print(n, taso, round(unary_union(k).buffer(9).buffer(-1).area), "m2")
        continue
    kadut = [l for g, q in t if q.get("brunnel") != "tunnel" and q.get("class") in ("primary", "secondary", "tertiary", "minor", "trunk") for l in lines(g) if l.length > 15]
    k = min(kadut, key=lambda l: l.distance(Point(p))); s = k.project(Point(p))
    a, b = k.interpolate(max(0, s - 30)), k.interpolate(min(k.length, s + 30))
    kulmat[n] = math.degrees(math.atan2(b.y - a.y, b.x - a.x))
# Jokainen halli on kadun suuntainen tai poikittainen. Valitaan yhdistelmä, jossa naapurit menevät vähiten päällekkäin.
n_ = list(kulmat); S = {(n, k): suorakaide(paikat[n], HALLIT[n][0] * 25 / HALLIT[n][1], kulmat[n] + k) for n in n_ for k in (0, 90)}
valinta = {n: 0 for n in n_}
paalla = lambda n, k: sum(S[n, k].intersection(S[m, valinta[m]]).area for m in n_ if m != n) + sum(S[n, k].intersection(shapely.Polygon(list(zip(o["r"][0][::2], o["r"][0][1::2])))).area for o in ulos["P-CityForum"]["osat"] if o["d"] == 8)
for _ in range(3):
    for n in n_: valinta[n] = min((0, 90), key=lambda k: (paalla(n, k) > 50 and paalla(n, k), k))
for n in n_:
    krs = HALLIT[n][1]
    ulos[n]["osat"] = [{"d": 4 + 3 * krs - 2, "h": 3 * krs, "r": [i(S[n, valinta[n]].exterior.coords[:-1])]}]
    print(n, round(S[n, 0].area), "m2/krs, päällekkäin", round(paalla(n, valinta[n])))
json.dump(ulos, open(os.path.join(tama, "..", "src", "data", "hallit.json"), "w"), separators=(",", ":"), ensure_ascii=False)
