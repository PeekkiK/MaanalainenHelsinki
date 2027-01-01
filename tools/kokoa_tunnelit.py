"""Kokoaa julkiset kävelytunnelit ja puuttuvat autotunnelit tiedostoon src/data/tunnelit.json.
Lähde: OpenStreetMap OpenFreeMapin kautta (ODbL). Lähin osoite: Helsingin osoiteluettelo (CC BY 4.0).
Mukana ovat vain yleiset kadut ja kävelyväylät Helsingissä. Huoltotiet (service), kielletyt väylät (access=no tai private),
rakenteilla olevat väylät ja lyhyet alikulut jätetään pois. Syvyys on arvio kartan tasonumerosta."""
import json, os
tama = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(tama, "kokoa_kaupunki.py"), encoding="utf-8").read()
exec(src[:src.index("# --- metroasemat")])  # yhteiset hakufunktiot
AUTOTIET = ["Mallaskatu", "Haapaniemenkatu", "Eliel Saarisen tie"]
VAHINTAAN = 90  # metriä päästä päähän
WG = WFS.replace("srsName=EPSG:4326", "srsName=EPSG:3879")
def lahin(p, r=150):
    x, y = p.x + OX, p.y + OY
    f = json.loads(get(WG + f"Helsinki_osoiteluettelo&count=500&bbox={x-r},{y-r},{x+r},{y+r},EPSG:3879"))["features"]
    l = sorted((math.dist(a["geometry"]["coordinates"][:2], (x, y)), a["properties"]["katunimi"]) for a in f if a["properties"]["osoitenumero"])
    return l[0][1] if l else None
kesk = json.load(open(os.path.join(tama, "..", "src", "data", "keskusta.json")))
valmiit = unary_union([LineString([c[:2] for c in p["c"]]) for p in kesk["polut"]]).buffer(4)
r = json.load(open(os.path.join(tama, "..", "public", "data", "kaupunki.json")))["asemat"]
asemat = [(n, shapely.Polygon(list(zip(a["r"][::2], a["r"][1::2])))) for n, a in r.items()]
asemat += [(n, unary_union([shapely.Polygon(k) for k in a])) for n, a in kesk["asemat"].items()]
jalan, nimet, autot, tienimet = [], [], [], {}
for t, g, p in osm(14, 24.82, 60.13, 25.26, 60.30, ("transportation", "transportation_name")):
    if p.get("access") in ("no", "private") or p.get("service"): continue
    c, n = p.get("class"), p.get("name:fi") or p.get("name")
    if t == "transportation_name":
        if n and c == "path": nimet += [(n, q) for q in lines(g)]
        if n in AUTOTIET: tienimet.setdefault(n, []).extend(lines(g))
    elif p.get("brunnel") == "tunnel":
        taso = min(-1, p.get("layer") or 0)
        if c == "path": jalan += [(q, taso) for q in lines(g)]
        elif c in ("primary", "secondary", "tertiary", "minor"): autot += [(q, taso) for q in lines(g)]
def viivat(l, syv):
    ulos, nahty = [], unary_union([])
    for q, taso in sorted(l, key=lambda a: -a[0].length):
        for u in lines(q.difference(nahty.buffer(.6))):  # karttaruudut toistavat samoja viivoja
            if u.length >= 3: ulos.append([v for x, y in u.simplify(.5).coords for v in (round(x), round(y), syv(taso))])
        nahty = nahty.union(q)
    return ulos
koko = lambda g: math.dist(g.bounds[:2], g.bounds[2:])
ulos = {"auto": [], "jalka": []}
for n in AUTOTIET:
    v = unary_union(tienimet[n]).buffer(1)
    l = [(q, t) for q, t in autot if q.intersection(v).length > q.length * .8]
    ulos["auto"].append({"n": n, "v": viivat(l, lambda t: 6)}); print("AUTO", n, round(koko(unary_union([q for q, _ in l]))), "m")
for k in polys(unary_union([q.buffer(7) for q, _ in jalan])):
    l = [(q, t) for q, t in jalan if q.intersects(k)]; u = unary_union([q for q, _ in l])
    if koko(u) < VAHINTAAN or u.difference(valmiit).length < 60: continue
    l = [(o, t) for q, t in l for o in lines(q.difference(valmiit))]
    kadun = lahin(k.centroid)
    if not kadun: continue  # Helsingin ulkopuolella
    oma = {}
    for n, q in nimet:
        s = q.intersection(k).length
        if s > 15 and u.distance(q) < 1: oma[n] = oma.get(n, 0) + s
    a = [n for n, g in asemat if n and g.distance(u) < 25]
    o = {"n": sorted(oma, key=oma.get)[::-1], "a": sorted(set(a)), "k": kadun, "p": i([k.representative_point().coords[0]]), "v": viivat(l, lambda t: 5 * -t)}
    ulos["jalka"].append(o); print("JALKA", round(koko(u)), round(sum(q.length for q, _ in l)), o["n"], o["a"], kadun, o["p"], sorted({t for _, t in l}))
json.dump(ulos, open(os.path.join(tama, "..", "src", "data", "tunnelit.json"), "w"), separators=(",", ":"), ensure_ascii=False)
print(os.path.getsize(os.path.join(tama, "..", "src", "data", "tunnelit.json")))
