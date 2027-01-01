"""Kokoaa sisänäkymien verkot tiedostoon public/data/sisat.json ja metron kyydin public/data/kyyti.json.
Lähtötiedot ovat kartalla jo olevat linjat (OpenStreetMap, ODbL). Mukana vain yleisölle avoimet kävelytunnelit, autotunnelit ja hallien asiakasväylät.
Keskustan huoltotunnelin pääväylää, väestönsuojia ja teknisiä tiloja ei oteta mukaan."""
import heapq, json, os
tama = os.path.dirname(os.path.abspath(__file__)); juuri = os.path.join(tama, "..")
src = open(os.path.join(tama, "kokoa_kaupunki.py"), encoding="utf-8").read()
exec(src[:src.index("# --- metroasemat")])  # yhteiset hakufunktiot
lue = lambda p: json.load(open(os.path.join(juuri, p)))
KES, TUN, PYS, KAU = lue("src/data/keskusta.json"), lue("src/data/tunnelit.json"), lue("src/data/pysakointi.json"), lue("public/data/kaupunki.json")
kolm = lambda v: [tuple(v[i:i + 3]) for i in range(0, len(v), 3)]
inv = Transformer.from_crs(3879, 4326, always_xy=True)
muisti = {}
def katu(x, y):
    lo, la = inv.transform(x + OX, y + OY)
    paras = (70, None)
    for dx, dy in ((0, 0),):
        a = (int(lo * 400), int(la * 800))
        if a not in muisti: muisti[a] = [(g, q["name"]) for _, g, q in osm(14, lo - .0035, la - .0018, lo + .0035, la + .0018, ("transportation_name",)) if q.get("name") and q.get("class") in ("minor", "secondary", "tertiary", "primary", "trunk", "motorway", "service", "pedestrian", "path")]
        for g, n in muisti[a]:
            d = g.distance(Point(x, y)) + (25 if re.search("tunneli|käytävä|putki|viiva$|raitti", n, re.I) else 0)
            if d < paras[0]: paras = (d, n)
    return paras[1]
