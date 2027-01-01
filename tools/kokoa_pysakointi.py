"""Kokoaa asiakkaiden reitit pysäköintihalleihin tiedostoon src/data/pysakointi.json.
Sisäänajot ja kävelyreitit: hallien ylläpitäjien omat sivut (osoitteet src/pysakointireitit.js).
Osoitteiden paikat: Helsingin osoiteluettelo (CC BY 4.0). Ajoluiskat: OpenStreetMap OpenFreeMapin kautta (ODbL).
Luiskat poimitaan vain alla luetelluista kohdista. Keskustan huoltotunnelista otetaan vain asiakkaiden ajoväylä sisäänajolta hallille
(VAYLAT): yksi reitti ilman sivuhaaroja, ja vain osuudet, joilla OpenStreetMapissa ei ole ajorajoitusta (access=no tai private).
Muuta huoltotunnelia, lastaustiloja, bussiterminaalin ajoyhteyksiä tai hallien sisäisiä väyliä ei oteta mukaan.
Tarvitsee samat paketit kuin kokoa_kaupunki.py."""
import json, os, re, urllib.parse
from shapely.geometry import Point, box
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "kokoa_kaupunki.py"), encoding="utf-8").read()
exec(src[:src.index("# --- metroasemat")])  # yhteiset hakufunktiot

SYVYYS = 8  # sama suuntaa-antava taso kuin hallin merkillä
# halli: (rajaus x0,y0,x1,y1, taso, luokka, kadun puoleiset päät)
LUISKAT = {
    "P-Eliel": [((-80, 246, -50, 372), -1, "service", [(-73, 368)])],
    "P-Kamppi": [((-370, 28, -323, 95), -1, "service", [(-367, 91)])],
    "P-Simonkenttä": [((-245, -67, -205, -40), -2, "service", [(-212, -46)])],
    "P-CityForum": [((-245, -110, -190, -45), -2, "service", [(-212, -46)]), ((-242, -254, -188, -108), -3, "service", [(-212, -46)]),
                    ((-512, -80, -443, 12), -2, "service", [(-509, 9)]), ((-456, -232, -361, -62), -2, "service", [(-509, 9)])],
    "P-WTC": [((158, -35, 174, 6), -1, "service", [(160, 4)])],
    "P-Kluuvi": [((380, 80, 560, 400), -3, "minor", [(465, 370), (501, 280)]), ],
    "Finlandia": [((-320, 540, -280, 572), -1, "service", [(-286, 546)])],
    "Iso-Erottaja": [((178, -575, 236, -420), -1, "service", [(197, -563)])],
    "Pikku-Erottaja": [((178, -575, 236, -468), -1, "service", [(197, -563)])],
    "Kasarmitori": [((510, -525, 532, -505), -1, "service", [(528, -507), (529, -521)])],
    "Stockmann Helsinki": [((-22, -214, 46, -166), -1, "service", [(44, -168)])],
    "Triplaparkki sisäänkäynti Tornikuja": [((-592, 3070, -525, 3120), -3, "service", [(-529, 3086)]), ((-645, 3235, -585, 3260), -2, "service", [(-589, 3253)])],
    "Rokkiparkki": [((-1340, -1310, -1210, -1200), -1, "service", [(-1320, -1209)])],
}
# Asiakkaiden ajoväylät: halli -> (alku kadulla, loppu). Stockmannin väylä päättyy kohtaan, josta OSM merkitsee ajon kielletyksi.
VAYLAT = {"P-CityForum": ((-714, -442), (-420, -268)), "Stockmann Helsinki": ((-714, -442), (-163, -312)), "P-Kluuvi": ((526, -156), (408, 142))}
OSOITTEET = ["Eerikinkatu 8", "Fredrikinkatu 42", "Kalevankatu 3", "Yrjönkatu 23", "Salomonkatu 4", "Aleksanterinkatu 36", "Keskuskatu 7",
             "Firdonkatu 2", "Välimerenkatu 15", "Malagankatu 3", "Malagankatu 7", "Hyväntoivonkatu 7", "Livornonkatu 7",
             "Jätkäsaarenkuja 10", "Ratavartijankatu 3", "Karamzininranta 2", "Yrjönkatu 8", "Fabianinkatu 4", "Elimäenkatu 15", "Ajomiehentie 1", "Hermannin rantatie 5", "Ratapihantie 6"]
# Ylläpitäjän sivun karttalinkeissä annetut sisäänajojen paikat
LINKIT = {"Asema-aukio 1": (24.939656, 60.170759), "Töölönlahdenkatu 1": (24.938686, 60.173124), "Simonkatu 7": (24.936849, 60.169582),
          "Jaakonkatu": (24.930414, 60.170282), "Ruoholahdenkatu 3": (24.927220, 60.165680), "Olavinkatu 1": (24.933465, 60.170739),
          "Fabianinkatu 27": (24.949533, 60.168129), "Puutarhakatu 1": (24.948521, 60.173116), "Kaisaniemenkatu 10": (24.948667, 60.172663)}

