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
ASEMA = {"kampinmetro": "Kampi", "rautatientori": "Rautatientori", "yliopisto": "Helsingin yliopisto"}
for k in ("yhdyskaytava", "kamppi", "kampinmetro", "rautatientori", "yliopisto"):
    l = [[tuple(c) for c in p["c"]] for p in KES["polut"] if p["k"] == k]
    if k in ASEMA:
        d = max(c[2] for x in l for c in x); alue = unary_union([LineString([c[:2] for c in x]) for x in l]).buffer(30)
        l += [[tuple(c) for c in x] for x in KES["laiturit"] if LineString([c[:2] for c in x]).intersects(alue)]
    lisaa(k, "kavely", l, lisapaat=uk(ASEMA[k]) if k in ASEMA else [])
for i, t in enumerate(TUN["jalka"]): lisaa(f"k-{i}", "kavely", [kolm(v) for v in t["v"]], lisapaat=uk(t["a"][0]) if t["a"] else [])
for t in TUN["auto"]: lisaa("t-" + t["n"], "ajo", [kolm(v) for v in t["v"]])
for k, v in KAU["tietunnelit"].items(): lisaa("t-" + k, "ajo", [kolm(x) for x in v])
for n, v in PYS["luiskat"].items(): lisaa("p-" + n, "ajo", [kolm(x) for x in v], halli="Pysäköintihalli" if n != "Stockmann Helsinki" else "Kartan reitin loppu")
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