import re
def verkko(linjat, lisapaat=(), halli=None):
    S, E = [], {}
    def solmu(p):
        for i, q in enumerate(S):
            if math.dist(p[:2], q[:2]) < .7 and abs(p[2] - q[2]) < 2.5: return i
        S.append(tuple(p)); return len(S) - 1
    linjat = [list(l) for l in linjat if len(l) > 1]
    # Jos linjan pää osuu toisen linjan keskelle, siihen tehdään risteys.
    for l in linjat:
        for p in (l[0], l[-1]):
            for m in linjat:
                if m is l: continue
                for k in range(1, len(m)):
                    a, b = m[k - 1], m[k]; n = math.dist(a[:2], b[:2])
                    if n < 1e-6: continue
                    t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / n ** 2
                    if not .001 < t < .999: continue
                    q = tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
                    if math.dist(p[:2], q[:2]) < 2.5 and abs(p[2] - q[2]) < 2.5 and math.dist(q[:2], a[:2]) > .7 and math.dist(q[:2], b[:2]) > .7: m.insert(k, q); break
    for l in linjat:
        ind = [solmu(p) for p in l]
        for a, b in zip(ind, ind[1:]):
            if a != b: E[min(a, b), max(a, b)] = 1
    # Pienet raot päiden välissä (karttaruutujen rajat) suljetaan.
    aste = lambda i: sum(i in e for e in E)
    paat = [i for i in range(len(S)) if aste(i) == 1]
    for a in paat:
        for b in range(len(S)):
            if a != b and math.dist(S[a][:2], S[b][:2]) < 3 and abs(S[a][2] - S[b][2]) < 2.5: E[min(a, b), max(a, b)] = 1
    osat, vapaat = [], set(range(len(S)))
    nap = {i: [] for i in range(len(S))}
    for a, b in E: nap[a].append(b); nap[b].append(a)
    while vapaat:
        j = [vapaat.pop()]; o = set(j)
        while j:
            for n in nap[j.pop()]:
                if n in vapaat: vapaat.discard(n); o.add(n); j.append(n)
        pit = sum(math.dist(S[a][:2], S[b][:2]) for a, b in E if a in o)
        if pit > 25: osat.append((pit, o))
    osat.sort(key=lambda a: -a[0])
    ulos = []
    for pit, o in [x for x in osat if x[0] > max(25, osat[0][0] * .12)][:4]:
        ind = {v: k for k, v in enumerate(sorted(o))}
        kesk = [sum(S[i][k] for i in o) / len(o) for k in (0, 1)]
        ehd = []
        for i in o:
            if len(nap[i]) != 1: continue
            # Lyhyet pistot eivät ole kohteita.
            h, e, m = i, None, 0
            while True:
                n = [x for x in nap[h] if x != e]
                if len(n) != 1: break
                m += math.dist(S[h][:2], S[n[0]][:2]); e, h = h, n[0]
            x, y, d = S[i]
            lahi = sorted((math.dist((x, y), q), t) for t, q in lisapaat)
            if lahi and lahi[0][0] < 22: nimi = lahi[0][1]
            elif halli and d > 6: nimi = halli
            else: nimi = katu(x, y)
            if nimi: ehd.append([m, i, nimi])
        ehd.sort(key=lambda a: -a[0]); val = []
        for m, i, n in ehd:
            if m < 12 and len(val) >= 4: continue
            if any(v[2] == n and math.dist(S[v[1]][:2], S[i][:2]) < 30 for v in val): continue
            val.append([m, i, n])
        val = val[:14]
        from collections import Counter
        laskuri = Counter(v[2] for v in val); kohteet, nahty = [], set()
        def ilma(i):
            a = math.degrees(math.atan2(S[i][0] - kesk[0], S[i][1] - kesk[1])) % 360
            return ("pohjoispää", "koillispää", "itäpää", "kaakkoispää", "eteläpää", "lounaispää", "länsipää", "luoteispää")[round(a / 45) % 8]
        # Jos päitä ei tunnisteta, kohteiksi otetaan verkon etäisimmät kohdat.
        if len(val) < 2:
            l = sorted(o); a = max(l, key=lambda i: math.dist(S[i][:2], S[val[0][1]][:2] if val else kesk)); b = val[0][1] if val else max(l, key=lambda i: math.dist(S[i][:2], S[a][:2]))
            for i in {a, b} - {v[1] for v in val}: val.append([99, i, katu(*S[i][:2]) or "Tunneli"])
            laskuri = Counter(v[2] for v in val)
        for m, i, n in val:
            if laskuri[n] > 1 or n == "Tunneli": n += ", " + ilma(i)
            if n in nahty: continue
            nahty.add(n); kohteet.append([ind[i], n])
        alku = max((l for l in linjat if solmu(l[0]) in o), key=lambda l: sum(math.dist(a[:2], b[:2]) for a, b in zip(l, l[1:])))
        ulos.append({"s": [[round(float(v), 1) for v in S[i]] for i in sorted(o)], "e": [[ind[a], ind[b]] for a, b in E if a in o], "k": kohteet, "a": [ind[solmu(alku[0])], ind[solmu(alku[1])]], "m": round(pit)})
    return ulos
ulos = {}
def lisaa(id, laji, linjat, **k):
    v = verkko(linjat, **k)
    if v: ulos[id] = {"l": laji, "o": v}; print(id, laji, [(o["m"], len(o["s"]), [n for _, n in o["k"]]) for o in v])
    else: print("EI", id)
uk = lambda a: [(f"Uloskäynti {s['n']}" + (f", {s['o']}" if s.get("o") else ""), s["p"]) for s in KES["sisaankaynnit"] if s["a"].startswith(a)]
ASEMA = {"asematunneli": "Rautatientori", "kampinmetro": "Kampi", "rautatientori": "Rautatientori", "yliopisto": "Helsingin yliopisto"}
for k in ("asematunneli", "yhdyskaytava", "kamppi", "kampinmetro", "rautatientori", "yliopisto"):
    l = [[tuple(c) for c in p["c"]] for p in KES["polut"] if p["k"] == k]
    if k in ASEMA and k != "asematunneli":
        d = max(c[2] for x in l for c in x); alue = unary_union([LineString([c[:2] for c in x]) for x in l]).buffer(30)
        l += [[tuple(c) for c in x] for x in KES["laiturit"] if LineString([c[:2] for c in x]).intersects(alue)]
    lisaa(k, "kavely", l, lisapaat=uk(ASEMA[k]) if k in ASEMA else [])
