"""Vaihe 2: kokoaa koko kaupungin aineiston tiedostoon public/data/kaupunki.json.
Lähteet: Helsingin kaupunki (CC BY 4.0) ja OpenStreetMap OpenFreeMapin kautta (ODbL).
Tarvitsee: pip install mapbox-vector-tile shapely pyproj numpy
Pois jätetään: huoltotunnelit (service), kielletyt väylät (access=no), sivuraiteet, varikot ja satamarata.
Väestönsuojat ovat vain pisteitä. Yhteisväestönsuojia, sisätiloja tai yhteyksiä ei haeta."""
import concurrent.futures as cf, gzip, json, math, os, sys, urllib.request
import mapbox_vector_tile as mvt
import numpy as np
import shapely
from pyproj import Transformer
from shapely.geometry import LineString, Point, box, shape
from shapely.ops import linemerge, unary_union

T = Transformer.from_crs(4326, 3879, always_xy=True)
OX, OY = T.transform(24.940, 60.1698)
KESKUSTA = box(-660, -330, 640, 370)
WFS = ("https://kartta.hel.fi/ws/geoserver/avoindata/wfs?service=WFS&version=2.0.0&request=GetFeature"
       "&outputFormat=application/json&srsName=EPSG:4326&typeNames=avoindata:")

def get(url):
    for k in range(3):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "generic-client"}), timeout=50).read()
            return gzip.decompress(b) if b[:2] == b"\x1f\x8b" else b
        except OSError:
            if k == 2: raise

def loc(lon, lat):
    x, y = T.transform(lon, lat)
    return np.asarray(x) - OX, np.asarray(y) - OY
muunna = lambda g, f=loc: shapely.transform(g, f, interleaved=False)
def wfs(layer, extra=""):
    return [(muunna(shape(f["geometry"])), f["properties"]) for f in json.loads(get(WFS + layer + extra))["features"] if f["geometry"]]

TILE = json.loads(get("https://tiles.openfreemap.org/planet"))["tiles"][0]
def osm(z, w, s, e, n_, layers):
    n = 2 ** z
    tx = lambda lon: int((lon + 180) / 360 * n)
    ty = lambda lat: int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    ruudut = [(x, y) for x in range(tx(w), tx(e) + 1) for y in range(ty(n_), ty(s) + 1)]
    with cf.ThreadPoolExecutor(6) as p:
        kaikki = list(p.map(lambda a: get(TILE.replace("{z}", str(z)).replace("{x}", str(a[0])).replace("{y}", str(a[1]))), ruudut))
    for (x, y), b in zip(ruudut, kaikki):
        t = mvt.decode(b, default_options={"y_coord_down": True})
        for name in layers:
            if name not in t: continue
            ext = t[name]["extent"]
            def P(a, b):
                return loc((x + a / ext) / n * 360 - 180, np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * (y + b / ext) / n)))))
            for f in t[name]["features"]:
                yield name, muunna(shape(f["geometry"]), P), f["properties"]

osat = lambda g: getattr(g, "geoms", [g])
polys = lambda g: [p for p in osat(g) if p.geom_type == "Polygon"]
lines = lambda g: [p for p in osat(g) if p.geom_type == "LineString"]
i = lambda v: [int(round(k)) for c in v for k in c[:2]]

# --- metroasemat: syvyys laiturille maanpinnasta. 0 = maan päällä, None = maan alla, syvyys ei tiedossa
SYV = {"Kivenlahti": 35, "Espoonlahti": 35, "Soukka": 45, "Kaitaa": 30, "Finnoo": 45, "Matinkylä": 25, "Niittykumpu": 30,
       "Urheilupuisto": 25, "Tapiola": 35, "Aalto-yliopisto": 25, "Keilaniemi": 25, "Koivusaari": 35, "Lauttasaari": 30,
       "Ruoholahti": 26, "Kamppi": 31, "Rautatientori": 27, "Helsingin yliopisto": 27, "Hakaniemi": 23, "Sörnäinen": 25, "Puotila": None}
