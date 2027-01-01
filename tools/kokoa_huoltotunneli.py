"""Kokoaa keskustan huoltotunnelin pääväylän tiedostoon src/data/huoltotunneli.json. Lähde: OpenStreetMap OpenFreeMapin kautta (ODbL).
Mukana on vain yksi yksinkertaistettu viiva Ruoholahdenkadun sisäänajolta Puutarhakadun sisäänajolle. Molemmat päät ovat julkisesti tunnettuja,
ja linja on julkaistu Helsingin Sanomissa ja Ylellä. Ei sivuhaaroja, huoltopihoja, teknisiä tiloja, yhteyksiä väestönsuojiin eikä syvyyksiä."""
import heapq, json, os
tama = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(tama, "kokoa_kaupunki.py"), encoding="utf-8").read()
exec(src[:src.index("# --- metroasemat")])  # yhteiset hakufunktiot
ALKU, LOPPU = (-714, -442), (465, 370)
verkko = {}
for _, g, p in osm(14, 24.925, 60.163, 24.957, 60.176, ("transportation",)):
    if p.get("brunnel") != "tunnel" or p.get("class") not in ("service", "minor") or p.get("service"): continue
    for q in lines(g):
        c = [tuple(round(v) for v in k) for k in q.coords]
        for a, b in zip(c, c[1:]): verkko.setdefault(a, set()).add(b); verkko.setdefault(b, set()).add(a)
jono, tulo = [(0, ALKU, None)], {}
while jono and LOPPU not in tulo:
    m, s, e = heapq.heappop(jono)
    if s in tulo: continue
    tulo[s] = e
    for n in verkko.get(s, ()):
        if n not in tulo: heapq.heappush(jono, (m + math.dist(s, n), n, s))
r = [LOPPU]
while tulo[r[-1]]: r.append(tulo[r[-1]])
linja = [[round(v) for v in c] for c in LineString(r[::-1]).simplify(15).coords]
json.dump(linja, open(os.path.join(tama, "..", "src", "data", "huoltotunneli.json"), "w"), separators=(",", ":"))
print(len(linja), "pistettä,", round(LineString(linja).length), "m")