for i, t in enumerate(TUN["jalka"]): lisaa(f"k-{i}", "kavely", [kolm(v) for v in t["v"]], lisapaat=uk(t["a"][0]) if t["a"] else [])
for t in TUN["auto"]: lisaa("t-" + t["n"], "ajo", [kolm(v) for v in t["v"]])
for k, v in KAU["tietunnelit"].items(): lisaa("t-" + k, "ajo", [kolm(x) for x in v])
for n, v in PYS["luiskat"].items():
    v = [kolm(x) for x in v]
    # Stockmannin väylän puuttuva loppu on sama suora katkoviiva kuin kartalla. Se merkitään suuntaa-antavaksi.
    if n == "Stockmann Helsinki": katko = [v[1][-1], v[0][0]]; v = [v[1], katko]
    lisaa("p-" + n, "ajo", v, halli="Pysäköintihalli")
v = [kolm(x) for x in PYS["luiskat"]["Stockmann Helsinki"]]; ulos["p-Stockmann Helsinki"]["o"] += verkko([v[0]]); STALKU = v[0][0]

# --- Hallien sisätilat. P-CityForumin kaistat ovat OpenStreetMapista, muut ovat kuviteltuja kaistoja hallin kaavakuvan sisällä.
from shapely.ops import nearest_points
HAL = lue("src/data/hallit.json"); VER = lue("src/data/verkosto.json")
pari = lambda v: [(v[i], v[i + 1]) for i in range(0, len(v), 2)]
# Kävely-yhteydet, jotka lähde vahvistaa (src/verkosto.js).
JALAN = {"P-Eliel": ["asematunneli", "sokos", "k-9"], "P-CityForum": ["forum", "kamppi", "stockmann"], "P-Kamppi": ["kamppi"], "P-Simonkenttä": ["kamppi"], "P-Kluuvi": ["kluuvi", "yliopisto"], "Stockmann Helsinki": ["stockmann"]}
NIMI = {"asematunneli": "Asematunneli", "sokos": "Sokos", "k-9": "Kaisantunneli", "forum": "Forum", "kamppi": "Kampin keskus", "stockmann": "Stockmann", "kluuvi": "Kluuvi", "yliopisto": "Yliopiston metroasema",
        "citycenter": "Citycenter", "kaivotalo": "Kaivotalo", "kirjatalo": "Kirjatalo", "sahkotalo": "Sähkötalo", "fennia": "Fennia-kortteli", "rautatientori": "Rautatientorin metroasema", "kampinmetro": "Kampin metroasema", "yhdyskaytava": "Käytävä Kampin ja Forumin välillä"}
assert TUN["jalka"][9]["n"] == ["Kaisantunneli"]
def monik(o): return unary_union([shapely.Polygon(q[0], q[1:]).buffer(0) for q in ([[tuple(c) for c in r_] for r_ in p_] for p_ in o)])
POHJA = {k: monik(v) for k, v in VER.items()}
for k, v in KES["pohjat"].items():
    v = v if isinstance(v[0][0][0], list) else [v]; POHJA[k] = monik(v)
POHJA["kamppi"] = unary_union([shapely.Polygon([tuple(c) for c in r_]).buffer(0) for r_ in KES["terminaali"]])
kesk = {k: (g.centroid.x, g.centroid.y) for k, g in POHJA.items()}
for k in ("asematunneli", "k-9", "yliopisto"): q = ulos[k]["o"][0]["s"]; kesk[k] = (sum(a[0] for a in q) / len(q), sum(a[1] for a in q) / len(q))
def aste(o):
    n = {}
    for a, b, *_ in o["e"]: n.setdefault(a, []).append(b); n.setdefault(b, []).append(a)
    return n
