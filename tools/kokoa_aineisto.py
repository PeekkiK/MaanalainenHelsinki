"""Kokoaa keskustan aineiston tiedostoon src/data/keskusta.json.
Lähteet: Helsingin kaupunki (CC BY 4.0) ja OpenStreetMap OpenFreeMapin kautta (ODbL).
Tarvitsee: pip install mapbox-vector-tile shapely pyproj
Huoltotunnelit ja suojien tilat jätetään pois: mukaan otetaan vain yleisön kävelyreittejä."""
import json, math, os, sys, gzip, urllib.request
import mapbox_vector_tile as mvt
from pyproj import Transformer
import numpy as np
import shapely
from shapely.affinity import rotate
from shapely.geometry import box, shape, LineString, Point, Polygon, MultiPoint
from shapely.ops import unary_union, linemerge
from shapely.strtree import STRtree

T = Transformer.from_crs(4326, 3879, always_xy=True)
OX, OY = T.transform(24.940, 60.1698)
W, S, E, N = -660, -330, 640, 370
BBOX = "60.1660,24.927,60.1735,24.953,urn:ogc:def:crs:EPSG::4326"
WFS = ("https://kartta.hel.fi/ws/geoserver/avoindata/wfs?service=WFS&version=2.0.0&request=GetFeature"
       "&outputFormat=application/json&srsName=EPSG:4326&bbox=" + BBOX + "&typeNames=avoindata:")

def transform(f, g):
    return shapely.transform(g, f, interleaved=False)

def get(url):
    r = urllib.request.Request(url, headers={"User-Agent": "generic-client"})
    b = urllib.request.urlopen(r, timeout=50).read()
    return gzip.decompress(b) if b[:2] == b"\x1f\x8b" else b

def loc(lon, lat):
    x, y = T.transform(lon, lat)
    return x - OX, y - OY

def wfs(layer):
    for f in json.loads(get(WFS + layer))["features"]:
        if f["geometry"]:
            yield transform(loc, shape(f["geometry"])), f["properties"]

def osm():
    url = json.loads(get("https://tiles.openfreemap.org/planet"))["tiles"][0]
    n = 2 ** 14
    tx = lambda lon: int((lon + 180) / 360 * n)
    ty = lambda lat: int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    for x in range(tx(24.927), tx(24.953) + 1):
        for y in range(ty(60.1735), ty(60.1660) + 1):
            t = mvt.decode(get(url.replace("{z}", "14").replace("{x}", str(x)).replace("{y}", str(y))),
                           default_options={"y_coord_down": True})
            for name in ("building", "transportation"):
                e = t[name]["extent"]
                def P(a, b):
                    lat = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * (y + b / e) / n))))
                    return loc((x + a / e) / n * 360 - 180, lat)
                for f in t[name]["features"]:
                    yield name, transform(P, shape(f["geometry"])), f["properties"]

r1 = lambda c: [[round(a, 1), round(b, 1)] for a, b in c]
def polys(g): return [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area > 1]
def lines(g): return [p for p in getattr(g, "geoms", [g]) if p.geom_type == "LineString" and p.length > .5]
def rings(p): return [r1(p.exterior.coords[:-1])] + [r1(i.coords[:-1]) for i in p.interiors]
inside = lambda g: W < g.centroid.x < E and S < g.centroid.y < N

korkeudet, tiet, reitit, metro, laiturit = [], [], [], [], []
for layer, g, p in osm():
    if not inside(g) and layer == "building": continue
    if layer == "building":
        if p.get("render_height"): korkeudet += [(q.buffer(0), p["render_height"]) for q in polys(g)]
        continue
    c, sub, L = p.get("class"), p.get("subclass"), p.get("layer") or 0
    maan_alla = L < 0 or p.get("brunnel") == "tunnel"
    if c == "transit" and sub == "subway": metro += lines(g); continue
    if not maan_alla:
        if c in ("primary", "secondary", "tertiary", "minor"): tiet += lines(g)
        continue
    # Vain yleisön kävelyreitit. Huoltoväylät (service) ja kielletyt väylät (access=no) jäävät pois.
    if c != "path" or p.get("access") == "no" or L >= 0: continue
    if sub == "platform": laiturit += lines(g); continue
    if sub in ("footway", "corridor", "steps", "pedestrian"):
        for q in lines(g): reitit.append((q, sub, L))

rakennukset = []
tree = STRtree([k[0] for k in korkeudet])
raw = [(q, p) for g, p in wfs("Rakennukset_alue_rekisteritiedot") if inside(g) for q in polys(g)]
for q, p in raw:
    if q.area < 25: continue
    pt = q.representative_point()
    h = max([korkeudet[i][1] for i in tree.query(pt, "intersects")] or [0])
    arvio = not h
    if arvio: h = 3.3 * (p["i_kerrlkm"] or 1)
    s = q.simplify(.6)
    rakennukset.append({"r": rings(s), "h": round(h, 1)})

def pohja(lon, lat):
    pt = Point(loc(lon, lat))
    q, p = min(raw, key=lambda b: (b[0].distance(pt), -b[0].area))
    print("pohja", round(q.distance(pt), 1), "m", round(q.area), "m2", p["katunimi_suomi"], p["osoitenumero"], p["c_valmpvm"], file=sys.stderr)
    return q.simplify(.4)

def osoitteet(*a):
    g = unary_union([q.buffer(.3) for q, p in raw if f'{p["katunimi_suomi"]} {p["osoitenumero"]}' in a])
    return max(polys(g), key=lambda q: q.area).simplify(.4)

