"""Kokoaa kadut ja kadunnimet 2 km:n ruutuina kansioon public/data/kadut. Lähde: OpenStreetMap OpenFreeMapin kautta (ODbL).
Mukana ovat vain maanpäälliset kadut. Tunnelit, huoltotiet (service) ja kielletyt väylät jätetään pois."""
import glob, json, os, re
tama = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(tama, "kokoa_kaupunki.py"), encoding="utf-8").read()
exec(src[:src.index("# --- metroasemat")])  # yhteiset hakufunktiot
from collections import defaultdict
RUUTU, RAJA = 2000, box(-17500, -7500, 14500, 18800)
LUOKKA = {"motorway": 0, "trunk": 0, "primary": 0, "secondary": 0, "tertiary": 1, "minor": 2}
L, luokka, viivat = defaultdict(list), {}, []
def luokittele(p):
    if (p.get("layer") or 0) < 0 or p.get("brunnel") == "tunnel" or p.get("access") in ("no", "private"): return None
    return LUOKKA.get(p.get("class"), 2 if p.get("subclass") == "pedestrian" else None)
for t, g, p in osm(14, 24.62, 60.13, 25.26, 60.335, ("transportation", "transportation_name")):
    k = luokittele(p)
    if k is None: continue
    if t == "transportation":
        if k > 0: viivat += lines(g)
        continue
    n = p.get("name:fi") or p.get("name")
    if not n or re.search("tunnel", n, re.I): continue
    L[n] += lines(g); luokka[n] = min(k, luokka.get(n, 9))

def yhdista(l):
    u = unary_union(l)
    return lines(linemerge(u)) if u.geom_type == "MultiLineString" else lines(u)
ruudut = defaultdict(lambda: {"v": [], "n": []})
VALI = {0: 420, 1: 300, 2: 240}
for n, l in L.items():
    k, kohdat = luokka[n], []
    for q in sorted(yhdista(l), key=lambda q: -q.length):
        if q.length < 45: continue
        m = max(1, round(q.length / VALI[k]))
        for j in range(m):
            s = q.length * (j + .5) / m; a = q.interpolate(s)
            if not RAJA.contains(a) or any(a.distance(b) < VALI[k] * .6 for b in kohdat): continue
            kohdat.append(a); u, v = q.interpolate(max(0, s - 18)), q.interpolate(min(q.length, s + 18))
            ruudut[math.floor(a.x / RUUTU), math.floor(a.y / RUUTU)]["n"].append([k, n, round(a.x), round(a.y), round(math.degrees(math.atan2(v.y - u.y, v.x - u.x))) % 180])
kaikki = unary_union(viivat).intersection(RAJA).difference(KESKUSTA)
kaikki = [q.simplify(2.5) for q in yhdista(lines(kaikki))]
puu = shapely.STRtree(kaikki)
for x in range(-9, 8):
    for y in range(-4, 10):
        b = box(x * RUUTU, y * RUUTU, (x + 1) * RUUTU, (y + 1) * RUUTU)
        v = [i(q.coords) for j in puu.query(b) for q in lines(kaikki[j].intersection(b)) if q.length > 12]
        if v: ruudut[x, y]["v"] = v
kansio = os.path.join(tama, "..", "public", "data", "kadut"); os.makedirs(kansio, exist_ok=True)
for f in glob.glob(os.path.join(kansio, "*.json")): os.remove(f)
koot = []
for (x, y), r in sorted(ruudut.items()):
    r["n"].sort(); b = json.dumps(r, separators=(",", ":"), ensure_ascii=False).encode()
    open(os.path.join(kansio, f"{x}_{y}.json"), "wb").write(b); koot.append((len(gzip.compress(b)), x, y))
print(len(ruudut), "ruutua", sum(len(r["n"]) for r in ruudut.values()), "nimeä, pakattuna", sum(k[0] for k in koot), "suurin", max(koot))