def tasot(n):
    """Hallin ajokaistat kerroksittain: [(nimi, syvyys, linjat)]"""
    if n == "P-CityForum":
        lo, la = inv.transform(-240 + OX, -252 + OY); t = list(osm(14, lo - .0045, la - .0025, lo + .0045, la + .0025, ("transportation",))); u = []
        for taso, d, nimi in ((-2, 8, "ylempi kerros"), (-3, 12, "alempi kerros")):
            alue = unary_union([shapely.Polygon(pari(o["r"][0])) for o in HAL[n]["osat"] if o["d"] == d])
            u.append((nimi, d, [[(*c, d) for c in l.coords] for _, g, q in t if q.get("service") == "parking_aisle" and q.get("brunnel") == "tunnel" and q.get("layer") == taso and g.distance(alue) < 1 for l in lines(g)]))
        return u
    if n in HAL: q = pari(HAL[n]["osat"][0]["r"][0])
    else: x, y = KAU["pysakointi"][n]; q = [(x - 45, y - 20), (x + 45, y - 20), (x + 45, y + 20), (x - 45, y + 20)]  # paikkamäärä ei tiedossa
    if math.dist(q[0], q[1]) < math.dist(q[1], q[2]): q = q[1:] + q[:1]
    o = np.array(q[0], float); u = np.array(q[1], float) - o; v = np.array(q[3], float) - o; L, W = np.hypot(*u), np.hypot(*v); u /= L; v /= W
    kpl = max(2, round(W / 16)); W2 = kpl * 16; o = o + v * (W - W2) / 2; k = lambda a, b: (*(o + u * a + v * b), 8)
    kesk_ = [8] + ([L / 2] if L > 90 else []) + [L - 8]
    return [("", 8, [[k(a, 8 + 16 * i) for a in kesk_] for i in range(kpl)] + [[k(a, 8 + 16 * i) for i in range(kpl)] for a in kesk_])]
import numpy as np
def halli(n):
    os_ = []
    for nimi, d, linjat in tasot(n):
        for o in verkko(linjat):
            o.pop("a"); o["k"] = []; o["j"] = []; o["t"] = nimi; o["d"] = d; os_.append(o)
    # Saman tason palat erotetaan nimessä.
    t = [o["t"] for o in os_]
    for i, o in enumerate(os_):
        if t.count(t[i]) > 1: o["t"] += f", osa {1 + t[:i].count(t[i])}"
    ulos["h-" + n] = {"l": "halli", "o": os_}
def ovi(n, kohti, leveys, pituus, nimi, j, osa=None):
    """Aukko hallin seinään lähimpään kohtaan kohteen suunnassa. Palauttaa [osa, solmu]."""
    os_ = ulos["h-" + n]["o"]; paras = None
    for oi, o in enumerate(os_):
        if oi != osa if osa is not None else o["d"] != os_[0]["d"]: continue
        vali = [LineString([o["s"][a][:2], o["s"][b][:2]]) for a, b, *r_ in o["e"] if not r_]
        alue = unary_union([v.buffer(8) for v in vali]); reuna = LineString(alue.exterior.coords); pist = Point(kohti)
        s0 = reuna.project(pist)
        for k in range(0, 200):
            for m in (1, -1):
                s_ = (s0 + m * k * 2) % reuna.length; D = reuna.interpolate(s_); v = min(range(len(vali)), key=lambda i: vali[i].distance(D)); N = vali[v].interpolate(vali[v].project(D))
                if not 7.5 < N.distance(D) < 8.3 or any(math.dist((D.x, D.y), q) < 12 for q in o.setdefault("_d", [])): continue
                ux, uy = (D.x - N.x) / N.distance(D), (D.y - N.y) / N.distance(D); E_ = (D.x + ux * pituus, D.y + uy * pituus)
                if alue.distance(Point(E_)) < pituus - .5: continue
                h = D.distance(pist) + k * .01
                if paras is None or h < paras[0]: paras = (h, oi, v, N, D, E_)
                break
            else: continue
            break
    _, oi, v, N, D, E_ = paras; o = os_[oi]; paa = [e for e in o["e"] if len(e) == 2][v]
    o["_d"].append((D.x, D.y)); dd = o["d"]
    lah = min(paa, key=lambda i: math.dist(o["s"][i][:2], (N.x, N.y)))
    if math.dist(o["s"][lah][:2], (N.x, N.y)) > 1:
        o["s"].append([round(N.x, 1), round(N.y, 1), dd]); lah = len(o["s"]) - 1; o["e"].remove(paa); o["e"] += [[paa[0], lah], [lah, paa[1]]]
    o["s"].append([round(E_[0], 1), round(E_[1], 1), dd]); e = len(o["s"]) - 1; o["e"].append([lah, e, leveys]); o["k"].append([e, nimi]); o["j"].append([e, *j])
    if "a" not in o: o["a"] = [e, lah]
    return oi, e
for n in KAU["pysakointi"]:
    if n != "P-Tähtitorninvuori": halli(n)  # Tähtitorninvuoren käytöstä ei ole varmaa tietoa.