asemat = {p["metroasema"]: g for g, p in wfs("Seutukartta_liikenne_metroasemat")}
print({k: (round(g.centroid.x), round(g.centroid.y), round(g.area)) for k, g in asemat.items()}, file=sys.stderr)
sisaan = []
for g, p in wfs("Toimipisterekisteri_yksikot"):
    n = p["name_fi"] or ""
    if p["service_fi"] == "metroasemat" and "metroasema " in n:
        a, k = n.split("n metroasema ")
        sisaan.append({"n": k, "a": a, "o": p["street_address_fi"], "p": r1([g.coords[0][:2]])[0]})

# Likimääräiset tasot. OSM kertoo vain järjestyksen, ei metrejä.
TASO = {-1: 5, -2: 12}
def laituri(x): return 31 if x < -300 else 27 if x > -100 else 31 - 4 * (x + 300) / 200
def syv(L, x): return TASO.get(L, laituri(x))
def kohde(q, L):
    x, y = q.centroid.x, q.centroid.y
    if x > 300: return "yliopisto" if L < -1 or 130 < y < 270 and x < 470 else None
    if -135 < x < 135 and -110 < y < 115: return "asematunneli" if L == -1 else "rautatientori"
    if -335 < x < -170 and -110 < y < -60: return "yhdyskaytava"
    if x < -300 and -200 < y < 60: return "kamppi" if L == -1 else "kampinmetro"
    return None

tasainen = [(q, L) for q, s, L in reitit if s != "steps"] + [(q, -4) for q in laiturit]
polut, kavely, terminaali = [], [], []
for q, s, L in reitit:
    k = kohde(q, L)
    if not k: continue
    a, b = Point(q.coords[0]), Point(q.coords[-1])
    if s != "steps":
        if k == "asematunneli": kavely.append(q)
        d = [syv(L, q.centroid.x)] * 2
    else:
        def paa(pt):
            c = [(o.distance(pt), syv(l, pt.x)) for o, l in tasainen] + [(Point(e["p"]).distance(pt), 0) for e in sisaan]
            m = min(c); return m[1] if m[0] < 9 else None
        d = [paa(a), paa(b)]
        yla, ala = syv(L + 1, q.centroid.x) if L < -1 else 0, syv(L, q.centroid.x)
        if d[0] is None and d[1] is None or d[0] == d[1]: d = [yla, ala] if d[0] in (None, yla) else [ala, yla]
        elif d[0] is None: d[0] = ala if d[1] < ala else yla
        elif d[1] is None: d[1] = ala if d[0] < ala else yla
    n = q.length or 1
    c = [[round(x, 1), round(y, 1), round(d[0] + (d[1] - d[0]) * q.project(Point(x, y)) / n, 1)] for x, y in q.simplify(.3).coords]
    polut.append({"k": k, "s": s == "steps", "c": c})
    if k == "kamppi" and s != "steps" and q.length < 25 and -460 < q.centroid.x < -290: terminaali.append(q)

alue = unary_union([q.buffer(3, join_style=2, cap_style=3) for q in kavely]).buffer(.3).buffer(-.3).simplify(.2)
osat = sorted(polys(alue), key=lambda p: -p.area)
print("kävelyalueet", [(round(p.area), [round(v) for v in p.bounds]) for p in osat], file=sys.stderr)

raide = []
for q in lines(linemerge(unary_union(metro))):
    c = [[round(x, 1), round(y, 1), round(laituri(x), 1)] for x, y in q.segmentize(25).simplify(.3).coords if W - 60 < x < E + 60 and S - 60 < y < N + 100]
    if len(c) > 1: raide.append(c)

def suorakaide(pisteet, malli):
    """Pisteiden rajaus suorakaiteena, joka on rakennuksen pisimmän sivun suuntainen."""
    c = list(malli.exterior.coords)
    (ax, ay), (bx, by) = max(zip(c, c[1:]), key=lambda s: math.dist(*s))
    k = math.degrees(math.atan2(by - ay, bx - ax))
    return rotate(box(*rotate(MultiPoint(pisteet), -k, origin=(0, 0)).bounds), k, origin=(0, 0))

kamppi = osoitteet("Urho Kekkosen katu 3")
out = {
    "rakennukset": rakennukset,
    "tiet": [r1(q.simplify(1).coords) for q in tiet if inside(q)],
    "metro": raide,
    "laiturit": [[[round(x, 1), round(y, 1), round(laituri(x), 1)] for x, y in q.coords] for q in laiturit if inside(q)],
    "polut": polut, "sisaankaynnit": sisaan,
    "asemat": {k: rings(polys(g)[0]) for k, g in asemat.items()},
    "pohjat": {"forum": rings(pohja(24.93812829, 60.16925466)), "kluuvi": rings(osoitteet("Aleksanterinkatu 9", "Kluuvikatu 7")),
               "kamppi": rings(kamppi)},
    "terminaali": rings(suorakaide([c for q in terminaali for c in q.coords], kamppi)),
    "kavely": {"alueet": [rings(p) for p in osat[:1]], "linjat": [r1(q.coords) for q in kavely]},
}
f = os.path.join(os.path.dirname(__file__), "..", "src", "data", "keskusta.json")
json.dump(out, open(f, "w"), separators=(",", ":"), ensure_ascii=False)
print({k: len(v or []) for k, v in out.items()}, os.path.getsize(f), file=sys.stderr)