halli = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "data", "kaupunki.json")))["pysakointi"]
inv = Transformer.from_crs(3879, 4326, always_xy=True)
tiet = {}
for n in LUISKAT:
    lo, la = inv.transform(halli[n][0] + OX, halli[n][1] + OY)
    for _, g, p in osm(14, lo - .004, la - .002, lo + .004, la + .002, ("transportation",)):
        if p.get("brunnel") == "tunnel" and p.get("access") not in ("no", "private") and p.get("service") != "parking_aisle":
            for q in lines(g): tiet[q.wkb] = (q, p)
# Verkko, josta asiakkaan väylä haetaan. Solmut ovat viivojen pisteitä metrin tarkkuudella.
verkko = {}
for _, g, p in osm(14, 24.925, 60.163, 24.955, 60.176, ("transportation",)):
    if p.get("brunnel") != "tunnel" or p.get("access") in ("no", "private") or p.get("service") or p.get("class") not in ("service", "minor"): continue
    for q in lines(g):
        c = [tuple(round(v) for v in k) for k in q.coords]
        for a, b in zip(c, c[1:]): verkko.setdefault(a, set()).add(b); verkko.setdefault(b, set()).add(a)
def vayla(alku, loppu):
    jono, tehty = [(0, alku, [alku])], set()
    while jono:
        jono.sort(key=lambda a: a[0]); m, s, c = jono.pop(0)
        if s == loppu:
            print("  väylä", alku, loppu, round(m), "m")
            r, u = LineString(c).simplify(.5).segmentize(12), []
            for x, y in r.coords: u += [round(x), round(y), round(SYVYYS * min(1, math.dist((x, y), alku) / 70), 1)]
            return u
        if s in tehty: continue
        tehty.add(s)
        for e in verkko.get(s, ()): jono.append((m + math.dist(s, e), e, c + [e]))
    sys.exit(f"Väylää ei löydy: {alku} {loppu}")
# Redin luiskat: vain ne huoltotieksi luokitellut tunnelit, jotka OpenStreetMap nimeää parkkihallin väyliksi.
redi = {t: [] for t in ("transportation", "transportation_name")}
for t, g, p in osm(14, 24.970, 60.183, 24.985, 60.192, tuple(redi)):
    if t == "transportation_name" and re.search("redi.?parkki", p.get("name") or "", re.I) or t == "transportation" and p.get("class") == "service" and p.get("brunnel") == "tunnel" and p.get("access") not in ("no", "private") and not p.get("service"): redi[t] += lines(g)
nimetty = unary_union(redi["transportation_name"]).buffer(1)
LUISKAT["REDI-Parkki"] = []; REDI = [(q, [(1895, 1984), (2100, 2067), (2294, 1982)]) for q in redi["transportation"] if q.intersection(nimetty).length > q.length * .9]
luiskat = {}
for n, alueet in LUISKAT.items():
    osia = REDI if n == "REDI-Parkki" else []
    for b, taso, luokka, ulko in alueet:
        for q, p in tiet.values():
            if p.get("layer") != taso or p.get("class") != luokka: continue
            for o in lines(q.intersection(box(*b))): osia.append((o, ulko))
    ulos, nahty = [], unary_union([])
    for o, ulko in sorted(osia, key=lambda a: -a[0].length):
        for u in lines(o.difference(nahty.buffer(.6))):  # karttaruudut toistavat samoja viivoja
            if u.length < 4: continue
            ulos.append([v for x, y in u.segmentize(12).coords for v in (round(x), round(y), round(SYVYYS * min(1, min(math.dist((x, y), k) for k in ulko) / 70), 1))])
        nahty = nahty.union(o)
    if n in VAYLAT: ulos.append(vayla(*VAYLAT[n]))
    luiskat[n] = ulos; print(n, len(ulos), round(sum(math.dist(l[j:j+2], l[j+3:j+5]) for l in ulos for j in range(0, len(l) - 3, 3))), "m")

paikat = {k: [round(float(v)) for v in loc(*c)] for k, c in LINKIT.items()}
for o in OSOITTEET:
    katu, nro = o.rsplit(" ", 1)
    f = json.loads(get(WFS + "Helsinki_osoiteluettelo&cql_filter=" + urllib.parse.quote(f"katunimi ILIKE '{katu}' AND osoitenumero={nro}")))["features"]
    if not f: print("EI OSOITETTA", o); continue
    paikat[o] = [round(float(v)) for v in loc(*f[0]["geometry"]["coordinates"])]
json.dump({"luiskat": luiskat, "paikat": paikat}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "pysakointi.json"), "w"), separators=(",", ":"), ensure_ascii=False)
for k, v in paikat.items(): print(k, v)