# Pystysuorat päät (hissit ja kierreportaat) typistetään: jatko on silloin painike niiden juurella.
for id, v in ulos.items():
    for o in v["o"] if v["l"] == "kavely" else []:
        o["x"] = {}
        for p in [i for i, q in aste(o).items() if len(q) == 1]:
            n = aste(o); ketju = [p]; ed, h = None, p
            while len(n[h]) <= (1 if ed is None else 2):
                u = [q for q in n[h] if q != ed]
                if not u: break
                ed, h = h, u[0]; ketju.append(h)
            pit = sum(math.dist(o["s"][a][:2], o["s"][b][:2]) for a, b in zip(ketju, ketju[1:])); ero = abs(o["s"][ketju[-1]][2] - o["s"][p][2])
            if ero < 4 or ero < pit * .9: continue
            pois = set(ketju[:-1]); o["e"] = [e for e in o["e"] if not pois & set(e[:2])]; o["x"][ketju[-1]] = list(o["s"][p]); o["k"] = [[ketju[-1] if i in pois else i, m] for i, m in o["k"]]
            if pois & set(o["a"]): o["a"] = o["e"][0][:2]
            print("  pysty", id, o["s"][p], round(pit), round(ero))
# --- Jokaisen tunnelin pään jatko. Lajit: katu, r (toinen verkko tai halli), paikka, metro, umpi (jatkoa ei tiedetä).
kartta = {}
def pinta(x, y):
    lo, la = inv.transform(x + OX, y + OY); a = (int(lo * 400), int(la * 800))
    if a not in kartta: kartta[a] = [g for _, g, q in osm(14, lo - .0035, la - .0018, lo + .0035, la + .0018, ("transportation",)) if q.get("brunnel") != "tunnel" and q.get("class") not in ("rail", "transit")]
    p = Point(x, y); return min((g.distance(p) for g in kartta[a]), default=99), min((Point(c).distance(p) for g in kartta[a] for l in lines(g) for c in (l.coords[0], l.coords[-1])), default=99)