OLETUS = 8
asemat = {p["metroasema"]: polys(g)[0] for g, p in wfs("Seutukartta_liikenne_metroasemat")}
ml = [(g, p["metrorata"]) for g, p in wfs("Seutukartta_liikenne_metro_rata")]
yhd = lambda *n: linemerge([q for g, p in ml if p in n for q in lines(g)])
linjat = [yhd("Länsimetro", "Mellunmäki"), yhd("Vuosaari")]
solmut = []
for l in linjat:
    s = sorted((l.project(a.centroid), OLETUS if SYV.get(n, 0) is None else SYV.get(n, 0), n) for n, a in asemat.items() if l.distance(a.centroid) < 200)
    solmut.append(s); print(round(l.length), [(round(a), b, c) for a, b, c in s], file=sys.stderr)
def metrosyv(pt):
    k = min((0, 1), key=lambda k: linjat[k].distance(pt))
    return float(np.interp(linjat[k].project(pt), [a[0] for a in solmut[k]], [a[1] for a in solmut[k]]))

metro, juna, kehakatot, tie, isot, tiet, pysakki = [], [], [], {}, [], [], {}
TUNNELIT = {"Hakamäentie": "kivihaka", "Veturitie": "veturitie", "Teollisuuskatu": "teollisuuskatu"}
nimet = []
for name, g, p in osm(14, 24.62, 60.13, 25.26, 60.335, ("building", "transportation", "transportation_name", "poi")):
    if name == "building":
        isot += [(q, p.get("render_height") or 6) for q in polys(g) if q.area > 400]; continue
    if name == "transportation_name":
        if p.get("name") in TUNNELIT: nimet += [(q, TUNNELIT[p["name"]]) for q in lines(g)]
        continue
    if name == "poi":
        if p.get("subclass") == "parking" and (p.get("layer") or 0) < 0 and p.get("name"): pysakki.setdefault(p["name"], []).append(g.centroid)
        continue
    c, sub, tun = p.get("class"), p.get("subclass"), p.get("brunnel") == "tunnel"
    if c == "transit" and sub == "subway" and not p.get("service"): metro += [(q, tun) for q in lines(g)]
    elif c == "rail" and sub == "rail" and tun and not p.get("service") and (p.get("layer") or 0) <= -3 and g.centroid.y > 14000: juna += lines(g)
    elif c in ("motorway", "trunk", "primary", "secondary") and p.get("access") != "no":
        if tun: tie.setdefault("tunneli", []).extend(lines(g))
        else: tiet += lines(g)
    elif c == "trunk_construction" and tun and p.get("access") != "no": tie.setdefault("vuosaari", []).extend(lines(g))

def syvenna(q, f, vali=60):
    q = q.segmentize(vali)
    return [v for x, y in q.coords for v in (round(x), round(y), round(f(Point(x, y)), 1))]
yhdista = lambda l: lines(linemerge(unary_union(l))) if l else []
mt = [syvenna(q.simplify(1), lambda p: max(metrosyv(p), 6)) for q in yhdista([q for q, t in metro if t]) if q.length > 15]
mp = [i(q.simplify(2).coords) for q in yhdista([q for q, t in metro if not t]) if q.length > 15]

# --- Kehärata: syvyys suuaukkojen ja asemien välillä suoraan
ja = {p[next(k for k in p if "asema" in k and p[k])]: polys(g)[0] for g, p in wfs("Seutukartta_liikenne_juna_asema") if any("asema" in k and p[k] in ("Aviapolis", "Lentoasema") for k in p)}
jx = unary_union(juna); print("keharata", ja.keys(), jx.bounds, file=sys.stderr)
kn = sorted([(jx.bounds[0], 0), (ja["Aviapolis"].centroid.x, 40), (ja["Lentoasema"].centroid.x, 45), (jx.bounds[2], 0)])
jt = [syvenna(q.simplify(1), lambda p: float(np.interp(p.x, [k[0] for k in kn], [k[1] for k in kn]))) for q in yhdista(juna) if q.length > 15]
jp = []
for g, p in wfs("Seutukartta_liikenne_juna_rata"):
    if any(v in ("Kehärata", "Martinlaaksonrata", "Päärata") for v in p.values() if isinstance(v, str)):
        for q in lines(g.intersection(box(-16000, -1000, 16000, 19000)).difference(jx.buffer(60))): jp.append(i(q.simplify(4).coords))

# --- autotunnelit: lyhyen suuaukkoluiskan jälkeen likimääräinen taso
TT = {k: [] for k in ("kivihaka", "veturitie", "teollisuuskatu", "vuosaari")}
for q in yhdista(tie.get("tunneli", [])):
    if q.length < 100: continue
    k = q.interpolate(.5, normalized=True)
    d = sorted((o.distance(k), n) for o, n in nimet)
    if d and d[0][0] < 12: TT[d[0][1]].append(q)