METRO = {"rautatientori": "Rautatientori", "kampinmetro": "Kamppi", "yliopisto": "Helsingin yliopisto"}
LIITTYY = {("asematunneli", k) for k in ("forum", "sokos", "kaivotalo", "citycenter")} | {("yhdyskaytava", "forum"), ("yhdyskaytava", "kamppi"), ("yliopisto", "fennia"), ("k-10", "fennia")}
ulkoa = [(s["p"], f"Uloskäynti {s['n']}" + (f", {s['o']}" if s.get("o") else ""), s["a"]) for s in KES["sisaankaynnit"]]
verkot = [(id, oi, o) for id, v in ulos.items() if v["l"] != "halli" for oi, o in enumerate(v["o"])]
halliovet, laskuri = [], {}
for id, oi, o in verkot:
    nap, nimet = aste(o), dict(o["k"]); o["j"] = []
    # Väylä voi myös kulkea hallin ohi (P-Kluuvi). Silloin hallin ovi on lähimmässä kohdassa.
    keski = min(nap, key=lambda i: math.dist(o["s"][i][:2], KAU["pysakointi"][id[2:]])) if id[:2] == "p-" and "Stock" not in id else None
    if keski is not None and math.dist(o["s"][keski][:2], KAU["pysakointi"][id[2:]]) > 5: keski = None
    for i in sorted(nap):
        if len(nap[i]) != 1 and i != keski and i not in o.get("x", {}): continue
        x, y, d = o.get("x", {}).get(i, o["s"][i]); pt = Point(x, y); j = None
        if id[:2] == "p-":
            n = id[2:]; oma = (math.dist((x, y), KAU["pysakointi"][n]) < 5 if n[:5] != "Stock" else math.dist((x, y), STALKU[:2]) < 1) or len(nap[i]) != 1
            muu = next((m for m, p in KAU["pysakointi"].items() if m != n and math.dist((x, y), p) < 5), None) or (next((m for m in HAL if m != n and any(shapely.Polygon(pari(q["r"][0])).contains(pt) for q in HAL[m]["osat"])), None) if not oma else None)
            if oma or muu or d > 3: halliovet.append((id, oi, i, n if oma or not muu else muu)); continue
        toiset = sorted((Point(x, y).distance(LineString([q["s"][a][:2], q["s"][b][:2]])), i2, o2, min((a, b), key=lambda k: math.dist(q["s"][k][:2], (x, y)))) for i2, o2, q in verkot if (i2, o2) != (id, oi) and (i2 == id or i2[:2] != "p-") and ulos[i2]["l"] == ulos[id]["l"] for a, b, *_ in q["e"] if min(abs(q["s"][a][2] - d), abs(q["s"][b][2] - d)) < (8 if {id, i2} == {"asematunneli", "rautatientori"} else 3.5) and (i2 == id or {id, i2} != {"kamppi", "kampinmetro"} or Point(x, y).distance(LineString([q["s"][a][:2], q["s"][b][:2]])) < .5))
        viiva, paa = pinta(x, y); ulko = min(ulkoa, key=lambda a: math.dist(a[0], (x, y))); talo = next((k for k, g in POHJA.items() if (id, k) in LIITTYY and g.distance(pt) < 7), None)
        if toiset and toiset[0][0] < (60 if id[:2] == "t-" and paa > 4 else 6): _, i2, o2, n2 = toiset[0]; j = ["r", NIMI.get(i2, nimet.get(i, "Tunneli jatkuu")) if i2 != id else "Tunneli jatkuu", [i2, o2, n2]]
        elif id == "kamppi" and d == 5 and POHJA["kamppi"].distance(pt) < 12: j = ["katu", "Bussiterminaali"]
        elif talo: j = ["paikka", NIMI[talo], talo]
        elif d >= 15 and id in METRO: j = ["metro", f"Metrolaituri", METRO[id]]
        elif d >= 15 and TUN["jalka"][int(id[2:])]["a"]: j = ["metro", "Metrolaituri", TUN["jalka"][int(id[2:])]["a"][0]]
        elif math.dist(ulko[0], (x, y)) < 25: j = ["katu", ulko[1]]
        elif (d <= 5.5 and viiva < 6.5) or paa < 2.5 or id[:2] == "t-" and paa < 6: j = ["katu", re.sub(r", \w+(pää)$", "", nimet.get(i) or katu(x, y) or "Ulos")]
        else: j = ["umpi", "Reitti päättyy"]
        o["j"].append([i, *j]); laskuri[j[0]] = laskuri.get(j[0], 0) + 1
        if j[0] in ("umpi", "paikka", "r", "metro"): print("  pää", id, oi, i, o["s"][i], j, round(viiva, 1), round(paa, 1))
for id, oi, i, h in halliovet:
    o = ulos[id]["o"][oi]; kadut = [q for q in o["j"] if q[1] == "katu"]
    nimi = "Ajoväylä" + (": " + kadut[0][2] if len(kadut) == 1 else ""); os_ = ulos["h-" + h]["o"]
    oma = id == "p-" + h; pari_ = next(((hi, q[0]) for hi, q_ in enumerate(os_) for q in q_["j"] if q[1] == "r" and q[2] == nimi), None)
    kohti = o["s"][i][:2] if h == "P-CityForum" or not kadut else o["s"][kadut[0][0]][:2]
    hi, e = pari_ if pari_ and not oma else ovi(h, kohti, 3.2, 7, nimi, ["r", nimi, [id, oi, i]])
    nn = "Pysäköintihalli" if oma else h
    o["j"].append([i, "r", nn, [f"h-{h}", hi, e]]); o["k"] = [q for q in o["k"] if q[0] != i] + [[i, nn]]; print("  halli", id, oi, o["s"][i], "->", h, hi, e, nimi)
for n in HAL | {"Rokkiparkki": 0}:
    for k in JALAN.get(n, []): ovi(n, kesk[k], 1.3, 3, NIMI[k], ["r" if k in ulos and k != "kamppi" else "paikka", NIMI[k], k])
# Kerrosten välinen ajoluiska: OpenStreetMap ei näytä sen paikkaa, joten ovi on suuntaa-antava.
for hi, o in enumerate(ulos["h-P-CityForum"]["o"]):
    if hi and o["d"] == 12:
        x = o["s"][0][:2]; a = ovi("P-CityForum", x, 3.2, 7, o["t"].capitalize(), ["r", o["t"].capitalize(), None]); b = ovi("P-CityForum", x, 3.2, 7, "Ylempi kerros", ["r", "Ylempi kerros", ["h-P-CityForum", *a]], hi)
        next(q for q in ulos["h-P-CityForum"]["o"][a[0]]["j"] if q[0] == a[1])[3] = ["h-P-CityForum", *b]
# Halleihin, joiden ajoväylää ei ole kartalla, tehdään ovi ylläpitäjän ilmoittamalle kadulle.
for n, kadunnimi, p in (("P-Resiina", "Ratavartijankatu", "Ratavartijankatu 3"), ("Aimo Park Vallila", "Elimäenkatu", "Elimäenkatu 15"), ("Kauppakeskus Ristikko parkkihalli", "Ajomiehentie", "Ajomiehentie 1"), ("Veturiparkki", "Ratapihantie", None)):
    p = PYS["paikat"][p] if p else KAU["pysakointi"][n]; ovi(n, p, 3.2, 7, "Ajoväylä: " + kadunnimi, ["katu", kadunnimi, list(p)])
for id, v in ulos.items():
    for o in v["o"]:
        # Opasteiden nimet sen mukaan, mihin pää vie.
        jatko = {q[0]: q for q in o["j"]}; oli = {q[0] for q in o["k"]}
        o["k"] = [[i, jatko[i][2] if i in jatko and jatko[i][1] in ("r", "paikka", "metro") and v["l"] != "halli" else m] for i, m in o["k"] if i not in jatko or jatko[i][1] != "umpi"]
        o["k"] += [[q[0], q[2]] for q in o["j"] if q[0] not in oli and q[1] in ("r", "paikka")]
        o["k"] = [q for i, q in enumerate(o["k"]) if q[1] not in [x[1] for x in o["k"][:i]]]
        o.pop("x", None); o.pop("_d", None); o.pop("d", None)
        if "a" not in o: a, b = o["e"][0][:2]; o["a"] = [a, b]
# Kävelyovi toiseen verkkoon vie sen lähimpään päähän.
for id, v in ulos.items():
    for oi, o in enumerate(v["o"]):
        for q in o["j"]:
            if q[1] == "r" and isinstance(q[3], str):
                x = o["s"][q[0]]; q[3] = min((math.dist(x[:2], t[:2]), [q[3], a, b]) for a, w in enumerate(ulos[q[3]]["o"]) for b, t in enumerate(w["s"]))[1]
o = ulos["p-Stockmann Helsinki"]["o"][0]; o["arvio"] = [min(range(len(o["s"])), key=lambda i: math.dist(o["s"][i][:2], p[:2])) for p in katko]
print("päiden jatkot", laskuri, "hallin ovia", len(halliovet))
json.dump(ulos, open(os.path.join(juuri, "public", "data", "sisat.json"), "w"), separators=(",", ":"), ensure_ascii=False)

# --- Metron kyyti: lyhin reitti rataverkossa pääteasemalta toiselle
G, piste = {}, []
ruutu = {}
def s2(p):
    k = (round(p[0]), round(p[1]))
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            if (k[0] + a, k[1] + b) in ruutu: return ruutu[k[0] + a, k[1] + b]
    ruutu[k] = len(piste); piste.append(list(p)); return len(piste) - 1
rata = [kolm(v) for v in KAU["metroTunneli"]] + [[(v[i], v[i + 1], 0) for i in range(0, len(v), 2)] for v in KAU["metroPinta"]]
for l in rata:
    i = [s2(p) for p in l]
    for a, b in zip(i, i[1:]):
        if a != b: m = math.dist(piste[a][:2], piste[b][:2]); G.setdefault(a, {})[b] = m; G.setdefault(b, {})[a] = m
# Linjojen päät yhdistetään lähimpään toiseen linjaan, koska kartta-aineistossa on rakoja asemien ja tunnelin suiden kohdalla.
def osat():
    o, t = {}, 0
    for i in G:
        if i in o: continue
        j = [i]; o[i] = t
        while j:
            for n in G[j.pop()]:
                if n not in o: o[n] = t; j.append(n)
        t += 1
    return o, t
for raja in (8, 25, 60, 130):
    for a in [i for i in G if len(G[i]) == 1]:
        o, t = osat()
        if t == 1: break
        eri = [(math.dist(piste[a][:2], piste[b][:2]), b) for b in G if o[b] != o[a]]
        m, b = min(eri)
        if m < raja: G[a][b] = G[b][a] = m * 1.2; raja > 8 and print("rako", round(m), piste[a], piste[b])