TT["vuosaari"] = [q for q in yhdista(tie.get("vuosaari", [])) if q.length > 100]
TS = {"kivihaka": 8, "veturitie": 8, "teollisuuskatu": 12, "vuosaari": 12}
print({k: [round(q.length) for q in v] for k, v in TT.items()}, file=sys.stderr)
def tietunneli(v, s):
    # Karttaruudut katkovat linjat, joten luiskat lasketaan koko tunnelin pituussuunnassa.
    c = np.vstack([np.array(q.coords)[:, :2] for q in v]); k = c.mean(0)
    a = np.linalg.svd(c - k)[2][0]; t = (c - k) @ a
    def f(p):
        u = (np.array([p.x, p.y]) - k) @ a
        return s * max(0, min(1, (u - t.min()) / 90, (t.max() - u) / 90))
    return [syvenna(q.simplify(.7), f, 25) for q in v]
tt = {k: tietunneli(v, TS[k]) for k, v in TT.items()}

# --- pisteet
yk = wfs("Toimipisterekisteri_yksikot", "&propertyName=id,name_fi,service_fi,address_city_fi,geom")
yid = {p["id"]: g for g, p in yk}
paikat = {k: i(yid[n].coords) for k, n in {"temppeliaukio": 43183, "amosrex": 55959, "itakeskus": 41835, "arenahakaniemi": 42077, "formula": 41499, "stadion": 62974}.items()}
PYS = ["P-Eliel", "P-Kamppi", "P-CityForum", "P-Simonkenttä", "P-WTC", "P-Kluuvi", "Finlandia", "Iso-Erottaja", "Pikku-Erottaja", "Kasarmitori",
       "Stockmann Helsinki", "P-Tähtitorninvuori", "Triplaparkki sisäänkäynti Tornikuja", "Veturiparkki", "P-Resiina", "Aimo Park Vallila", "REDI-Parkki", "Rokkiparkki", "Kauppakeskus Ristikko parkkihalli"]
pys = {n: i(pysakki[n][0].coords) for n in PYS}
suojat = [{"id": p["id"], "n": p["name_fi"], "p": i(g.coords)} for g, p in yk if p["address_city_fi"] == "Helsinki" and "yleiset väestönsuojat" in (p["service_fi"] or "").split(",")]

# --- maiseman viitteet: rannat, päätiet ja isot rakennukset
kohdat = unary_union([a.centroid for n, a in asemat.items()] + [a.centroid for a in ja.values()] + [Point(v) for v in [*paikat.values(), *pys.values()]]).buffer(550)
shapely.prepare(kohdat)
tal = []
for q, h in isot:
    if q.intersects(KESKUSTA) or not (q.area > 1500 or q.intersects(kohdat)): continue
    tal.append([round(h)] + i(q.simplify(3).exterior.coords[:-1]))
RAJA = box(-17500, -7500, 14500, 18800)
vesi = unary_union([q.buffer(0) for _, g, p in osm(11, 24.55, 60.09, 25.30, 60.345, ("water",)) for q in polys(g)]).intersection(RAJA)
vesi = [q for q in polys(vesi.simplify(14)) if q.area > 25000]
tiet = [i(q.simplify(8).coords) for q in yhdista(tiet) if q.length > 120]

out = {"metroTunneli": mt, "metroPinta": mp, "junaTunneli": jt, "junaPinta": jp, "tietunnelit": tt,
       "asemat": {n: {"r": i(a.exterior.coords[:-1]), "d": SYV.get(n, 0)} for n, a in asemat.items()},
       "juna": {n: {"r": i(a.exterior.coords[:-1])} for n, a in ja.items()},
       "paikat": paikat, "pysakointi": pys, "suojat": suojat, "talot": tal, "tiet": tiet,
       "vesi": [[i(q.exterior.coords[:-1])] + [i(r.coords[:-1]) for r in q.interiors if shapely.Polygon(r).area > 15000] for q in vesi]}
f = os.path.join(os.path.dirname(__file__), "..", "public", "data", "kaupunki.json")
json.dump(out, open(f, "w"), separators=(",", ":"), ensure_ascii=False)
b = open(f, "rb").read()
print({k: len(v) for k, v in out.items()}, {k: len(json.dumps(v)) for k, v in out.items()}, len(b), len(gzip.compress(b)), file=sys.stderr)