o, t = osat(); print("rataverkon osia", t, [(sum(v == k for v in o.values()), min(piste[i][0] for i in o if o[i] == k), max(piste[i][0] for i in o if o[i] == k)) for k in range(t)])
if t > 1:  # Jäljelle jäänyt rako: kahden osan lähin pari
    m, a, b = min((math.dist(piste[a][:2], piste[b][:2]), a, b) for a in G if o[a] for b in G if not o[b]); print("viimeinen rako", m, piste[a], piste[b])
    if m < 200: G[a][b] = G[b][a] = m * 1.2
keski = lambda r: [sum(r[0::2]) / (len(r) // 2), sum(r[1::2]) / (len(r) // 2)]
as_ = {n: keski(a["r"]) for n, a in KAU["asemat"].items()}
for n, r in KES["asemat"].items(): as_[n] = [sum(p[0] for p in r[0]) / len(r[0]), sum(p[1] for p in r[0]) / len(r[0])]
def reitti(a, b):
    la = lambda n: min(G, key=lambda i: math.dist(piste[i][:2], as_[n]))
    a, b = la(a), la(b); j, tulo = [(0, a, None)], {}
    while j:
        m, s, e = heapq.heappop(j)
        if s in tulo: continue
        tulo[s] = e
        if s == b: break
        for n, w in G[s].items():
            if n not in tulo: heapq.heappush(j, (m + w, n, s))
    if b not in tulo: return None
    r = [b]
    while tulo[r[-1]] is not None: r.append(tulo[r[-1]])
    return [piste[i] for i in r[::-1]]
kyyti = []
for b in ("Vuosaari", "Mellunmäki"):
    r = reitti("Kivenlahti", b)
    if not r: print("EI REITTIÄ", b); continue
    L = LineString([p[:2] for p in r]); matkat = [0]
    for p, q in zip(r, r[1:]): matkat.append(matkat[-1] + math.dist(p[:2], q[:2]))
    n = round(L.length / 12); pist = []
    for i in range(n + 1):
        s = L.length * i / n; k = max(1, next(x for x in range(1, len(matkat)) if matkat[x] >= s - 1e-6)); t = (s - matkat[k - 1]) / max(1e-6, matkat[k] - matkat[k - 1])
        q = L.interpolate(s); pist.append([q.x, q.y, r[k - 1][2] + (r[k][2] - r[k - 1][2]) * t])
    # Päällekkäisten karttaruutujen edestakaiset mutkat oiotaan: metrorata ei käänny jyrkästi.
    alku = max(i for i in range(len(pist) // 10) if math.dist(pist[i][:2], as_["Kivenlahti"]) < 110); pist = pist[alku:]
    siisti, i = [pist[0]], 0
    while i < len(pist) - 1:
        j = next((j for j in range(min(len(pist) - 1, i + 34), i + 1, -1) if math.dist(pist[i][:2], pist[j][:2]) < .8 * (j - i) * 12), i + 1)
        if j > i + 1 and math.dist(pist[i][:2], pist[j][:2]) < 6: pist[i] = pist[j]; siisti[-1] = pist[j]; i = j; continue
        siisti.append(pist[j]); i = j
    pist = siisti
    for _ in range(4): pist = [pist[0]] + [[(a[i] + 2 * b_[i] + c[i]) / 4 for i in range(3)] for a, b_, c in zip(pist, pist[1:], pist[2:])] + [pist[-1]]
    L = LineString([p[:2] for p in pist])
    asemat = sorted([round(L.project(Point(p))), n_] for n_, p in as_.items() if L.distance(Point(p)) < 300)
    # Maan päällä olevien asemien kohdalla rata on pinnassa ja nousee sinne loivasti.
    for m, n_ in asemat:
        if n_ in KAU["asemat"] and KAU["asemat"][n_]["d"] == 0:
            for i, p in enumerate(pist): p[2] = min(p[2], max(0, .04 * (abs(L.length * i / (len(pist) - 1) - m) - 120)))
    print(b, round(L.length), "m", asemat)
    kyyti.append({"n": b, "m": round(L.length), "v": [round(float(c), 1) for p in pist for c in p], "a": asemat})
json.dump(kyyti, open(os.path.join(juuri, "public", "data", "kyyti.json"), "w"), separators=(",", ":"), ensure_ascii=False)
